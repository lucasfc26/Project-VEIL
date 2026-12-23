import type { INestApplication } from '@nestjs/common';
import { CHAT_RANGES } from '@veil/game-config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { gather, startServer, TestClient, until, unwrap, wait, type Seat } from './harness.js';

let app: INestApplication;
let url: string;
beforeAll(async () => ({ app, url } = await startServer()));
afterAll(() => app.close());

describe.concurrent('conversa', () => {
  it('na sala de espera todos ouvem o canal geral; ninguém tem o secreto', async (context) => {
    const [ana, bia] = (await gather(url, context, 2)) as [Seat, Seat];
    expect(await ana.client.say('global', '  olá,   célula ')).toEqual({ ok: true });
    await until(() => bia.client.chat.length === 1, 'mensagem para Bia');
    expect(bia.client.chat[0]).toMatchObject({ channel: 'global', from: ana.id, name: 'Jogador 1', text: 'olá, célula' });
    expect(await ana.client.say('secret', 'psiu')).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    expect(await ana.client.say('global', '   ')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
  });

  it('a voz só chega a quem está perto', { timeout: 20_000 }, async (context) => {
    const [ana, bia, caio] = (await gather(url, context, 3)) as [Seat, Seat, Seat];
    await Promise.all([ana.client.goTo(app, ana.session, 'notice-board'), bia.client.goTo(app, bia.session, 'desk-operations'), caio.client.goTo(app, caio.session, 'desk-operations')]);
    const distance = (from: Seat, to: Seat): number => {
      const [a, b] = [ana.client.position(from.id)!, ana.client.position(to.id)!];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    expect(distance(ana, bia)).toBeGreaterThan(CHAT_RANGES.normal);
    expect(distance(bia, caio)).toBeLessThan(CHAT_RANGES.normal);
    expect(await ana.client.say('proximity', 'alguém aí?')).toEqual({ ok: true });
    expect(await bia.client.say('proximity', 'só nós aqui')).toEqual({ ok: true });
    await until(() => caio.client.chat.length === 1, 'Caio ouve Bia');
    await wait(100);
    expect(caio.client.chat.map(({ from }) => from)).toEqual([bia.id]);
    expect(ana.client.chat.map(({ from }) => from)).toEqual([ana.id]);
  });

  it('quem reconecta recebe de volta só o que já podia ler', async (context) => {
    const [ana, bia] = (await gather(url, context, 2)) as [Seat, Seat];
    await ana.client.say('global', 'antes da queda');
    await until(() => bia.client.chat.length === 1, 'mensagem para Bia');
    bia.client.close();
    await until(() => ana.client.roster.some(({ id, connected }) => id === bia.id && !connected), 'queda de Bia');
    await ana.client.say('global', 'durante a queda');
    const back = new TestClient(url);
    context.onTestFinished(() => back.close());
    const resumed = unwrap(await back.resume(bia.session.room.code, bia.session.sessionToken));
    expect(resumed.chat.map(({ text }) => text)).toEqual(['antes da queda']);
  });

  it('limita rajadas de mensagens e de emotes', async (context) => {
    const [{ client }] = (await gather(url, context, 1)) as [Seat];
    const sent = [];
    for (let i = 0; i < 9; i++) sent.push(await client.say('global', `mensagem ${i}`));
    expect(sent.at(-1)).toEqual({ ok: false, error: 'RATE_LIMITED' });
    const waved = [];
    for (let i = 0; i < 5; i++) waved.push(await client.socket.emitWithAck('player:emote', { emote: 'laugh' }));
    expect(waved.at(-1)).toEqual({ ok: false, error: 'RATE_LIMITED' });
    expect(client.emotes.length).toBeGreaterThan(0);
  });

  it('o canal secreto não deixa rastro para a Resistência', { timeout: 20_000 }, async (context) => {
    const seats = await gather(url, context, 7);
    for (const { client } of seats.slice(1)) await client.socket.emitWithAck('room:ready', { ready: true });
    expect(await seats[0]!.client.socket.emitWithAck('room:start')).toEqual({ ok: true });
    await until(() => seats.every(({ client }) => client.game?.self), 'identidades entregues');
    const spies = seats.filter(({ client }) => client.game?.self?.faction === 'infiltrator');
    const loyal = seats.filter((seat) => !spies.includes(seat));
    expect(spies).toHaveLength(3);
    const seen = loyal.map(({ client }) => client.received.length);

    expect(await spies[0]!.client.say('secret', 'sou eu, o terceiro')).toEqual({ ok: true });
    await until(() => spies.every(({ client }) => client.chat.some(({ channel }) => channel === 'secret')), 'recado aos infiltrados');
    expect(await loyal[0]!.client.say('secret', 'e eu?')).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    await wait(300);
    loyal.forEach(({ client }, i) => {
      const since = client.received.slice(seen[i]).map((raw) => JSON.parse(raw) as [string, unknown]);
      expect(since.filter(([event]) => event !== 'world:snapshot' && event !== 'world:event')).toEqual([]);
      expect(since.some((message) => JSON.stringify(message).includes('activity'))).toBe(false);
    });
  });
});
