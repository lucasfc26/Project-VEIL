import { MINIGAMES } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { checkAnswer, createPuzzle, poweredCells, pressLights, solvePuzzle, turnPiece, type CircuitPuzzle, type Puzzle } from './index.js';

/** Gerador determinístico: os casos são sempre os mesmos. */
function seeded(seed: number): (max: number) => number {
  let state = seed;
  return (max) => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return Math.floor((state / 2_147_483_648) * max);
  };
}

/** O que está na tela antes de qualquer jogada. */
function untouched(puzzle: Puzzle): number[] {
  switch (puzzle.kind) {
    case 'circuit':
      return puzzle.cells.map(() => 0);
    case 'breakers':
      return puzzle.loads.map(() => 0);
    case 'panel':
      return puzzle.lit.map(() => 0);
    case 'sequence':
      return puzzle.items.map((_, i) => i);
    case 'tuning':
      return [puzzle.start.frequency, puzzle.start.amplitude];
    case 'sync':
      return puzzle.offsets.map(() => 0);
    default:
      return [];
  }
}

describe.each(MINIGAMES)('minigame %s', (kind) => {
  const puzzles = Array.from({ length: 300 }, (_, seed) => createPuzzle(kind, seeded(seed + 1)));

  it('sempre tem solução, e nunca começa resolvido', () => {
    for (const puzzle of puzzles) {
      expect(checkAnswer(puzzle, solvePuzzle(puzzle)), JSON.stringify(puzzle)).toBe(true);
      expect(checkAnswer(puzzle, untouched(puzzle)), JSON.stringify(puzzle)).toBe(false);
    }
  });

  it('recusa resposta com valor a mais, a menos ou fora da faixa', () => {
    for (const puzzle of puzzles.slice(0, 40)) {
      const answer = solvePuzzle(puzzle);
      expect(checkAnswer(puzzle, [...answer, 0])).toBe(false);
      expect(checkAnswer(puzzle, answer.slice(1))).toBe(false);
      expect(checkAnswer(puzzle, answer.map(() => 200))).toBe(false);
    }
  });

  it('varia de uma vez para outra', () => {
    // O painel é o de menor variedade: 120 combinações de duas ou três luzes.
    expect(new Set(puzzles.map((puzzle) => JSON.stringify(puzzle))).size).toBeGreaterThan(80);
  });
});

describe('regras de cada minigame', () => {
  it('no circuito, a energia só passa entre peças que se encostam', () => {
    // Reta deitada, reta em pé, reta deitada: a do meio interrompe.
    const puzzle: CircuitPuzzle = { kind: 'circuit', width: 3, height: 1, entry: 0, exit: 0, cells: [10, 5, 10] };
    expect([...poweredCells(puzzle, [0, 0, 0])]).toEqual([0]);
    expect(checkAnswer(puzzle, [0, 0, 0])).toBe(false);
    expect(checkAnswer(puzzle, [0, 1, 0])).toBe(true);
    expect(checkAnswer(puzzle, [2, 3, 0])).toBe(true);
    expect(turnPiece(3, 1)).toBe(6);
  });

  it('no painel, apertar o centro inverte cinco luzes, e apertar duas vezes não muda nada', () => {
    const puzzle = { kind: 'panel', size: 3, lit: Array<boolean>(9).fill(false) } as const;
    expect(pressLights(puzzle, [0, 0, 0, 0, 1, 0, 0, 0, 0]).filter(Boolean)).toHaveLength(5);
    const once = pressLights(puzzle, [1, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(pressLights({ ...puzzle, lit: once }, [1, 0, 0, 0, 0, 0, 0, 0, 0])).toEqual(puzzle.lit);
  });

  it('na comparação, a ordem das linhas marcadas não importa, mas faltar ou repetir uma sim', () => {
    const puzzle = { kind: 'compare', left: ['A', 'B', 'C'], right: ['X', 'B', 'Y'] } as const;
    expect(checkAnswer(puzzle, [2, 0])).toBe(true);
    expect(checkAnswer(puzzle, [0])).toBe(false);
    expect(checkAnswer(puzzle, [0, 0])).toBe(false);
  });

  it('na busca e na auditoria, só uma resposta serve', () => {
    for (let seed = 1; seed < 60; seed++) {
      const search = createPuzzle('search', seeded(seed));
      const audit = createPuzzle('audit', seeded(seed));
      const accepted = (puzzle: Puzzle, options: number): number => Array.from({ length: options }, (_, i) => checkAnswer(puzzle, [i])).filter(Boolean).length;
      expect(accepted(search, 8)).toBe(1);
      expect(accepted(audit, 5)).toBe(1);
    }
  });
});
