import { Controller, Get, Header, Inject } from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import { Database } from '../database/database.js';
import { RoomRegistry } from '../rooms/room.registry.js';
import { Metrics } from './metrics.js';

/** Só para a rede interna: o Nginx não encaminha estas rotas. */
@Controller()
export class MonitoringController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(RoomRegistry) private readonly rooms: RoomRegistry,
    @Inject(Database) private readonly database: Database,
    @Inject(Metrics) private readonly metrics: Metrics,
  ) {}

  /** Responde 200 enquanto o jogo funciona: sem o banco, as partidas em andamento continuam. */
  @Get('health')
  async health(): Promise<{ status: 'ok' | 'draining'; rooms: number; database: string }> {
    return { status: this.rooms.isSuspended ? 'draining' : 'ok', rooms: this.rooms.size, database: await this.database.status() };
  }

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  async scrape(): Promise<string> {
    const { metrics, rooms } = this;
    metrics.rooms.set(rooms.size);
    metrics.roomsMax.set(this.env.MAX_ROOMS);
    metrics.matchesRunning.set(rooms.runningMatches);
    metrics.players.set(rooms.connectedPlayers);
    const database = await this.database.status();
    if (database === 'disabled') metrics.databaseUp.remove();
    else metrics.databaseUp.set(database === 'up' ? 1 : 0);
    return metrics.registry.metrics();
  }
}
