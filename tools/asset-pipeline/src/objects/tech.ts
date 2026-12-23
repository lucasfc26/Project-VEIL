import { INK, RAMP } from '../palette.js';
import type { Raster } from '../raster.js';
import { block, footprint, PAD, prop, screen, type PropSpec } from './kit.js';

export const TECH: Record<string, PropSpec> = {
  holotable: holotable(),
  console: consoleDesk(),
  bigscreen: bigScreen(),
  server_rack: serverRack(),
  radio_station: radioStation(),
  relay_mast: relayMast(),
};

function holotable(): PropSpec {
  const [x, y, w, d, h] = [6, 40, 100, 30, 14];
  const skyline = [6, 11, 8, 17, 13, 22, 15, 9, 19, 12, 16, 7, 11, 5];
  return prop(
    112,
    88,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel);
      // Cantos chanfrados
      for (const [cx, dir] of [[x, 1], [x + w - 1, -1]] as const) {
        for (let i = 0; i < 5; i++) for (let j = 0; j < 5 - i; j++) c.data.fill(0, ((y + j) * c.width + cx + i * dir) * 4, ((y + j) * c.width + cx + i * dir) * 4 + 4);
      }
      c.rect(x + 7, y + 4, w - 14, d - 8, INK).rect(x + 8, y + 5, w - 16, d - 10, RAMP.green[0]);
      for (let gx = x + 12; gx < x + w - 8; gx += 8) c.vline(gx, y + 5, d - 10, RAMP.green[1]);
      for (let gy = y + 8; gy < y + d - 5; gy += 5) c.hline(x + 8, gy, w - 16, RAMP.green[1]);
      c.rect(x + 8, y + 5, w - 16, 1, RAMP.green[3]).rect(x + 8, y + d - 6, w - 16, 1, RAMP.green[2]);
      for (let i = 0; i < 6; i++) {
        c.rect(x + 9 + i * 15, y + d + 4, 9, 5, RAMP.rubber[1]).rect(x + 10 + i * 15, y + d + 5, 3, 2, i % 3 === frame % 3 ? RAMP.amber[3] : RAMP.green[2]);
        c.hline(x + 14 + i * 15, y + d + 6, 3, RAMP.steel[1]);
      }
      hologram(c, skyline, x + 14, y + 20, frame);
    },
    { frameCount: 4, frameMs: 220, object: { kind: 'ComputerTerminal', label: 'Mesa holográfica' } },
  );
}

/** Maquete holográfica de uma cidade: volumes translúcidos com varredura luminosa. */
function hologram(c: Raster, skyline: readonly number[], x: number, baseY: number, frame: number): void {
  skyline.forEach((height, i) => {
    const bx = x + i * 5 + (i > 6 ? 4 : 0);
    const by = baseY - ((i * 7) % 9);
    c.rect(bx, by - height, 4, height, RAMP.green[2], 0.42).vline(bx, by - height, height, RAMP.green[3], 0.8).vline(bx + 3, by - height, height, RAMP.green[2], 0.8);
    c.hline(bx, by - height, 4, RAMP.green[4]);
    for (let wy = by - height + 3; wy < by - 1; wy += 3) c.set(bx + 1 + ((wy + i) % 2), wy, RAMP.green[4], 0.75);
  });
  const scan = baseY - 26 + frame * 8;
  c.hline(x - 3, scan, 78, RAMP.green[4], 0.5).hline(x - 3, scan + 1, 78, RAMP.green[3], 0.25);
  const target = x + 28;
  c.rect(target, baseY - 34 + (frame % 2), 3, 3, RAMP.amber[4]).vline(target + 1, baseY - 31 + (frame % 2), 4, RAMP.amber[3]);
}

function consoleDesk(): PropSpec {
  const [x, y, w, d, h] = [PAD, 22, 58, 12, 16];
  return prop(
    64,
    56,
    footprint(x, y, w, d, h),
    (c, frame) => {
      for (const [mx, my, mw, mh, kind] of [[4, 3, 17, 15, 'text'], [22, 1, 20, 17, 'radar'], [43, 3, 17, 15, 'wave']] as const) {
        c.rect(mx, my, mw, mh, RAMP.steel[1]).hline(mx, my, mw, RAMP.steel[3]);
        screen(c, mx + 1, my + 1, mw - 2, mh - 3, kind, frame, kind === 'wave' ? RAMP.amber : RAMP.green);
        c.rect(mx + Math.floor(mw / 2) - 2, my + mh, 4, 5, RAMP.steel[1]);
      }
      block(c, x, y, w, d, h, RAMP.steel, RAMP.darkSteel);
      for (const kx of [9, 27, 44]) {
        c.rect(kx, y + 4, 12, 5, RAMP.rubber[1]);
        for (let i = 0; i < 10; i += 2) c.set(kx + 1 + i, y + 5, RAMP.steel[4]).set(kx + 2 + i, y + 7, RAMP.steel[3]);
      }
      c.rect(23, y + 3, 2, 2, RAMP.amber[3]).rect(41, y + 3, 2, 2, frame % 2 ? RAMP.green[4] : RAMP.green[2]);
      for (const px of [6, 25, 44]) c.rect(px, y + d + 3, 15, 8, RAMP.steel[1]).hline(px, y + d + 3, 15, INK).rect(px + 6, y + d + 6, 4, 1, RAMP.steel[4]);
    },
    { frameCount: 4, frameMs: 340, object: { kind: 'ComputerTerminal', label: 'Terminal' } },
  );
}

function bigScreen(): PropSpec {
  return prop(
    100,
    48,
    null,
    (c, frame) => {
      c.rect(2, 2, 96, 42, RAMP.steel[1]).hline(2, 2, 96, RAMP.steel[4]).vline(2, 2, 42, RAMP.steel[3]);
      c.rect(5, 5, 90, 36, INK).rect(6, 6, 88, 34, RAMP.navy[1]);
      for (let gx = 14; gx < 94; gx += 10) c.vline(gx, 6, 34, RAMP.navy[2]);
      for (let gy = 12; gy < 40; gy += 7) c.hline(6, gy, 88, RAMP.navy[2]);
      const land = [[10, 11, 14, 5], [13, 16, 12, 5], [17, 21, 6, 7], [21, 27, 7, 8], [40, 10, 10, 6], [43, 17, 13, 9], [47, 26, 6, 7], [54, 9, 25, 9], [62, 18, 13, 5], [68, 23, 5, 4], [76, 29, 10, 6]] as const;
      for (const [lx, ly, lw, lh] of land) c.rect(lx, ly, lw, lh, RAMP.petrol[2]).hline(lx + 1, ly - 1, lw - 3, RAMP.petrol[2]).hline(lx, ly, lw, RAMP.petrol[3]);
      const marks = [[18, 14, 0], [46, 20, 1], [66, 13, 0], [81, 32, 1], [24, 30, 0]] as const;
      marks.forEach(([mx, my, hostile], i) => {
        const ramp = hostile ? RAMP.red : RAMP.green;
        c.rect(mx, my, 2, 2, ramp[3]);
        if ((frame + i) % 3 === 0) c.hline(mx - 2, my - 2, 6, ramp[3], 0.7).hline(mx - 2, my + 3, 6, ramp[3], 0.7).vline(mx - 2, my - 2, 6, ramp[3], 0.7).vline(mx + 3, my - 2, 6, ramp[3], 0.7);
      });
      c.line(19, 14, 46, 20, RAMP.green[2], 0.6).line(47, 20, 66, 14, RAMP.green[2], 0.6);
      c.rect(8, 36, 22, 1, RAMP.green[3]).rect(8, 38, 12 + frame * 3, 1, RAMP.amber[3]);
      c.hline(6, 6, 88, RAMP.sky[3], 0.25).rect(88, 42, 4, 1, RAMP.green[4]);
    },
    { frameCount: 3, frameMs: 600, solid: false },
  );
}

function serverRack(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 26, 8, 48];
  return prop(
    34,
    62,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.darkSteel);
      for (let unit = 0; unit < 7; unit++) {
        const uy = y + d + 3 + unit * 6;
        c.rect(x + 3, uy, 20, 5, RAMP.rubber[1]).hline(x + 3, uy, 20, RAMP.darkSteel[4]);
        for (let i = 0; i < 4; i++) {
          const on = (unit * 5 + i * 3 + frame * 2) % 7 > 2;
          c.rect(x + 5 + i * 3, uy + 2, 2, 1, on ? (unit === 4 ? RAMP.amber[3] : RAMP.green[3]) : RAMP.green[0]);
        }
        c.hline(x + 17, uy + 2, 5, RAMP.steel[2]).hline(x + 17, uy + 3, 5, INK);
      }
    },
    { frameCount: 4, frameMs: 180 },
  );
}

function radioStation(): PropSpec {
  const [x, y, w, d, h] = [PAD, 30, 58, 14, 14];
  return prop(
    64,
    64,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.wood, RAMP.paleWood);
      block(c, 6, 10, 34, 5, 22, RAMP.cloth);
      c.rect(9, 18, 12, 8, INK).rect(10, 19, 10, 6, RAMP.amber[1]).vline(12 + frame * 2, 19, 6, RAMP.amber[4]).hline(10, 24, 10, RAMP.amber[2]);
      for (const [kx, ky] of [[24, 18], [31, 18], [24, 25], [31, 25]] as const) {
        c.rect(kx, ky, 5, 5, RAMP.rubber[1]).rect(kx + 1, ky + 1, 3, 3, RAMP.steel[3]).set(kx + 2, ky + 1, RAMP.paper[4]);
      }
      for (let gx = 9; gx < 21; gx += 2) c.vline(gx, 28, 3, RAMP.rubber[1]);
      c.vline(9, 1, 9, RAMP.steel[4]).set(9, 0, frame % 2 ? RAMP.green[4] : RAMP.green[2]).vline(36, 4, 6, RAMP.steel[4]);
      // Microfone, fones e bloco de anotações
      c.rect(44, 36, 7, 3, RAMP.rubber[1]).vline(47, 26, 10, RAMP.steel[4]).rect(46, 22, 4, 6, RAMP.rubber[2]).rect(46, 22, 4, 2, RAMP.steel[4]);
      c.rect(52, 33, 8, 9, RAMP.paper[2]).hline(53, 35, 5, RAMP.steel[2]).hline(53, 37, 6, RAMP.steel[2]).hline(53, 39, 4, RAMP.steel[2]);
      c.rect(8, y + d + 3, 22, 8, RAMP.wood[1]).rect(17, y + d + 6, 4, 1, RAMP.amber[3]).rect(34, y + d + 3, 22, 8, RAMP.wood[1]).rect(43, y + d + 6, 4, 1, RAMP.amber[3]);
    },
    { frameCount: 3, frameMs: 420, object: { kind: 'CommunicationConsole', label: 'Rádio' } },
  );
}

function relayMast(): PropSpec {
  const [x, y, w, d, h] = [8, 54, 30, 9, 12];
  return prop(
    46,
    80,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel);
      c.rect(21, 14, 4, 42, RAMP.steel[2]).vline(21, 14, 42, RAMP.steel[4]).vline(24, 14, 42, RAMP.steel[1]);
      for (let ry = 20; ry < 54; ry += 8) c.line(17, ry + 6, 21, ry, RAMP.steel[3]).line(24, ry, 28, ry + 6, RAMP.steel[3]).hline(17, ry + 6, 12, RAMP.steel[2]);
      c.ellipse(16, 18, 12, 11, RAMP.steel[1]).ellipse(15, 17, 11, 10, RAMP.steel[3]).ellipse(14, 16, 8, 7, RAMP.steel[4]).ellipse(16, 18, 7, 6, RAMP.steel[3]);
      c.line(16, 18, 9, 12, RAMP.rubber[2]).rect(7, 10, 4, 4, RAMP.rubber[2]).set(8, 11, RAMP.green[4]);
      c.rect(22, 9, 2, 6, RAMP.steel[3]).rect(21, 6, 4, 3, frame ? RAMP.green[4] : RAMP.green[1]);
      c.rect(x + 4, y + d + 3, 8, 5, INK).rect(x + 5, y + d + 4, frame ? 5 : 3, 3, RAMP.green[3]).rect(x + 17, y + d + 4, 8, 1, RAMP.steel[1]).rect(x + 17, y + d + 6, 8, 1, RAMP.steel[1]);
    },
    { frameCount: 2, frameMs: 800 },
  );
}
