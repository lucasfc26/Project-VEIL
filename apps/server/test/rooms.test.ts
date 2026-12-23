import type { INestApplication } from '@nestjs/common';
import { MOVEMENT, ROOM } from '@veil/game-config';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { startServer, TestClient, until, unwrap, wait } from './harness.js';

let app: INestApplication;
let url: string;
const clients: TestClient[] = [];
const connect = (headers?: Record<string, string>): TestClient => {
  const client = new TestClient(url, headers);
  clients.push(client);
  return client;
};

beforeAll(async () => ({ app, url } = await startServer()));
afterAll(() => app.close());
afterEach(() => clients.splice(0).forEach((client) => client.close()));

describe('entrada em sala', () => {
  it('cria, entra por código e avisa os presentes', async () => {
    const ana = connect();
    const { room } = unwrap(await ana.create('Ana'));
    expect(room.code).toHaveLength(ROOM.codeLength);
    unwrap(await connect().join(room.code.toLowerCase(), 'Bia'));
    await until(() => ana.roster.length === 2, 'Bia na lista de Ana');
    expect(ana.roster.map((entry) => entry.name)).toEqual(['Ana', 'Bia']);
  });

  it('aceita dez jogadores em spawns distintos e recusa o décimo primeiro', async () => {
    const { room, self } = unwrap(await connect().create('P1'));
    const spawns = new Set([`${self.x},${self.y}`]);
    for (let i = 2; i <= ROOM.maxPlayers; i++) {
      const joined = unwrap(await connect().join(room.code, `Player ${i}`));
      spawns.add(`${joined.self.x},${joined.self.y}`);
    }
    expect(spawns.size).toBe(ROOM.maxPlayers);
    expect(await connect().join(room.code, 'Excedente')).toEqual({ ok: false, error: 'ROOM_FULL' });
  });

  it('recusa sala inexistente, nome repetido, payload inválido e segunda entrada', async () => {
    const ana = connect();
    const { room } = unwrap(await ana.create('Ana'));
    expect(await connect().join('ZZZZZ', 'Bia')).toEqual({ ok: false, error: 'ROOM_NOT_FOUND' });
    expect(await connect().join(room.code, 'ANA')).toEqual({ ok: false, error: 'NAME_TAKEN' });
    expect(await connect().join(room.code, '<b>x</b>')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    expect(await ana.create('Outra')).toEqual({ ok: false, error: 'ALREADY_IN_ROOM' });
  });

  it('limita tentativas repetidas de entrar em salas', async () => {
    const attacker = connect();
    const results = [];
    for (let i = 0; i < 9; i++) results.push(await attacker.join('ZZZZZ', 'Bruto'));
    expect(results.at(-1)).toEqual({ ok: false, error: 'RATE_LIMITED' });
  });

  it('sair libera a vaga na hora e encerra a sala vazia', async () => {
    const ana = connect();
    const { room } = unwrap(await ana.create('Ana'));
    ana.socket.emit('room:leave');
    await wait(60);
    expect(await connect().join(room.code, 'Bia')).toEqual({ ok: false, error: 'ROOM_NOT_FOUND' });
  });

  it('recusa conexão de origem não autorizada', async () => {
    const intruder = connect({ origin: 'https://exemplo-malicioso.test' });
    await expect(intruder.create('Eva')).rejects.toThrow();
    expect(intruder.socket.connected).toBe(false);
  });
});

describe('movimentação autoritativa', () => {
  it('o servidor calcula a posição e todos a recebem', async () => {
    const [ana, bia] = [connect(), connect()];
    const { room, self } = unwrap(await ana.create('Ana'));
    unwrap(await bia.join(room.code, 'Bia'));
    await ana.walk(1, 0, 15);
    await until(() => ana.ack === 15, 'confirmação do último comando');
    const seen = await until(() => bia.position(self.id), 'Ana no snapshot de Bia');
    expect(seen.x - self.x).toBeCloseTo(15 * (MOVEMENT.walkSpeed / 30), 1);
    await until(() => bia.position(self.id)?.motion === 'idle', 'Ana parada após silêncio');
  });

  it('inundar o servidor de comandos não acelera o personagem', async () => {
    const cheater = connect();
    const { self } = unwrap(await cheater.create('Flash'));
    await until(() => cheater.snapshot, 'primeiro snapshot');
    const startTick = cheater.snapshot!.tick;
    for (let i = 0; i < 400; i++) cheater.socket.emit('player:move', { seq: ++cheater.seq, dx: -1, dy: 0, run: true });
    await wait(700);
    const ticks = cheater.snapshot!.tick - startTick;
    const moved = self.x - cheater.position(self.id)!.x;
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThanOrEqual((ticks + 12) * (MOVEMENT.runSpeed / 30));
  });

  it('ignora posição e velocidade enviadas pelo cliente', async () => {
    const cheater = connect();
    const { self } = unwrap(await cheater.create('Teleporte'));
    const forged = [{ seq: 1, dx: 50, dy: 0, run: true }, { seq: 2, dx: 1, dy: 0, run: true, x: 5, y: 5 }, 'lixo', null];
    for (const payload of forged) cheater.socket.emit('player:move', payload as never);
    await wait(200);
    expect(cheater.position(self.id)).toMatchObject({ x: self.x, y: self.y });
  });
});

describe('reconexão', () => {
  it('retoma a vaga, a posição e a numeração após queda', async () => {
    const [ana, bia] = [connect(), connect()];
    const { room } = unwrap(await ana.create('Ana'));
    const session = unwrap(await bia.join(room.code, 'Bia'));
    await bia.walk(-1, 0, 10);
    await until(() => bia.ack === 10, 'movimento de Bia');
    const before = bia.position(session.self.id)!;
    bia.close();
    await until(() => ana.roster.some((entry) => entry.name === 'Bia' && !entry.connected), 'Bia marcada como desconectada');

    const back = unwrap(await connect().resume(room.code, session.sessionToken));
    expect(back.self).toMatchObject({ id: session.self.id, x: before.x, y: before.y });
    expect(back.lastSeq).toBe(10);
    await until(() => ana.roster.every((entry) => entry.connected), 'Bia de volta');
  });

  it('uma segunda conexão com o mesmo token substitui a primeira', async () => {
    const first = connect();
    const { room, sessionToken, self } = unwrap(await first.create('Ana'));
    let replaced = false;
    first.socket.on('session:replaced', () => (replaced = true));
    const second = connect();
    unwrap(await second.resume(room.code, sessionToken));
    await until(() => replaced && !first.socket.connected, 'primeira conexão encerrada');
    await wait(50);
    expect(second.roster).toEqual([expect.objectContaining({ id: self.id, connected: true })]);
  });

  it('recusa token inválido', async () => {
    const { room } = unwrap(await connect().create('Ana'));
    expect(await connect().resume(room.code, '7f9c2f3e-1f43-4c44-9a55-0a5a3b0f6d11')).toEqual({ ok: false, error: 'SESSION_EXPIRED' });
  });
});

it('nenhum token de sessão chega a outro jogador', async () => {
  const [ana, bia] = [connect(), connect()];
  const a = unwrap(await ana.create('Ana'));
  const b = unwrap(await bia.join(a.room.code, 'Bia'));
  await ana.walk(1, 0, 6);
  await wait(100);
  expect(ana.received.join()).not.toContain(b.sessionToken);
  expect(bia.received.join()).not.toContain(a.sessionToken);
  expect(JSON.stringify(b.roster)).not.toMatch(/token|connectionId|session/i);
});
