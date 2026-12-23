import { Inject, Injectable, Logger, type BeforeApplicationShutdown } from '@nestjs/common';
import { ACHIEVEMENTS } from '@veil/game-config';
import { achievementsFor, levelOf, matchXp, type Career } from '@veil/game-rules';
import type { MatchReward } from '@veil/shared';
import { setTimeout as delay } from 'node:timers/promises';
import { grantItems, HOLDER_INCLUDE, ownedBy } from '../accounts/standing.js';
import { Database } from '../database/database.js';
import { Prisma } from '../generated/prisma/client.js';
import type { FinishedMatch, RecordedSeat } from '../match/match-record.js';
import { Metrics } from '../monitoring/metrics.js';
import { factionIn, factsFor, missionsJoined } from './match-facts.js';
import { uuidV7 } from './uuid-v7.js';

/** Esperas entre as tentativas de gravar, em milissegundos. Cobrem um reinício do banco. */
const RETRIES = [1_000, 5_000, 15_000, 60_000];

export interface AccountReward extends MatchReward {
  readonly profileId: string;
  readonly level: number;
  readonly owned: readonly string[];
}

/** Grava partidas encerradas e distribui XP, conquistas e itens. */
@Injectable()
export class MatchArchive implements BeforeApplicationShutdown {
  private readonly logger = new Logger(MatchArchive.name);
  /** Última gravação de cada sala: a sala só é fechada depois dela. */
  private readonly pending = new Map<string, Promise<unknown>>();
  /** Ao encerrar, as esperas são cortadas e cada partida pendente tem uma última tentativa. */
  private readonly closing = new AbortController();

  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(Metrics) private readonly metrics: Metrics,
  ) {}

  /** Nunca lança: uma falha do banco não pode derrubar a sala. Sem sucesso, a partida fica só na auditoria do log. */
  async save(match: FinishedMatch): Promise<AccountReward[]> {
    if (!this.database.enabled) return [];
    const saving = this.saveWithRetries(uuidV7(match.record.endedAt), match);
    this.track(match.room.id, saving);
    return saving;
  }

  async closeRoom(roomId: string): Promise<void> {
    const saved = this.pending.get(roomId);
    // Sala que não teve partida gravada nem chegou a existir no banco.
    if (!this.database.enabled || !saved) return;
    this.pending.delete(roomId);
    await saved;
    try {
      await this.database.client.gameRoom.updateMany({ where: { id: roomId }, data: { closedAt: new Date() } });
    } catch (error) {
      this.logger.error(`Não foi possível fechar a sala ${roomId} no banco`, describe(error));
    }
  }

  /** O servidor só termina depois de gravar o que falta. */
  async beforeApplicationShutdown(): Promise<void> {
    this.closing.abort();
    await Promise.all(this.pending.values());
  }

  private track(roomId: string, saving: Promise<unknown>): void {
    this.pending.set(roomId, saving);
  }

  private async saveWithRetries(id: string, match: FinishedMatch): Promise<AccountReward[]> {
    for (const [attempt, wait] of [...RETRIES, null].entries()) {
      try {
        return await this.database.client.$transaction((tx) => write(tx, id, match), { timeout: 20_000, maxWait: 10_000 });
      } catch (error) {
        // A tentativa anterior chegou a gravar e só a resposta se perdeu.
        if (attempt > 0 && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return [];
        this.logger.error(`Partida ${id} da sala ${match.room.code} não foi gravada (tentativa ${attempt + 1})`, describe(error));
        if (wait === null || this.closing.signal.aborted) break;
        await delay(wait, undefined, { signal: this.closing.signal }).catch(() => undefined);
      }
    }
    this.metrics.matchesUnsaved.inc();
    this.logger.error(`Partida ${id} perdida no banco. O registro completo está na auditoria desta sala no log`);
    return [];
  }
}

const describe = (error: unknown): string | undefined => (error instanceof Error ? error.stack : String(error));

async function write(tx: Prisma.TransactionClient, id: string, { room, settings, record, seats }: FinishedMatch): Promise<AccountReward[]> {
  await tx.gameRoom.upsert({ where: { id: room.id }, create: { id: room.id, code: room.code, createdAt: new Date(room.createdAt) }, update: {} });
  await tx.match.create({
    data: {
      id,
      roomId: room.id,
      settings: { ...settings },
      playerCount: seats.length,
      winner: record.victory.winner,
      endReason: record.victory.reason,
      startedAt: new Date(record.startedAt),
      endedAt: new Date(record.endedAt),
      players: {
        create: seats.map(({ id: seat, name, profileId, abandoned }) => {
          const faction = factionIn(record, seat);
          const joined = missionsJoined(record, seat);
          return {
            seat,
            name,
            faction,
            abandoned,
            won: faction === record.victory.winner,
            missionsJoined: joined,
            tasksDone: record.tasksDone[seat] ?? 0,
            xpGained: profileId && !abandoned ? matchXp({ faction, winner: record.victory.winner, missionsJoined: joined }) : 0,
            // A conta pode ter sido excluída com a partida em andamento.
            profileId: null,
          };
        }),
      },
      events: { create: record.journal.map(({ atMs, type, payload, visibility }, sequence) => ({ sequence, atMs, type, payload, visibility })) },
    },
  });
  await writeMissions(tx, id, record);
  const rewards: AccountReward[] = [];
  // Sempre na mesma ordem, para duas partidas simultâneas não travarem uma à outra.
  for (const seat of seats.filter(({ profileId }) => profileId).sort((a, b) => a.profileId!.localeCompare(b.profileId!))) {
    const reward = await rewardSeat(tx, id, record, seat);
    if (reward) rewards.push(reward);
  }
  return rewards;
}

async function writeMissions(tx: Prisma.TransactionClient, matchId: string, { missions }: FinishedMatch['record']): Promise<void> {
  for (const { number, operation, teamSize, sabotagesToFail, ballots, result, actions } of missions) {
    const mission = await tx.mission.create({
      data: {
        matchId,
        number,
        operation,
        teamSize,
        sabotagesToFail,
        ...(result && {
          result: {
            create: { success: result.success, sabotageCount: result.sabotages, methods: [...result.methods], tasksDone: result.tasks.done, tasksTotal: result.tasks.total },
          },
        }),
      },
    });
    await tx.missionAction.createMany({ data: actions.map(({ playerId, action, method }) => ({ missionId: mission.id, matchId, seat: playerId, action, method })) });
    const saved = await tx.ballot.createManyAndReturn({
      data: ballots.map(({ leaderId, team, approved }, index) => ({ missionId: mission.id, attempt: index + 1, leaderSeat: leaderId, team: [...team], approved })),
    });
    await tx.vote.createMany({
      data: saved.flatMap(({ id: ballotId, attempt }) => ballots[attempt - 1]!.votes.map(({ playerId, approve }) => ({ ballotId, matchId, seat: playerId, approve }))),
    });
  }
}

/** Liga a vaga à conta e entrega o que a partida rendeu. Quem abandonou fica com o registro e nada mais. */
async function rewardSeat(tx: Prisma.TransactionClient, matchId: string, record: FinishedMatch['record'], { id: seat, profileId, abandoned }: RecordedSeat): Promise<AccountReward | null> {
  // Trava o perfil: outra partida da mesma conta pode estar terminando agora.
  const [locked] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "PlayerProfile" WHERE id = ${profileId}::uuid FOR UPDATE`;
  if (!locked) return null;
  const { xpGained } = await tx.matchPlayer.update({ where: { matchId_seat: { matchId, seat } }, data: { profileId } });
  if (abandoned) return null;

  const profile = await tx.playerProfile.findUniqueOrThrow({ where: { id: locked.id }, include: HOLDER_INCLUDE });
  const known = new Set(profile.achievements.map(({ achievementKey }) => achievementKey));
  const achievements = achievementsFor(factsFor(record, seat), await careerOf(tx, locked.id)).filter((key) => !known.has(key));
  await tx.playerAchievement.createMany({ data: achievements.map((achievementKey) => ({ profileId: locked.id, achievementKey })) });
  const total = xpGained + achievements.reduce((sum, key) => sum + ACHIEVEMENTS[key], 0);
  const updated = await tx.playerProfile.update({ where: { id: locked.id }, data: { xp: { increment: total } }, include: HOLDER_INCLUDE });
  const items = await grantItems(tx, updated);
  return { profileId: locked.id, matchId, xpGained: total, xp: updated.xp, achievements, items, level: levelOf(updated.xp).level, owned: [...ownedBy(updated), ...items] };
}

async function careerOf(tx: Prisma.TransactionClient, profileId: string): Promise<Career> {
  const groups = await tx.matchPlayer.groupBy({ by: ['faction', 'won'], where: { profileId, abandoned: false }, _count: { _all: true }, _sum: { tasksDone: true } });
  const wins = (faction: string): number => groups.find((group) => group.won && group.faction === faction)?._count._all ?? 0;
  return {
    played: groups.reduce((sum, group) => sum + group._count._all, 0),
    tasksDone: groups.reduce((sum, group) => sum + (group._sum.tasksDone ?? 0), 0),
    wins: { resistance: wins('resistance'), infiltrator: wins('infiltrator') },
  };
}
