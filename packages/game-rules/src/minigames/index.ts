import type { MinigameKind } from '@veil/game-config';
import type { RandomInt } from '../match.js';
import { circuit, type CircuitPuzzle } from './circuit.js';
import { cipher, sequence, shutdown, type CipherPuzzle, type SequencePuzzle, type ShutdownPuzzle } from './codes.js';
import type { Answer, Minigame } from './minigame.js';
import { audit, compare, search, type AuditPuzzle, type ComparePuzzle, type SearchPuzzle } from './records.js';
import { sync, tuning, type SyncPuzzle, type TuningPuzzle } from './signals.js';
import { breakers, panel, type BreakersPuzzle, type PanelPuzzle } from './switches.js';

export * from './circuit.js';
export * from './codes.js';
export type { Answer, Minigame } from './minigame.js';
export * from './records.js';
export * from './signals.js';
export * from './switches.js';

/** O que o jogador recebe para resolver. */
export type Puzzle =
  | CircuitPuzzle
  | BreakersPuzzle
  | PanelPuzzle
  | CipherPuzzle
  | SequencePuzzle
  | SearchPuzzle
  | AuditPuzzle
  | ComparePuzzle
  | ShutdownPuzzle
  | TuningPuzzle
  | SyncPuzzle;

const RULES: { readonly [K in MinigameKind]: Minigame<Extract<Puzzle, { kind: K }>> } = {
  circuit,
  breakers,
  panel,
  cipher,
  sequence,
  search,
  audit,
  compare,
  shutdown,
  tuning,
  sync,
};

/** O tipo do minigame acompanha o próprio enigma, então regra e enigma sempre combinam. */
const rulesOf = (kind: MinigameKind): Minigame<Puzzle> => RULES[kind] as unknown as Minigame<Puzzle>;

export const createPuzzle = (kind: MinigameKind, random: RandomInt): Puzzle => rulesOf(kind).create(random);
export const checkAnswer = (puzzle: Puzzle, answer: Answer): boolean => rulesOf(puzzle.kind).check(puzzle, answer);
export const solvePuzzle = (puzzle: Puzzle): Answer => rulesOf(puzzle.kind).solve(puzzle);
