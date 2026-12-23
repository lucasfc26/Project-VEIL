import { INK, RAMP } from '../palette.js';
import { Raster } from '../raster.js';
import { block, PAD, prop, type PropSpec } from './kit.js';

const STATES = { closed: 0, open: 3 };

/** Portas deslizantes. A folha some dentro da parede; a colisão só vale com a porta fechada. */
export const DOORS: Record<string, PropSpec> = {
  door: frontDoor(),
  door_side: sideDoor(),
};

/** Passagem norte-sul: duas folhas de frente para a câmera, sob a verga. */
function frontDoor(): PropSpec {
  const [width, height] = [64, 42];
  const leaf = (mirrored: boolean): Raster => {
    const c = new Raster(32, height);
    c.rect(0, 0, 32, height, RAMP.steel[2]).hline(0, 0, 32, RAMP.steel[1]).rect(0, height - 4, 32, 4, RAMP.steel[1]).hline(0, height - 1, 32, INK);
    c.rect(3, 4, 26, 15, RAMP.steel[3]).hline(3, 4, 26, RAMP.steel[4]).rect(3, 18, 26, 1, RAMP.steel[1]);
    c.rect(8, 7, 14, 8, INK).rect(9, 8, 12, 6, RAMP.petrol[1]).line(10, 13, 15, 8, RAMP.petrol[3]).line(13, 13, 18, 8, RAMP.petrol[2]);
    c.rect(0, 22, 32, 5, RAMP.petrol[2]).hline(0, 22, 32, RAMP.petrol[4]).hline(0, 26, 32, RAMP.petrol[0]);
    for (let x = 0; x < 32; x++) for (let y = 33; y < 37; y++) c.set(x, y, (x + y) % 10 < 5 ? RAMP.amber[2] : RAMP.rubber[1]);
    c.vline(31, 0, height, INK).vline(30, 1, height - 2, RAMP.steel[1]).vline(0, 0, height, RAMP.steel[4]);
    c.rect(25, 28, 3, 4, INK).rect(26, 29, 1, 2, RAMP.green[4]);
    if (!mirrored) return c;
    const flipped = new Raster(32, height);
    for (let y = 0; y < height; y++) for (let x = 0; x < 32; x++) flipped.set(31 - x, y, c.colorAt(x, y));
    return flipped;
  };
  const [left, right] = [leaf(false), leaf(true)];
  const spec = prop(
    width,
    height + 2,
    { x: 0, y: height - 10, width, height: 10 },
    (c, frame) => {
      const shift = [0, 10, 20, 27][frame] ?? 0;
      c.draw(left, -shift, 0).draw(right, 32 + shift, 0);
    },
    { frameCount: 4, shadow: false, states: STATES, object: { kind: 'Door', label: 'Porta' } },
  );
  return spec;
}

/** Passagem leste-oeste: a folha é vista de cima e corre para o norte. */
function sideDoor(): PropSpec {
  const [x, w, h, full] = [PAD, 10, 14, 64];
  const base = { x, y: h + PAD, width: w, height: full };
  return prop(
    w + PAD * 2 + 2,
    full + h + PAD * 2,
    base,
    (c, frame) => {
      const depth = [full, 42, 20, 6][frame] ?? full;
      block(c, x, PAD, w, depth, h, RAMP.steel);
      for (let y = 8; y < depth - 4; y += 12) c.rect(x + 3, PAD + y, 4, 6, RAMP.petrol[2]).hline(x + 3, PAD + y, 4, RAMP.petrol[4]);
      c.rect(x + 2, PAD + depth + 4, w - 4, 3, RAMP.amber[2]).set(x + 4, PAD + depth + 9, RAMP.green[4]).set(x + 5, PAD + depth + 9, RAMP.green[4]);
    },
    { frameCount: 4, shadow: false, sortOffset: -60, states: STATES, object: { kind: 'Door', label: 'Porta' } },
  );
}
