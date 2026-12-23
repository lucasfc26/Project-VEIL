import type { ColorRamp } from '@veil/game-config';
import { INK, RAMP } from '../palette.js';
import { Raster, seededRandom } from '../raster.js';
import { TILE } from './catalog.js';
import { periodicNoise } from './noise.js';
import type { WallPaint } from './walls.js';

/** Identidade visual do mapa de uma operação, sobre a mesma construção de piso e parede da base. */
export interface Theme extends WallPaint {
  /** Fator de cada canal de cor aplicado ao concreto, às chapas e às paredes. */
  readonly tint: readonly [number, number, number];
  /** Placa luminosa sobre as portas. */
  readonly sign: ColorRamp;
  /** Piso exclusivo do lugar, de 2 × 2 tiles. */
  readonly floor: () => Raster;
}

const SIZE = TILE * 2;

export const FIELD_THEMES: Readonly<Record<string, Theme>> = {
  'power-plant': { tint: [1.12, 1, 0.88], paint: RAMP.amber, stripe: RAMP.rubber, sign: RAMP.amber, floor: treadPlate },
  'data-center': { tint: [0.8, 0.95, 1.2], paint: RAMP.navy, stripe: RAMP.sky, sign: RAMP.sky, floor: raisedFloor },
  'research-lab': { tint: [1.16, 1.22, 1.24], paint: RAMP.sky, stripe: RAMP.steel, sign: RAMP.red, floor: ceramic },
  'military-facility': { tint: [1.06, 1.06, 0.86], paint: RAMP.cloth, stripe: RAMP.red, sign: RAMP.red, floor: armoredFloor },
  'transmission-station': { tint: [1.02, 0.96, 1.08], paint: RAMP.wood, stripe: RAMP.amber, sign: RAMP.green, floor: brick },
};

/** Chapa xadrez antiderrapante da usina. */
function treadPlate(): Raster {
  const c = new Raster(SIZE, SIZE);
  const wear = periodicNoise(51, SIZE, 8);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) c.set(x, y, wear(x, y) > 0.66 ? 0x332f2c : 0x2b2927);
  for (let y = 0; y < SIZE; y += 8) {
    for (let x = 0; x < SIZE; x += 8) {
      const flip = (x + y) % 16 === 0;
      for (let i = 0; i < 4; i++) {
        const [px, py] = flip ? [x + 2 + i, y + 5 - i] : [x + 2 + i, y + 2 + i];
        c.set(px, py, 0x4a4540).set(px, py + 1, 0x1a1817);
      }
    }
  }
  c.hline(0, 0, SIZE, 0x46413b).vline(0, 0, SIZE, 0x3d3833).hline(0, SIZE - 1, SIZE, 0x151312).vline(SIZE - 1, 0, SIZE, 0x1a1817);
  return c;
}

/** Piso elevado do centro de dados: placas perfuradas com luz fria por baixo. */
function raisedFloor(): Raster {
  const c = new Raster(SIZE, SIZE);
  for (const [x, y, vented] of [[0, 0, true], [32, 0, false], [0, 32, false], [32, 32, true]] as const) {
    c.rect(x, y, 32, 32, vented ? 0x1a2738 : 0x1e2c3f).hline(x, y, 32, 0x31455f).vline(x, y, 32, 0x293c54);
    c.hline(x, y + 31, 32, 0x0c1420).vline(x + 31, y, 32, 0x101a28);
    if (vented) for (let py = y + 6; py < y + 27; py += 4) for (let px = x + 6; px < x + 27; px += 4) c.rect(px, py, 2, 2, 0x0a111b).set(px, py + 1, RAMP.sky[1]);
    else c.rect(x + 14, y + 14, 4, 4, 0x15202f).set(x + 14, y + 14, 0x3b5270);
  }
  return c;
}

/** Cerâmica clara do laboratório, gasta nas juntas. */
function ceramic(): Raster {
  const c = new Raster(SIZE, SIZE);
  const random = seededRandom(61);
  for (let y = 0; y < SIZE; y += 16) {
    for (let x = 0; x < SIZE; x += 16) {
      const base = [0x54656e, 0x586a73, 0x506069][Math.floor(random() * 3)] ?? 0x54656e;
      c.rect(x, y, 16, 16, base).hline(x, y, 16, 0x6b7e87).vline(x, y, 16, 0x64767f).hline(x, y + 15, 16, 0x37454d).vline(x + 15, y, 16, 0x3d4c54);
      if (random() < 0.3) c.line(x + 3, y + 11, x + 8, y + 5, 0x6b7e87, 0.6);
    }
  }
  return c;
}

/** Placas blindadas da instalação militar, com rebites e numeração apagada. */
function armoredFloor(): Raster {
  const c = new Raster(SIZE, SIZE);
  const wear = periodicNoise(71, SIZE, 8);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) c.set(x, y, wear(x, y) > 0.7 ? 0x33382f : 0x2c3129);
  for (const [x, y, w, h] of [[0, 0, 40, 32], [40, 0, 24, 64], [0, 32, 40, 32]] as const) {
    c.hline(x, y, w, 0x4a5144).vline(x, y, h, 0x40473b).hline(x, y + h - 1, w, 0x161913).vline(x + w - 1, y, h, 0x1b1f18);
    for (const [rx, ry] of [[4, 4], [w - 6, 4], [4, h - 6], [w - 6, h - 6]] as const) c.set(x + rx, y + ry, 0x6b7362).set(x + rx + 1, y + ry + 1, INK);
  }
  c.rect(12, 12, 2, 8, 0x3d4438).rect(16, 12, 5, 2, 0x3d4438).rect(16, 18, 5, 2, 0x3d4438).rect(24, 12, 2, 8, 0x3d4438);
  return c;
}

/** Tijolo assentado do túnel da estação, úmido em alguns pontos. */
function brick(): Raster {
  const c = new Raster(SIZE, SIZE);
  const damp = periodicNoise(81, SIZE, 16);
  const random = seededRandom(82);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const x = (col * 16 + (row % 2) * 8) % SIZE;
      const y = row * 8;
      const tone = [0x342c33, 0x39303a, 0x302930][Math.floor(random() * 3)] ?? 0x342c33;
      for (let i = 0; i < 16; i++) c.rect((x + i) % SIZE, y, 1, 8, damp((x + i) % SIZE, y) > 0.6 ? 0x2a2a35 : tone);
      for (let i = 0; i < 15; i++) c.set((x + i) % SIZE, y, 0x4a3f49);
      c.vline((x + 15) % SIZE, y, 8, 0x19151a);
    }
    c.hline(0, row * 8 + 7, SIZE, 0x19151a);
  }
  return c;
}
