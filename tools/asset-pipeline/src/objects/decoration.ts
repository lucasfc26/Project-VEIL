import { INK, RAMP } from '../palette.js';
import { block, footprint, PAD, prop, type PropSpec } from './kit.js';

export const DECORATION: Record<string, PropSpec> = {
  map_board: mapBoard(),
  notice_board: noticeBoard(),
  banner: banner(),
  planter: planter(),
  coffee_machine: coffeeMachine(),
  rug: rug(),
  wall_lamp: wallLamp(),
};

function mapBoard(): PropSpec {
  return prop(68, 40, null, (c) => {
    c.rect(2, 2, 62, 34, RAMP.wood[2]).hline(2, 2, 62, RAMP.wood[4]).rect(4, 4, 58, 30, RAMP.paper[0]);
    for (const [x, y, w, h] of [[8, 8, 14, 9], [14, 17, 9, 9], [30, 7, 12, 8], [33, 15, 15, 10], [48, 9, 10, 9]] as const) c.rect(x, y, w, h, RAMP.paper[1]).hline(x, y, w, RAMP.paper[2]);
    const pins = [[13, 12], [36, 11], [41, 20], [53, 13], [19, 23]] as const;
    pins.forEach(([x, y], i) => {
      const next = pins[(i + 1) % pins.length]!;
      if (i < 4) c.line(x, y, next[0], next[1], RAMP.amber[1]);
      c.rect(x - 1, y - 1, 2, 2, i === 2 ? RAMP.red[3] : RAMP.green[2]);
    });
    c.rect(47, 22, 11, 9, RAMP.paper[3]).rect(48, 23, 5, 5, RAMP.steel[2]).hline(48, 29, 8, RAMP.steel[2]);
  }, { object: { kind: 'Document', label: 'Mapa' } });
}

function noticeBoard(): PropSpec {
  return prop(52, 34, null, (c) => {
    c.rect(2, 2, 46, 28, RAMP.wood[2]).hline(2, 2, 46, RAMP.wood[4]).rect(4, 4, 42, 24, RAMP.paleWood[2]);
    for (const [x, y, w, h, color] of [[6, 6, 11, 13, RAMP.paper[3]], [19, 5, 9, 9, RAMP.sky[3]], [30, 7, 13, 9, RAMP.paper[2]], [20, 16, 12, 10, RAMP.paper[3]], [35, 18, 9, 8, RAMP.amber[3]]] as const) {
      c.rect(x + 1, y + 1, w, h, RAMP.paleWood[0]).rect(x, y, w, h, color);
      for (let line = y + 3; line < y + h - 1; line += 2) c.hline(x + 2, line, w - 4, RAMP.steel[2], 0.8);
      c.set(x + Math.floor(w / 2), y, RAMP.green[1]);
    }
  }, { object: { kind: 'Document', label: 'Mural' } });
}

/** Estandarte da célula: olho semicoberto, o emblema do projeto. */
function banner(): PropSpec {
  return prop(36, 50, null, (c) => {
    c.rect(3, 2, 28, 3, RAMP.wood[2]).hline(3, 2, 28, RAMP.wood[4]).rect(5, 5, 24, 34, RAMP.petrol[2]).vline(5, 5, 34, RAMP.petrol[3]).vline(28, 5, 34, RAMP.petrol[1]).vline(12, 6, 32, RAMP.petrol[1], 0.5).vline(21, 6, 32, RAMP.petrol[1], 0.5);
    for (let i = 0; i < 12; i++) c.vline(5 + i, 39, Math.min(i, 6), RAMP.petrol[2]).vline(28 - i, 39, Math.min(i, 6), RAMP.petrol[1]);
    c.ellipse(17, 21, 9, 6, RAMP.green[3]).ellipse(17, 21, 7, 4, RAMP.petrol[1]).ellipse(17, 21, 3, 3, RAMP.green[4]).rect(16, 20, 2, 2, INK);
    for (let i = 0; i < 9; i++) c.hline(8 + i, 14 + i, 18 - i, RAMP.petrol[2]);
    c.line(8, 14, 17, 23, RAMP.green[3]);
    c.hline(10, 32, 14, RAMP.green[2]).hline(13, 34, 8, RAMP.green[2]);
  });
}

function planter(): PropSpec {
  const [x, y, w, d, h] = [PAD, 24, 30, 8, 11];
  return prop(38, 48, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.wood);
    c.rect(x + 2, y + 1, w - 4, d - 2, RAMP.wood[0]);
    for (const [px, height, lean] of [[8, 13, -2], [13, 18, 0], [18, 15, 1], [23, 19, 2], [28, 12, 3]] as const) {
      c.line(px, y + 5, px + lean, y + 5 - height, RAMP.green[1]);
      for (let leaf = 3; leaf < height; leaf += 4) {
        const lx = Math.round(px + (lean * leaf) / height);
        const ly = y + 5 - leaf;
        c.rect(lx - 3, ly - 1, 3, 2, RAMP.green[2]).rect(lx + 1, ly - 2, 3, 2, RAMP.green[3]).set(lx + 3, ly - 2, RAMP.green[4]);
      }
    }
  });
}

function coffeeMachine(): PropSpec {
  const [x, y, w, d, h] = [PAD, 4, 28, 8, 40];
  return prop(36, 58, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.petrol);
    c.rect(x + 3, y + d + 3, 22, 9, RAMP.amber[1]).rect(x + 4, y + d + 4, 20, 7, RAMP.amber[2]).rect(x + 7, y + d + 6, 5, 4, RAMP.paper[3]).set(x + 12, y + d + 7, RAMP.paper[3]).hline(x + 14, y + d + 6, 8, RAMP.wood[0]).hline(x + 14, y + d + 8, 6, RAMP.wood[0]);
    c.rect(x + 5, y + d + 15, 13, 14, INK).rect(x + 9, y + d + 16, 5, 3, RAMP.steel[3]).rect(x + 9, y + d + 23, 5, 5, RAMP.paper[3]).hline(x + 6, y + d + 28, 11, RAMP.steel[2]);
    for (let i = 0; i < 4; i++) c.rect(x + 21, y + d + 15 + i * 4, 4, 2, i === 1 ? RAMP.green[4] : RAMP.steel[4]);
  }, { object: { kind: 'Machine', label: 'Café' } });
}

function rug(): PropSpec {
  const spec = prop(
    98,
    66,
    null,
    (c) => {
      c.rect(2, 2, 92, 60, RAMP.wood[1]).rect(4, 4, 88, 56, RAMP.petrol[1]).rect(7, 7, 82, 50, RAMP.petrol[2]).rect(9, 9, 78, 46, RAMP.petrol[1]);
      for (let x = 14; x < 82; x += 12) for (let y = 15; y < 50; y += 12) c.line(x, y + 4, x + 4, y, RAMP.amber[1]).line(x + 4, y, x + 8, y + 4, RAMP.amber[1]).line(x + 8, y + 4, x + 4, y + 8, RAMP.amber[1]).line(x + 4, y + 8, x, y + 4, RAMP.amber[1]);
      for (let y = 4; y < 60; y += 2) c.hline(0, y, 2, RAMP.paleWood[2]).hline(94, y, 2, RAMP.paleWood[2]);
    },
    { flat: true },
  );
  return spec;
}

function wallLamp(): PropSpec {
  return prop(18, 18, null, (c) => {
    c.rect(3, 3, 12, 4, RAMP.steel[2]).hline(3, 3, 12, RAMP.steel[4]).rect(4, 7, 10, 6, RAMP.amber[4]).rect(5, 8, 8, 4, 0xfff4d0).vline(7, 7, 6, RAMP.steel[2]).vline(10, 7, 6, RAMP.steel[2]).hline(4, 12, 10, RAMP.steel[2]);
  });
}
