import type { Faction } from '@veil/game-config';
import { INK, RAMP } from './palette.js';
import { Raster } from './raster.js';

type Ink = Record<string, number>;

function fromArt(rows: readonly string[], colors: Ink): Raster {
  const c = new Raster(16, 16);
  const left = Math.floor((16 - (rows[0]?.length ?? 0)) / 2);
  const top = Math.floor((16 - rows.length) / 2);
  rows.forEach((row, y) => [...row].forEach((key, x) => colors[key] !== undefined && c.set(left + x, top + y, colors[key])));
  return c.outline(INK);
}

const { amber, green, red, steel } = RAMP;

/** Sinais de 16x16. A forma sempre basta para entender; a cor só reforça. */
export const ICONS: Record<string, Raster> = {
  leader: fromArt(['a....a....a', 'ab..aba..ba', 'abbabbbabba', 'abbbbbbbbba', 'abbbbbbbbba', '.ccccccccc.'], { a: amber[4], b: amber[3], c: amber[1] }),
  team: fromArt(['aaaaaaaaa', '.bbbbbbb.', '..bbbbb..', '...ccc...', '....c....'], { a: green[4], b: green[3], c: green[2] }),
  approve: fromArt(['.........a', '........ab', '.......ab.', 'a.....ab..', 'ba...ab...', '.ba.ab....', '..bab.....', '...b......'], { a: green[4], b: green[3] }),
  reject: fromArt(['a......a', 'ba....ab', '.ba..ab.', '..baab..', '..abba..', '.ab..ba.', 'ab....ba', 'b......b'], { a: amber[4], b: amber[2] }),
  abstain: fromArt(['aaaaaaaa', 'bbbbbbbb'], { a: steel[4], b: steel[2] }),
  waiting: fromArt(['aa..aa..aa', 'bb..bb..bb'], { a: steel[3], b: steel[1] }),
};

/** Medalhões de 28x28 do placar das cinco missões. */
export function missionMedal(state: 'pending' | 'current' | 'success' | 'failure'): Raster {
  const c = new Raster(28, 28);
  const ramp = { pending: RAMP.darkSteel, current: amber, success: green, failure: red }[state];
  c.ellipse(14, 14, 13, 13, INK).ellipse(14, 14, 12, 12, ramp[state === 'pending' ? 3 : 2]);
  c.ellipse(13.4, 13.4, 11, 11, ramp[state === 'pending' ? 4 : 3]).ellipse(14, 14, 10, 10, state === 'pending' || state === 'current' ? RAMP.navy[0] : ramp[0]);
  if (state === 'success') c.draw(ICONS['approve']!, 6, 6);
  if (state === 'failure') {
    // Disco partido: a falha é reconhecível sem depender do vermelho.
    for (let y = 4; y < 24; y++) {
      const x = 14 + [0, 1, 2, 1, 0, -1, -2, -1][y % 8]!;
      c.set(x, y, INK).set(x - 1, y, red[4]).set(x + 1, y, red[2]);
    }
  }
  return c;
}

/** Brasão de 48x48 mostrado na revelação de identidade e no fim da partida. */
export function crest(faction: Faction): Raster {
  const c = new Raster(48, 48);
  const loyal = faction === 'resistance';
  const rim = loyal ? green : red;
  const half = (y: number): number => (y < 26 ? 20 : Math.round(20 * Math.sqrt(Math.max(0, 1 - ((y - 26) / 20) ** 2))));
  const shield = (inset: number, paint: (x: number, y: number) => number): void => {
    for (let y = 2 + inset; y < 46 - inset; y++) {
      const width = Math.min(half(y), half(y + inset)) - inset;
      for (let x = 24 - width; x < 24 + width; x++) c.set(x, y, paint(x, y));
    }
  };
  shield(0, (x) => (x < 24 ? steel[4] : steel[3]));
  shield(1, () => steel[1]);
  shield(3, (x, y) => rim[x + y < 44 ? 2 : 1]);
  shield(4, (x, y) => (loyal ? RAMP.petrol : RAMP.navy)[(x + y) % 12 < 6 ? 1 : 0]);

  if (loyal) {
    for (const [dx, y, length] of [[0, 7, 6], [-8, 11, 4], [8, 11, 4]] as const) c.vline(24 + dx, y, length, green[3]).vline(23 + dx, y, length, green[4]);
    c.ellipse(24, 23, 14, 8, green[3]).ellipse(24, 23, 12, 6, INK).ellipse(24, 23, 6, 6, green[2]).ellipse(24, 23, 5, 5, green[3]).ellipse(24, 23, 2, 2, INK).rect(25, 20, 2, 2, green[4]);
    c.hline(15, 35, 18, green[2]).hline(18, 38, 12, green[1]);
  } else {
    // Máscara: rosto coberto, só os olhos à mostra.
    c.ellipse(24, 24, 13, 14, INK).ellipse(23.5, 23.5, 12, 13, steel[2]).ellipse(23, 21, 10, 9, steel[3]);
    for (let i = 0; i < 8; i++) {
      c.rect(14 + i, 19 + Math.floor(i / 2), 1, 3, i > 1 ? red[3] : INK).rect(33 - i, 19 + Math.floor(i / 2), 1, 3, i > 1 ? red[3] : INK);
      if (i > 3) c.set(14 + i, 19 + Math.floor(i / 2), red[4]).set(33 - i, 19 + Math.floor(i / 2), red[4]);
    }
    c.vline(23, 25, 11, steel[1]).vline(24, 25, 11, steel[2]).hline(18, 32, 11, steel[0]);
  }
  return c.outline(INK);
}
