import { describe, expect, it } from 'vitest';
import { Buckets } from './buckets.js';

const LIMIT = { burst: 3, perSecond: 1 };

describe('Buckets', () => {
  it('deixa passar a rajada, recusa o excesso e se recupera com o tempo', () => {
    const buckets = new Buckets();
    expect([1, 2, 3, 4].map(() => buckets.take('a', LIMIT, 0))).toEqual([true, true, true, false]);
    expect(buckets.take('a', LIMIT, 500)).toBe(false);
    expect(buckets.take('a', LIMIT, 1000)).toBe(true);
  });

  it('cada chave tem o próprio limite', () => {
    const buckets = new Buckets();
    for (let i = 0; i < 4; i++) buckets.take('a', LIMIT, 0);
    expect(buckets.take('b', LIMIT, 0)).toBe(true);
  });

  it('um relógio que anda para trás não devolve nem tira fichas', () => {
    const buckets = new Buckets();
    for (let i = 0; i < 3; i++) buckets.take('a', LIMIT, 10_000);
    expect(buckets.take('a', LIMIT, 0)).toBe(false);
  });

  it('uma enxurrada de chaves novas não apaga o débito de quem já abusou antes de as recuperadas saírem', () => {
    const buckets = new Buckets(3);
    for (const key of ['velha-1', 'velha-2']) buckets.take(key, LIMIT, 0);
    for (let i = 0; i < 4; i++) buckets.take('abuso', LIMIT, 5000);
    buckets.take('nova', LIMIT, 5000);
    expect(buckets.take('abuso', LIMIT, 5000)).toBe(false);
  });
});
