import { areSwitches, between, range, sample, searchSwitches, type Answer, type Minigame } from './minigame.js';

/** Chaves com cargas diferentes: a soma das ligadas precisa dar exatamente a meta. */
export interface BreakersPuzzle {
  readonly kind: 'breakers';
  readonly loads: readonly number[];
  readonly target: number;
}

export const sumLoads = (loads: readonly number[], switches: Answer): number => loads.reduce((sum, load, i) => sum + (switches[i] ? load : 0), 0);

export const breakers: Minigame<BreakersPuzzle> = {
  create(random) {
    const loads = sample(range(18).map((i) => 10 + i * 5), 6, random);
    const target = sample(loads, between(random, 3, 4), random).reduce((sum, load) => sum + load, 0);
    return { kind: 'breakers', loads, target };
  },
  check: ({ loads, target }, answer) => areSwitches(answer, loads.length) && sumLoads(loads, answer) === target,
  solve: ({ loads, target }) => searchSwitches(loads.length, (switches) => sumLoads(loads, switches) === target),
};

/** Painel quadrado: apertar uma luz inverte a própria e as vizinhas. Todas precisam ficar acesas. */
export interface PanelPuzzle {
  readonly kind: 'panel';
  readonly size: number;
  readonly lit: readonly boolean[];
}

/** Luzes acesas depois de apertar as posições marcadas com 1. */
export function pressLights({ size, lit }: PanelPuzzle, presses: Answer): boolean[] {
  const result = [...lit];
  presses.forEach((pressed, cell) => {
    if (!pressed) return;
    const x = cell % size;
    const y = Math.floor(cell / size);
    for (const [nx, ny] of [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      if (nx >= 0 && ny >= 0 && nx < size && ny < size) result[ny * size + nx] = !result[ny * size + nx];
    }
  });
  return result;
}

const isLit = (puzzle: PanelPuzzle, answer: Answer): boolean => areSwitches(answer, puzzle.lit.length) && pressLights(puzzle, answer).every(Boolean);

export const panel: Minigame<PanelPuzzle> = {
  create(random) {
    const size = 3;
    const done: PanelPuzzle = { kind: 'panel', size, lit: range(size * size).map(() => true) };
    const pressed = new Set(sample(range(size * size), between(random, 2, 3), random));
    return { ...done, lit: pressLights(done, range(size * size).map((cell) => (pressed.has(cell) ? 1 : 0))) };
  },
  check: isLit,
  solve: (puzzle) => searchSwitches(puzzle.lit.length, (presses) => isLit(puzzle, presses)),
};
