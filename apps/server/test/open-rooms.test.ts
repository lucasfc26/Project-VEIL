import type { INestApplication } from '@nestjs/common';
import { DEFAULT_SETTINGS, ROOM } from '@veil/game-config';
import { afterAll, beforeAll, describe, expect, it, type TestContext } from 'vitest';
import { startServer, TestClient, until, unwrap } from './harness.js';

let app: INestApplication;
let url: string;
beforeAll(async () => ({ app, url } = await startServer()));
afterAll(() => app.close());

const connect = (context: Pick<TestContext, 'onTestFinished'>): TestClient => {
  const client = new TestClient(url);
  context.onTestFinished(() => client.close());
  return client;
};

/** Em sequência: todos os testes disputam as mesmas salas abertas do servidor. */
describe('salas abertas', () => {
  it('JOGAR reúne desconhecidos na mesma sala e nunca cai em uma sala fechada', async (context) => {
    const closed = unwrap(await connect(context).create('Reservado'));
    const first = unwrap(await connect(context).quick('Ana'));
    const second = unwrap(await connect(context).quick('Bia'));
    expect(first.room.code).toBe(second.room.code);
    expect(first.room.code).not.toBe(closed.room.code);
    expect(first.game.settings.open).toBe(true);
    expect(closed.game.settings.open).toBe(false);
  });

  it('um nome repetido ou uma sala cheia levam a outra sala, em vez de um erro', async (context) => {
    const codes: string[] = [];
    for (let i = 0; i <= ROOM.maxPlayers; i++) codes.push(unwrap(await connect(context).quick(`Cheia ${i}`)).room.code);
    expect(new Set(codes).size).toBe(2);
    const ana = unwrap(await connect(context).quick('Gêmea'));
    const twin = unwrap(await connect(context).quick('Gêmea'));
    expect(twin.room.code).not.toBe(ana.room.code);
  });

  it('o anfitrião fecha a sala, e a partir daí só entra quem tem o código', async (context) => {
    const host = connect(context);
    const { room } = unwrap(await host.create('Anfitriã'));
    expect(await host.socket.emitWithAck('room:configure', { ...DEFAULT_SETTINGS, open: true })).toEqual({ ok: true });
    expect(await host.socket.emitWithAck('room:configure', DEFAULT_SETTINGS)).toEqual({ ok: true });
    expect(unwrap(await connect(context).quick('Curiosa')).room.code).not.toBe(room.code);
    expect(unwrap(await connect(context).join(room.code, 'Convidada')).room.code).toBe(room.code);
  });
});

describe('filtro na conversa', () => {
  it('cobre termos ofensivos para todos, inclusive para quem escreveu', async (context) => {
    const ana = connect(context);
    const { room } = unwrap(await ana.create('Ana'));
    const bia = connect(context);
    unwrap(await bia.join(room.code, 'Bia'));
    expect(await ana.say('global', 'você é nazista, Bia')).toEqual({ ok: true });
    await until(() => bia.chat.length === 1 && ana.chat.length === 1, 'mensagem nos dois lados');
    expect([ana.chat[0]?.text, bia.chat[0]?.text]).toEqual(['você é *******, Bia', 'você é *******, Bia']);
  });

  it('nomes ofensivos não entram', async (context) => {
    expect(await connect(context).create('n4zi')).toEqual({ ok: false, error: 'NAME_NOT_ALLOWED' });
  });
});
