import { Inject, Injectable, Logger } from '@nestjs/common';
import { ROOM, type RoomSettings } from '@veil/game-config';
import { randomInt } from 'node:crypto';
import { ENV, type Env } from '../config/env.js';
import { MapRepository } from '../world/map.repository.js';
import { MatchArchive } from '../archive/match-archive.js';
import { GameRoom } from './game-room.js';

@Injectable()
export class RoomRegistry {
  private readonly logger = new Logger(RoomRegistry.name);
  private readonly rooms = new Map<string, GameRoom>();

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(MapRepository) private readonly maps: MapRepository,
    @Inject(MatchArchive) private readonly archive: MatchArchive,
  ) {}

  private suspended = false;

  /** O servidor está encerrando: nenhuma sala abre e nenhuma partida começa. */
  get isSuspended(): boolean {
    return this.suspended;
  }

  suspend(): void {
    this.suspended = true;
    for (const { game } of this.rooms.values()) game.suspend();
  }

  /** Partidas que ainda não têm vencedor. */
  get runningMatches(): number {
    return [...this.rooms.values()].filter(({ game }) => game.current && !game.current.isFinished).length;
  }

  get isShowingResults(): boolean {
    return [...this.rooms.values()].some(({ game }) => game.phase === 'FINISHED');
  }

  get connectedPlayers(): number {
    return [...this.rooms.values()].reduce((sum, room) => sum + [...room.connections()].length, 0);
  }

  get size(): number {
    return this.rooms.size;
  }

  create(settings?: RoomSettings): GameRoom | 'SERVER_FULL' | 'SERVER_RESTARTING' {
    if (this.suspended) return 'SERVER_RESTARTING';
    if (this.rooms.size >= this.env.MAX_ROOMS) return 'SERVER_FULL';
    const room = new GameRoom(this.unusedCode(), this.maps, settings);
    this.rooms.set(room.code, room);
    this.logger.log(`Sala ${room.code} criada (${this.rooms.size} ativas)`);
    return room;
  }

  find(code: string): GameRoom | undefined {
    return this.rooms.get(code);
  }

  /** Sala aberta com mais gente, para encher uma antes de começar outra. */
  findOpen(name: string): GameRoom | undefined {
    return [...this.rooms.values()].filter((room) => room.isOpenTo(name)).sort((a, b) => b.roster().length - a.roster().length)[0];
  }

  all(): Iterable<GameRoom> {
    return this.rooms.values();
  }

  removeIfEmpty(room: GameRoom): void {
    if (!room.isEmpty || this.rooms.get(room.code) !== room) return;
    this.rooms.delete(room.code);
    void this.archive.closeRoom(room.id);
    this.logger.log(`Sala ${room.code} encerrada (${this.rooms.size} ativas)`);
  }

  private unusedCode(): string {
    for (;;) {
      const code = Array.from({ length: ROOM.codeLength }, () => ROOM.codeAlphabet[randomInt(ROOM.codeAlphabet.length)]).join('');
      if (!this.rooms.has(code)) return code;
    }
  }
}
