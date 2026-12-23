import type { Puzzle } from '@veil/game-rules';

export interface GameProps<K extends Puzzle['kind']> {
  readonly puzzle: Extract<Puzzle, { kind: K }>;
  /** Uma resposta está sendo conferida, ou acabou de ser recusada. */
  readonly locked: boolean;
  /** Entrega a resposta ao servidor, que é quem confere. */
  readonly submit: (answer: readonly number[]) => void;
}

/** Cópia da lista com um dos valores trocado. */
export const replaceAt = (values: readonly number[], index: number, change: (value: number) => number): number[] =>
  values.map((value, i) => (i === index ? change(value) : value));
