import { seededRandom } from '../raster.js';

/** Ruído suave que se repete a cada `size` pixels, para texturas sem emenda. */
export function periodicNoise(seed: number, size: number, cell: number): (x: number, y: number) => number {
  const cells = size / cell;
  const random = seededRandom(seed);
  const lattice = Array.from({ length: cells * cells }, () => random());
  const at = (cx: number, cy: number): number => lattice[(((cy % cells) + cells) % cells) * cells + (((cx % cells) + cells) % cells)] ?? 0;
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    const tx = smooth(x / cell - cx);
    const ty = smooth(y / cell - cy);
    const top = at(cx, cy) * (1 - tx) + at(cx + 1, cy) * tx;
    const bottom = at(cx, cy + 1) * (1 - tx) + at(cx + 1, cy + 1) * tx;
    return top * (1 - ty) + bottom * ty;
  };
}
