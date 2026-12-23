import type { MinigameKind } from '@veil/game-config';
import type { RandomInt } from '../match.js';

/** Resposta de qualquer minigame, em números. O sentido de cada posição depende do tipo. */
export type Answer = readonly number[];

/** Regras de um tipo de minigame. O servidor cria e confere; o cliente só desenha e responde. */
export interface Minigame<P extends { readonly kind: MinigameKind }> {
  create(random: RandomInt): P;
  check(puzzle: P, answer: Answer): boolean;
  /** Uma resposta válida. Usada pelos testes e pelos jogadores simulados. */
  solve(puzzle: P): Answer;
}

export const between = (random: RandomInt, min: number, max: number): number => min + random(max - min + 1);

/** `count` valores diferentes, sorteados de `values`. */
export function sample<T>(values: readonly T[], count: number, random: RandomInt): T[] {
  const pool = [...values];
  return Array.from({ length: Math.min(count, pool.length) }, () => pool.splice(random(pool.length), 1)[0] as T);
}

export const range = (length: number): number[] => Array.from({ length }, (_, i) => i);

/** Lista de `length` chaves ligadas (1) ou desligadas (0). */
export const areSwitches = (answer: Answer, length: number): boolean => answer.length === length && answer.every((value) => value === 0 || value === 1);

/** Primeira combinação de chaves aceita. */
export function searchSwitches(length: number, accepts: (switches: Answer) => boolean): Answer {
  for (let bits = 0; bits < 2 ** length; bits++) {
    const switches = range(length).map((i) => (bits >> i) & 1);
    if (accepts(switches)) return switches;
  }
  throw new Error('Minigame sem solução');
}
