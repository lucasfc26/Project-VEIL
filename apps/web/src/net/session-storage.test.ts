import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { refresh } from './session-storage';

const reload = vi.fn();

beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) });
  vi.stubGlobal('window', { location: { reload } });
  reload.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

it('recarrega uma vez e desiste se a página nova também for recusada', () => {
  const now = 1_000_000;
  expect(refresh.reload(now)).toBe(true);
  expect(refresh.reload(now + 5_000)).toBe(false);
  expect(reload).toHaveBeenCalledTimes(1);
});

it('volta a recarregar em uma atualização posterior', () => {
  const now = 1_000_000;
  refresh.reload(now);
  expect(refresh.reload(now + 61_000)).toBe(true);
  expect(reload).toHaveBeenCalledTimes(2);
});
