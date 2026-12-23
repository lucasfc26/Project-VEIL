import type { Emote } from '@veil/game-config';
import { INK, RAMP } from './palette.js';
import { Raster } from './raster.js';

/** Desenhos de 11 × 11. Cada letra é uma cor de `COLORS`. */
const GLYPHS: Record<Emote, readonly string[]> = {
  agree: ['...........', '.........g.', '........gg.', '.......gg..', 'g.....gg...', 'gg...gg....', '.gg.gg.....', '..ggg......', '...g.......', '...........', '...........'],
  disagree: ['...........', '.aa.....aa.', '..aa...aa..', '...aa.aa...', '....aaa....', '....aaa....', '...aa.aa...', '..aa...aa..', '.aa.....aa.', '...........', '...........'],
  question: ['...pppp....', '..pp..pp...', '..pp..pp...', '......pp...', '.....pp....', '....pp.....', '....pp.....', '...........', '....pp.....', '....pp.....', '...........'],
  alert: ['....aaa....', '....aaa....', '....aaa....', '....aaa....', '....aaa....', '.....a.....', '.....a.....', '...........', '....aaa....', '....aaa....', '...........'],
  laugh: ['..yyyyyyy..', '.yyyyyyyyy.', 'yyiyyyyyiyy', 'yiyiyyyiyiy', 'yyyyyyyyyyy', 'yyyyyyyyyyy', 'yiiiiiiiiiy', 'yipppppppiy', '.yirrrrriy.', '..yyiiiyy..', '...........'],
  suspect: ['...........', '...........', '..ppppppp..', '.ppppppppp.', 'ppppiiipppp', 'iiiiigiiiii', 'ppppiiipppp', '.ppppppppp.', '..ppppppp..', '...........', '...........'],
  celebrate: ['.....y.....', '.....y.....', '....yyy....', 'yyyyyyyyyyy', '.yyyyyyyyy.', '..yyyyyyy..', '..yyyyyyy..', '.yyyy.yyyy.', '.yy.....yy.', '...........', '...........'],
  defeat: ['...sssss...', '..sssssss..', '.sssssssss.', '.ssssssssss', '.ssssssssss', '...........', '..b...b....', '.b...b...b.', '....b...b..', '...b...b...', '...........'],
  salute: ['...........', '.....p.....', '....ppp....', '...pp.pp...', '..pp...pp..', '.pp..p..pp.', '....ppp....', '...pp.pp...', '..pp...pp..', '.pp.....pp.', '...........'],
  hush: ['..yyyyyyy..', '.yyyyyyyyy.', 'yyiyyyyyiyy', 'yyiyyyyyiyy', 'yyyyypyyyyy', 'yyyyypyyyyy', 'yyiiipiiiyy', 'yyyyypyyyyy', '.yyyyppyyy.', '..yyyppyy..', '....ppp....'],
  dance: ['....bbbbbbb', '....bbbbbbb', '....b.....b', '....b.....b', '....b.....b', '....b.....b', '..bbb...bbb', '.bbbb..bbbb', '.bbbb..bbbb', '..bb....bb.', '...........'],
};
const COLORS: Record<string, number> = {
  g: RAMP.green[3],
  a: RAMP.amber[3],
  y: RAMP.amber[4],
  p: RAMP.paper[4],
  s: RAMP.steel[4],
  b: RAMP.sky[3],
  r: RAMP.red[2],
  i: INK,
};

/** Balão com o desenho do emote e a ponta voltada para o personagem. */
export function emoteBalloon(emote: Emote): Raster {
  const c = new Raster(21, 23);
  c.rect(2, 1, 17, 18, INK).rect(1, 2, 19, 16, INK).rect(2, 2, 17, 16, RAMP.steel[2]).rect(3, 3, 15, 14, RAMP.navy[1]).hline(2, 2, 17, RAMP.steel[4]);
  for (let i = 0; i < 4; i++) c.hline(7 + i, 18 + i, 7 - i * 2, INK);
  c.hline(8, 17, 5, RAMP.navy[1]).hline(9, 18, 3, RAMP.navy[1]).set(10, 19, RAMP.navy[1]);
  GLYPHS[emote].forEach((row, y) => [...row].forEach((code, x) => COLORS[code] !== undefined && c.set(x + 5, y + 5, COLORS[code])));
  return c;
}

/** Tecla E, ao lado do nome do objeto ao alcance. */
export function interactKey(): Raster {
  const c = new Raster(13, 14);
  c.rect(1, 0, 11, 14, INK).rect(0, 1, 13, 12, INK).rect(1, 1, 11, 12, RAMP.paper[1]).rect(1, 1, 11, 9, RAMP.paper[3]).hline(1, 1, 11, RAMP.paper[4]);
  return c.vline(5, 3, 5, INK).hline(5, 3, 4, INK).hline(5, 5, 3, INK).hline(5, 7, 4, INK);
}

/** Seta sobre o objeto que a tecla E vai usar. */
export function focusMarker(): Raster {
  const c = new Raster(11, 8);
  for (let i = 0; i < 5; i++) c.hline(i, i + 1, 11 - i * 2, INK);
  c.hline(0, 0, 11, INK).set(5, 6, INK);
  for (let i = 0; i < 4; i++) c.hline(1 + i, i + 1, 9 - i * 2, i === 0 ? RAMP.amber[4] : RAMP.amber[3]);
  return c.set(5, 5, RAMP.amber[2]);
}

/** Losango sobre um objetivo da operação: âmbar para tarefa, verde para o ponto de decisão. */
export function objectiveMarker(kind: 'task' | 'decision'): Raster {
  const c = new Raster(13, 13);
  const ramp = kind === 'task' ? RAMP.amber : RAMP.green;
  for (let y = 0; y < 13; y++) {
    for (let x = 0; x < 13; x++) {
      const distance = Math.abs(x - 6) + Math.abs(y - 6);
      if (distance <= 6) c.set(x, y, distance === 6 ? INK : distance === 5 ? ramp[4] : distance >= 3 ? ramp[2] : INK);
    }
  }
  if (kind === 'task') return c.vline(6, 4, 3, ramp[4]).set(6, 8, ramp[4]);
  return c.set(4, 6, ramp[4]).set(5, 7, ramp[4]).set(6, 6, ramp[4]).set(7, 5, ramp[4]).set(8, 4, ramp[4]);
}

/** Fumaça: disco pontilhado em quatro tons, sem degradê contínuo. */
export function smoke(): Raster {
  const c = new Raster(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const distance = Math.hypot(x - 15.5, y - 15.5) / 16 + Math.sin(x * 0.9) * Math.cos(y * 0.7) * 0.08;
      const level = Math.floor((1 - distance) * 4 + ((x + y) % 2) * 0.5);
      if (level > 0) c.set(x, y, RAMP.steel[4], Math.min(level, 3) * 0.2);
    }
  }
  return c;
}

export const dust = (): Raster => new Raster(2, 2).set(0, 0, 0xffffff).set(1, 0, 0xffffff, 0.5).set(0, 1, 0xffffff, 0.5);

export const spark = (): Raster => new Raster(3, 3).rect(1, 0, 1, 3, RAMP.amber[4]).rect(0, 1, 3, 1, RAMP.amber[4]).set(1, 1, 0xffffff);
