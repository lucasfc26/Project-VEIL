import type { ColorRamp } from '@veil/game-config';
import { INK, RAMP } from '../palette.js';
import { Raster, seededRandom } from '../raster.js';
import { TILE, type TileCatalog } from './catalog.js';

/** Sombras, decalques de chão e peças acima dos personagens. */
export function addDecor(tiles: TileCatalog, sign: ColorRamp = RAMP.green): void {
  addShadows(tiles);
  addDecals(tiles);
  addPlatform(tiles);
  addOverhead(tiles, sign);
}

const NORTH_BANDS = [0.5, 0.5, 0.5, 0.42, 0.42, 0.34, 0.34, 0.26, 0.26, 0.18, 0.18, 0.1, 0.1];
const WEST_BANDS = [0.4, 0.4, 0.3, 0.3, 0.2, 0.2, 0.1, 0.1];

function addShadows(tiles: TileCatalog): void {
  const shade = (north: boolean, west: boolean) => (c: Raster) => {
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const alpha = Math.max(north ? (NORTH_BANDS[y] ?? 0) : 0, west ? (WEST_BANDS[x] ?? 0) : 0);
        if (alpha > 0) c.set(x, y, 0x05080c, alpha);
      }
    }
  };
  tiles.draw('shadow_n', shade(true, false));
  tiles.draw('shadow_w', shade(false, true));
  tiles.draw('shadow_nw', shade(true, true));
}

function hazard(c: Raster, x: number, y: number, w: number, h: number): void {
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) c.set(x + px, y + py, (px + py) % 12 < 6 ? RAMP.amber[2] : RAMP.rubber[1]);
  }
  c.hline(x, y, w, RAMP.amber[3], 0.35).hline(x, y + h - 1, w, INK, 0.5);
}

function addDecals(tiles: TileCatalog): void {
  tiles.draw('hazard_top', (c) => hazard(c, 0, 0, 32, 6));
  tiles.draw('hazard_bottom', (c) => hazard(c, 0, 26, 32, 6));
  tiles.draw('drain', (c) => {
    c.rect(8, 9, 16, 14, INK).rect(9, 10, 14, 12, RAMP.darkSteel[2]);
    for (let y = 12; y < 21; y += 3) c.rect(11, y, 10, 1, INK).hline(11, y + 1, 10, RAMP.darkSteel[4]);
  });
  for (const [name, seed, color] of [['stain_oil', 3, 0x0b1016], ['stain_water', 9, 0x1a2f3b]] as const) {
    tiles.draw(name, (c) => {
      const random = seededRandom(seed);
      c.ellipse(15, 17, 9, 6, color, 0.55).ellipse(19, 14, 6, 4, color, 0.55);
      for (let i = 0; i < 9; i++) c.rect(Math.floor(4 + random() * 24), Math.floor(5 + random() * 21), 1 + Math.floor(random() * 2), 1, color, 0.6);
      c.hline(11, 14, 5, 0x55636d, 0.35);
    });
  }
  const cable = (c: Raster, points: readonly (readonly [number, number])[], color: number): void => {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1]!;
      const [x1, y1] = points[i]!;
      c.line(x0, y0 + 1, x1, y1 + 1, INK, 0.7).line(x0, y0, x1, y1, color);
    }
  };
  tiles.draw('cable_h', (c) => {
    cable(c, [[0, 14], [9, 15], [20, 13], [31, 14]], RAMP.rubber[4]);
    cable(c, [[0, 18], [12, 17], [22, 19], [31, 18]], RAMP.green[1]);
  });
  tiles.draw('cable_v', (c) => {
    cable(c, [[14, 0], [15, 10], [13, 20], [14, 31]], RAMP.rubber[4]);
    cable(c, [[18, 0], [17, 12], [19, 22], [18, 31]], RAMP.green[1]);
  });
  tiles.draw('papers', (c) => {
    for (const [x, y, w, h] of [[5, 8, 8, 10], [15, 14, 9, 7], [11, 22, 7, 6]] as const) {
      c.rect(x + 1, y + 1, w, h, INK, 0.45).rect(x, y, w, h, RAMP.paper[1]).hline(x, y, w, RAMP.paper[2]);
      for (let line = y + 2; line < y + h - 1; line += 2) c.hline(x + 1, line, w - 3, RAMP.steel[2]);
    }
  });
  tiles.draw('arrow_down', (c) => {
    c.rect(14, 5, 4, 12, RAMP.amber[2], 0.75);
    for (let i = 0; i < 7; i++) c.hline(9 + i, 17 + i, 14 - i * 2, RAMP.amber[2], 0.75);
    c.rect(15, 9, 1, 3, 0x27333d).rect(12, 19, 2, 1, 0x27333d);
  });
}

/** Plataforma elevada em 9 fatias, com filete luminoso, para destacar a mesa central. */
function addPlatform(tiles: TileCatalog): void {
  const c = new Raster(TILE * 3, TILE * 3);
  c.rect(4, 4, 88, 88, 0x22303d);
  for (let i = 4; i < 92; i += 16) c.vline(i, 4, 84, 0x1a2632).hline(4, i, 88, 0x1a2632);
  c.rect(4, 4, 88, 2, 0x4d5d6b).rect(4, 4, 2, 88, 0x3d4c59).rect(90, 4, 2, 88, 0x1a2632);
  c.rect(8, 8, 80, 1, RAMP.green[2]).rect(8, 8, 1, 74, RAMP.green[2]).rect(87, 8, 1, 74, RAMP.green[1]).rect(8, 82, 80, 1, RAMP.green[1]);
  c.rect(4, 86, 88, 1, 0x4d5d6b).rect(4, 87, 88, 5, 0x141d27).rect(4, 92, 88, 2, 0x05080c, 0.4);
  for (let x = 12; x < 90; x += 12) c.rect(x, 89, 5, 1, RAMP.green[2]);
  tiles.slice('platform', c);
}

function addOverhead(tiles: TileCatalog, sign: ColorRamp): void {
  /** Verga de porta com dois tiles de largura: o personagem passa por baixo. */
  const lintel = new Raster(TILE * 2, TILE);
  lintel.rect(0, 6, 64, 18, RAMP.steel[2]).hline(0, 6, 64, RAMP.steel[4]).hline(0, 7, 64, RAMP.steel[3]);
  lintel.rect(0, 20, 64, 4, RAMP.steel[1]).hline(0, 24, 64, INK).rect(0, 25, 64, 3, 0x05080c, 0.4);
  for (const x of [0, 58]) lintel.rect(x, 4, 6, 22, RAMP.steel[1]).vline(x, 4, 22, RAMP.steel[3]).hline(x, 4, 6, RAMP.steel[4]);
  hazard(lintel, 8, 10, 12, 7);
  hazard(lintel, 44, 10, 12, 7);
  lintel.rect(25, 10, 14, 7, INK).rect(26, 11, 12, 5, sign[0]).rect(28, 13, 8, 1, sign[3]).rect(33, 12, 1, 3, sign[3]);
  tiles.slice('lintel', lintel);

  tiles.draw('duct', (c) => {
    c.rect(0, 4, 32, 15, RAMP.steel[2]).hline(0, 3, 32, INK).hline(0, 4, 32, RAMP.steel[4]).hline(0, 5, 32, RAMP.steel[3]);
    c.rect(0, 14, 32, 5, RAMP.steel[1]).hline(0, 19, 32, INK).rect(0, 26, 32, 3, 0x05080c, 0.25);
    c.rect(13, 3, 5, 17, RAMP.steel[1]).vline(13, 4, 15, RAMP.steel[3]);
  });
}
