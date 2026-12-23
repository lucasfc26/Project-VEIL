import { Inject, Injectable } from '@nestjs/common';
import type { Faction, Operation } from '@veil/game-config';
import type { FactionStats, MatchDetail, MatchPage, MatchSummary, PlayerStats } from '@veil/shared';
import { Database } from '../database/database.js';
import type { Prisma } from '../generated/prisma/client.js';
import { AccountFailure } from './failure.js';

const PAGE_SIZE = 10;

const SUMMARY_SELECT = {
  matchId: true, seat: true, faction: true, abandoned: true, xpGained: true,
  match: { select: { id: true, startedAt: true, endedAt: true, playerCount: true, winner: true, endReason: true } },
} as const satisfies Prisma.MatchPlayerSelect;
type Participation = Prisma.MatchPlayerGetPayload<{ select: typeof SUMMARY_SELECT }>;

/** Consultas ao que o próprio jogador já jogou. Nada aqui lê `MissionAction`. */
@Injectable()
export class History {
  constructor(@Inject(Database) private readonly database: Database) {}

  async stats(userId: string): Promise<PlayerStats> {
    const { client } = this.database;
    const where = { profile: { userId } };
    const [groups, abandoned] = await Promise.all([
      client.matchPlayer.groupBy({ by: ['faction', 'won'], where: { ...where, abandoned: false }, _count: { _all: true }, _sum: { missionsJoined: true, tasksDone: true } }),
      client.matchPlayer.count({ where: { ...where, abandoned: true } }),
    ]);
    const sum = (read: (group: (typeof groups)[number]) => number | null): number => groups.reduce((total, group) => total + (read(group) ?? 0), 0);
    const statsOf = (faction: Faction): FactionStats => {
      const own = groups.filter((group) => group.faction === faction);
      return { played: own.reduce((total, group) => total + group._count._all, 0), won: own.find(({ won }) => won)?._count._all ?? 0 };
    };
    return {
      resistance: statsOf('resistance'),
      infiltrator: statsOf('infiltrator'),
      abandoned,
      missionsJoined: sum((group) => group._sum.missionsJoined),
      tasksDone: sum((group) => group._sum.tasksDone),
    };
  }

  /** Da mais recente para a mais antiga. O identificador começa pelo horário, então serve de ordem e de cursor. */
  async page(userId: string, before: string | undefined): Promise<MatchPage> {
    const rows = await this.database.client.matchPlayer.findMany({
      where: { profile: { userId }, ...(before ? { matchId: { lt: before } } : {}) },
      orderBy: { matchId: 'desc' },
      take: PAGE_SIZE + 1,
      select: SUMMARY_SELECT,
    });
    const matches = rows.slice(0, PAGE_SIZE).map(toSummary);
    return { matches, next: rows.length > PAGE_SIZE ? matches.at(-1)!.id : null };
  }

  /** Detalhe de uma partida de que o jogador participou; as dos outros respondem como inexistentes. */
  async match(userId: string, matchId: string): Promise<MatchDetail> {
    const own = await this.database.client.matchPlayer.findFirst({ where: { matchId, profile: { userId } }, select: SUMMARY_SELECT });
    if (!own) throw new AccountFailure('NOT_FOUND');
    const match = await this.database.client.match.findUniqueOrThrow({
      where: { id: matchId },
      select: {
        players: { select: { seat: true, name: true, faction: true, abandoned: true }, orderBy: { seat: 'asc' } },
        missions: { orderBy: { number: 'asc' }, include: { result: true, ballots: { orderBy: { attempt: 'asc' }, include: { votes: { orderBy: { seat: 'asc' } } } } } },
      },
    });
    return {
      ...toSummary(own),
      seat: own.seat,
      players: match.players,
      missions: match.missions.map(({ number, operation, teamSize, result, ballots }) => ({
        number,
        operation: operation as Operation,
        teamSize,
        result: result && {
          success: result.success,
          sabotages: result.sabotageCount,
          methods: result.methods,
          tasks: { done: result.tasksDone, total: result.tasksTotal },
        },
        ballots: ballots.map(({ leaderSeat, team, approved, votes }) => ({ leader: leaderSeat, team, approved, votes: votes.map(({ seat, approve }) => ({ seat, approve })) })),
      })),
    };
  }
}

function toSummary({ faction, abandoned, xpGained, match }: Participation): MatchSummary {
  const { id, startedAt, endedAt, playerCount, winner, endReason } = match;
  return { id, endedAt: endedAt.toISOString(), durationMs: endedAt.getTime() - startedAt.getTime(), playerCount, faction, winner, endReason, abandoned, xpGained };
}
