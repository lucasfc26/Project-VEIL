import { TICK_MS, type Facing } from '@veil/game-config';
import { CollisionWorld, stepBody, type Axis, type Body, type MoveIntent } from '@veil/game-rules';
import type { MoveCommand } from '@veil/shared';
import { describe, expect, it } from 'vitest';
import { Predictor } from './predictor';

const start: Body = { x: 100, y: 100, facing: 0 as Facing, motion: 'idle' };
const world = new CollisionWorld(640, 640, [{ x: 180, y: 0, width: 32, height: 640 }]);
const right: MoveIntent = { dx: 1, dy: 0, run: true };
const stop: MoveIntent = { dx: 0, dy: 0, run: false };

describe('Predictor', () => {
  it('parado não gera comandos; ao parar, avisa uma vez', () => {
    const predictor = new Predictor(world, start, 0);
    expect(predictor.step(stop)).toBeNull();
    expect(predictor.step(right)?.seq).toBe(1);
    expect(predictor.step(stop)).toEqual({ seq: 2, ...stop });
    expect(predictor.step(stop)).toBeNull();
  });

  it('com latência e sem divergência, a confirmação não desloca o personagem', () => {
    const predictor = new Predictor(world, start, 0);
    const latencyTicks = 6;
    const inFlight: MoveCommand[] = [];
    let server = start;
    for (let tick = 0; tick < 200; tick++) {
      const intent: MoveIntent = { dx: ((Math.floor(tick / 17) % 3) - 1) as Axis, dy: ((Math.floor(tick / 11) % 3) - 1) as Axis, run: tick % 40 < 20 };
      const command = predictor.step(intent);
      if (command) inFlight.push(command);
      const predicted = predictor.body;
      if (inFlight.length > latencyTicks) {
        const processed = inFlight.shift()!;
        server = stepBody(server, processed, world);
        predictor.reconcile(server, processed.seq);
      }
      expect(predictor.body).toEqual(predicted);
      expect(predictor.renderPosition(1, TICK_MS)).toEqual({ x: predicted.x, y: predicted.y });
    }
  });

  it('dilui uma correção pequena e converge para o servidor', () => {
    const predictor = new Predictor(world, start, 0);
    predictor.reconcile({ ...start, x: 110 }, 0);
    expect(predictor.body.x).toBe(110);
    const first = predictor.renderPosition(1, 16).x;
    expect(first).toBeGreaterThan(100);
    expect(first).toBeLessThan(104);
    let last = first;
    for (let i = 0; i < 60; i++) last = predictor.renderPosition(1, 16).x;
    expect(last).toBeCloseTo(110, 2);
  });

  it('aplica na hora uma correção grande', () => {
    const predictor = new Predictor(world, start, 0);
    predictor.reconcile({ ...start, y: 400 }, 0);
    expect(predictor.renderPosition(1, 16).y).toBe(400);
  });

  it('sentado, não sai do assento até o servidor confirmar que se levantou', () => {
    const predictor = new Predictor(world, start, 0);
    const seat: Body = { ...start, x: 120, y: 90, facing: 4 };
    predictor.reconcile(seat, 0, true);
    expect(predictor.body).toMatchObject({ x: 120, y: 90, facing: 4 });

    expect(predictor.step(right)?.seq).toBe(1);
    expect(predictor.body).toMatchObject({ x: 120, y: 90 });
    const stood = stepBody(start, right, world);
    predictor.reconcile(stood, 1);
    expect(predictor.body).toMatchObject({ x: stood.x, y: stood.y });
  });
});
