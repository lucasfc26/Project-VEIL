import type { MinigameKind } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { assignTasks, type TaskStation } from './tasks.js';

const kinds: MinigameKind[] = ['circuit', 'breakers', 'panel'];
const stations: TaskStation[] = Array.from({ length: 10 }, (_, i) => ({ id: `ponto-${i}`, minigame: kinds[i % 3]! }));
const random = (max: number): number => Math.floor(Math.random() * max);

describe('distribuição de tarefas', () => {
  it('dá a mesma quantidade a todos, sem repetir ponto nem minigame', () => {
    for (let round = 0; round < 200; round++) {
      const tasks = assignTasks([1, 2, 3, 4, 5], stations, 2, random);
      const all = [...tasks.values()];
      expect(all.map((own) => own.length)).toEqual([2, 2, 2, 2, 2]);
      expect(new Set(all.flat().map(({ id }) => id)).size).toBe(10);
      for (const own of all) expect(new Set(own.map(({ minigame }) => minigame)).size).toBe(2);
    }
  });

  it('recusa um mapa com pontos de menos', () => {
    expect(() => assignTasks([1, 2, 3, 4, 5], stations.slice(0, 9), 2, random)).toThrow(RangeError);
  });
});
