import { Raster } from './raster.js';

/** Mancha de luz em anéis com pontilhado na transição: mantém a leitura de pixel art. */
export function lightTexture(): Raster {
  const size = 128;
  const c = new Raster(size, size);
  const bands = 9;
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      if (distance >= 1) continue;
      const level = (1 - distance) ** 1.4 * bands;
      const threshold = ((bayer[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / 16;
      const alpha = (Math.floor(level) + (level % 1 > threshold ? 1 : 0)) / bands;
      if (alpha > 0) c.set(x, y, 0xffffff, Math.min(1, alpha));
    }
  }
  return c;
}

export function characterShadow(): Raster {
  return new Raster(22, 10).ellipse(11, 5, 10, 4, 0x05080c, 0.3).ellipse(11, 5, 8, 3, 0x05080c, 0.35);
}
