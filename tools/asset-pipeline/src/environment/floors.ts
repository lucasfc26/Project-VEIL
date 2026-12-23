import { INK, RAMP } from '../palette.js';
import { Raster, seededRandom } from '../raster.js';
import { TILE, type TileCatalog } from './catalog.js';
import { periodicNoise } from './noise.js';

export function addFloors(tiles: TileCatalog): void {
  tiles.slice('concrete', concrete());
  tiles.slice('plate', plates());
  tiles.slice('wood', planks());
  tiles.slice('ops', opsFloor());
  tiles.draw('grate', grate);
}

function concrete(): Raster {
  const size = TILE * 4;
  const c = new Raster(size, size);
  const broad = periodicNoise(11, size, 32);
  const fine = periodicNoise(12, size, 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = broad(x, y) * 0.7 + fine(x, y) * 0.3;
      c.set(x, y, n < 0.36 ? 0x222d36 : n < 0.62 ? 0x27333d : 0x2c3944);
    }
  }
  // Juntas de dilatação a cada 64 px
  for (let i = 0; i < size; i += 64) {
    c.hline(0, i, size, 0x1a242c).hline(0, i + 1, size, 0x33414c);
    c.vline(i, 0, size, 0x1a242c).vline(i + 1, 0, size, 0x33414c);
  }
  const random = seededRandom(5);
  for (const [sx, sy] of [[20, 22], [92, 40], [38, 96]] as const) {
    let x = sx;
    let y = sy;
    for (let i = 0; i < 16; i++) {
      c.set(x, y, 0x161f27);
      c.set(x, y + 1, 0x33414c, 0.6);
      x += random() < 0.75 ? 1 : 0;
      y += random() < 0.5 ? 1 : random() < 0.2 ? -1 : 0;
    }
  }
  for (let i = 0; i < 60; i++) c.set(Math.floor(random() * size), Math.floor(random() * size), random() < 0.5 ? 0x1c262f : 0x384650);
  return c;
}

function plates(): Raster {
  const size = TILE * 4;
  const c = new Raster(size, size);
  const wear = periodicNoise(21, size, 8);
  const random = seededRandom(8);
  const plate = (x: number, y: number, w: number, h: number, tone: number): void => {
    const base = [0x26323c, 0x293640, 0x232e38][tone] ?? 0x26323c;
    c.rect(x, y, w, h, base);
    for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) if (wear(px, py) > 0.8) c.set(px, py, 0x2c3a45);
    c.hline(x, y, w, 0x36454f).vline(x, y, h, 0x303e49);
    c.hline(x, y + h - 1, w, 0x141d25).vline(x + w - 1, y, h, 0x18222b);
    for (const [rx, ry] of [[3, 3], [w - 5, 3], [3, h - 5], [w - 5, h - 5]] as const) {
      c.set(x + rx, y + ry, 0x46515a).set(x + rx + 1, y + ry + 1, 0x141d25);
    }
  };
  plate(0, 0, 64, 32, 0);
  plate(64, 0, 32, 64, 1);
  plate(96, 0, 32, 32, 2);
  plate(0, 32, 32, 32, 1);
  plate(32, 32, 32, 32, 2);
  plate(96, 32, 32, 64, 0);
  plate(0, 64, 32, 64, 2);
  plate(32, 64, 64, 32, 1);
  plate(32, 96, 32, 32, 0);
  plate(64, 96, 64, 32, 2);
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(random() * size);
    const y = Math.floor(random() * size);
    c.line(x, y, x + 4 + Math.floor(random() * 6), y - 2 - Math.floor(random() * 3), 0x384650, 0.8);
  }
  return c;
}

function planks(): Raster {
  const width = TILE * 4;
  const height = TILE * 2;
  const c = new Raster(width, height);
  const random = seededRandom(33);
  const tones = [0x33282a, 0x392c2d, 0x3e302f, 0x362a2c];
  for (let row = 0; row < height / 8; row++) {
    const y = row * 8;
    const offset = (row * 44) % width;
    for (let x = 0; x < width; x++) c.rect(x, y, 1, 8, tones[(Math.floor(((x + offset) % width) / 64) + row) % tones.length] ?? 0);
    for (let i = 0; i < 9; i++) c.hline(Math.floor(random() * width), y + 2 + Math.floor(random() * 5), 4 + Math.floor(random() * 10), 0x2c2226, 0.8);
    c.hline(0, y, width, 0x48383a, 0.7).hline(0, y + 7, width, 0x1e181c);
    for (const joint of [(width - offset) % width, (width - offset + 64) % width]) {
      c.vline(joint, y, 8, 0x1e181c);
      c.set(joint + 2, y + 3, 0x57494a).set(joint - 2, y + 3, 0x57494a);
    }
  }
  return c;
}

function opsFloor(): Raster {
  const c = new Raster(TILE * 2, TILE * 2);
  const grain = periodicNoise(41, 64, 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) c.set(x, y, grain(x, y) > 0.7 ? 0x1b2836 : 0x182431);
  for (const [x, y, shade] of [[0, 0, 0], [32, 0, 1], [0, 32, 1], [32, 32, 0]] as const) {
    if (shade) c.rect(x, y, 32, 32, 0x1f2d3c, 0.55);
    c.hline(x, y, 32, 0x26364a).vline(x, y, 32, 0x223145);
    c.hline(x, y + 31, 32, 0x0f1722).vline(x + 31, y, 32, 0x111a26);
  }
  c.rect(30, 30, 4, 4, 0x0f1722).rect(31, 31, 2, 2, RAMP.green[1]);
  return c;
}

function grate(c: Raster): void {
  c.rect(0, 0, TILE, TILE, INK);
  for (let i = 1; i < TILE; i += 4) c.rect(i, 0, 2, TILE, RAMP.darkSteel[3]).vline(i, 0, TILE, RAMP.darkSteel[4]);
  for (const y of [0, 15, 30]) c.rect(0, y, TILE, 2, RAMP.darkSteel[2]).hline(0, y, TILE, RAMP.darkSteel[4]);
}
