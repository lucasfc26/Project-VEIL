import { shuffled } from '../match.js';
import { between, range, sample, type Answer, type Minigame } from './minigame.js';

const equal = (a: Answer, b: Answer): boolean => a.length === b.length && a.every((value, i) => value === b[i]);

/** Cada símbolo vale um dígito na tabela; a mensagem usa o dígito somado ao deslocamento, sem passar de 9. */
export interface CipherPuzzle {
  readonly kind: 'cipher';
  /** Dígito de cada símbolo, pelo índice. */
  readonly key: readonly number[];
  readonly shift: number;
  readonly message: readonly number[];
}

export const cipher: Minigame<CipherPuzzle> = {
  create(random) {
    const key = sample(range(10), 8, random);
    return { kind: 'cipher', key, shift: between(random, 1, 5), message: range(4).map(() => random(key.length)) };
  },
  check: (puzzle, answer) => equal(cipher.solve(puzzle), answer),
  solve: ({ key, shift, message }) => message.map((symbol) => ((key[symbol] ?? 0) + shift) % 10),
};

/** Pacotes fora de ordem. A resposta é a ordem dos índices que deixa os números crescentes. */
export interface SequencePuzzle {
  readonly kind: 'sequence';
  readonly items: readonly number[];
}

export const sequence: Minigame<SequencePuzzle> = {
  create(random) {
    for (;;) {
      const items = shuffled(sample(range(90).map((i) => i + 10), 6, random), random);
      if (!equal(sequence.solve({ kind: 'sequence', items }), range(items.length))) return { kind: 'sequence', items };
    }
  },
  check: (puzzle, answer) => equal(sequence.solve(puzzle), answer),
  solve: ({ items }) => range(items.length).sort((a, b) => (items[a] ?? 0) - (items[b] ?? 0)),
};

/** Ordem de desligamento, mostrada uma luz por vez, que o jogador precisa repetir. */
export interface ShutdownPuzzle {
  readonly kind: 'shutdown';
  readonly buttons: number;
  readonly order: readonly number[];
}

export const shutdown: Minigame<ShutdownPuzzle> = {
  create(random) {
    const buttons = 6;
    const order: number[] = [random(buttons)];
    // Nunca o mesmo botão duas vezes seguidas: piscaria como uma luz só.
    while (order.length < 5) order.push((order.at(-1)! + 1 + random(buttons - 1)) % buttons);
    return { kind: 'shutdown', buttons, order };
  },
  check: ({ order }, answer) => equal(order, answer),
  solve: ({ order }) => order,
};
