import { NETWORK } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { CommandQueue } from './command-queue.js';

const command = (seq: number) => ({ seq, dx: 1 as const, dy: 0 as const, run: true });

describe('CommandQueue', () => {
  it('aplica um comando por tick em fluxo normal', () => {
    const queue = new CommandQueue();
    for (let seq = 1; seq <= 50; seq++) {
      queue.push(command(seq));
      expect(queue.take().map((c) => c.seq)).toEqual([seq]);
    }
  });

  it('ignora repetição e comandos fora de ordem', () => {
    const queue = new CommandQueue();
    expect(queue.push(command(5))).toBe(true);
    expect(queue.push(command(5))).toBe(false);
    expect(queue.push(command(3))).toBe(false);
    expect(queue.take()).toHaveLength(1);
  });

  it('recupera uma rajada curta após oscilação de rede', () => {
    const queue = new CommandQueue();
    for (let i = 0; i < 8; i++) queue.take();
    for (let seq = 1; seq <= 8; seq++) queue.push(command(seq));
    expect(queue.take().length + queue.take().length + queue.take().length).toBe(8);
  });

  it('quem envia 10x mais comandos não anda mais que o tempo real permite', () => {
    const queue = new CommandQueue();
    let seq = 0;
    let applied = 0;
    const ticks = 300;
    for (let tick = 0; tick < ticks; tick++) {
      for (let i = 0; i < 10; i++) queue.push(command(++seq));
      applied += queue.take().length;
    }
    expect(applied).toBeLessThanOrEqual(ticks + NETWORK.maxStepBurst);
  });
});
