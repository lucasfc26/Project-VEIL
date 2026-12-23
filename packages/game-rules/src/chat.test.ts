import { MATCH_PHASES } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { chatAudience, openChannels, type Listener } from './chat.js';

describe('canais abertos', () => {
  it('a mesa conversa junta só na espera e nas reuniões', () => {
    const global = MATCH_PHASES.filter((phase) => openChannels(phase, 'resistance').includes('global'));
    expect(global).toEqual(['WAITING', 'TEAM_SELECTION', 'DISCUSSION', 'VOTING', 'RESULTS', 'FINISHED']);
  });

  it('proximidade vale sempre', () => {
    for (const phase of MATCH_PHASES) expect(openChannels(phase, null)).toContain('proximity');
  });

  it('o canal secreto é só dos infiltrados, enquanto a partida dura', () => {
    for (const phase of MATCH_PHASES) {
      expect(openChannels(phase, 'resistance')).not.toContain('secret');
      expect(openChannels(phase, null)).not.toContain('secret');
      expect(openChannels(phase, 'infiltrator').includes('secret')).toBe(phase !== 'FINISHED');
    }
  });
});

describe('quem ouve', () => {
  const author: Listener<number> = { id: 1, mapId: 'base', x: 100, y: 100, faction: 'infiltrator' };
  const everyone: Listener<number>[] = [
    author,
    { id: 2, mapId: 'base', x: 200, y: 100, faction: 'resistance' },
    { id: 3, mapId: 'base', x: 201, y: 100, faction: 'infiltrator' },
    { id: 4, mapId: 'base', x: 900, y: 900, faction: 'infiltrator' },
    { id: 5, mapId: 'operação', x: 100, y: 100, faction: 'resistance' },
  ];

  it('global alcança todos', () => expect(chatAudience('global', author, everyone, 0)).toEqual([1, 2, 3, 4, 5]));
  it('proximidade respeita o alcance, com o limite incluído', () => expect(chatAudience('proximity', author, everyone, 100)).toEqual([1, 2]));
  it('proximidade não atravessa de um mapa a outro', () => expect(chatAudience('proximity', author, everyone, 5000)).not.toContain(5));
  it('secreto alcança só infiltrados, a qualquer distância', () => expect(chatAudience('secret', author, everyone, 100)).toEqual([1, 3, 4]));
});
