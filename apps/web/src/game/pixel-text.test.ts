import { describe, expect, it } from 'vitest';
import { wrap } from './pixel-text';

const letters = (text: string): number => text.length;

describe('quebra de linha dos balões', () => {
  it('quebra por palavras', () => {
    expect(wrap('confio em você e no resto', 10, 4, letters)).toEqual(['confio em', 'você e no', 'resto']);
  });

  it('parte palavras maiores que a linha', () => {
    expect(wrap('abcdefghijkl', 5, 4, letters)).toEqual(['abcde', 'fghij', 'kl']);
  });

  it('corta com reticências quando passa do limite de linhas', () => {
    const lines = wrap('um dois tres quatro cinco seis sete', 6, 2, letters);
    expect(lines).toHaveLength(2);
    expect(lines[1]!.endsWith('…')).toBe(true);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(6);
  });
});
