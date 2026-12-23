export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Volume e lado de um som do mapa para quem está em `listener`. Além de `radius`, silêncio. */
export function spatial(source: Point, listener: Point, radius: number): { gain: number; pan: number } {
  const distance = Math.hypot(source.x - listener.x, source.y - listener.y);
  const near = Math.max(0, 1 - distance / radius);
  return { gain: near * near, pan: Math.max(-1, Math.min(1, (source.x - listener.x) / radius)) * 0.7 };
}

/** O ouvido percebe volume em escala não linear: o meio do controle deve soar como metade. */
export const loudness = (volume: number): number => volume * volume;
