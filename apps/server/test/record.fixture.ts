import type { PlayerId, PublicBallot } from '@veil/shared';
import type { MatchRecord, MissionRecord } from '../src/match/match-record.js';

/** Partida encerrada de cinco jogadores, com 4 e 5 infiltrados, para testar o que vem depois do fim. */
export function finishedRecord(changes: Partial<MatchRecord> = {}): MatchRecord {
  return {
    startedAt: Date.UTC(2026, 11, 1, 20, 0),
    endedAt: Date.UTC(2026, 11, 1, 20, 25),
    order: [3, 1, 5, 2, 4],
    infiltrators: [5, 4],
    victory: { winner: 'resistance', reason: 'missions' },
    missions: [1, 2, 3].map((number) => mission(number, [ballot([1, 2], {}, true)], { success: true })),
    tasksDone: { 1: 6, 2: 6, 3: 0, 4: 0, 5: 0 },
    journal: [
      { atMs: 0, type: 'phase', payload: { phase: 'PREPARATION' }, visibility: 'public' },
      { atMs: 90_000, type: 'action', payload: { player: 1 }, visibility: 'internal' },
    ],
    ...changes,
  };
}

/** Quem não aparece em `votes` aprovou. */
export function ballot(team: readonly PlayerId[], votes: Readonly<Record<PlayerId, boolean | null>>, approved: boolean): PublicBallot {
  return { leaderId: 1, team, approved, votes: [1, 2, 3, 4, 5].map((playerId) => ({ playerId, approve: playerId in votes ? votes[playerId]! : true })) };
}

export function mission(number: number, ballots: readonly PublicBallot[], { success }: { success: boolean }): MissionRecord {
  const team = ballots.at(-1)?.team ?? [];
  const actions = team.map((playerId, index) => (success || index > 0 ? { playerId, action: 'success' as const, method: null } : { playerId, action: 'sabotage' as const, method: 2 }));
  const sabotages = actions.filter(({ action }) => action === 'sabotage').length;
  return { number, operation: 'BLACKOUT', teamSize: team.length, sabotagesToFail: 1, ballots, actions, result: { success, sabotages, methods: sabotages ? [2] : [], tasks: { done: 1, total: 4 } } };
}
