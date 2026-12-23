import { MOVEMENT, TICK_RATE } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { CollisionWorld } from './collision-world.js';
import type { Rect } from './geometry.js';
import { bodyHitbox, stepBody, type Axis, type Body, type MoveIntent } from './movement.js';

const at = (x: number, y: number): Body => ({ x, y, facing: 0, motion: 'idle' });
const go = (dx: Axis, dy: Axis, run = false): MoveIntent => ({ dx, dy, run });
const world = (...solids: Rect[]): CollisionWorld => new CollisionWorld(640, 640, solids);

function steps(body: Body, intent: MoveIntent, map: CollisionWorld, count: number): Body {
  for (let i = 0; i < count; i++) body = stepBody(body, intent, map);
  return body;
}

describe('stepBody', () => {
  it('anda e corre nas velocidades configuradas', () => {
    expect(steps(at(100, 100), go(1, 0), world(), TICK_RATE).x).toBeCloseTo(100 + MOVEMENT.walkSpeed, 0);
    expect(steps(at(100, 100), go(1, 0, true), world(), TICK_RATE).x).toBeCloseTo(100 + MOVEMENT.runSpeed, 0);
  });

  it('não é mais rápido na diagonal', () => {
    const end = steps(at(100, 100), go(1, 1, true), world(), TICK_RATE);
    expect(Math.hypot(end.x - 100, end.y - 100)).toBeLessThanOrEqual(MOVEMENT.runSpeed * 1.01);
  });

  it.each([
    [0, 1, 0], [1, 1, 1], [1, 0, 2], [1, -1, 3], [0, -1, 4], [-1, -1, 5], [-1, 0, 6], [-1, 1, 7],
  ] as const)('direção (%i, %i) olha para %i', (dx, dy, facing) => {
    expect(stepBody(at(300, 300), go(dx, dy), world()).facing).toBe(facing);
  });

  it('parar mantém a direção e a posição', () => {
    const walking = stepBody(at(300, 300), go(-1, 0), world());
    expect(stepBody(walking, go(0, 0), world())).toEqual({ ...walking, motion: 'idle' });
  });

  it('encosta na parede sem atravessar nem deixar folga', () => {
    const wall = { x: 200, y: 0, width: 32, height: 640 };
    const fromLeft = steps(at(150, 100), go(1, 0, true), world(wall), 90);
    expect(fromLeft.x).toBe(wall.x - MOVEMENT.hitbox.width / 2);
    const fromRight = steps(at(300, 100), go(-1, 0, true), world(wall), 90);
    expect(fromRight.x).toBe(wall.x + wall.width + MOVEMENT.hitbox.width / 2);
  });

  it('desliza ao longo da parede na diagonal', () => {
    const wall = { x: 200, y: 0, width: 32, height: 640 };
    const end = steps(at(190, 100), go(1, 1), world(wall), 30);
    expect(end.x).toBe(wall.x - MOVEMENT.hitbox.width / 2);
    expect(end.y).toBeGreaterThan(140);
  });

  it('não sai dos limites do mapa', () => {
    const end = steps(at(20, 20), go(-1, -1, true), world(), 120);
    expect(bodyHitbox(end.x, end.y)).toMatchObject({ x: 0, y: 0 });
  });

  it('nunca termina dentro de um sólido, com qualquer sequência de entradas', () => {
    let seed = 7;
    const random = (n: number): number => (seed = (seed * 48271) % 2147483647) % n;
    const solids = Array.from({ length: 60 }, () => ({ x: random(600), y: random(600), width: 6 + random(60), height: 6 + random(60) }));
    const map = world(...solids);
    let body: ReturnType<typeof at>;
    do body = at(20 + random(600), 20 + random(600));
    while (!map.isFree(bodyHitbox(body.x, body.y)));
    for (let i = 0; i < 20_000; i++) {
      body = stepBody(body, go((random(3) - 1) as Axis, (random(3) - 1) as Axis, random(2) === 1), map);
      if (!map.isFree(bodyHitbox(body.x, body.y))) expect.fail(`preso em (${body.x}, ${body.y}) no passo ${i}`);
    }
  });
});
