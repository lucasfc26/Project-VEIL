import { MOVEMENT, TICK_RATE, type Facing, type Motion } from '@veil/game-config';
import type { Obstacles } from './collision-world.js';
import type { Rect } from './geometry.js';

export type Axis = -1 | 0 | 1;

/** O que o jogador quer fazer. Nunca contém posição nem velocidade. */
export interface MoveIntent {
  readonly dx: Axis;
  readonly dy: Axis;
  readonly run: boolean;
}

export interface Body {
  /** Centro dos pés, em pixels do mapa. */
  readonly x: number;
  readonly y: number;
  readonly facing: Facing;
  readonly motion: Motion;
}

/** Indexado por `(dy + 1) * 3 + (dx + 1)`; o centro (parado) não é consultado. */
const FACING_BY_AXIS: readonly Facing[] = [5, 4, 3, 6, 0, 2, 7, 0, 1];

export function facingFor(dx: Axis, dy: Axis, current: Facing): Facing {
  if (dx === 0 && dy === 0) return current;
  return FACING_BY_AXIS[(dy + 1) * 3 + (dx + 1)] ?? current;
}

export function bodyHitbox(x: number, y: number): Rect {
  const { width, height } = MOVEMENT.hitbox;
  return { x: x - width / 2, y: y - height, width, height };
}

/**
 * Avança um personagem exatamente um tick. Função determinística: o servidor a usa como
 * autoridade e o cliente como predição, com o mesmo resultado para a mesma entrada.
 */
export function stepBody(body: Body, intent: MoveIntent, world: Obstacles): Body {
  const { dx, dy, run } = intent;
  if (dx === 0 && dy === 0) return body.motion === 'idle' ? body : { ...body, motion: 'idle' };

  const speed = (run ? MOVEMENT.runSpeed : MOVEMENT.walkSpeed) / TICK_RATE;
  const distance = dx !== 0 && dy !== 0 ? speed * Math.SQRT1_2 : speed;

  const box = bodyHitbox(body.x, body.y);
  const boxX = world.sweepX(box, quantize(dx * distance));
  const boxY = world.sweepY({ ...box, x: boxX }, quantize(dy * distance));

  return {
    x: boxX + box.width / 2,
    y: boxY + box.height,
    facing: facingFor(dx, dy, body.facing),
    motion: run ? 'run' : 'walk',
  };
}

function quantize(value: number): number {
  return Math.round(value * MOVEMENT.subpixels) / MOVEMENT.subpixels;
}
