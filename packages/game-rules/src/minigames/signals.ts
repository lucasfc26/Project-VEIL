import { between, range, type Minigame } from './minigame.js';

export const TUNING = { frequency: { min: 1, max: 12 }, amplitude: { min: 1, max: 6 } } as const;

export interface Wave {
  readonly frequency: number;
  readonly amplitude: number;
}

/** Ajustar frequência e amplitude até a onda local coincidir com a recebida. Resposta: frequência e amplitude. */
export interface TuningPuzzle {
  readonly kind: 'tuning';
  readonly target: Wave;
  readonly start: Wave;
}

export const tuning: Minigame<TuningPuzzle> = {
  create(random) {
    const { frequency, amplitude } = TUNING;
    const target = { frequency: between(random, frequency.min, frequency.max), amplitude: between(random, amplitude.min, amplitude.max) };
    /** Qualquer valor do botão, menos o certo. */
    const away = ({ min, max }: { min: number; max: number }, value: number): number => min + ((value - min + 1 + random(max - min)) % (max - min + 1));
    return { kind: 'tuning', target, start: { frequency: away(frequency, target.frequency), amplitude: away(amplitude, target.amplitude) } };
  },
  check: ({ target }, answer) => answer.length === 2 && answer[0] === target.frequency && answer[1] === target.amplitude,
  solve: ({ target }) => [target.frequency, target.amplitude],
};

export const SYNC_STEPS = 12;

/** Canais fora de fase. A resposta é quanto avançar cada um para todos começarem juntos. */
export interface SyncPuzzle {
  readonly kind: 'sync';
  readonly offsets: readonly number[];
}

export const sync: Minigame<SyncPuzzle> = {
  create: (random) => ({ kind: 'sync', offsets: range(3).map(() => between(random, 1, SYNC_STEPS - 1)) }),
  check: ({ offsets }, answer) => answer.length === offsets.length && answer.every((shift, i) => shift < SYNC_STEPS && ((offsets[i] ?? 0) + shift) % SYNC_STEPS === 0),
  solve: ({ offsets }) => offsets.map((offset) => (SYNC_STEPS - offset) % SYNC_STEPS),
};
