import { Module, type DynamicModule } from '@nestjs/common';
import { AccountsController } from './accounts/accounts.controller.js';
import { Accounts } from './accounts/accounts.service.js';
import { History } from './accounts/history.service.js';
import { AuthLimits } from './accounts/request-guard.js';
import { Sessions } from './accounts/sessions.js';
import { MatchArchive } from './archive/match-archive.js';
import { ENV, type Env } from './config/env.js';
import { Database } from './database/database.js';
import { ReportDesk } from './moderation/report-desk.js';
import { TermFilter } from './moderation/term-filter.js';
import { MonitoringController } from './monitoring/metrics.controller.js';
import { Metrics } from './monitoring/metrics.js';
import { ConnectionGuard } from './realtime/connection-guard.js';
import { GameGateway } from './realtime/game.gateway.js';
import { MatchGateway } from './realtime/match.gateway.js';
import { RoomPublisher } from './realtime/room.publisher.js';
import { WorldGateway } from './realtime/world.gateway.js';
import { Drain } from './rooms/drain.js';
import { RoomLoop } from './rooms/room.loop.js';
import { RoomRegistry } from './rooms/room.registry.js';
import { MapRepository } from './world/map.repository.js';

@Module({})
export class AppModule {
  static with(env: Env): DynamicModule {
    return {
      module: AppModule,
      controllers: [MonitoringController, AccountsController],
      providers: [
        { provide: ENV, useValue: env },
        Metrics,
        ...[Database, Sessions, Accounts, History, AuthLimits, MatchArchive],
        ...[TermFilter, ReportDesk],
        ...[MapRepository, RoomRegistry, RoomLoop, Drain],
        ...[RoomPublisher, ConnectionGuard, GameGateway, MatchGateway, WorldGateway],
      ],
    };
  }
}
