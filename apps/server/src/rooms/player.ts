import { NETWORK, ROOM, type Activity, type Appearance, type Facing } from '@veil/game-config';
import { stepBody, type Body, type Obstacles } from '@veil/game-rules';
import type { MapSeat, MoveCommand, PlayerId, PlayerSnapshot, RosterEntry } from '@veil/shared';
import { randomUUID } from 'node:crypto';
import type { SeatOwner } from '../accounts/accounts.service.js';
import { CommandQueue } from './command-queue.js';

/** Uso de um objeto do mapa. */
interface Engagement {
  readonly objectId: string;
  readonly activity: Activity;
  /** Quando o uso se completa; `null` dura até o jogador se mexer. */
  readonly until: number | null;
  /** Para onde volta ao se levantar. */
  readonly standAt: { readonly x: number; readonly y: number } | null;
}

export class Player {
  private token = randomUUID();
  /** Conexão atual; `null` enquanto a vaga está reservada para reconexão. */
  connectionId: string | null;
  disconnectedAt = 0;
  lastSeq = 0;
  /** Mapa em que o personagem está: a base ou a área de uma operação. */
  mapId: string;
  /** Conta que ocupa a vaga; `null` para visitantes. */
  owner: SeatOwner | null = null;
  /** Última vez em que fez algo por vontade própria. */
  lastActiveAt = Date.now();
  private hasLeft = false;

  private readonly commands = new CommandQueue();
  private silentTicks = 0;
  private engagement: Engagement | null = null;
  private gesture: { readonly activity: Activity; readonly until: number } | null = null;

  constructor(
    readonly id: PlayerId,
    readonly name: string,
    readonly appearance: Appearance,
    connectionId: string,
    private body: Body,
    mapId: string = ROOM.defaultMapId,
  ) {
    this.connectionId = connectionId;
    this.mapId = mapId;
  }

  /** Segredo entregue somente ao dono da vaga. */
  get sessionToken(): string {
    return this.token;
  }

  get position(): { readonly x: number; readonly y: number } {
    return this.body;
  }

  get using(): string | null {
    return this.engagement?.objectId ?? null;
  }

  /** Saiu pelo menu no meio da partida. */
  get hasAbandoned(): boolean {
    return this.hasLeft;
  }

  /** Desconectado há mais tempo que a tolerância de reconexão. */
  isAbsent(now: number): boolean {
    return this.connectionId === null && now - this.disconnectedAt >= NETWORK.reconnectGraceMs;
  }

  enqueue(command: MoveCommand): void {
    this.commands.push(command);
  }

  step(world: Obstacles, now: number): void {
    if (this.gesture && now >= this.gesture.until) this.gesture = null;
    const commands = this.commands.take();
    for (const command of commands) {
      if (command.dx !== 0 || command.dy !== 0) {
        this.release();
        this.gesture = null;
        this.lastActiveAt = now;
      }
      this.body = stepBody(this.body, command, world);
      this.lastSeq = command.seq;
    }
    this.silentTicks = commands.length > 0 ? 0 : this.silentTicks + 1;
    if (this.silentTicks > NETWORK.idleAfterTicks) this.halt();
  }

  /** Começa a usar um objeto, virado para ele ou no assento dele. Passos ainda não aplicados são descartados. */
  engage(use: { objectId: string; activity: Activity; until: number | null; facing: Facing; seat: MapSeat | null }): void {
    this.release();
    this.lastSeq = this.commands.clear();
    this.gesture = null;
    const { objectId, activity, until, seat } = use;
    this.engagement = { objectId, activity, until, standAt: seat && { x: this.body.x, y: this.body.y } };
    this.body = { ...this.body, facing: use.facing, ...seat, motion: 'idle' };
  }

  /** O uso com tempo definido chegou ao fim. */
  hasFinishedUse(now: number): boolean {
    const until = this.engagement?.until ?? null;
    return until !== null && now >= until;
  }

  release(): void {
    if (this.engagement?.standAt) this.body = { ...this.body, ...this.engagement.standAt };
    this.engagement = null;
  }

  /** Vai para outro mapa, largando o que estiver fazendo. */
  travel(mapId: string, position: { readonly x: number; readonly y: number }): void {
    this.release();
    this.gesture = null;
    this.mapId = mapId;
    this.moveTo({ ...position, facing: 0 });
  }

  moveTo({ x, y, facing }: MapSeat): void {
    this.lastSeq = this.commands.clear();
    this.body = { x, y, facing, motion: 'idle' };
  }

  /** Gesto passageiro, que não interrompe o uso de um objeto. */
  gesticulate(activity: Activity, until: number): void {
    this.gesture = { activity, until };
  }

  disconnect(now: number): void {
    this.connectionId = null;
    this.disconnectedAt = now;
    this.lastSeq = this.commands.clear();
    this.release();
    this.gesture = null;
    this.halt();
  }

  /** Saiu por vontade própria no meio da partida: a vaga continua na mesa, mas ninguém a retoma. */
  abandon(): void {
    this.hasLeft = true;
    this.token = randomUUID();
    this.disconnect(-Infinity);
  }

  snapshot(): PlayerSnapshot {
    const activity = this.engagement?.activity ?? (this.body.motion === 'idle' ? this.gesture?.activity : undefined);
    return { id: this.id, ...this.body, ...(activity ? { activity } : {}) };
  }

  rosterEntry(): RosterEntry {
    const { level = null, title = null } = this.owner ?? {};
    return { id: this.id, name: this.name, appearance: this.appearance, connected: this.connectionId !== null, level, title };
  }

  private halt(): void {
    if (this.body.motion !== 'idle') this.body = { ...this.body, motion: 'idle' };
  }
}
