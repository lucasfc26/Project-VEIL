import type { ColorRamp } from '@veil/game-config';
import { INK, RAMP } from '../palette.js';
import { block, footprint, PAD, prop, type PropSpec } from './kit.js';

export const QUARTERS: Record<string, PropSpec> = {
  bed_petrol: bed(RAMP.petrol),
  bed_olive: bed(RAMP.cloth),
  bed_rust: bed([0x2b1a1a, 0x4a2b25, 0x6f4233, 0x935d45, 0xb8805f]),
  trunk: trunk(),
  nightstand: nightstand(),
  clothesline: clothesline(),
  hatch: hatch(),
};

/** Cama de campanha, com a cabeceira ao norte. Senta-se aos pés. */
function bed(blanket: ColorRamp): PropSpec {
  const [x, y, w, d, h] = [PAD, 14, 34, 46, 9];
  const draw = (c: Parameters<Parameters<typeof prop>[3]>[0]): void => {
    c.rect(x, 2, w, 14, RAMP.steel[2]).hline(x, 2, w, RAMP.steel[4]).hline(x, 3, w, RAMP.steel[3]);
    for (let bar = x + 5; bar < x + w - 3; bar += 6) c.vline(bar, 5, 9, RAMP.steel[1]).vline(bar + 1, 5, 9, RAMP.steel[3]);
    block(c, x, y, w, d, h, RAMP.steel);
    c.rect(x + 2, y, w - 4, d, RAMP.paper[2]).hline(x + 2, y, w - 4, RAMP.paper[3]);
    c.rect(x + 6, y + 2, w - 12, 10, RAMP.paper[4]).hline(x + 6, y + 11, w - 12, RAMP.paper[1]).vline(x + w - 7, y + 2, 10, RAMP.paper[2]).hline(x + 10, y + 7, 8, RAMP.paper[2]);
    c.rect(x + 1, y + 17, w - 2, d - 15, blanket[2]).rect(x + 1, y + 17, w - 2, 5, blanket[3]).hline(x + 1, y + 17, w - 2, blanket[4]).hline(x + 1, y + 22, w - 2, blanket[1]);
    c.line(x + 8, y + 27, x + 14, y + 41, blanket[1]).line(x + 24, y + 25, x + 21, y + 38, blanket[1]).line(x + 25, y + 25, x + 22, y + 38, blanket[3], 0.7);
    c.rect(x + 1, y + d, w - 2, 5, blanket[1]).hline(x + 1, y + d, w - 2, blanket[3], 0.6);
    c.rect(x + 1, y + d + 5, 3, 4, RAMP.steel[2]).rect(x + w - 4, y + d + 5, 3, 4, RAMP.steel[2]).rect(x + 5, y + d + 5, w - 10, 3, INK, 0.5);
  };
  return prop(42, 74, { x, y: 22, width: w, height: 47 }, draw, { sortOffset: -22, object: { kind: 'Chair', label: 'Cama', seats: '20,64,s' } });
}

function trunk(): PropSpec {
  const [x, y, w, d, h] = [PAD, 6, 36, 11, 12];
  return prop(44, 34, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.cloth);
    for (const px of [x + 5, x + w - 8]) c.rect(px, y, 3, d + h, RAMP.wood[2]).vline(px, y, d + h, RAMP.wood[4]);
    c.rect(x + 16, y + d - 1, 5, 5, RAMP.steel[4]).rect(x + 17, y + d + 1, 3, 2, INK).hline(x, y + d + 4, w, RAMP.cloth[0], 0.6);
  });
}

function nightstand(): PropSpec {
  const [x, y, w, d, h] = [PAD, 14, 22, 10, 13];
  return prop(30, 42, footprint(x, y, w, d, h), (c) => {
    block(c, x, y, w, d, h, RAMP.wood);
    c.rect(x + 3, y + d + 3, w - 6, 7, RAMP.wood[1]).rect(x + 9, y + d + 6, 4, 1, RAMP.amber[3]);
    c.vline(x + 7, y - 4, 9, RAMP.steel[4]).rect(x + 3, y - 10, 9, 6, RAMP.amber[2]).hline(x + 3, y - 10, 9, RAMP.amber[4]).hline(x + 4, y - 5, 7, RAMP.amber[4]);
    c.rect(x + 13, y + 3, 7, 5, RAMP.paper[2]).vline(x + 16, y + 3, 5, RAMP.steel[2]).hline(x + 13, y + 3, 7, RAMP.paper[4]);
  });
}

/** Varal preso à parede: gente mora aqui. */
function clothesline(): PropSpec {
  return prop(92, 34, null, (c) => {
    c.rect(2, 3, 3, 4, RAMP.steel[4]).rect(86, 3, 3, 4, RAMP.steel[4]).line(4, 5, 45, 8, RAMP.paper[1]).line(45, 8, 87, 5, RAMP.paper[1]);
    for (const [px, w, h, ramp] of [[10, 13, 17, RAMP.petrol], [27, 9, 13, RAMP.paper], [40, 15, 20, RAMP.cloth], [59, 8, 12, RAMP.wood], [70, 12, 16, RAMP.steel]] as const) {
      const top = 7 + (px > 20 && px < 65 ? 1 : 0);
      c.rect(px, top, w, h, ramp[2]).hline(px, top, w, ramp[4]).vline(px, top, h, ramp[3]).vline(px + w - 1, top, h, ramp[1]).vline(px + Math.floor(w / 2), top + 4, h - 5, ramp[1]);
      c.rect(px + 2, top - 1, 1, 3, RAMP.amber[3]).rect(px + w - 3, top - 1, 1, 3, RAMP.amber[3]);
    }
  });
}

/** Alçapão de um túnel de serviço. */
function hatch(): PropSpec {
  return prop(
    44,
    36,
    null,
    (c) => {
      c.rect(2, 2, 40, 32, RAMP.steel[1]).rect(3, 3, 38, 30, RAMP.steel[2]).hline(3, 3, 38, RAMP.steel[4]).vline(3, 3, 30, RAMP.steel[3]).hline(3, 32, 38, RAMP.steel[0]);
      c.rect(7, 7, 30, 22, RAMP.darkSteel[2]).hline(7, 7, 30, INK).vline(7, 7, 22, INK);
      for (let y = 9; y < 28; y += 4) for (let x = 9 + ((y >> 2) % 2) * 3; x < 35; x += 6) c.line(x, y + 1, x + 2, y, RAMP.steel[3]);
      c.rect(17, 14, 10, 7, INK).rect(18, 15, 8, 5, RAMP.steel[1]).rect(19, 17, 6, 2, RAMP.amber[3]).hline(19, 17, 6, RAMP.amber[4]);
      for (const [x, y] of [[4, 4], [38, 4], [4, 30], [38, 30]] as const) c.rect(x, y, 2, 2, RAMP.steel[4]);
    },
    { flat: true, object: { kind: 'Passage', label: 'Túnel de serviço', seats: '22,22,s' } },
  );
}
