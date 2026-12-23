import { INK, RAMP } from '../palette.js';
import type { Raster } from '../raster.js';
import { block, footprint, PAD, prop, type PropSpec } from './kit.js';

export const FURNITURE: Record<string, PropSpec> = {
  chair_n: chair('n'),
  chair_s: chair('s'),
  mess_table: messTable(),
  bench: bench(),
  kitchen: kitchen(),
  fridge: fridge(),
  couch: couch(),
  locker: locker(),
  shelf: shelf(),
  desk: desk(),
};

/** `n`: quem senta olha para o norte, então vemos o encosto na frente. */
function chair(direction: 'n' | 's'): PropSpec {
  const base = { x: 5, y: 20, width: 16, height: 9 };
  const draw = (c: Raster): void => {
    if (direction === 's') {
      c.rect(5, 3, 16, 14, RAMP.petrol[2]).hline(5, 3, 16, RAMP.petrol[4]).vline(5, 3, 14, RAMP.petrol[3]).rect(8, 6, 10, 7, RAMP.petrol[1]);
      block(c, 4, 15, 18, 8, 3, RAMP.petrol);
    } else {
      block(c, 4, 12, 18, 8, 3, RAMP.petrol);
      c.rect(5, 6, 16, 16, RAMP.petrol[2]).hline(5, 6, 16, RAMP.petrol[4]).vline(5, 6, 16, RAMP.petrol[3]).rect(7, 18, 12, 1, RAMP.petrol[1]).hline(5, 21, 16, RAMP.petrol[1]);
    }
    for (const x of [6, 18]) c.rect(x, 23, 2, 6, RAMP.steel[2]).vline(x, 23, 6, RAMP.steel[4]);
  };
  // Quem olha para o sul fica na frente da cadeira; para o norte, atrás do encosto.
  const facesSouth = direction === 's';
  return prop(26, 34, base, draw, { object: { kind: 'Chair', label: 'Cadeira', seats: `13,25,${direction}` }, ...(facesSouth ? { sortOffset: -12 } : {}) });
}

function mug(c: Raster, x: number, y: number, color: number): void {
  c.rect(x, y, 4, 4, color).hline(x, y, 4, RAMP.paper[4]).hline(x + 1, y, 2, RAMP.wood[0]).set(x + 4, y + 1, color).set(x + 4, y + 2, color);
}

function messTable(): PropSpec {
  const [x, y, w, d, h] = [PAD, 6, 90, 24, 12];
  return prop(98, 48, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.wood, RAMP.paleWood);
    for (let py = y + 5; py < y + d - 2; py += 6) c.hline(x + 1, py, w - 2, RAMP.paleWood[2]);
    c.rect(x + 10, y + d + 1, w - 20, h - 1, INK, 0.45);
    for (const px of [10, 58]) {
      c.rect(px, y + 5, 20, 12, RAMP.steel[2]).hline(px, y + 5, 20, RAMP.steel[4]).rect(px + 1, y + 6, 18, 10, RAMP.steel[3]);
      c.rect(px + 2, y + 7, 8, 6, RAMP.amber[2]).hline(px + 2, y + 7, 7, RAMP.amber[3]).rect(px + 12, y + 7, 5, 3, RAMP.green[1]).rect(px + 12, y + 11, 5, 3, RAMP.paper[2]);
    }
    mug(c, 34, y + 6, RAMP.sky[2]);
    mug(c, 82, y + 8, RAMP.steel[4]);
    c.ellipse(46, y + 9, 5, 4, RAMP.steel[1]).ellipse(46, y + 8, 5, 4, RAMP.steel[4]).ellipse(46, y + 8, 3, 2, RAMP.amber[1]);
    c.rect(38, y + 15, 9, 5, RAMP.paper[2]).hline(39, y + 17, 6, RAMP.steel[2]);
  });
}

function bench(): PropSpec {
  const [x, y, w, d, h] = [PAD, PAD, 84, 9, 7];
  return prop(92, 24, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.wood, RAMP.paleWood);
    c.hline(x + 1, y + 4, w - 2, RAMP.paleWood[2]).rect(x + 8, y + d + 2, w - 16, h - 2, INK, 0.6);
  }, { sortOffset: -11, object: { kind: 'Chair', label: 'Banco', seats: '17,15,s;45,15,s;73,15,s' } });
}

function kitchen(): PropSpec {
  const [x, y, w, d, h] = [PAD, 18, 122, 14, 20];
  return prop(130, 58, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.steel);
    // Fogão com panela
    c.rect(8, y + 2, 30, 10, RAMP.rubber[1]).ellipse(16, y + 7, 5, 4, RAMP.rubber[3]).ellipse(30, y + 7, 5, 4, RAMP.rubber[3]);
    c.rect(11, y - 6, 11, 11, RAMP.steel[2]).vline(11, y - 6, 11, RAMP.steel[4]).ellipse(16.5, y - 6, 6, 2.5, RAMP.steel[4]).ellipse(16.5, y - 6, 4, 1.5, RAMP.amber[1]);
    c.rect(26, y + 2, 9, 5, RAMP.rubber[2]).ellipse(30.5, y + 2, 5, 2.5, RAMP.steel[3]).ellipse(30.5, y + 2, 3.5, 1.5, RAMP.rubber[2]).hline(35, y + 3, 6, RAMP.wood[3]);
    c.rect(8, y + d + 3, 30, 13, RAMP.rubber[1]).rect(11, y + d + 6, 24, 7, RAMP.amber[0]).hline(11, y + d + 8, 24, RAMP.amber[2]).hline(10, y + d + 4, 26, RAMP.steel[4]);
    // Cuba com torneira
    c.rect(48, y + 3, 24, 8, RAMP.steel[1]).rect(49, y + 4, 22, 6, RAMP.darkSteel[1]).hline(49, y + 9, 22, RAMP.steel[2]);
    c.vline(60, y - 6, 9, RAMP.steel[4]).hline(60, y - 6, 5, RAMP.steel[4]).vline(64, y - 5, 3, RAMP.steel[4]);
    // Mantimentos
    for (const [px, ramp] of [[80, RAMP.green], [88, RAMP.amber], [96, RAMP.sky]] as const) {
      c.rect(px, y - 2, 6, 10, ramp[2]).vline(px, y - 2, 10, ramp[3]).hline(px, y - 3, 6, RAMP.steel[4]).rect(px + 1, y + 1, 4, 3, RAMP.paper[2]);
    }
    c.rect(105, y + 3, 15, 7, RAMP.wood[2]).hline(105, y + 3, 15, RAMP.wood[4]).ellipse(111, y + 5, 4, 3, RAMP.amber[3]);
    for (const px of [44, 64, 84, 104]) c.rect(px, y + d + 3, 17, 14, RAMP.steel[2]).hline(px, y + d + 3, 17, RAMP.steel[1]).vline(px, y + d + 3, 14, RAMP.steel[1]).rect(px + 6, y + d + 6, 5, 1, RAMP.steel[4]);
  });
}

function fridge(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 26, 8, 42];
  return prop(34, 56, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.sky);
    c.rect(x + 1, y + d + 1, 24, 38, RAMP.petrol[4]).vline(x + 1, y + d + 1, 38, RAMP.sky[3]).hline(x + 1, y + d + 15, 24, RAMP.petrol[2]).hline(x + 1, y + d + 16, 24, RAMP.sky[3], 0.6);
    c.rect(x + 20, y + d + 6, 2, 7, RAMP.steel[4]).rect(x + 20, y + d + 20, 2, 9, RAMP.steel[4]);
    c.rect(x + 6, y + d + 20, 7, 8, RAMP.paper[3]).hline(x + 7, y + d + 22, 4, RAMP.steel[2]).hline(x + 7, y + d + 24, 5, RAMP.steel[2]).rect(x + 8, y + d + 19, 2, 2, RAMP.amber[3]);
  });
}

function couch(): PropSpec {
  const base = { x: PAD, y: 24, width: 66, height: 16 };
  return prop(74, 46, base, (c) => {
    block(c, 6, 4, 60, 5, 14, RAMP.cloth);
    c.vline(36, 9, 13, RAMP.cloth[1]);
    block(c, 8, 20, 28, 12, 7, RAMP.cloth);
    block(c, 36, 20, 28, 12, 7, RAMP.cloth);
    for (const x of [PAD, 61]) block(c, x, 14, 8, 16, 9, RAMP.cloth);
    c.rect(12, 14, 12, 11, RAMP.amber[2]).hline(12, 14, 12, RAMP.amber[3]).vline(12, 14, 11, RAMP.amber[3]).rect(16, 18, 4, 3, RAMP.amber[1]);
    c.rect(46, 24, 7, 5, RAMP.cloth[1], 0.7).line(46, 24, 52, 28, RAMP.cloth[4], 0.6);
  }, { sortOffset: -18, object: { kind: 'Chair', label: 'Sofá', seats: '23,34,s;50,34,s' } });
}

/** Fechado, entreaberto e aberto: só a porta do meio abre. */
function locker(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 44, 7, 46];
  const draw = (c: Raster, frame: number): void => {
    block(c, x, y, w, d, h, RAMP.petrol);
    for (let i = 0; i < 3; i++) {
      const lx = x + 1 + i * 14;
      c.rect(lx, y + d + 2, 14, 41, RAMP.petrol[2]).vline(lx, y + d + 2, 41, RAMP.petrol[3]).vline(lx + 13, y + d + 2, 41, RAMP.petrol[0]);
      for (let v = 0; v < 3; v++) c.hline(lx + 4, y + d + 6 + v * 2, 6, RAMP.petrol[0]);
      c.rect(lx + 10, y + d + 21, 2, 5, RAMP.steel[4]).rect(lx + 4, y + d + 14, 5, 3, RAMP.paper[1]);
    }
    c.line(x + 18, y + d + 32, x + 24, y + d + 28, RAMP.petrol[4]);
    if (frame === 0) return;
    const [dx, top] = [x + 15, y + d + 2];
    c.rect(dx, top, 14, 41, INK).rect(dx + 1, top + 1, 12, 39, RAMP.petrol[0]);
    c.hline(dx + 1, top + 11, 12, RAMP.steel[2]).rect(dx + 3, top + 14, 8, 15, RAMP.cloth[2]).hline(dx + 3, top + 14, 8, RAMP.cloth[3]).vline(dx + 7, top + 15, 14, RAMP.cloth[1]);
    c.rect(dx + 2, top + 5, 5, 6, RAMP.amber[2]).hline(dx + 2, top + 5, 5, RAMP.amber[3]).rect(dx + 8, top + 7, 4, 4, RAMP.paper[2]).rect(dx + 3, top + 34, 8, 5, RAMP.wood[2]);
    const leaf = frame === 1 ? 7 : 4;
    c.rect(dx, top, leaf, 42, RAMP.petrol[3]).vline(dx, top, 42, RAMP.petrol[4]).vline(dx + leaf - 1, top, 42, RAMP.petrol[1]);
  };
  return prop(52, 60, footprint(x, y, w, d, h), draw, { frameCount: 3, states: { closed: 0, open: 2 }, object: { kind: 'Locker', label: 'Armário' } });
}

function shelf(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 58, 6, 48];
  return prop(66, 62, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.steel);
    for (let row = 0; row < 3; row++) {
      const sy = y + d + 2 + row * 15;
      c.rect(x + 2, sy, w - 4, 13, RAMP.darkSteel[0]);
      c.rect(x + 1, sy + 13, w - 2, 2, RAMP.steel[3]).hline(x + 1, sy + 14, w - 2, RAMP.steel[1]);
    }
    const items: [number, number, number, number, readonly number[]][] = [
      [6, 0, 14, 10, RAMP.paleWood], [22, 0, 8, 7, RAMP.green], [32, 0, 12, 11, RAMP.cloth], [47, 0, 9, 8, RAMP.steel],
      [6, 1, 10, 8, RAMP.steel], [18, 1, 16, 11, RAMP.paleWood], [37, 1, 7, 9, RAMP.amber], [46, 1, 10, 6, RAMP.petrol],
      [7, 2, 18, 11, RAMP.cloth], [28, 2, 8, 8, RAMP.sky], [39, 2, 16, 10, RAMP.paleWood],
    ];
    for (const [ix, row, iw, ih, ramp] of items) {
      const bottom = y + d + 15 + row * 15;
      c.rect(ix + 2, bottom - ih, iw, ih, ramp[2] ?? 0).hline(ix + 2, bottom - ih, iw, ramp[4] ?? 0).vline(ix + 2, bottom - ih, ih, ramp[3] ?? 0).vline(ix + 1 + iw, bottom - ih, ih, ramp[1] ?? 0);
      if (iw > 11) c.rect(ix + 4, bottom - ih + 3, iw - 6, 2, ramp[1] ?? 0);
    }
  });
}

function desk(): PropSpec {
  const [x, y, w, d, h] = [PAD, 14, 58, 18, 13];
  return prop(66, 52, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.wood);
    c.rect(20, y + 4, 22, 11, RAMP.paper[1]).hline(20, y + 4, 22, RAMP.paper[3]);
    c.line(22, y + 12, 28, y + 7, RAMP.red[2]).line(28, y + 7, 38, y + 10, RAMP.red[2]).rect(30, y + 6, 6, 1, RAMP.petrol[3]).rect(23, y + 6, 3, 2, RAMP.green[2]);
    c.rect(45, y + 5, 9, 7, RAMP.paper[2]).hline(46, y + 7, 6, RAMP.steel[2]).hline(46, y + 9, 5, RAMP.steel[2]);
    // Luminária
    c.rect(8, y + 6, 7, 3, RAMP.rubber[2]).vline(11, y - 6, 13, RAMP.steel[4]).rect(7, y - 11, 10, 5, RAMP.green[1]).hline(7, y - 11, 10, RAMP.green[3]).hline(8, y - 6, 8, RAMP.amber[4]);
    c.rect(40, y + d + 3, 18, 8, RAMP.wood[1]).rect(47, y + d + 6, 4, 1, RAMP.amber[3]);
  });
}
