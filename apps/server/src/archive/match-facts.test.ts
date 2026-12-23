import { describe, expect, it } from 'vitest';
import { ballot, finishedRecord, mission } from '../../test/record.fixture.js';
import { factsFor, missionsJoined } from './match-facts.js';

describe('partida vista por um jogador', () => {
  // Infiltrados: 4 e 5.
  const record = finishedRecord({
    missions: [
      mission(1, [ballot([1, 4], { 1: false, 2: true }, false), ballot([1, 2], { 1: true, 2: true }, true)], { success: true }),
      mission(2, [ballot([2, 3, 5], { 1: false, 2: null }, true)], { success: false }),
    ],
  });

  it('conta só as missões em que a equipe foi a campo com ele', () => {
    expect([1, 2, 3, 4, 5].map((player) => missionsJoined(record, player))).toEqual([1, 2, 1, 0, 1]);
  });

  it('separa o placar e os votos contra equipes com infiltrado', () => {
    expect(factsFor(record, 1)).toMatchObject({ faction: 'resistance', successes: 1, failures: 1, suspectTeams: 2, suspectTeamsRejected: 2 });
    // Abster-se não é rejeitar.
    expect(factsFor(record, 2)).toMatchObject({ suspectTeams: 2, suspectTeamsRejected: 0 });
    expect(factsFor(record, 5)).toMatchObject({ faction: 'infiltrator', missionsJoined: 1 });
  });
});
