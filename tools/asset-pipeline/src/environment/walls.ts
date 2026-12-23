import type { ColorRamp } from '@veil/game-config';
import { INK, RAMP } from '../palette.js';
import { Raster, seededRandom } from '../raster.js';
import { TILE, type TileCatalog } from './catalog.js';
import { periodicNoise } from './noise.js';

/** Vizinhos que também são topo de parede, em bits. */
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
export const NE = 16;
export const SE = 32;
export const SW = 64;
export const NW = 128;

/** Diagonais só importam quando os dois lados adjacentes também são parede: 47 combinações. */
export function normalizeMask(mask: number): number {
  let out = mask & 15;
  if (mask & N && mask & E) out |= mask & NE;
  if (mask & S && mask & E) out |= mask & SE;
  if (mask & S && mask & W) out |= mask & SW;
  if (mask & N && mask & W) out |= mask & NW;
  return out;
}

/** Tintas da parede: a faixa pintada e o filete que a separa do concreto. */
export interface WallPaint {
  readonly paint: ColorRamp;
  readonly stripe: ColorRamp;
}

export function addWalls(tiles: TileCatalog, colors: WallPaint = { paint: RAMP.petrol, stripe: RAMP.amber }): void {
  const masks = new Set(Array.from({ length: 256 }, (_, mask) => normalizeMask(mask)));
  for (const mask of [...masks].sort((a, b) => a - b)) tiles.add(`cap_${mask}`, cap(mask));

  for (const [style, base] of [['metal', metalFace(colors)], ['block', blockFace()]] as const) {
    for (const [variant, decorate] of Object.entries(FACE_VARIANTS)) {
      const face = new Raster(TILE, TILE * 2).draw(base, 0, 0);
      decorate(face);
      tiles.slice(`face_${style}_${variant}`, face);
    }
  }
}

const RIM = 6;

function cap(mask: number): Raster {
  const c = new Raster(TILE, TILE);
  const random = seededRandom(mask + 1);
  const max = TILE - 1;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const distances = [
        mask & N ? Infinity : y,
        mask & S ? Infinity : max - y,
        mask & W ? Infinity : x,
        mask & E ? Infinity : max - x,
        mask & N && mask & E && !(mask & NE) ? Math.max(max - x, y) : Infinity,
        mask & S && mask & E && !(mask & SE) ? Math.max(max - x, max - y) : Infinity,
        mask & S && mask & W && !(mask & SW) ? Math.max(x, max - y) : Infinity,
        mask & N && mask & W && !(mask & NW) ? Math.max(x, y) : Infinity,
      ];
      const d = Math.min(...distances);
      if (d === 0) c.set(x, y, RAMP.concrete[4]);
      else if (d < RIM - 1) c.set(x, y, d === 1 ? RAMP.concrete[3] : 0x35434e);
      else if (d === RIM - 1) c.set(x, y, 0x1b252e);
      else c.set(x, y, d < RIM + 3 ? 0x070b10 : 0x0a1017);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = RIM + 4 + Math.floor(random() * (TILE - 2 * RIM - 9));
    const y = RIM + 4 + Math.floor(random() * (TILE - 2 * RIM - 9));
    c.hline(x, y, 2 + Math.floor(random() * 3), 0x0f1720).set(x + 1, y + 1, 0x070b10);
  }
  return c;
}

/** Cor no meio do caminho entre duas. */
function mix(a: number, b: number): number {
  const channel = (shift: number): number => (((a >> shift) & 0xff) + ((b >> shift) & 0xff) + 1) >> 1;
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/** Face de parede com 64 px: concreto em cima, pintura petróleo embaixo, rodapé. */
function metalFace({ paint, stripe }: WallPaint): Raster {
  const c = new Raster(TILE, TILE * 2);
  c.rect(0, 0, 32, 36, 0x3a4853);
  c.rect(0, 0, 32, 2, 0x1b252e).hline(0, 2, 32, 0x55636d).rect(0, 3, 32, 3, 0x46545f);
  c.rect(0, 26, 32, 10, 0x34414c);
  c.rect(0, 36, 32, 2, stripe[1]).hline(0, 36, 32, stripe[2]).hline(0, 38, 32, 0x0f1c25);
  c.rect(0, 39, 32, 19, paint[2]).hline(0, 39, 32, paint[3]).rect(0, 51, 32, 7, mix(paint[1], paint[2]));
  c.rect(0, 58, 32, 6, 0x111920).hline(0, 58, 32, 0x2a343d).hline(0, 63, 32, INK);
  c.vline(31, 3, 55, 0x26323c, 0.8).vline(0, 3, 55, 0x4a5863, 0.55);
  for (const y of [9, 22, 43, 54]) {
    c.set(3, y, 0x5d6b75, 0.9);
    c.set(28, y, 0x5d6b75, 0.9);
    c.set(3, y + 1, INK, 0.5);
    c.set(28, y + 1, INK, 0.5);
  }
  return c;
}

function blockFace(): Raster {
  const c = new Raster(TILE, TILE * 2);
  const stain = periodicNoise(77, 64, 8);
  for (let y = 0; y < 64; y++) {
    const row = Math.floor(y / 10);
    for (let x = 0; x < 32; x++) {
      const mortar = y % 10 === 0 || (x + (row % 2) * 8) % 16 === 0;
      const lit = y % 10 === 1;
      let color = mortar ? 0x1e2932 : lit ? 0x43525d : 0x35434e;
      if (!mortar && stain(x, y) > 0.68) color = 0x2d3943;
      if (!mortar && y > 44 && stain(x + 20, y) > 0.55) color = 0x2a3a38;
      c.set(x, y, color);
    }
  }
  c.rect(0, 0, 32, 2, 0x1b252e).hline(0, 2, 32, 0x55636d);
  c.rect(0, 44, 32, 14, 0x101b2a, 0.22);
  c.rect(0, 58, 32, 6, 0x111920).hline(0, 58, 32, 0x2a343d).hline(0, 63, 32, INK);
  return c;
}

const FACE_VARIANTS: Record<string, (c: Raster) => void> = {
  plain: () => {},
  vent: (c) => {
    c.rect(6, 9, 20, 14, INK).rect(7, 10, 18, 12, RAMP.darkSteel[2]);
    for (let y = 11; y < 21; y += 3) c.hline(8, y, 16, INK).hline(8, y + 1, 16, RAMP.steel[3]);
    c.rect(12, 23, 1, 10, 0x1e2932, 0.6).rect(18, 23, 1, 7, 0x1e2932, 0.6);
  },
  pipes: (c) => {
    for (const [y, ramp] of [[10, RAMP.steel], [19, RAMP.petrol]] as const) {
      c.rect(0, y, 32, 6, ramp[2]).hline(0, y, 32, ramp[1]).hline(0, y + 1, 32, ramp[4]).hline(0, y + 2, 32, ramp[3]).hline(0, y + 5, 32, ramp[0]);
      c.rect(0, y + 6, 32, 2, INK, 0.35);
      c.rect(13, y - 1, 5, 8, ramp[1]).vline(13, y - 1, 8, ramp[3]).hline(13, y - 1, 5, ramp[4]);
    }
  },
  conduit: (c) => {
    c.rect(14, 3, 3, 24, RAMP.darkSteel[1]).vline(14, 3, 24, RAMP.steel[2]);
    c.rect(8, 24, 16, 18, INK).rect(9, 25, 14, 16, RAMP.steel[2]).hline(9, 25, 14, RAMP.steel[4]).vline(9, 25, 16, RAMP.steel[3]);
    c.rect(11, 28, 10, 5, RAMP.rubber[1]).rect(12, 29, 2, 2, RAMP.green[3]).rect(15, 29, 2, 2, RAMP.amber[3]).rect(18, 29, 2, 2, RAMP.green[1]);
    c.hline(12, 36, 8, RAMP.steel[1]).hline(12, 38, 8, RAMP.steel[1]);
  },
};
