import { expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
const { signalPosition } = await import('./objectives');

const view = { x: 100, y: 50, width: 640, height: 360 };
const me = { x: 420, y: 230 };

it('mostra o sinal sobre o objetivo que está à vista', () => {
  expect(signalPosition({ x: 700, y: 200 }, view, me)).toEqual({ x: 700, y: 200 });
});

it('põe em volta do personagem o sinal de um objetivo fora de vista, na direção dele', () => {
  const left = signalPosition({ x: -5000, y: me.y }, view, me);
  expect(left.y).toBe(me.y);
  expect(left.x).toBeLessThan(me.x);
  expect(left.x).toBeGreaterThan(view.x);
  const below = signalPosition({ x: me.x, y: 5000 }, view, me);
  expect(below.x).toBe(me.x);
  expect(below.y).toBeGreaterThan(me.y);
  expect(below.y).toBeLessThan(view.y + view.height);
});
