import { INK, RAMP } from './palette.js';
import { Raster } from './raster.js';

/** Peças de interface em 9 fatias (fatia de 8 px), usadas como border-image pelo @veil/ui. */
export function panel(): Raster {
  const c = new Raster(32, 32);
  c.rect(1, 0, 30, 32, INK).rect(0, 1, 32, 30, INK).rect(1, 1, 30, 30, RAMP.steel[2]).hline(1, 1, 30, RAMP.steel[4]).vline(1, 1, 30, RAMP.steel[3]);
  c.hline(1, 30, 30, RAMP.steel[0]).vline(30, 1, 30, RAMP.steel[1]).rect(3, 3, 26, 26, INK).rect(4, 4, 24, 24, RAMP.navy[1]);
  c.hline(4, 4, 24, 0x0b131e).vline(4, 4, 24, 0x0b131e);
  for (const [x, y] of [[2, 2], [28, 2], [2, 28], [28, 28]] as const) c.rect(x, y, 2, 2, RAMP.steel[4]).set(x + 1, y + 1, RAMP.steel[0]);
  return c;
}

export function button(state: 'idle' | 'hover' | 'active' | 'disabled'): Raster {
  const c = new Raster(24, 24);
  const ramp = state === 'disabled' ? RAMP.darkSteel : state === 'idle' ? RAMP.petrol : RAMP.green;
  const pressed = state === 'active';
  c.rect(1, 0, 22, 24, INK).rect(0, 1, 24, 22, INK);
  c.rect(1, 1, 22, 22, ramp[pressed ? 1 : 2]);
  if (pressed) c.hline(1, 1, 22, ramp[0]).hline(1, 2, 22, ramp[0]);
  else c.hline(1, 1, 22, ramp[4]).vline(1, 1, 19, ramp[3]).rect(1, 20, 22, 3, ramp[0]).hline(1, 19, 22, ramp[1]);
  return c;
}

export function field(): Raster {
  const c = new Raster(24, 24);
  c.rect(1, 0, 22, 24, RAMP.steel[2]).rect(0, 1, 24, 22, RAMP.steel[2]).rect(1, 1, 22, 22, 0x070b11).hline(1, 1, 22, INK).hline(1, 22, 22, RAMP.steel[1]);
  return c;
}

/** Emblema: um olho parcialmente coberto por um véu diagonal. */
export function emblem(): Raster {
  const c = new Raster(48, 48);
  c.ellipse(24, 25, 21, 13, RAMP.green[3]).ellipse(24, 25, 18, 10, RAMP.navy[0]);
  c.ellipse(24, 25, 9, 9, RAMP.green[2]).ellipse(24, 25, 7, 7, RAMP.green[3]).ellipse(24, 25, 4, 4, INK).rect(26, 21, 3, 3, RAMP.green[4]);
  for (let y = 4; y < 40; y++) {
    const edge = 46 - y;
    for (let x = 2; x < Math.min(edge, 46); x++) {
      if (y < 9 + Math.abs(x - 24) * 0.25) continue;
      const fold = (x + y * 2) % 9;
      c.set(x, y, fold < 2 ? RAMP.petrol[3] : fold < 6 ? RAMP.petrol[2] : RAMP.petrol[1]);
    }
    c.set(edge, y, y >= 9 ? RAMP.green[4] : 0, y >= 9 && edge < 46 ? 1 : 0);
  }
  return c.outline(INK);
}
