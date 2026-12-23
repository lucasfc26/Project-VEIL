/** Vocabulário e parâmetros da partida. As regras que os usam ficam em `@veil/game-rules`. */

export const MATCH_PHASES = [
  'WAITING',
  'PREPARATION',
  'EXPLORATION',
  'TEAM_SELECTION',
  'DISCUSSION',
  'VOTING',
  'MISSION',
  'RESULTS',
  'FINISHED',
] as const;
export type MatchPhase = (typeof MATCH_PHASES)[number];

export type Faction = 'resistance' | 'infiltrator';
export const MISSION_ACTIONS = ['success', 'sabotage'] as const;
export type MissionAction = (typeof MISSION_ACTIONS)[number];

/** Uma operação por missão, nesta ordem. */
export const OPERATIONS = ['BLACKOUT', 'GHOST_NETWORK', 'ECLIPSE', 'IRON_VEIL', 'LAST_SIGNAL'] as const;
export type Operation = (typeof OPERATIONS)[number];

export const MATCH = {
  missions: OPERATIONS.length,
  missionsToWin: 3,
  maxRejections: 5,
  /** A partir deste número de jogadores, a quarta missão exige duas sabotagens para fracassar. */
  doubleSabotageFrom: 7,
  doubleSabotageMission: 4,
} as const;

interface PlayerCountRules {
  readonly infiltrators: number;
  readonly teamSizes: readonly [number, number, number, number, number];
}

export const RULES_BY_PLAYER_COUNT: Readonly<Record<number, PlayerCountRules>> = {
  5: { infiltrators: 2, teamSizes: [2, 3, 2, 3, 3] },
  6: { infiltrators: 2, teamSizes: [2, 3, 4, 3, 4] },
  7: { infiltrators: 3, teamSizes: [2, 3, 3, 4, 4] },
  8: { infiltrators: 3, teamSizes: [3, 4, 4, 5, 5] },
  9: { infiltrators: 3, teamSizes: [3, 4, 4, 5, 5] },
  10: { infiltrators: 4, teamSizes: [3, 4, 4, 5, 5] },
};

/**
 * Tempo máximo de cada fase, em milissegundos. Toda fase termina antes se ninguém mais tem o que
 * fazer nela. `VOTE_REVEAL` é o trecho final de VOTING, em que os votos ficam à mostra.
 */
export const PHASE_MS = {
  PREPARATION: 20_000,
  EXPLORATION: 60_000,
  TEAM_SELECTION: 60_000,
  DISCUSSION: 120_000,
  VOTING: 30_000,
  VOTE_REVEAL: 10_000,
  MISSION: 150_000,
  RESULTS: 20_000,
  FINISHED: 120_000,
} as const;
