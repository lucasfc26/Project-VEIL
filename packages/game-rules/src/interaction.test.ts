import { INTERACTION } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { CollisionWorld } from './collision-world.js';
import { GatedWorld } from './gated-world.js';
import { distanceToRect } from './geometry.js';
import { facingTowards, isWithinReach } from './interaction.js';
import { stepBody, type Body } from './movement.js';

describe('alcance', () => {
  const area = { x: 100, y: 100, width: 20, height: 10 };

  it('mede até a borda, e zero dentro', () => {
    expect(distanceToRect(110, 105, area)).toBe(0);
    expect(distanceToRect(90, 105, area)).toBe(10);
    expect(distanceToRect(123, 114, area)).toBe(5);
  });

  it('usa os pés do personagem', () => {
    const edge = 120 + INTERACTION.reach;
    expect(isWithinReach({ x: edge, y: 109 }, area)).toBe(true);
    expect(isWithinReach({ x: edge + 1, y: 109 }, area)).toBe(false);
  });
});

it('vira o personagem para o objeto nas oito direções', () => {
  const around = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]] as const;
  expect(around.map(([x, y]) => facingTowards({ x: 0, y: 0 }, { x, y }))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});

describe('portas', () => {
  const base = new CollisionWorld(400, 400, [{ x: 300, y: 0, width: 20, height: 400 }]);
  const door = { x: 200, y: 0, width: 20, height: 400 };
  const start: Body = { x: 150, y: 200, facing: 2, motion: 'idle' };
  const walk = (world: GatedWorld, from: Body, dx: -1 | 1): number => {
    let body = from;
    for (let i = 0; i < 200; i++) body = stepBody(body, { dx, dy: 0, run: true }, world);
    return body.x;
  };

  it('fechada barra a passagem pelos dois lados; aberta, só a parede barra', () => {
    const world = new GatedWorld(base);
    world.setGates([door]);
    expect(walk(world, start, 1)).toBe(200 - 7);
    expect(walk(world, { ...start, x: 280 }, -1)).toBe(220 + 7);
    expect(world.isFree({ x: 205, y: 50, width: 14, height: 8 })).toBe(false);
    world.setGates([]);
    expect(walk(world, start, 1)).toBe(300 - 7);
    expect(world.isFree({ x: 205, y: 50, width: 14, height: 8 })).toBe(true);
  });
});
