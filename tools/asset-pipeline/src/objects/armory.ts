import { INK, RAMP } from '../palette.js';
import type { Raster } from '../raster.js';
import { block, footprint, PAD, prop, type PropSpec } from './kit.js';

export const ARMORY: Record<string, PropSpec> = {
  weapon_rack: weaponRack(),
  ammo_crate: ammoCrate(),
  armor_stand: armorStand(),
  target_board: targetBoard(),
};

function rifle(c: Raster, x: number, y: number): void {
  c.vline(x + 2, y, 14, RAMP.rubber[4]).vline(x + 3, y + 1, 13, RAMP.rubber[2]).rect(x + 1, y + 13, 4, 11, RAMP.rubber[3]).vline(x + 1, y + 13, 11, RAMP.steel[3]);
  c.rect(x, y + 17, 2, 6, RAMP.rubber[2]).rect(x + 1, y + 24, 4, 9, RAMP.wood[2]).vline(x + 1, y + 24, 9, RAMP.wood[3]).rect(x + 4, y + 26, 2, 5, RAMP.wood[1]);
}

function weaponRack(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 62, 7, 46];
  return prop(70, 60, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.darkSteel);
    c.rect(x + 2, y + d + 2, w - 4, 38, RAMP.darkSteel[0]).rect(x + 2, y + d + 13, w - 4, 3, RAMP.wood[2]).hline(x + 2, y + d + 13, w - 4, RAMP.wood[4]).rect(x + 2, y + d + 36, w - 4, 4, RAMP.wood[1]);
    for (let i = 0; i < 5; i++) rifle(c, x + 6 + i * 11, y + d + 3);
    c.rect(x + 26, y + d + 41, 10, 4, INK).rect(x + 27, y + d + 42, 3, 2, RAMP.amber[3]);
  });
}

function ammoCrate(): PropSpec {
  const [x, y, w, d, h] = [PAD, 6, 34, 13, 13];
  return prop(42, 38, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.cloth);
    c.rect(x + 3, y + 2, w - 6, d - 5, RAMP.rubber[1]);
    for (let i = 0; i < 6; i++) c.rect(x + 5 + i * 4, y + 3, 2, 6, RAMP.amber[2]).set(x + 5 + i * 4, y + 3, RAMP.amber[4]).set(x + 6 + i * 4, y + 3, RAMP.amber[3]);
    c.hline(x + 5, y + d + 4, 13, RAMP.paper[1]).hline(x + 5, y + d + 7, 9, RAMP.paper[1]).rect(x + 24, y + d + 3, 6, 6, RAMP.amber[2]).rect(x + 26, y + d + 4, 2, 4, INK);
  });
}

function armorStand(): PropSpec {
  const base = { x: 6, y: 44, width: 18, height: 9 };
  return prop(32, 58, base, (c) => {
    c.ellipse(15, 49, 9, 4, RAMP.steel[2]).ellipse(15, 48, 8, 3, RAMP.steel[3]).rect(14, 36, 3, 12, RAMP.steel[2]).vline(14, 36, 12, RAMP.steel[4]);
    c.rect(6, 17, 19, 20, RAMP.cloth[2]).rect(4, 17, 4, 9, RAMP.cloth[2]).rect(23, 17, 4, 9, RAMP.cloth[1]).hline(6, 17, 19, RAMP.cloth[4]).vline(6, 18, 19, RAMP.cloth[3]);
    c.rect(12, 16, 7, 5, INK).rect(9, 27, 6, 7, RAMP.cloth[1]).hline(9, 27, 6, RAMP.cloth[4]).rect(17, 27, 6, 7, RAMP.cloth[1]).hline(17, 27, 6, RAMP.cloth[4]).hline(6, 24, 19, RAMP.cloth[0]);
    c.ellipse(15.5, 9, 7, 7, RAMP.cloth[2]).ellipse(14, 7, 4, 3, RAMP.cloth[3]).rect(9, 10, 13, 4, RAMP.rubber[2]).rect(10, 11, 11, 2, RAMP.sky[1]).hline(11, 11, 4, RAMP.sky[3]);
  });
}

function targetBoard(): PropSpec {
  return prop(36, 46, null, (c) => {
    c.rect(2, 2, 30, 40, RAMP.wood[2]).hline(2, 2, 30, RAMP.wood[4]).rect(4, 4, 26, 36, RAMP.paper[2]);
    c.ellipse(17, 13, 5, 6, RAMP.rubber[3]).rect(8, 20, 18, 18, RAMP.rubber[3]).rect(8, 20, 18, 1, RAMP.rubber[4]);
    c.ellipse(17, 28, 6, 6, RAMP.paper[1]).ellipse(17, 28, 4, 4, RAMP.rubber[3]).ellipse(17, 28, 2, 2, RAMP.amber[3]);
    for (const [x, y] of [[16, 26], [19, 29], [13, 32], [18, 14]] as const) c.set(x, y, INK).set(x + 1, y, RAMP.paper[4]);
  });
}
