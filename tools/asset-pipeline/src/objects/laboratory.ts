import { INK, RAMP } from '../palette.js';
import type { Raster } from '../raster.js';
import { block, footprint, PAD, prop, screen, type PropSpec } from './kit.js';

export const LABORATORY: Record<string, PropSpec> = {
  lab_bench: labBench(),
  lab_computer: labComputer(),
  specimen_tank: specimenTank(),
  analyzer: analyzer(),
  whiteboard: whiteboard(),
  chem_shelf: chemShelf(),
};

function flask(c: Raster, x: number, y: number, liquid: readonly number[]): void {
  c.rect(x + 2, y, 3, 4, RAMP.sky[3]).hline(x + 1, y, 5, RAMP.sky[4]).rect(x, y + 4, 7, 6, RAMP.sky[1]).rect(x + 1, y + 6, 5, 4, liquid[3] ?? 0).hline(x + 1, y + 6, 5, liquid[4] ?? 0).vline(x + 1, y + 4, 5, RAMP.sky[4], 0.7);
}

function labBench(): PropSpec {
  const [x, y, w, d, h] = [PAD, 18, 90, 18, 15];
  return prop(98, 60, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.steel);
    c.rect(x + 1, y + 1, w - 2, d - 3, RAMP.petrol[4], 0.35);
    // Microscópio
    c.rect(10, y + 9, 12, 3, RAMP.rubber[2]).rect(17, y - 5, 4, 15, RAMP.rubber[3]).vline(17, y - 5, 15, RAMP.steel[4]).line(12, y - 8, 18, y - 2, RAMP.steel[4]).line(13, y - 8, 19, y - 2, RAMP.steel[3]).rect(11, y + 5, 8, 2, RAMP.steel[4]).set(14, y + 4, RAMP.green[4]);
    flask(c, 30, y - 2, RAMP.green);
    flask(c, 39, y + 2, RAMP.amber);
    // Suporte de tubos
    c.rect(50, y + 1, 18, 3, RAMP.wood[3]).rect(50, y + 9, 18, 2, RAMP.wood[2]);
    for (let i = 0; i < 4; i++) c.rect(52 + i * 4, y - 2, 2, 11, RAMP.sky[3]).rect(52 + i * 4, y + 3, 2, 6, [RAMP.green, RAMP.sky, RAMP.amber, RAMP.green][i]![2]);
    c.rect(74, y + 3, 14, 10, RAMP.paper[2]).hline(74, y + 3, 14, RAMP.paper[4]).hline(76, y + 6, 9, RAMP.steel[2]).hline(76, y + 8, 7, RAMP.steel[2]).hline(76, y + 10, 9, RAMP.steel[2]);
    for (const px of [6, 36, 66]) c.rect(px, y + d + 3, 24, 9, RAMP.steel[1]).hline(px, y + d + 3, 24, INK).rect(px + 9, y + d + 6, 6, 1, RAMP.steel[4]);
  });
}

function labComputer(): PropSpec {
  const [x, y, w, d, h] = [PAD, 24, 44, 14, 14];
  return prop(
    52,
    60,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel, RAMP.darkSteel);
      c.rect(9, 3, 26, 21, RAMP.steel[1]).hline(9, 3, 26, RAMP.steel[4]).vline(9, 3, 21, RAMP.steel[3]);
      screen(c, 11, 5, 22, 16, 'wave', frame, RAMP.green);
      c.rect(19, 24, 6, 3, RAMP.steel[1]).rect(10, y + 7, 22, 5, RAMP.rubber[1]);
      for (let i = 0; i < 20; i += 2) c.set(11 + i, y + 8, RAMP.steel[4]).set(12 + i, y + 10, RAMP.steel[3]);
      c.rect(37, y - 4, 7, 14, RAMP.rubber[2]).vline(37, y - 4, 14, RAMP.rubber[4]).rect(39, y - 1, 3, 1, frame % 2 ? RAMP.green[4] : RAMP.green[1]).rect(39, y + 2, 3, 1, RAMP.steel[4]);
      c.rect(6, y + d + 3, 38, 7, RAMP.steel[1]).rect(22, y + d + 6, 5, 1, RAMP.steel[4]);
    },
    { frameCount: 4, frameMs: 300, object: { kind: 'ComputerTerminal', label: 'Computador' } },
  );
}

/** Cultura em suspensão: bolhas sobem devagar. */
function specimenTank(): PropSpec {
  const base = { x: PAD, y: 58, width: 28, height: 12 };
  return prop(
    36,
    76,
    base,
    (c, frame) => {
      c.ellipse(17, 63, 14, 7, RAMP.steel[2]).rect(3, 56, 28, 7, RAMP.steel[2]).ellipse(17, 56, 14, 6, RAMP.steel[3]).vline(4, 57, 7, RAMP.steel[4]);
      c.rect(6, 12, 22, 44, RAMP.green[1]).ellipse(17, 56, 11, 5, RAMP.green[1]).ellipse(17, 12, 11, 5, RAMP.green[2]);
      c.vline(7, 13, 42, RAMP.green[3]).vline(8, 13, 43, RAMP.green[2]).vline(26, 13, 42, RAMP.green[0]).vline(11, 16, 30, RAMP.green[4], 0.45);
      // Planta em cultivo
      c.line(17, 54, 16, 30, RAMP.green[0]).line(18, 54, 17, 30, RAMP.cloth[2]);
      for (const [ly, dir] of [[48, 1], [43, -1], [38, 1], [33, -1]] as const) c.line(17, ly, 17 + dir * 5, ly - 4, RAMP.cloth[3]).rect(17 + dir * 5 - 1, ly - 6, 3, 3, RAMP.green[4]);
      for (let i = 0; i < 5; i++) {
        const by = 52 - ((frame * 10 + i * 9) % 38);
        c.rect(11 + ((i * 7) % 13), by, 2, 2, RAMP.green[4], 0.8);
      }
      c.ellipse(17, 9, 13, 6, RAMP.steel[1]).ellipse(17, 7, 13, 5, RAMP.steel[3]).ellipse(17, 6, 9, 3, RAMP.steel[2]).rect(14, 2, 6, 4, RAMP.steel[4]);
      c.rect(11, 62, 12, 4, INK).rect(12, 63, 3 + frame * 2, 2, RAMP.green[3]);
    },
    { frameCount: 4, frameMs: 320 },
  );
}

function analyzer(): PropSpec {
  const [x, y, w, d, h] = [PAD, 8, 46, 16, 26];
  return prop(
    54,
    58,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel);
      c.ellipse(17, y + 8, 10, 6, RAMP.steel[1]).ellipse(17, y + 7, 9, 5, RAMP.steel[4]).ellipse(17, y + 7, 7, 4, RAMP.petrol[1]);
      const angle = frame * 0.8;
      c.line(17 - Math.round(Math.cos(angle) * 5), y + 7 - Math.round(Math.sin(angle) * 2), 17 + Math.round(Math.cos(angle) * 5), y + 7 + Math.round(Math.sin(angle) * 2), RAMP.amber[3]);
      c.rect(32, y + 4, 12, 7, RAMP.rubber[1]).rect(33, y + 5, 3, 2, RAMP.green[3]).rect(37, y + 5, 3, 2, frame % 2 ? RAMP.amber[4] : RAMP.amber[1]).rect(33, y + 8, 10, 1, RAMP.steel[4]);
      screen(c, 6, y + d + 4, 20, 13, 'text', frame);
      c.rect(29, y + d + 4, 17, 13, RAMP.darkSteel[1]).hline(29, y + d + 4, 17, RAMP.steel[4]);
      for (let i = 0; i < 3; i++) c.rect(31, y + d + 7 + i * 3, 13, 1, RAMP.steel[2]);
    },
    { frameCount: 4, frameMs: 140 },
  );
}

function whiteboard(): PropSpec {
  return prop(78, 42, null, (c) => {
    c.rect(2, 2, 72, 36, RAMP.steel[3]).hline(2, 2, 72, RAMP.steel[4]).rect(4, 4, 68, 31, RAMP.paper[3]).hline(4, 4, 68, RAMP.paper[4]).rect(4, 35, 68, 2, RAMP.steel[2]);
    for (const [x, y, w] of [[8, 8, 18], [8, 11, 13], [8, 14, 16]] as const) c.hline(x, y, w, RAMP.navy[3]);
    c.ellipse(41, 14, 7, 7, RAMP.navy[3]).ellipse(41, 14, 6, 6, RAMP.paper[3]).line(41, 14, 45, 9, RAMP.navy[3]).line(48, 14, 58, 14, RAMP.green[1]).line(55, 11, 58, 14, RAMP.green[1]).line(55, 17, 58, 14, RAMP.green[1]);
    c.rect(60, 9, 9, 10, RAMP.green[2]).rect(61, 10, 7, 8, RAMP.paper[3]).hline(62, 13, 5, RAMP.green[1]);
    c.line(8, 30, 16, 24, RAMP.amber[1]).line(16, 24, 23, 27, RAMP.amber[1]).line(23, 27, 32, 20, RAMP.amber[1]).hline(8, 31, 26, RAMP.navy[3]).vline(8, 19, 12, RAMP.navy[3]);
    c.hline(40, 26, 24, RAMP.navy[3]).hline(40, 29, 18, RAMP.navy[3]).rect(50, 36, 6, 1, RAMP.green[3]).rect(58, 36, 5, 1, RAMP.amber[3]);
  }, { object: { kind: 'Document', label: 'Quadro' } });
}

function chemShelf(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 42, 6, 48];
  return prop(50, 62, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.steel);
    const liquids = [RAMP.green, RAMP.amber, RAMP.sky, RAMP.paper, RAMP.petrol] as const;
    for (let row = 0; row < 3; row++) {
      const sy = y + d + 2 + row * 15;
      c.rect(x + 2, sy, w - 4, 13, RAMP.darkSteel[0]).rect(x + 1, sy + 13, w - 2, 2, RAMP.steel[3]).hline(x + 1, sy + 14, w - 2, RAMP.steel[1]);
      for (let i = 0; i < 5; i++) {
        const ramp = liquids[(i + row * 2) % 5]!;
        const height = 6 + ((i * 3 + row) % 4);
        const bx = x + 4 + i * 7;
        c.rect(bx, sy + 13 - height, 5, height, ramp[2]).vline(bx, sy + 13 - height, height, ramp[4]).rect(bx + 1, sy + 11 - height, 3, 2, RAMP.steel[4]).rect(bx + 1, sy + 13 - Math.ceil(height / 2) - 1, 3, 2, RAMP.paper[3]);
      }
    }
    c.rect(x + 2, y + d + 2, w - 4, 43, RAMP.sky[3], 0.1).line(x + 6, y + d + 20, x + 18, y + d + 6, RAMP.sky[4], 0.35);
  });
}
