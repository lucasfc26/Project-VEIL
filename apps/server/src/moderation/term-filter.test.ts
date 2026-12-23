import { describe, expect, it } from 'vitest';
import { TermFilter } from './term-filter.js';

const filter = new TermFilter();

describe('filtro de termos ofensivos', () => {
  it.each(['Hitler', 'h1tl3r', 'HHiitleer', 'h i t l e r', 'xX_hitler_Xx', 'nazista', 'NÁZISTA', 'v14d0'])('pega "%s"', (text) => expect(filter.isOffensive(text)).toBe(true));

  it.each(['Ana', 'kkkkk boa', 'computador', 'disputa', 'reputação', 'retardatário', 'que merda de missão', 'a equipe é ótima', 'Bichano'])('deixa passar "%s"', (text) => expect(filter.isOffensive(text)).toBe(false));

  it('cobre só o termo e preserva o resto, inclusive acentos e emojis', () => {
    expect(filter.mask('você é nazista, não? 😀')).toBe('você é *******, não? 😀');
    expect(filter.mask('😀 n a z i x')).toBe('😀 n a z i x');
    expect(filter.mask('nada de errado aqui')).toBe('nada de errado aqui');
  });
});
