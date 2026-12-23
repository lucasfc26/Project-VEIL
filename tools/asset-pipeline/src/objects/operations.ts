import { INK, RAMP } from '../palette.js';
import type { Raster } from '../raster.js';
import { block, footprint, PAD, prop, screen, type PropSpec } from './kit.js';

/** Cenário das instalações do Diretório e da estação de transmissão. */
export const OPERATIONS: Record<string, PropSpec> = {
  turbine: turbine(),
  transformer: transformer(),
  cooling_unit: coolingUnit(),
  antenna_dish: antennaDish(),
  cable_spool: cableSpool(),
  missile_rack: missileRack(),
  barricade: barricade(),
  monitor_wall: monitorWall(),
  gas_tank: gasTank(),
  directory_banner: directoryBanner(),
  directory_screen: directoryScreen(),
};

/** Conjunto turbina-gerador: o maior objeto da usina. */
function turbine(): PropSpec {
  const [x, y, w, d, h] = [PAD, 22, 122, 20, 34];
  return prop(
    130,
    82,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y + d + 16, w, 6, 12, RAMP.steel, RAMP.darkSteel);
      // Carcaça cilíndrica em três gomos
      for (const [bx, bw, top] of [[6, 40, 12], [48, 34, 18], [84, 38, 10]] as const) {
        const height = 59 - top;
        for (let i = 0; i < height; i++) {
          const t = i / (height - 1);
          const tone = t < 0.12 ? 4 : t < 0.34 ? 3 : t < 0.7 ? 2 : 1;
          c.hline(bx, top + i, bw, RAMP.steel[tone]);
        }
        c.vline(bx, top, height, RAMP.steel[4], 0.5).vline(bx + bw - 1, top, height, RAMP.steel[0]);
        for (let i = 6; i < bw - 3; i += 8) c.rect(bx + i, top + 3, 2, 2, RAMP.steel[1]).rect(bx + i, top + height - 5, 2, 2, RAMP.steel[4]);
      }
      c.rect(6, 26, 40, 5, RAMP.amber[2]).hline(6, 26, 40, RAMP.amber[3]).rect(84, 26, 38, 5, RAMP.amber[2]).hline(84, 26, 38, RAMP.amber[3]);
      // Janela com o rotor girando
      c.rect(54, 26, 22, 18, INK).rect(55, 27, 20, 16, RAMP.rubber[1]);
      for (let i = 0; i < 5; i++) c.vline(55 + ((i * 4 + frame) % 20), 28, 14, RAMP.steel[4]).vline(56 + ((i * 4 + frame) % 20), 28, 14, RAMP.steel[2]);
      c.hline(55, 28, 20, RAMP.amber[3], 0.4);
      for (const px of [16, 100]) c.rect(px, 2, 8, 12, RAMP.steel[2]).vline(px, 2, 12, RAMP.steel[4]).vline(px + 7, 2, 12, RAMP.steel[0]).hline(px - 1, 2, 10, RAMP.steel[3]);
      c.rect(92, 60, 26, 10, RAMP.rubber[1]);
      screen(c, 93, 61, 14, 8, 'wave', frame, RAMP.amber);
      c.rect(110, 62, 3, 3, frame % 2 ? RAMP.amber[4] : RAMP.amber[1]).rect(114, 62, 3, 3, RAMP.green[3]);
    },
    { frameCount: 4, frameMs: 80 },
  );
}

/** Transformador com aletas e isoladores de porcelana. */
function transformer(): PropSpec {
  const [x, y, w, d, h] = [PAD, 20, 50, 14, 30];
  return prop(
    58,
    72,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.darkSteel);
      for (let i = 0; i < 8; i++) c.rect(x + 3 + i * 6, y + d + 3, 3, h - 6, RAMP.darkSteel[3]).vline(x + 3 + i * 6, y + d + 3, h - 6, RAMP.darkSteel[4]);
      for (const cx of [12, 28, 44]) {
        for (let ring = 0; ring < 5; ring++) c.ellipse(cx, 20 - ring * 3, 5 - ring * 0.5, 2, ring % 2 ? RAMP.paper[2] : RAMP.paper[3]);
        c.rect(cx - 1, 2, 3, 5, RAMP.amber[3]);
      }
      if (frame === 1) c.line(14, 3, 20, 1, RAMP.sky[4]).line(20, 1, 26, 4, RAMP.sky[4]);
      c.rect(20, y + d + 8, 16, 12, RAMP.amber[3]).line(29, y + d + 9, 25, y + d + 14, INK).hline(25, y + d + 14, 6, INK).line(30, y + d + 14, 26, y + d + 18, INK);
    },
    { frameCount: 5, frameMs: 260 },
  );
}

/** Condicionador de ar industrial do centro de dados. */
function coolingUnit(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 54, 12, 38];
  return prop(
    62,
    58,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel);
      for (const cx of [x + 14, x + 40]) {
        const cy = y + d + 15;
        c.ellipse(cx, cy, 11, 11, INK).ellipse(cx, cy, 10, 10, RAMP.navy[1]);
        for (let blade = 0; blade < 3; blade++) {
          const angle = (blade * Math.PI * 2) / 3 + frame * 0.5;
          for (const spread of [0, 0.25, 0.5]) c.line(cx, cy, Math.round(cx + Math.cos(angle + spread) * 8), Math.round(cy + Math.sin(angle + spread) * 8), RAMP.steel[spread === 0 ? 4 : 2]);
        }
        c.hline(cx - 9, cy, 18, RAMP.steel[1], 0.6).vline(cx, cy - 9, 18, RAMP.steel[1], 0.6).ellipse(cx, cy, 2, 2, RAMP.steel[4]);
      }
      c.rect(x + 4, y + d + 30, 46, 5, RAMP.darkSteel[1]);
      for (let i = 0; i < 9; i++) c.vline(x + 6 + i * 5, y + d + 30, 5, RAMP.steel[2]);
      c.rect(x + 25, y + d + 3, 4, 3, RAMP.sky[4]);
    },
    { frameCount: 4, frameMs: 70 },
  );
}

/** Antena parabólica da estação, apontada para o poço de saída. */
function antennaDish(): PropSpec {
  const [x, y, w, d, h] = [30, 72, 44, 12, 16];
  return prop(
    104,
    106,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel);
      c.rect(47, 50, 10, 24, RAMP.steel[2]).vline(47, 50, 24, RAMP.steel[4]).vline(56, 50, 24, RAMP.steel[0]);
      c.line(38, 74, 47, 56, RAMP.steel[3]).line(39, 74, 48, 56, RAMP.steel[1]).line(66, 74, 57, 56, RAMP.steel[2]).line(65, 74, 56, 56, RAMP.steel[1]);
      c.ellipse(52, 32, 46, 29, RAMP.steel[1]).ellipse(51, 31, 45, 28, RAMP.steel[3]).ellipse(51, 30, 42, 25, RAMP.steel[4]);
      c.ellipse(53, 32, 38, 22, RAMP.steel[3]).ellipse(55, 34, 30, 17, RAMP.steel[2]).ellipse(56, 35, 18, 10, RAMP.steel[1]);
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4 + 0.3;
        c.line(56, 35, Math.round(51 + Math.cos(angle) * 40), Math.round(30 + Math.sin(angle) * 23), RAMP.steel[1], 0.55);
      }
      c.line(20, 22, 60, 14, RAMP.rubber[3]).line(84, 26, 62, 14, RAMP.rubber[3]).line(56, 54, 61, 16, RAMP.rubber[3]);
      c.rect(57, 9, 8, 8, RAMP.rubber[2]).hline(57, 9, 8, RAMP.steel[4]).rect(60, 6, 3, 3, frame ? RAMP.red[3] : RAMP.red[1]);
      c.rect(36, y + d + 4, 14, 7, INK).rect(37, y + d + 5, 5 + frame * 3, 5, RAMP.green[2]).rect(56, y + d + 5, 12, 1, RAMP.steel[1]).rect(56, y + d + 8, 12, 1, RAMP.steel[1]);
    },
    { frameCount: 2, frameMs: 900 },
  );
}

function cableSpool(): PropSpec {
  return prop(46, 46, { x: 5, y: 28, width: 34, height: 12 }, (c) => {
    c.ellipse(22, 32, 19, 9, RAMP.wood[1]).rect(8, 14, 28, 18, RAMP.rubber[2]);
    for (let y = 15; y < 32; y += 3) c.hline(8, y, 28, RAMP.rubber[4]).hline(8, y + 1, 28, RAMP.rubber[1]);
    c.ellipse(22, 12, 19, 9, RAMP.wood[2]).ellipse(22, 11, 19, 9, RAMP.paleWood[3]).ellipse(22, 11, 17, 7.6, RAMP.paleWood[2]);
    for (let i = -14; i < 16; i += 7) c.line(22 + i, 5, 22 + i, 17, RAMP.paleWood[1], 0.6);
    c.ellipse(22, 11, 4, 2.4, INK).line(38, 30, 42, 38, RAMP.rubber[3]).line(42, 38, 34, 41, RAMP.rubber[3]);
  });
}

/** Mísseis deitados em berço de transporte. */
function missileRack(): PropSpec {
  const [x, y, w, d, h] = [PAD, 26, 90, 12, 14];
  return prop(98, 58, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.cloth);
    for (const [my, tone] of [[18, 0], [5, 1]] as const) {
      c.rect(8, my, 66, 11, RAMP.cloth[3]).hline(8, my, 66, RAMP.cloth[4]).hline(8, my + 1, 66, RAMP.cloth[4], 0.5).rect(8, my + 8, 66, 3, RAMP.cloth[2]);
      for (let i = 0; i < 6; i++) c.vline(74 + i * 2, my + i, 11 - i * 2, RAMP.red[2]).vline(75 + i * 2, my + i, 11 - i * 2, RAMP.red[1]);
      c.rect(5, my - 2, 8, 3, RAMP.cloth[2]).rect(5, my + 10, 8, 3, RAMP.cloth[1]).rect(22, my, 3, 11, RAMP.amber[3]).rect(56, my, 2, 11, RAMP.paper[3]);
      c.rect(34 + tone * 6, my + 4, 9, 2, RAMP.cloth[1]);
    }
    for (const px of [16, 64]) c.rect(px, 14, 5, 26, RAMP.steel[1]).vline(px, 14, 26, RAMP.steel[3]);
    for (let i = 0; i < 11; i++) c.rect(x + 2 + i * 8, y + d + 5, 4, 4, i % 2 ? RAMP.amber[3] : INK);
  });
}

function barricade(): PropSpec {
  return prop(66, 36, { x: 4, y: 20, width: 56, height: 10 }, (c) => {
    for (const px of [9, 50]) c.rect(px, 8, 5, 23, RAMP.steel[2]).vline(px, 8, 23, RAMP.steel[4]).rect(px - 4, 29, 13, 3, RAMP.steel[1]);
    for (const y of [5, 16]) {
      for (let px = 0; px < 56; px++) c.vline(4 + px, y, 7, (px + y) % 14 < 7 ? RAMP.red[2] : RAMP.paper[3]);
      c.hline(4, y, 56, RAMP.paper[4], 0.5).hline(4, y + 6, 56, INK, 0.4);
    }
    c.rect(30, 1, 5, 4, RAMP.amber[3]).hline(30, 1, 5, RAMP.amber[4]);
  });
}

/** Parede de monitores da sala de vigilância. */
function monitorWall(): PropSpec {
  return prop(
    118,
    50,
    null,
    (c, frame) => {
      c.rect(2, 2, 112, 44, RAMP.darkSteel[1]).hline(2, 2, 112, RAMP.darkSteel[4]);
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 4; i++) {
          const kinds = ['map', 'text', 'radar', 'wave', 'off', 'map', 'text', 'radar'] as const;
          const ramp = (row + i) % 3 === 0 ? RAMP.red : RAMP.sky;
          screen(c, 5 + i * 27, 4 + row * 21, 25, 19, kinds[row * 4 + i]!, frame, ramp);
        }
      }
    },
    { frameCount: 4, frameMs: 360 },
  );
}

/** Reservatório vertical de gás, com manômetro. */
function gasTank(): PropSpec {
  return prop(34, 66, { x: 5, y: 48, width: 24, height: 12 }, (c) => {
    c.ellipse(17, 54, 12, 6, RAMP.sky[0]).rect(5, 14, 24, 40, RAMP.sky[1]).rect(5, 14, 6, 40, RAMP.sky[2]).vline(7, 14, 40, RAMP.sky[4]).rect(23, 14, 6, 40, RAMP.sky[0]);
    c.ellipse(17, 14, 12, 7, RAMP.sky[2]).ellipse(15, 12, 7, 3.5, RAMP.sky[3]).rect(15, 3, 5, 6, RAMP.steel[3]).hline(12, 3, 11, RAMP.steel[4]);
    for (const y of [24, 44]) c.hline(5, y, 24, RAMP.steel[4]).hline(5, y + 1, 24, RAMP.steel[1]);
    c.ellipse(17, 34, 5, 5, RAMP.paper[3]).line(17, 34, 20, 31, RAMP.red[3]);
  });
}

/** Emblema do Diretório: um olho de vigia entre duas barras. */
function directoryMark(c: Raster, cx: number, cy: number, tone: number, dark: number): void {
  for (let i = -7; i <= 7; i++) {
    const height = Math.round(Math.sqrt(49 - i * i) * 0.55);
    c.set(cx + i, cy - height, tone).set(cx + i, cy + height, tone);
  }
  c.ellipse(cx + 0.5, cy + 0.5, 2.5, 2.5, tone).set(cx, cy, dark).rect(cx - 7, cy - 8, 15, 2, tone).rect(cx - 7, cy + 7, 15, 2, tone);
}

function directoryBanner(): PropSpec {
  return prop(32, 54, null, (c) => {
    c.rect(2, 2, 27, 3, RAMP.steel[2]).hline(2, 2, 27, RAMP.steel[4]).rect(4, 5, 23, 40, RAMP.red[1]).vline(4, 5, 40, RAMP.red[2]).vline(26, 5, 40, RAMP.red[0]);
    for (let i = 0; i < 6; i++) c.hline(4, 45 + i, Math.max(0, 11 - i * 2), RAMP.red[1]).hline(27 - Math.max(0, 11 - i * 2), 45 + i, Math.max(0, 11 - i * 2), RAMP.red[1]);
    c.vline(10, 6, 38, RAMP.red[0], 0.5).vline(20, 6, 38, RAMP.red[0], 0.5);
    directoryMark(c, 15, 22, RAMP.paper[3], RAMP.red[1]);
  });
}

/** Tela oficial do Diretório, com avisos passando. */
function directoryScreen(): PropSpec {
  return prop(
    74,
    46,
    null,
    (c, frame) => {
      c.rect(2, 2, 68, 40, RAMP.steel[1]).hline(2, 2, 68, RAMP.steel[4]).rect(5, 5, 62, 34, INK).rect(6, 6, 60, 32, RAMP.red[0]);
      directoryMark(c, 36, 18, RAMP.red[3], RAMP.red[0]);
      c.rect(6, 31, 60, 7, RAMP.red[1]);
      for (let i = 0; i < 9; i++) c.rect(8 + ((i * 8 + 60 - frame * 4) % 56), 33, 3 + (i % 3), 2, RAMP.red[4]);
      for (let y = 8; y < 38; y += 3) c.hline(6, y, 60, INK, 0.18);
    },
    { frameCount: 4, frameMs: 320 },
  );
}
