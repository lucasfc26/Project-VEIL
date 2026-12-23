import { DEFAULT_APPEARANCE, DEFAULT_SETTINGS, LOBBY, NETWORK, ROOM } from '@veil/game-config';
import type { PublicLobbyState } from '@veil/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../config/env.js';
import { MapRepository } from '../world/map.repository.js';
import { GameRoom } from './game-room.js';

const maps = new MapRepository(loadEnv({}));
/** Folga para o relógio com que a sala nasce, que é o do sistema. */
const SLACK = 1000;

let room: GameRoom;
let start: number;
const open = { ...DEFAULT_SETTINGS, open: true };
const enter = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => {
    const player = room.join(`Jogador ${i}`, DEFAULT_APPEARANCE, `conexao-${i}`);
    if (typeof player === 'string') throw new Error(player);
    return player.id;
  });
const lobby = (): PublicLobbyState => room.game.viewFor(1).state as PublicLobbyState;

beforeEach(() => {
  room = new GameRoom('ABC23', maps, open);
  start = Date.now();
});

describe('sala aberta', () => {
  it('começa sozinha, mesmo com anfitrião e jogadores sem se declarar prontos', () => {
    enter(ROOM.minPlayersToStart);
    room.advance(start);
    expect(lobby().startsInMs).toBe(LOBBY.autoStartMs);
    room.advance(start + LOBBY.autoStartMs - 1);
    expect(room.game.phase).toBe('WAITING');
    room.advance(start + LOBBY.autoStartMs);
    expect(room.game.phase).toBe('PREPARATION');
  });

  it('com todos prontos começa antes', () => {
    const [, ...others] = enter(ROOM.minPlayersToStart);
    for (const id of others) room.game.setReady(id, true);
    room.advance(start);
    room.advance(start + LOBBY.autoStartReadyMs);
    expect(room.game.phase).toBe('PREPARATION');
  });

  it('não começa enquanto alguém pode estar voltando de uma queda', () => {
    enter(ROOM.minPlayersToStart + 1);
    room.advance(start);
    const drop = start + LOBBY.autoStartMs - 1000;
    room.disconnect(6, 'conexao-5', drop);
    room.advance(start + LOBBY.autoStartMs);
    expect(room.game.phase).toBe('WAITING');
    room.advance(drop + NETWORK.reconnectGraceMs);
    room.advance(drop + NETWORK.reconnectGraceMs + 1);
    expect(room.game.phase).toBe('PREPARATION');
    expect(room.roster()).toHaveLength(ROOM.minPlayersToStart);
  });

  it('não conta com gente de menos, regra inválida ou servidor encerrando', () => {
    enter(ROOM.minPlayersToStart - 1);
    room.advance(start);
    expect(lobby().startsInMs).toBeNull();
    enter(0);
    room.join('Mais um', DEFAULT_APPEARANCE, 'outra');
    room.game.configure(1, { ...open, infiltrators: 4 });
    room.advance(start);
    expect(lobby().startsInMs).toBeNull();
    room.game.configure(1, open);
    room.advance(start);
    expect(lobby().startsInMs).toBe(LOBBY.autoStartMs);
    room.game.suspend();
    room.advance(start + LOBBY.autoStartMs);
    expect(room.game.phase).toBe('WAITING');
    expect(room.game.start(1, start)).toBe('SERVER_RESTARTING');
  });

  it('libera a vaga de quem está parado, e só dela', () => {
    enter(3);
    const later = start + LOBBY.idleOpenMs + SLACK;
    room.touch(2, later);
    room.enqueue(3, { seq: 1, dx: 1, dy: 0, run: false });
    room.advance(later - 1);
    expect(room.roster().map(({ id }) => id)).toEqual([2, 3]);
    expect(room.advance(later).removed).toEqual([]);
  });
});

describe('sala fechada', () => {
  it('só o anfitrião começa, e esperar os amigos não custa a vaga', () => {
    room = new GameRoom('ABC24', maps);
    enter(ROOM.minPlayersToStart);
    room.advance(start + LOBBY.idleOpenMs + SLACK);
    expect(lobby().startsInMs).toBeNull();
    expect(room.roster()).toHaveLength(ROOM.minPlayersToStart);
    expect(room.advance(start + LOBBY.idleClosedMs + SLACK).removed).toHaveLength(ROOM.minPlayersToStart);
    expect(room.isEmpty).toBe(true);
  });
});
