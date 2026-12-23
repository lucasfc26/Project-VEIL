import { describe, expect, it } from 'vitest';
import {
  assignFactions,
  completeTeam,
  infiltratorCount,
  infiltratorRange,
  isValidInfiltratorCount,
  isActionAllowed,
  isValidTeam,
  nextLeader,
  planMissions,
  resolveMission,
  tallyVotes,
  victoryOf,
  type RandomInt,
} from './match.js';

function seeded(seed: number): RandomInt {
  let state = seed;
  return (max) => (state = (state * 48271) % 2147483647) % max;
}
const seats = (count: number): number[] => Array.from({ length: count }, (_, i) => i + 1);

// Transcrição da seção 5 do documento de concepção, independente das constantes do código.
const TABLE = [
  { players: 5, infiltrators: 2, sizes: [2, 3, 2, 3, 3], fourth: 1 },
  { players: 6, infiltrators: 2, sizes: [2, 3, 4, 3, 4], fourth: 1 },
  { players: 7, infiltrators: 3, sizes: [2, 3, 3, 4, 4], fourth: 2 },
  { players: 8, infiltrators: 3, sizes: [3, 4, 4, 5, 5], fourth: 2 },
  { players: 9, infiltrators: 3, sizes: [3, 4, 4, 5, 5], fourth: 2 },
  { players: 10, infiltrators: 4, sizes: [3, 4, 4, 5, 5], fourth: 2 },
];

describe.each(TABLE)('mesa de $players jogadores', ({ players, infiltrators, sizes, fourth }) => {
  it('segue a tabela de infiltrados e de equipes', () => {
    const plan = planMissions(players);
    expect(infiltratorCount(players)).toBe(infiltrators);
    expect(plan.map((mission) => mission.teamSize)).toEqual(sizes);
    expect(plan.map((mission) => mission.sabotagesToFail)).toEqual([1, 1, 1, fourth, 1]);
  });

  it('distribui sempre a quantidade certa de identidades', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const factions = [...assignFactions(seats(players), seeded(seed)).values()];
      expect(factions).toHaveLength(players);
      expect(factions.filter((faction) => faction === 'infiltrator')).toHaveLength(infiltrators);
    }
  });
});

it.each([0, 4, 11])('recusa mesa de %i jogadores', (count) => expect(() => planMissions(count)).toThrow(RangeError));

it('toda posição da mesa tem a mesma chance de ser infiltrada', () => {
  const random = seeded(99);
  const hits = new Map(seats(5).map((seat) => [seat, 0]));
  const rounds = 20_000;
  for (let i = 0; i < rounds; i++) {
    for (const [seat, faction] of assignFactions(seats(5), random)) if (faction === 'infiltrator') hits.set(seat, hits.get(seat)! + 1);
  }
  for (const count of hits.values()) expect(count / rounds).toBeCloseTo(2 / 5, 1);
});

describe('equipe', () => {
  const players = seats(5);
  it('aceita parcial só enquanto não é final', () => {
    expect(isValidTeam([1], players, 2, false)).toBe(true);
    expect(isValidTeam([1], players, 2, true)).toBe(false);
    expect(isValidTeam([1, 4], players, 2, true)).toBe(true);
  });
  it.each([[[1, 1]], [[1, 9]], [[1, 2, 3]]])('recusa %j', (team) => expect(isValidTeam(team, players, 2, false)).toBe(false));
  it('completa por sorteio, mantendo quem o líder já escolheu', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const team = completeTeam([4], players, 3, seeded(seed));
      expect(team[0]).toBe(4);
      expect(isValidTeam(team, players, 3, true)).toBe(true);
    }
  });
});

describe('liderança', () => {
  it('passa ao próximo e dá a volta na mesa', () => {
    expect(nextLeader([3, 1, 2], 3, () => true)).toBe(1);
    expect(nextLeader([3, 1, 2], 2, () => true)).toBe(3);
  });
  it('pula quem não é elegível', () => {
    expect(nextLeader([1, 2, 3], 1, (player) => player !== 2)).toBe(3);
    expect(nextLeader([1, 2, 3], 1, (player) => player === 1)).toBe(1);
    expect(nextLeader([1, 2, 3], 1, () => false)).toBe(1);
  });
});

describe('votação', () => {
  it.each([
    ['maioria aprova', [true, true, true, false, false], true],
    ['minoria rejeita', [true, true, false, false, false], false],
    ['empate rejeita', [true, true, true, false, false, false], false],
    ['abstenção não conta como voto válido', [true, true, false, null, null], true],
    ['empate com abstenção rejeita', [true, false, null, null, null], false],
    ['ninguém votou', [null, null, null, null, null], false],
  ])('%s', (_, votes, approved) => expect(tallyVotes(votes).approved).toBe(approved));
});

describe('missão', () => {
  it('uma sabotagem basta quando só uma é exigida', () => {
    expect(resolveMission(['success', 'success'], 1)).toEqual({ sabotages: 0, success: true });
    expect(resolveMission(['success', 'sabotage'], 1)).toEqual({ sabotages: 1, success: false });
  });
  it('com dupla sabotagem, uma sozinha não derruba a missão', () => {
    expect(resolveMission(['success', 'sabotage', 'success', 'success'], 2)).toEqual({ sabotages: 1, success: true });
    expect(resolveMission(['sabotage', 'sabotage', 'success', 'success'], 2)).toEqual({ sabotages: 2, success: false });
  });
  it('quem não age conta como sucesso', () => expect(resolveMission([null, 'success'], 1).success).toBe(true));
  it('só infiltrados podem sabotar', () => {
    expect(isActionAllowed('resistance', 'sabotage')).toBe(false);
    expect(isActionAllowed('resistance', 'success')).toBe(true);
    expect(isActionAllowed('infiltrator', 'sabotage')).toBe(true);
    expect(isActionAllowed('infiltrator', 'success')).toBe(true);
  });
});

describe('vitória', () => {
  it.each([
    [{ successes: 3, failures: 2, rejections: 0 }, { winner: 'resistance', reason: 'missions' }],
    [{ successes: 2, failures: 3, rejections: 0 }, { winner: 'infiltrator', reason: 'missions' }],
    [{ successes: 2, failures: 0, rejections: 5 }, { winner: 'infiltrator', reason: 'rejections' }],
    [{ successes: 2, failures: 2, rejections: 4 }, null],
  ])('%j', (score, expected) => expect(victoryOf(score)).toEqual(expected));
});

describe('quantidade configurável de infiltrados', () => {
  it.each([5, 6, 7, 8, 9, 10])('com %i jogadores aceita a oficial e mantém os infiltrados em minoria', (players) => {
    expect(isValidInfiltratorCount(infiltratorCount(players), players)).toBe(true);
    const { min, max } = infiltratorRange(players);
    expect(max).toBeLessThan(players / 2);
    expect(isValidInfiltratorCount(min - 1, players)).toBe(false);
    expect(isValidInfiltratorCount(max + 1, players)).toBe(false);
    expect(isValidInfiltratorCount(1.5, players)).toBe(false);
  });

  it('nunca deixa uma missão impossível de fracassar', () => {
    for (const players of [5, 6, 7, 8, 9, 10]) {
      const hardest = Math.max(...planMissions(players).map((mission) => mission.sabotagesToFail));
      expect(infiltratorRange(players).min).toBeGreaterThanOrEqual(hardest);
    }
  });

  it('sorteia a quantidade pedida', () => {
    const factions = assignFactions([1, 2, 3, 4, 5, 6, 7], (max) => max - 1, 2);
    expect([...factions.values()].filter((faction) => faction === 'infiltrator')).toHaveLength(2);
  });
});
