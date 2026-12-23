import type { Faction } from '@veil/game-config';
import type { RandomInt } from '@veil/game-rules';
import type { PlayerId } from '@veil/shared';
import { describe, expect, it } from 'vitest';
import { Match } from './match.js';
import { RoomGame } from './room-game.js';
import { STATIONS } from '../../test/stations.fixture.js';

const PLAYERS: PlayerId[] = [1, 2, 3, 4, 5, 6, 7];

function seeded(seed: number): RandomInt {
  let state = seed;
  return (max) => (state = (state * 48271) % 2147483647) % max;
}

function dealt(seed: number): { match: Match; factions: Faction[]; order: string } {
  const match = new Match({ players: PLAYERS, random: seeded(seed), now: 0, isAbsent: () => false, stationsOf: () => STATIONS });
  return { match, factions: PLAYERS.map((id) => match.privateState(id).faction), order: match.publicState().order.join() };
}

/**
 * Joga até o resultado da missão com escolhas públicas fixas. `sabotagedBy` só muda *quem* sabota.
 * Devolve tudo o que o observador recebeu no caminho.
 */
function observe(match: Match, observer: PlayerId, team: PlayerId[], sabotagedBy: PlayerId): string {
  const seen: string[] = [];
  let now = 0;
  const look = (): void => void seen.push(JSON.stringify([match.publicState(), match.privateState(observer)]));
  const step = (): number => match.publicState().step;
  const tick = (): void => {
    match.advance(++now);
    look();
  };
  const ready = (): void => {
    PLAYERS.forEach((id) => match.markReady(id, step()));
    tick();
  };
  look();
  ready();
  ready();
  expect(match.propose(match.publicState().leaderId, step(), team, true)).toBeNull();
  tick();
  ready();
  for (const id of PLAYERS) {
    expect(match.castVote(id, step(), id % 3 !== 0)).toBeNull();
    look();
  }
  tick();
  ready();
  for (const id of team) {
    expect(match.act(id, step(), id === sabotagedBy ? 'sabotage' : 'success', 1)).toBeNull();
    look();
  }
  tick();
  expect(match.publicState().missions[0]?.result).toMatchObject({ success: false, sabotages: 1 });
  return seen.join('\n');
}

describe('segredo da mesa', () => {
  /**
   * Duas mesas idênticas em tudo o que é público, com infiltrados e sabotador diferentes. Se um
   * membro da Resistência conseguisse distinguir as duas, algum segredo teria vazado.
   */
  it('para a Resistência, mesas com infiltrados diferentes são indistinguíveis', () => {
    const byOrder = new Map<string, ReturnType<typeof dealt>[]>();
    for (let seed = 1; seed <= 60_000; seed++) {
      const deal = dealt(seed);
      byOrder.set(deal.order, [...(byOrder.get(deal.order) ?? []), deal]);
    }
    let compared = 0;
    for (const [a, b] of byOrder.values()) {
      if (compared >= 200) break;
      if (!a || !b) continue;
      const role = (deal: typeof a, faction: Faction): PlayerId[] => PLAYERS.filter((id) => deal.factions[id - 1] === faction);
      const observer = role(a, 'resistance').find((id) => role(b, 'resistance').includes(id));
      const mineA = role(a, 'infiltrator').find((id) => id !== observer && !role(b, 'infiltrator').includes(id));
      const mineB = role(b, 'infiltrator').find((id) => id !== observer && !role(a, 'infiltrator').includes(id));
      if (!observer || !mineA || !mineB) continue;
      expect(observe(a.match, observer, [mineA, mineB], mineA)).toBe(observe(b.match, observer, [mineA, mineB], mineB));
      compared++;
    }
    expect(compared).toBeGreaterThanOrEqual(100);
  });

  it('até a revelação, ninguém distingue votos diferentes dos demais', () => {
    const watch = (approvals: ReadonlySet<PlayerId>): string[] => {
      const { match } = dealt(3);
      let now = 0;
      const everyoneReady = (): void => {
        PLAYERS.forEach((id) => match.markReady(id, match.publicState().step));
        match.advance(++now);
      };
      everyoneReady();
      everyoneReady();
      match.propose(match.publicState().leaderId, match.publicState().step, [1, 2], true);
      everyoneReady();
      const seen: string[] = [];
      for (const id of PLAYERS) {
        expect(match.castVote(id, match.publicState().step, approvals.has(id))).toBeNull();
        seen.push(JSON.stringify([match.publicState(), match.privateState(7)]));
      }
      match.advance(++now);
      expect(match.publicState().votesRevealed).toBe(true);
      return seen;
    };
    expect(watch(new Set([1, 2, 7]))).toEqual(watch(new Set([3, 4, 5, 6, 7])));
  });

  it('só infiltrados conhecem os outros infiltrados', () => {
    const { match, factions } = dealt(3);
    const infiltrators = PLAYERS.filter((id) => factions[id - 1] === 'infiltrator');
    for (const id of PLAYERS) {
      const { faction, allies } = match.privateState(id);
      expect([...allies].sort()).toEqual(faction === 'infiltrator' ? infiltrators.filter((other) => other !== id) : []);
    }
  });

  it('o tamanho do que cada um recebe não conta a facção', () => {
    const seats = { ids: () => PLAYERS, isConnected: () => true, isAbsent: () => false };
    const game = new RoomGame(seats, () => STATIONS);
    for (const id of PLAYERS.slice(1)) game.setReady(id, true);
    expect(game.start(1, 0)).toBeNull();
    const factions = new Set(PLAYERS.map((id) => game.factionOf(id)));
    expect(factions.size).toBe(2);
    expect(new Set(PLAYERS.map((id) => JSON.stringify(game.viewFor(id)).length)).size).toBe(1);
  });

  it('o registro de auditoria não pode ser lido antes do fim', () => {
    const { match } = dealt(3);
    expect(() => match.record()).toThrow();
    expect(match.publicState().outcome).toBeNull();
  });
});
