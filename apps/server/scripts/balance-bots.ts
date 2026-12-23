import { RULES_BY_PLAYER_COUNT, SABOTAGE_METHODS } from '@veil/game-config';
import type { PlayerId } from '@veil/shared';
import { Match } from '../src/match/match.js';
import { STATIONS } from '../test/stations.fixture.js';
import { chooseTeam, chooseVote, SABOTAGE_CHANCE } from './bot-brain.js';

/**
 * Milhares de partidas entre bots, sem rede nem espera: `pnpm --filter @veil/server balance:bots`. Os bots só enxergam o que
 * é público e não conversam, então isto não mede o equilíbrio entre pessoas. Serve para flagrar uma regra quebrada, em que
 * um lado vence sempre.
 */
const MATCHES = 4000;
const randomInt = (max: number): number => Math.floor(Math.random() * max);

function play(count: number): Match {
  const players: PlayerId[] = Array.from({ length: count }, (_, i) => i + 1);
  const match = new Match({ players, random: randomInt, now: 0, isAbsent: () => false, stationsOf: () => STATIONS });
  for (let now = 1; !match.isFinished; now++) {
    const state = match.publicState();
    const { step, phase, leaderId, team } = state;
    if (phase === 'TEAM_SELECTION') match.propose(leaderId, step, chooseTeam(state, match.privateState(leaderId), leaderId, Math.random), true);
    else if (phase === 'VOTING' && !state.votesRevealed) for (const id of players) match.castVote(id, step, chooseVote(state, match.privateState(id), id, Math.random));
    else if (phase === 'MISSION') {
      for (const id of team) {
        const sabotages = match.privateState(id).faction === 'infiltrator' && Math.random() < SABOTAGE_CHANCE;
        match.act(id, step, sabotages ? 'sabotage' : 'success', sabotages ? randomInt(SABOTAGE_METHODS) : 0);
      }
    } else for (const id of players) match.markReady(id, step);
    match.advance(now);
    if (now > 10_000) throw new Error(`A partida travou em ${phase}`);
  }
  return match;
}

console.table(
  Object.entries(RULES_BY_PLAYER_COUNT).map(([key, { infiltrators }]) => {
    const records = Array.from({ length: MATCHES }, () => play(Number(key)).record());
    const share = (test: (record: (typeof records)[number]) => boolean): number => Math.round((records.filter(test).length / MATCHES) * 100);
    return {
      Jogadores: Number(key),
      Infiltrados: infiltrators,
      'Vitória da Resistência %': share(({ victory }) => victory.winner === 'resistance'),
      'Fim por rejeições %': share(({ victory }) => victory.reason === 'rejections'),
      'Chega à 5ª missão %': share(({ missions }) => missions.length === 5),
    };
  }),
);
