import { LOBBY } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { LobbyClock } from './lobby-clock.js';

const table = { eligible: true, players: 5, allReady: false };

describe('começo automático', () => {
  it('conta a partir da mesa mínima e começa no prazo', () => {
    const clock = new LobbyClock();
    expect(clock.advance(0, { ...table, eligible: false })).toBe(false);
    expect(clock.startsAt).toBeNull();
    expect(clock.advance(1000, table)).toBe(false);
    expect(clock.startsAt).toBe(1000 + LOBBY.autoStartMs);
    expect(clock.advance(999 + LOBBY.autoStartMs, table)).toBe(false);
    expect(clock.advance(1000 + LOBBY.autoStartMs, table)).toBe(true);
  });

  it('com todos prontos encurta, e volta ao prazo normal se alguém desistir', () => {
    const clock = new LobbyClock();
    clock.advance(0, table);
    clock.advance(1000, { ...table, allReady: true });
    expect(clock.startsAt).toBe(1000 + LOBBY.autoStartReadyMs);
    clock.advance(2000, { ...table, allReady: true });
    expect(clock.startsAt).toBe(1000 + LOBBY.autoStartReadyMs);
    clock.advance(3000, table);
    expect(clock.startsAt).toBe(LOBBY.autoStartMs);
  });

  it('quem chega no fim da contagem ganha tempo, mas não a recomeça', () => {
    const clock = new LobbyClock();
    clock.advance(0, table);
    clock.advance(1000, { ...table, players: 6 });
    expect(clock.startsAt).toBe(LOBBY.autoStartMs);
    const late = LOBBY.autoStartMs - 1000;
    clock.advance(late, { ...table, players: 7 });
    expect(clock.startsAt).toBe(late + LOBBY.autoStartAfterJoinMs);
  });

  it('desfaz a contagem quando a mesa deixa de servir', () => {
    const clock = new LobbyClock();
    clock.advance(0, table);
    clock.advance(1000, { ...table, eligible: false });
    expect(clock.startsAt).toBeNull();
    clock.advance(5000, table);
    expect(clock.startsAt).toBe(5000 + LOBBY.autoStartMs);
  });
});
