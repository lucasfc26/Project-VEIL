import { describe, expect, it } from 'vitest';
import { acceptsReady, gameReadySchema, missionActionSchema, roomReadySchema, sealAction, sealVote, teamProposeSchema, voteCastSchema } from './match.js';

describe('comandos da partida', () => {
  const proposal = { step: 3, members: [1, 2], confirm: true };

  it('aceita os formatos previstos', () => {
    expect(roomReadySchema.parse({ ready: true })).toEqual({ ready: true });
    expect(gameReadySchema.parse({ step: 1 })).toEqual({ step: 1 });
    expect(teamProposeSchema.parse(proposal)).toEqual(proposal);
    expect(voteCastSchema.parse(sealVote({ step: 4, approve: false }))).toMatchObject({ step: 4, approve: false });
    expect(missionActionSchema.parse(sealAction({ step: 5, action: 'success' }))).toMatchObject({ step: 5, action: 'success' });
    expect(missionActionSchema.parse(sealAction({ step: 5, action: 'sabotage', method: 2 }))).toMatchObject({ step: 5, action: 'sabotage', method: 2 });
  });

  it('o tamanho da mensagem não conta o voto nem a ação', () => {
    const size = (message: object): number => JSON.stringify(message).length;
    expect(size(sealVote({ step: 7, approve: true }))).toBe(size(sealVote({ step: 240, approve: false })));
    expect(size(sealAction({ step: 240, action: 'success' }))).toBe(size(sealAction({ step: 240, action: 'sabotage', method: 2 })));
  });

  it.each([
    ['equipe maior que a sala', teamProposeSchema, { ...proposal, members: Array.from({ length: 11 }, (_, i) => i + 1) }],
    ['integrante que não é número', teamProposeSchema, { ...proposal, members: ['1', '2'] }],
    ['proposta sem dizer se confirma', teamProposeSchema, { step: 3, members: [1, 2] }],
    ['voto em nome de outro', voteCastSchema, { ...sealVote({ step: 4, approve: true }), playerId: 2 }],
    ['voto que não é sim nem não', voteCastSchema, { ...sealVote({ step: 4, approve: true }), approve: 'talvez' }],
    ['voto sem o passo da partida', voteCastSchema, { approve: true, pad: '' }],
    ['facção declarada pelo cliente', missionActionSchema, { ...sealAction({ step: 5, action: 'sabotage', method: 0 }), faction: 'infiltrator' }],
    ['ação desconhecida', missionActionSchema, { ...sealAction({ step: 5, action: 'success' }), action: 'explode' }],
    ['passo fracionado', gameReadySchema, { step: 1.5 }],
    ['nada', roomReadySchema, undefined],
  ])('recusa %s', (_, schema, payload) => expect(schema.safeParse(payload).success).toBe(false));
});

it('só dispensa o tempo de fases sem decisão pendente', () => {
  expect(acceptsReady({ phase: 'DISCUSSION', votesRevealed: false })).toBe(true);
  expect(acceptsReady({ phase: 'VOTING', votesRevealed: true })).toBe(true);
  expect(acceptsReady({ phase: 'VOTING', votesRevealed: false })).toBe(false);
  expect(acceptsReady({ phase: 'TEAM_SELECTION', votesRevealed: false })).toBe(false);
  expect(acceptsReady({ phase: 'MISSION', votesRevealed: false })).toBe(false);
});
