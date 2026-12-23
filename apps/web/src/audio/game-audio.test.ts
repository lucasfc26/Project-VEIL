import { DEFAULT_SETTINGS } from '@veil/game-config';
import type { GameView, PublicMatchState } from '@veil/shared';
import { describe, expect, it } from 'vitest';
import { transitionSound } from './game-audio';

const mission = { operation: 'BLACKOUT', teamSize: 2, sabotagesToFail: 1, ballots: [], result: null } as const;

function view(state: Partial<PublicMatchState>, faction: 'resistance' | 'infiltrator' = 'resistance'): GameView {
  return {
    settings: DEFAULT_SETTINGS,
    state: { phase: 'EXPLORATION', missions: [mission], missionIndex: 0, voted: [], outcome: null, ...state } as PublicMatchState,
    self: { faction, allies: [], vote: null, action: null, mission: null },
    pad: '',
  };
}

describe('som das transições', () => {
  it('distingue equipe aprovada de rejeitada', () => {
    const voting = view({ phase: 'VOTING' });
    expect(transitionSound(voting, view({ phase: 'MISSION' }))).toBe('approved');
    expect(transitionSound(voting, view({ phase: 'TEAM_SELECTION' }))).toBe('rejected');
  });

  it('toca um voto quando mais alguém vota, e nada quando a fase não muda', () => {
    expect(transitionSound(view({ phase: 'VOTING' }), view({ phase: 'VOTING', voted: [3] }))).toBe('vote');
    expect(transitionSound(view({}), view({}))).toBeNull();
  });

  it('o fim da partida soa conforme o lado de quem ouve', () => {
    const outcome = { winner: 'infiltrator', reason: 'missions', infiltrators: [2] } as const;
    const end = { phase: 'FINISHED', outcome } as const;
    expect(transitionSound(view({ phase: 'RESULTS' }), view(end, 'infiltrator'))).toBe('victory');
    expect(transitionSound(view({ phase: 'RESULTS' }), view(end, 'resistance'))).toBe('defeat');
  });

  it('durante a missão, as ações da equipe não fazem som nenhum', () => {
    expect(transitionSound(view({ phase: 'MISSION', acted: 0 }), view({ phase: 'MISSION', acted: 1 }))).toBeNull();
  });
});
