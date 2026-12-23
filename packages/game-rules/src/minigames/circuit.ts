import type { RandomInt } from '../match.js';
import { range, sample, type Answer, type Minigame } from './minigame.js';

/** Lados de uma peça, em bits, no sentido horário. */
export const SIDES = { north: 1, east: 2, south: 4, west: 8 } as const;
const STRAIGHT = 5;
const ELBOW = 3;
const TEE = 7;

const STEPS = [
  { side: SIDES.north, opposite: SIDES.south, dx: 0, dy: -1 },
  { side: SIDES.east, opposite: SIDES.west, dx: 1, dy: 0 },
  { side: SIDES.south, opposite: SIDES.north, dx: 0, dy: 1 },
  { side: SIDES.west, opposite: SIDES.east, dx: -1, dy: 0 },
] as const;

/** Peças giratórias. A energia entra pela esquerda na linha `entry` e precisa sair pela direita na linha `exit`. */
export interface CircuitPuzzle {
  readonly kind: 'circuit';
  readonly width: number;
  readonly height: number;
  readonly entry: number;
  readonly exit: number;
  /** Lados ligados por cada peça, linha a linha, antes de girar. */
  readonly cells: readonly number[];
}

/** Gira uma peça `turns` quartos de volta no sentido horário. */
export function turnPiece(sides: number, turns: number): number {
  let turned = sides;
  for (let i = 0; i < turns % 4; i++) turned = ((turned << 1) | (turned >> 3)) & 15;
  return turned;
}

function neighbor({ width, height }: CircuitPuzzle, cell: number, { dx, dy }: (typeof STEPS)[number]): number | null {
  const x = (cell % width) + dx;
  const y = Math.floor(cell / width) + dy;
  return x < 0 || y < 0 || x >= width || y >= height ? null : y * width + x;
}

/** Peças com energia, dada a rotação de cada uma. */
export function poweredCells(puzzle: CircuitPuzzle, turns: Answer): ReadonlySet<number> {
  const sides = puzzle.cells.map((cell, i) => turnPiece(cell, turns[i] ?? 0));
  const start = puzzle.entry * puzzle.width;
  const powered = new Set<number>();
  if (!((sides[start] ?? 0) & SIDES.west)) return powered;
  powered.add(start);
  for (const cell of powered) {
    for (const step of STEPS) {
      const next = neighbor(puzzle, cell, step);
      if (next !== null && (sides[cell] ?? 0) & step.side && (sides[next] ?? 0) & step.opposite) powered.add(next);
    }
  }
  return powered;
}

function check(puzzle: CircuitPuzzle, answer: Answer): boolean {
  if (answer.length !== puzzle.cells.length || !answer.every((turns) => turns >= 0 && turns < 4)) return false;
  const last = puzzle.exit * puzzle.width + puzzle.width - 1;
  return poweredCells(puzzle, answer).has(last) && (turnPiece(puzzle.cells[last] ?? 0, answer[last] ?? 0) & SIDES.east) !== 0;
}

/** Caminho sorteado, sem cruzar a si mesmo, da entrada à saída. */
function drawPath(frame: CircuitPuzzle, random: RandomInt): number[] {
  const goal = frame.exit * frame.width + frame.width - 1;
  const visit = (path: number[]): number[] | null => {
    const cell = path.at(-1)!;
    if (cell === goal) return path;
    for (const step of sample(STEPS, STEPS.length, random)) {
      const next = neighbor(frame, cell, step);
      if (next === null || path.includes(next)) continue;
      const found = visit([...path, next]);
      if (found) return found;
    }
    return null;
  };
  return visit([frame.entry * frame.width])!;
}

export const circuit: Minigame<CircuitPuzzle> = {
  create(random) {
    const [width, height] = [4, 3];
    const frame: CircuitPuzzle = { kind: 'circuit', width, height, entry: random(height), exit: random(height), cells: [] };
    const path = drawPath(frame, random);
    const cells = range(width * height).map((cell) => {
      const at = path.indexOf(cell);
      if (at < 0) return [STRAIGHT, ELBOW, TEE][random(3)]!;
      const sideTo = (other: number | undefined, edge: number): number => STEPS.find((step) => neighbor(frame, cell, step) === other)?.side ?? edge;
      return (at === 0 ? SIDES.west : sideTo(path[at - 1], 0)) | (at === path.length - 1 ? SIDES.east : sideTo(path[at + 1], 0));
    });
    const still = cells.map(() => 0);
    for (;;) {
      const puzzle = { ...frame, cells: cells.map((cell) => turnPiece(cell, random(4))) };
      if (!check(puzzle, still)) return puzzle;
    }
  },

  check,

  solve(puzzle) {
    const goal = puzzle.exit * puzzle.width + puzzle.width - 1;
    const turns = puzzle.cells.map(() => 0);
    const visited = new Set<number>();
    const follow = (cell: number, from: number): boolean => {
      visited.add(cell);
      for (let turn = 0; turn < 4; turn++) {
        const sides = turnPiece(puzzle.cells[cell] ?? 0, turn);
        if (!(sides & from)) continue;
        turns[cell] = turn;
        if (cell === goal && sides & SIDES.east) return true;
        for (const step of STEPS) {
          const next = neighbor(puzzle, cell, step);
          if (step.side !== from && sides & step.side && next !== null && !visited.has(next) && follow(next, step.opposite)) return true;
        }
      }
      visited.delete(cell);
      return false;
    };
    if (!follow(puzzle.entry * puzzle.width, SIDES.west)) throw new Error('Circuito sem solução');
    return turns;
  },
};
