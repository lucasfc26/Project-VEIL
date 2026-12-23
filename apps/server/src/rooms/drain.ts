import { Inject, Injectable, Logger } from '@nestjs/common';
import { setTimeout as delay } from 'node:timers/promises';
import { ENV, type Env } from '../config/env.js';
import { RoomPublisher } from '../realtime/room.publisher.js';
import { RoomRegistry } from './room.registry.js';

const CHECK_MS = 250;
/** Tempo para a mesa ver o resultado da última partida. */
const LAST_LOOK_MS = 10_000;

/** Encerramento sem derrubar partidas: nada novo começa, e o servidor espera as atuais acabarem. */
@Injectable()
export class Drain {
  private readonly logger = new Logger(Drain.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(RoomRegistry) private readonly rooms: RoomRegistry,
    @Inject(RoomPublisher) private readonly publisher: RoomPublisher,
  ) {}

  async run(): Promise<void> {
    this.rooms.suspend();
    const deadline = Date.now() + this.env.DRAIN_TIMEOUT_S * 1000;
    if (this.env.DRAIN_TIMEOUT_S === 0) return;
    this.publisher.restarting();
    this.logger.log(`Encerrando: ${this.rooms.runningMatches} partidas em andamento, até ${this.env.DRAIN_TIMEOUT_S} s de espera`);
    while (this.rooms.runningMatches > 0 && Date.now() < deadline) await delay(CHECK_MS);

    const interrupted = this.rooms.runningMatches;
    if (interrupted > 0) this.logger.error(`${interrupted} partidas interrompidas pelo fim do prazo; elas não ficam no histórico`);
    else if (this.rooms.isShowingResults) await delay(Math.min(LAST_LOOK_MS, Math.max(0, deadline - Date.now())));
  }
}
