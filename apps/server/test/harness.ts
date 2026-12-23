import type { INestApplication } from '@nestjs/common';
import { DEFAULT_APPEARANCE, TICK_MS, type Appearance } from '@veil/game-config';
import { bodyHitbox, isWithinReach } from '@veil/game-rules';
import { PROTOCOL_VERSION, type ChatMessage, type ClientToServerEvents, type EmoteNotice, type EnvironmentState, type GameView, type MatchReward, type ObjectsState, type PlayerId, type PublicMatchState, type Result, type RoomSession, type RosterEntry, type ServerToClientEvents, type WorldEntry, type WorldReply, type WorldSnapshot } from '@veil/shared';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { loadEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import { RoomRegistry } from '../src/rooms/room.registry.js';
import { MapRepository } from '../src/world/map.repository.js';
import { nextErrand } from '../scripts/bot-mission.js';
import { Walker } from '../scripts/walker.js';

export async function startServer(overrides: NodeJS.ProcessEnv = {}): Promise<{ app: INestApplication; url: string }> {
  const app = await createApp(loadEnv({ PORT: '0', ...overrides }), { logger: ['error', 'warn'] });
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return { app, url: `http://127.0.0.1:${port}` };
}

export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function until<T>(read: () => T | undefined | false, what: string, timeoutMs = 3000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value !== undefined && value !== false) return value;
    if (Date.now() > deadline) throw new Error(`Tempo esgotado esperando: ${what}`);
    await wait(5);
  }
}

interface Entry {
  readonly appearance: Appearance;
  readonly account: boolean;
}
const VISITOR: Entry = { appearance: DEFAULT_APPEARANCE, account: false };

/** Cliente de teste: fala o protocolo real, pela rede, sem atalhos no servidor. */
export class TestClient {
  readonly socket: Socket<ServerToClientEvents, ClientToServerEvents>;
  snapshot: WorldSnapshot | undefined;
  roster: readonly RosterEntry[] = [];
  game: GameView | undefined;
  objects: ObjectsState = { states: {}, busy: [] };
  environment: EnvironmentState | undefined;
  /** Jogador deste cliente, a partir da entrada. */
  private id: PlayerId | undefined;
  /** Mapa em que está, a partir da primeira viagem. */
  entry: WorldEntry | undefined;
  readonly chat: ChatMessage[] = [];
  readonly emotes: EmoteNotice[] = [];
  readonly rewards: MatchReward[] = [];
  /** Tudo o que o servidor enviou, para auditoria de privacidade. */
  readonly received: string[] = [];
  seq = 0;

  constructor(url: string, headers: Record<string, string> = {}) {
    this.socket = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: headers, auth: { protocol: PROTOCOL_VERSION } });
    this.socket.onAny((event: string, ...args: unknown[]) => this.received.push(JSON.stringify([event, ...args])));
    this.socket.on('world:snapshot', (snapshot) => (this.snapshot = snapshot));
    this.socket.on('room:roster', (roster) => (this.roster = roster));
    this.socket.on('game:state', (view) => (this.game = view));
    this.socket.on('world:enter', (entry) => {
      this.entry = entry;
      this.objects = entry.objects;
      this.environment = entry.environment;
    });
    this.socket.on('world:objects', (objects) => (this.objects = objects));
    this.socket.on('world:event', (environment) => (this.environment = environment));
    this.socket.on('chat:message', (message) => this.chat.push(message));
    this.socket.on('player:emote', (notice) => this.emotes.push(notice));
    this.socket.on('match:reward', (reward) => this.rewards.push(reward));
  }

  /** Último comando deste cliente já aplicado pelo servidor. */
  get ack(): number | undefined {
    return this.snapshot?.players.find(({ id }) => id === this.id)?.seq;
  }

  private async entered(reply: Promise<Result<RoomSession>>): Promise<Result<RoomSession>> {
    const result = await reply;
    if (result.ok) this.id = result.data.self.id;
    return result;
  }

  create(name: string, entry: Partial<Entry> = {}): Promise<Result<RoomSession>> {
    return this.entered(this.socket.timeout(2000).emitWithAck('room:create', { ...VISITOR, name, ...entry }));
  }

  quick(name: string, entry: Partial<Entry> = {}): Promise<Result<RoomSession>> {
    return this.entered(this.socket.timeout(2000).emitWithAck('room:quick', { ...VISITOR, name, ...entry }));
  }

  join(code: string, name: string, entry: Partial<Entry> = {}): Promise<Result<RoomSession>> {
    return this.entered(this.socket.timeout(2000).emitWithAck('room:join', { code, ...VISITOR, name, ...entry }));
  }

  resume(code: string, sessionToken: string): Promise<Result<RoomSession>> {
    return this.entered(this.socket.timeout(2000).emitWithAck('room:resume', { code, sessionToken }));
  }

  /** Envia comandos no ritmo de um cliente real. */
  async walk(dx: -1 | 0 | 1, dy: -1 | 0 | 1, steps: number, run = false): Promise<void> {
    const start = performance.now();
    for (let i = 0; i < steps; i++) {
      this.socket.emit('player:move', { seq: ++this.seq, dx, dy, run });
      await wait(Math.max(0, start + (i + 1) * TICK_MS - performance.now()));
    }
  }

  interact(objectId: string | null): Promise<WorldReply> {
    return this.socket.timeout(2000).emitWithAck('player:interact', { objectId });
  }

  say(channel: ChatMessage['channel'], text: string): Promise<WorldReply> {
    return this.socket.timeout(2000).emitWithAck('chat:message', { channel, text });
  }

  /** Vai a pé até um ponto, ou ao alcance de um objeto, abrindo as portas do caminho, e espera a confirmação do servidor. */
  async goTo(app: INestApplication, session: RoomSession, destination: string | { x: number; y: number }): Promise<void> {
    const { map } = app.get(MapRepository).get(session.room.mapId);
    const body = this.snapshot?.players.find(({ id }) => id === session.self.id) ?? session.self;
    if (Object.keys(this.objects.states).length === 0) this.objects = session.objects;
    const walker = new Walker(map, body, this.seq, this.objects);
    const found =
      typeof destination === 'string'
        ? walker.goToObject(map.objects.find(({ id }) => id === destination)!)
        : walker.goTo(({ x, y }) => Math.hypot(x - destination.x, y - destination.y) < 8);
    if (!found) throw new Error(`Sem caminho até ${JSON.stringify(destination)}`);
    const start = performance.now();
    for (let tick = 1; ; tick++) {
      walker.setObjects(this.objects);
      const step = walker.next(true);
      if (!step) break;
      if ('door' in step) {
        await this.interact(step.door);
        await until(() => this.objects.states[step.door] === 'open', `porta ${step.door} aberta`);
        // Abrir leva um instante, e andar antes disso só interromperia o gesto.
        continue;
      }
      this.socket.emit('player:move', step);
      await wait(Math.max(0, start + tick * TICK_MS - performance.now()));
    }
    this.seq = walker.seq;
    await until(() => this.ack === this.seq, 'chegada confirmada');
  }

  /** Partida em andamento, vista por este jogador. */
  get match(): PublicMatchState | undefined {
    const state = this.game?.state;
    return state && state.phase !== 'WAITING' ? state : undefined;
  }

  position(id: number): { x: number; y: number; motion: string } | undefined {
    return this.snapshot?.players.find((player) => player.id === id);
  }

  close(): void {
    this.socket.disconnect();
  }
}

export function unwrap(result: Result<RoomSession>): RoomSession {
  if (!result.ok) throw new Error(`Esperava sucesso, veio ${result.error}`);
  return result.data;
}

export interface Seat {
  readonly client: TestClient;
  readonly session: RoomSession;
  readonly id: PlayerId;
}

/** Sala com `count` jogadores conectados, fechados ao fim do teste. */
export async function gather(url: string, context: { onTestFinished(cleanup: () => void): void }, count: number): Promise<Seat[]> {
  const seats: Seat[] = [];
  for (let i = 1; i <= count; i++) {
    const client = new TestClient(url);
    context.onTestFinished(() => client.close());
    const code = seats[0]?.session.room.code;
    const session = unwrap(await (code ? client.join(code, `Jogador ${i}`) : client.create(`Jogador ${i}`)));
    seats.push({ client, session, id: session.self.id });
  }
  return seats;
}

/** Põe o personagem ao lado de um objeto, sem a caminhada. Alcance, uso e regras seguem valendo. */
export function placeAt(app: INestApplication, { session, id }: Seat, objectId: string): void {
  const room = app.get(RoomRegistry).find(session.room.code)!;
  for (const world of room.areas.all()) {
    const player = room.areas.in(world).find((candidate) => candidate.id === id);
    const object = world.object(objectId);
    if (!player || !object) continue;
    const { x, y, width, height } = object.area;
    for (let py = y - 24; py <= y + height + 40; py += 4) {
      for (let px = x - 24; px <= x + width + 24; px += 4) {
        if (isWithinReach({ x: px, y: py }, object.area, -4) && world.collision.isFree(bodyHitbox(px, py))) return player.moveTo({ x: px, y: py, facing: 0 });
      }
    }
  }
  throw new Error(`Sem lugar ao lado de ${objectId}`);
}

/** Cumpre tarefas e registra a ação secreta sempre que este jogador estiver em missão, sem perder tempo andando. */
export function autoMission(app: INestApplication, seat: Seat): () => void {
  const maps = app.get(MapRepository);
  const { client, id } = seat;
  let busy = false;
  const timer = setInterval(() => {
    if (busy || !client.game || !client.entry) return;
    const errand = nextErrand(maps.get(client.entry.mapId).map, client.game, id);
    if (!errand) return;
    busy = true;
    // O estado visto aqui pode estar um tick atrasado: a tentativa que chegar tarde é apenas refeita.
    void (async () => {
      placeAt(app, seat, errand.object.id);
      await client.interact(errand.object.id);
      await errand.finish(client.socket);
    })()
      .catch(() => undefined)
      .finally(() => (busy = false));
  }, 20);
  return () => clearInterval(timer);
}
