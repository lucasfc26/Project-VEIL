import { Inject, Injectable, Logger } from '@nestjs/common';
import type { PlayerId, ReportReason, WorldError } from '@veil/shared';
import { Database } from '../database/database.js';
import type { GameRoom } from '../rooms/game-room.js';

/** Mensagens que acompanham uma denúncia. */
const EXCERPT = 30;

/** Guarda denúncias para alguém ler depois. Nada acontece automaticamente com quem é denunciado. */
@Injectable()
export class ReportDesk {
  private readonly logger = new Logger(ReportDesk.name);

  constructor(@Inject(Database) private readonly database: Database) {}

  async file(room: GameRoom, reporterId: PlayerId, reportedId: PlayerId, reason: ReportReason): Promise<WorldError | null> {
    const reporter = room.seat(reporterId);
    const reported = room.seat(reportedId);
    if (!reporter || !reported || reporter === reported || !this.database.enabled) return 'UNAVAILABLE';
    try {
      await this.database.client.playerReport.create({
        data: {
          roomCode: room.code,
          reason,
          reporterProfileId: reporter.owner?.profileId ?? null,
          reporterName: reporter.name,
          reportedProfileId: reported.owner?.profileId ?? null,
          reportedName: reported.name,
          messages: room.conversationOf(reporterId).slice(-EXCERPT).map(({ channel, from, name, text }) => ({ channel, from, name, text })),
        },
      });
      return null;
    } catch (error) {
      this.logger.error('Não foi possível guardar uma denúncia', error instanceof Error ? error.stack : String(error));
      return 'UNAVAILABLE';
    }
  }
}
