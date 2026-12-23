import { NETWORK, TICK_MS } from '@veil/game-config';
import type { WorldSnapshot } from '@veil/shared';
import { describe, expect, it } from 'vitest';
import { SnapshotBuffer } from './snapshot-buffer';

const at = (tick: number, x: number): WorldSnapshot => ({ tick, players: [{ id: 1, x, y: 50, facing: 2, motion: 'walk', seq: 0 }] });
const LATENCY = 40;
const arrival = (tick: number, jitter = 0): number => tick * TICK_MS + LATENCY + jitter;

describe('SnapshotBuffer', () => {
  it('interpola entre snapshots com o atraso configurado', () => {
    const buffer = new SnapshotBuffer();
    for (let tick = 0; tick <= 20; tick += 2) buffer.push(at(tick, tick * 3), arrival(tick));
    const now = arrival(11) + NETWORK.interpolationDelayMs;
    expect(buffer.sample(1, now)?.x).toBeCloseTo(33, 5);
  });

  it('produz movimento contínuo mesmo com chegada irregular', () => {
    const buffer = new SnapshotBuffer();
    const jitter = [0, 25, 5, 40, 0, 30, 10];
    let next = 0;
    let previous: number | undefined;
    for (let now = 0; now < 4000; now += 1000 / 60) {
      while (arrival(next, jitter[(next / 2) % jitter.length]) <= now) {
        buffer.push(at(next, next * 3), now);
        next += 2;
      }
      const x = buffer.sample(1, now)?.x;
      if (now > 500 && x !== undefined && previous !== undefined) {
        expect(x - previous).toBeGreaterThanOrEqual(0);
        expect(x - previous).toBeLessThan(3.5);
      }
      previous = x;
    }
  });

  it('segura a última posição quando os snapshots param, sem extrapolar', () => {
    const buffer = new SnapshotBuffer();
    buffer.push(at(0, 0), arrival(0));
    buffer.push(at(2, 6), arrival(2));
    expect(buffer.sample(1, arrival(2) + 5000)?.x).toBe(6);
  });

  it('não desliza o personagem em um reposicionamento', () => {
    const buffer = new SnapshotBuffer();
    buffer.push(at(0, 0), arrival(0));
    buffer.push(at(2, 500), arrival(2));
    expect(buffer.sample(1, arrival(1) + NETWORK.interpolationDelayMs)?.x).toBe(500);
  });

  it('desconhece quem não está no mundo e ignora snapshots antigos', () => {
    const buffer = new SnapshotBuffer();
    expect(buffer.sample(1, 0)).toBeUndefined();
    buffer.push(at(4, 40), arrival(4));
    buffer.push(at(2, 999), arrival(4));
    expect(buffer.sample(1, arrival(9))?.x).toBe(40);
    expect(buffer.sample(7, arrival(9))).toBeUndefined();
  });
});
