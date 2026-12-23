import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { NETWORK, TICK_MS } from '@veil/game-config';
import { MatchArchive } from '../archive/match-archive.js';
import type { FinishedMatch } from '../match/match-record.js';
import { Metrics } from '../monitoring/metrics.js';
import { RoomPublisher } from '../realtime/room.publisher.js';
import type { GameRoom } from './game-room.js';
import { RoomRegistry } from './room.registry.js';

/** Além deste atraso o servidor desiste de recuperar ticks, para não entrar em espiral. */
const MAX_CATCH_UP_TICKS = 5;

/** Relógio único da simulação: avança todas as salas em passo fixo, corrigindo o desvio do timer. */
@Injectable()
export class RoomLoop implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(RoomLoop.name);
  private readonly audit = new Logger('MatchAudit');
  private timer: NodeJS.Timeout | null = null;
  private nextTickAt = 0;

  constructor(
    @Inject(RoomRegistry) private readonly rooms: RoomRegistry,
    @Inject(RoomPublisher) private readonly publisher: RoomPublisher,
    @Inject(MatchArchive) private readonly archive: MatchArchive,
    @Inject(Metrics) private readonly metrics: Metrics,
  ) {}

  onApplicationBootstrap(): void {
    this.nextTickAt = performance.now() + TICK_MS;
    this.schedule();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    this.timer = setTimeout(() => this.run(), Math.max(0, this.nextTickAt - performance.now()));
  }

  private run(): void {
    let ticks = 0;
    while (performance.now() >= this.nextTickAt && ticks < MAX_CATCH_UP_TICKS) {
      const startedAt = performance.now();
      this.advanceRooms();
      this.metrics.tick.observe((performance.now() - startedAt) / 1000);
      this.nextTickAt += TICK_MS;
      ticks++;
    }
    const behind = performance.now() - this.nextTickAt;
    if (behind > TICK_MS) {
      this.logger.warn(`Simulação atrasada ${behind.toFixed(0)} ms; ticks descartados`);
      this.metrics.ticksDropped.inc();
      this.nextTickAt = performance.now() + TICK_MS;
    }
    this.schedule();
  }

  /** Fora do passo da simulação: o banco pode demorar, e a sala não espera por ele. */
  private async archiveMatch(room: GameRoom, match: FinishedMatch): Promise<void> {
    const { winner, reason } = match.record.victory;
    this.metrics.matches.inc({ players: match.seats.length, winner, reason });
    this.audit.log(JSON.stringify(match));
    for (const reward of await this.archive.save(match)) {
      const seat = room.ownedSeat(reward.profileId);
      if (!seat?.owner) continue;
      room.updateOwner({ ...seat.owner, level: reward.level, owned: new Set(reward.owned) });
      this.publisher.reward(seat, reward);
    }
    this.publisher.roster(room);
  }

  private advanceRooms(): void {
    const now = Date.now();
    for (const room of this.rooms.all()) {
      try {
        const { rosterChanged, removed, finishedMatch } = room.advance(now);
        for (const connectionId of removed) this.publisher.remove(room, connectionId);
        if (rosterChanged) {
          this.publisher.roster(room);
          this.rooms.removeIfEmpty(room);
        }
        if (finishedMatch) void this.archiveMatch(room, finishedMatch);
        // Antes do novo estado: quem viajou precisa estar no mapa certo ao recebê-lo.
        this.publisher.enter(room, room.areas.takeTravelers());
        // Antes das demais mensagens: com outra na fila do mesmo passo, o snapshot seria descartado.
        if (room.tick % NETWORK.snapshotEveryTicks === 0) this.publisher.snapshot(room);
        for (const world of room.areas.all()) {
          if (world.takeChange()) this.publisher.objects(room, world);
          if (world.environment.takeChange()) this.publisher.environment(room, world, now);
        }
        if (room.game.takeChange()) this.publisher.game(room);
      } catch (error) {
        // Uma sala com defeito não pode parar o relógio das demais.
        this.metrics.simulationErrors.inc();
        this.logger.error(`Falha ao simular a sala ${room.code}`, error instanceof Error ? error.stack : String(error));
      }
    }
  }
}
