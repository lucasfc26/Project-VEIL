import { INTERACTION, MOVEMENT, type Facing } from '@veil/game-config';
import { distanceToRect, type Rect } from './geometry.js';

/** Distância dos pés do personagem à área de um objeto. */
export function distanceToObject(body: { readonly x: number; readonly y: number }, area: Rect): number {
  return distanceToRect(body.x, body.y - MOVEMENT.hitbox.height / 2, area);
}

export function isWithinReach(body: { readonly x: number; readonly y: number }, area: Rect, tolerance = 0): boolean {
  return distanceToObject(body, area) <= INTERACTION.reach + tolerance;
}

/** Direção mais próxima de quem está em `from` olhando para `to`. */
export function facingTowards(from: { readonly x: number; readonly y: number }, to: { readonly x: number; readonly y: number }): Facing {
  const eighths = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4));
  return ((2 - eighths + 8) % 8) as Facing;
}
