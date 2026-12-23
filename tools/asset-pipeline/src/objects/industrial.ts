import { INK, RAMP } from '../palette.js';
import type { Raster } from '../raster.js';
import { block, footprint, PAD, prop, type PropSpec } from './kit.js';

export const INDUSTRIAL: Record<string, PropSpec> = {
  generator: generator(),
  workbench: workbench(),
  tool_wall: toolWall(),
  crate: prop(38, 44, footprint(PAD, 4, 30, 14, 20), (c) => crate(c, PAD, 4)),
  crate_stack: prop(72, 66, footprint(PAD, 26, 62, 14, 20), (c) => {
    crate(c, PAD, 26);
    crate(c, 35, 26);
    crate(c, 17, 4);
  }),
  barrel: barrel(),
  ladder: ladder(),
};

function generator(): PropSpec {
  const [x, y, w, d, h] = [PAD, 14, 72, 18, 26];
  return prop(
    80,
    66,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel);
      // Escapamento e tampa do tanque
      c.rect(60, 2, 7, 18, RAMP.steel[1]).vline(60, 2, 18, RAMP.steel[4]).ellipse(63.5, 3, 4, 2, RAMP.rubber[1]);
      c.rect(10, y + 4, 30, 9, RAMP.amber[2]).hline(10, y + 4, 30, RAMP.amber[4]).hline(10, y + 12, 30, RAMP.amber[1]).ellipse(17, y + 8, 3, 2, RAMP.rubber[2]);
      // Ventoinha
      c.ellipse(21, y + d + 13, 11, 11, INK).ellipse(21, y + d + 13, 10, 10, RAMP.darkSteel[1]);
      for (let blade = 0; blade < 4; blade++) {
        const angle = (blade * Math.PI) / 2 + frame * 0.52;
        c.line(21, y + d + 13, Math.round(21 + Math.cos(angle) * 8), Math.round(y + d + 13 + Math.sin(angle) * 8), RAMP.steel[4]);
        c.line(21, y + d + 13, Math.round(21 + Math.cos(angle + 0.25) * 8), Math.round(y + d + 13 + Math.sin(angle + 0.25) * 8), RAMP.steel[2]);
      }
      c.rect(20, y + d + 12, 3, 3, RAMP.steel[4]);
      // Painel
      c.rect(38, y + d + 4, 32, 17, RAMP.darkSteel[1]).hline(38, y + d + 4, 32, RAMP.steel[4]);
      for (const gx of [41, 51]) {
        c.ellipse(gx + 4, y + d + 11, 4, 4, RAMP.paper[2]).line(gx + 4, y + d + 11, gx + 3 + (frame % 3), y + d + 8, RAMP.red[2]);
      }
      c.rect(61, y + d + 7, 3, 3, frame % 2 ? RAMP.green[4] : RAMP.green[2]).rect(66, y + d + 7, 3, 3, RAMP.amber[3]).rect(61, y + d + 13, 8, 5, RAMP.rubber[1]).rect(63, y + d + 14, 4, 2, RAMP.amber[2]);
    },
    { frameCount: 4, frameMs: 90, object: { kind: 'Generator', label: 'Gerador', requires: 'POWER_OUTAGE', triggers: 'BACKUP_GENERATOR' } },
  );
}

function workbench(): PropSpec {
  const [x, y, w, d, h] = [PAD, 10, 90, 18, 16];
  return prop(98, 52, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.wood, RAMP.paleWood);
    c.rect(x + 6, y + d + 3, w - 12, h - 3, INK, 0.55).rect(x + 12, y + d + 6, 20, 8, RAMP.steel[1]).hline(x + 12, y + d + 6, 20, RAMP.steel[3]);
    // Torno de bancada
    c.rect(9, y - 2, 14, 7, RAMP.sky[1]).hline(9, y - 2, 14, RAMP.sky[3]).rect(12, y + 5, 8, 4, RAMP.steel[1]).hline(4, y + 2, 6, RAMP.steel[4]);
    // Rádio desmontado, com placa e componentes
    c.rect(34, y + 3, 24, 12, RAMP.green[1]).hline(34, y + 3, 24, RAMP.green[2]);
    for (const [px, py, pw, ph, color] of [[36, 5, 5, 3, INK], [43, 5, 3, 5, RAMP.amber[2]], [48, 6, 7, 2, RAMP.steel[4]], [36, 10, 8, 2, RAMP.steel[4]], [47, 10, 4, 3, INK], [53, 10, 3, 3, RAMP.red[2]]] as const) c.rect(px, y + py, pw, ph, color);
    c.line(58, y + 7, 66, y + 4, RAMP.amber[3]).line(58, y + 9, 67, y + 12, RAMP.sky[3]);
    // Ferramentas
    c.line(70, y + 13, 79, y + 5, RAMP.steel[4]).line(71, y + 14, 80, y + 6, RAMP.steel[2]).rect(68, y + 12, 4, 4, RAMP.amber[2]);
    c.rect(83, y + 3, 7, 11, RAMP.rubber[2]).hline(83, y + 3, 7, RAMP.rubber[4]).rect(85, y + 5, 3, 2, RAMP.green[3]);
  });
}

function toolWall(): PropSpec {
  return prop(68, 34, null, (c) => {
    c.rect(2, 2, 62, 28, RAMP.wood[1]).hline(2, 2, 62, RAMP.wood[3]).hline(2, 29, 62, RAMP.wood[0]);
    for (let y = 6; y < 28; y += 4) for (let x = 6; x < 62; x += 4) c.set(x, y, RAMP.wood[0]);
    c.rect(8, 6, 3, 13, RAMP.wood[4]).rect(6, 5, 8, 5, RAMP.steel[3]).hline(6, 5, 8, RAMP.steel[4]);
    c.rect(19, 9, 2, 14, RAMP.steel[3]).ellipse(20, 8, 4, 3, RAMP.steel[4]).ellipse(20, 7, 1.5, 1.5, RAMP.wood[1]);
    for (const [x, color] of [[28, RAMP.amber[3]], [33, RAMP.green[3]], [38, RAMP.sky[3]]] as const) c.rect(x, 6, 3, 7, color).vline(x + 1, 13, 9, RAMP.steel[4]);
    c.rect(45, 6, 14, 4, RAMP.wood[3]).rect(47, 10, 13, 6, RAMP.steel[4]).line(47, 15, 59, 11, RAMP.steel[2]);
    c.ellipse(52, 23, 5, 4, RAMP.rubber[3]).ellipse(52, 23, 3, 2, RAMP.wood[1]);
  });
}

function crate(c: Raster, x: number, y: number): void {
  block(c, x, y, 30, 14, 20, RAMP.wood, RAMP.paleWood);
  c.hline(x + 1, y + 5, 28, RAMP.paleWood[2]).hline(x + 1, y + 9, 28, RAMP.paleWood[2]);
  c.rect(x + 2, y + 16, 26, 16, RAMP.wood[1]).line(x + 3, y + 30, x + 26, y + 17, RAMP.wood[3]).line(x + 3, y + 31, x + 26, y + 18, RAMP.wood[2]);
  c.rect(x, y + 14, 3, 20, RAMP.wood[3]).rect(x + 27, y + 14, 3, 20, RAMP.wood[2]).hline(x, y + 14, 30, RAMP.wood[4]);
  c.rect(x + 11, y + 20, 9, 7, RAMP.wood[2]).rect(x + 13, y + 22, 5, 3, RAMP.green[2]);
}

function barrel(): PropSpec {
  return prop(28, 42, { x: 4, y: 26, width: 20, height: 11 }, (c) => {
    c.ellipse(14, 32, 10, 5, RAMP.petrol[1]).rect(4, 8, 20, 24, RAMP.petrol[2]).rect(4, 8, 4, 24, RAMP.petrol[3]).vline(6, 8, 25, RAMP.petrol[4]).rect(19, 8, 5, 24, RAMP.petrol[1]);
    for (const y of [14, 25]) c.hline(4, y, 20, RAMP.petrol[4], 0.8).hline(4, y + 1, 20, RAMP.petrol[0]);
    c.ellipse(14, 8, 10, 5, RAMP.petrol[3]).ellipse(14, 8, 8, 3.6, RAMP.petrol[2]).ellipse(10, 8, 2, 1.2, RAMP.steel[4]);
    c.rect(10, 17, 8, 7, RAMP.amber[3]).rect(13, 18, 2, 3, INK).rect(13, 22, 2, 1, INK);
  });
}

/** Saída para a superfície: escada de marinheiro presa à parede, sob a escotilha. */
function ladder(): PropSpec {
  return prop(
    46,
    86,
    null,
    (c) => {
    c.rect(4, 2, 36, 12, INK).rect(5, 3, 34, 10, RAMP.sky[1]).rect(9, 3, 26, 7, RAMP.sky[3]).rect(13, 3, 18, 4, RAMP.sky[4]);
    c.rect(3, 13, 38, 4, RAMP.steel[2]).hline(3, 13, 38, RAMP.steel[4]);
    for (let y = 20; y < 80; y += 7) c.rect(12, y, 20, 2, RAMP.steel[3]).hline(12, y, 20, RAMP.steel[4]).hline(12, y + 2, 20, INK, 0.5);
    for (const x of [10, 31]) c.rect(x, 14, 3, 68, RAMP.steel[2]).vline(x, 14, 68, RAMP.steel[4]).vline(x + 2, 14, 68, RAMP.steel[1]);
    },
    // Presa à parede: quem está logo à frente dela aparece por cima.
    { sortOffset: -12 },
  );
}
