import { expect, it } from 'vitest';
import { computeViewport } from './viewport';

it.each([
  ['Full HD', 1920, 1080, 1],
  ['Full HD com barra do navegador', 1920, 945, 1],
  ['Windows a 125%', 1536, 730, 1.25],
  ['Windows a 150%', 1280, 633, 1.5],
  ['notebook 1366', 1366, 657, 1],
  ['4K a 150%', 2560, 1440, 1.5],
  ['janela pequena', 640, 400, 1],
])('%s: escala física inteira e campo de visão dentro da faixa', (_, width, height, ratio) => {
  const view = computeViewport(width, height, ratio);
  expect(view.cssZoom * ratio).toBeCloseTo(Math.round(view.cssZoom * ratio), 9);
  expect(view.width).toBeLessThanOrEqual(760);
  expect(view.height).toBeLessThanOrEqual(428);
  expect(view.width * view.cssZoom).toBeLessThanOrEqual(width + 1);
  expect(view.height * view.cssZoom).toBeLessThanOrEqual(height + 1);
  expect(view.width % 2 + (view.height % 2)).toBe(0);
});
