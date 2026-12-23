import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { autoplay } from '../scripts/bot-brain.js';
import { sealAction, sealVote } from '@veil/shared';
import { autoMission, gather as gatherIn, placeAt, startServer, TestClient, until, unwrap, type Seat } from './harness.js';

let app: INestApplication;
let url: string;
beforeAll(async () => ({ app, url } = await startServer()));
afterAll(() => app.close());

type OnFinished = (cleanup: () => void) => void;

/** Testes simultâneos passam o `onTestFinished` do próprio contexto: o global não sabe de qual deles se trata. */
function connect(onFinished: OnFinished = onTestFinished): TestClient {
  const client = new TestClient(url);
  onFinished(() => client.close());
  return client;
}

const gather = (count: number, onFinished: OnFinished = onTestFinished): Promise<Seat[]> => gatherIn(url, { onTestFinished: onFinished }, count);

async function startMatch(count: number, onFinished?: OnFinished): Promise<Seat[]> {
  const seats = await gather(count, onFinished);
  for (const { client } of seats.slice(1)) expect(await client.socket.emitWithAck('room:ready', { ready: true })).toEqual({ ok: true });
  expect(await seats[0]!.client.socket.emitWithAck('room:start')).toEqual({ ok: true });
  await until(() => seats.every(({ client }) => client.match), 'partida iniciada para todos');
  return seats;
}

const isInfiltrator = ({ client }: Seat): boolean => client.game?.self?.faction === 'infiltrator';

describe('sala de espera', () => {
  it('só o anfitrião inicia, com cinco jogadores e todos prontos', async () => {
    const seats = await gather(4);
    const [host, guest] = seats as [Seat, Seat];
    expect(await guest.client.socket.emitWithAck('room:start')).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    expect(await host.client.socket.emitWithAck('room:start')).toEqual({ ok: false, error: 'NOT_ENOUGH_PLAYERS' });
    const fifth = connect();
    unwrap(await fifth.join(host.session.room.code, 'Quinta'));
    expect(await host.client.socket.emitWithAck('room:start')).toEqual({ ok: false, error: 'PLAYERS_NOT_READY' });
    await until(() => host.client.game, 'estado da sala');
    expect(host.client.game).toMatchObject({ state: { phase: 'WAITING', hostId: host.id }, self: null });
  });

  it('o anfitrião muda quando sai', async () => {
    const [host, guest] = (await gather(2)) as [Seat, Seat];
    host.client.socket.emit('room:leave');
    await until(() => guest.client.game?.state.phase === 'WAITING' && guest.client.game.state.hostId === guest.id, 'novo anfitrião');
  });

  it('comandos de partida são recusados fora dela', async () => {
    const [host] = (await gather(1)) as [Seat];
    expect(await host.client.socket.emitWithAck('vote:cast', sealVote({ step: 1, approve: true }))).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    expect(await connect().socket.emitWithAck('room:start')).toEqual({ ok: false, error: 'NOT_IN_ROOM' });
  });
});

describe('partida pela rede', () => {
  it.concurrent.for([5, 6, 7, 8, 9, 10])(
    '%i jogadores jogam até o fim e ninguém recebe segredo alheio',
    { timeout: 30_000 },
    async (count, context) => {
      const seats = await startMatch(count, context.onTestFinished);
      const infiltrators = seats.filter(isInfiltrator).map(({ id }) => id);
      const stops = seats.flatMap((seat) => [autoplay(seat.client.socket, seat.id, () => seat.client.game, () => 0), autoMission(app, seat)]);
      context.onTestFinished(() => stops.forEach((stop) => stop()));
      await until(() => seats.every(({ client }) => client.match?.phase === 'FINISHED'), 'fim da partida', 25_000);

      const endings = new Set(seats.map(({ client }) => JSON.stringify(client.match?.outcome)));
      expect(endings.size).toBe(1);
      expect([...(seats[0]!.client.match?.outcome?.infiltrators ?? [])].sort()).toEqual([...infiltrators].sort());

      for (const { client } of seats.filter((seat) => !isInfiltrator(seat))) {
        const ending = client.received.findIndex((message) => message.includes('"phase":"FINISHED"'));
        const before = client.received.slice(0, ending).filter((message) => message.startsWith('["game:state"'));
        expect(before.length).toBeGreaterThan(10);
        for (const message of before) expect(message).not.toMatch(/"infiltrator"|"sabotage"/);
      }
    },
  );

  it('recusa sabotagem da Resistência, payload adulterado e voto repetido', async () => {
    const seats = await startMatch(5);
    const loyal = seats.filter((seat) => !isInfiltrator(seat)).slice(0, 2);
    const state = () => seats[0]!.client.match!;
    const everyone = async (): Promise<void> => {
      const { step } = state();
      await Promise.all(seats.map(({ client }) => client.socket.emitWithAck('game:ready', { step })));
      await until(() => seats.every(({ client }) => client.match!.step > step), 'próxima fase');
    };
    await everyone();
    await everyone();
    const leader = seats.find(({ id }) => id === state().leaderId)!;
    const members = loyal.map(({ id }) => id);
    expect(await leader.client.socket.emitWithAck('team:propose', { step: state().step, members, confirm: true })).toEqual({ ok: true });
    await until(() => state().phase === 'DISCUSSION', 'discussão');
    await everyone();

    const ballot = sealVote({ step: state().step, approve: true });
    expect(await leader.client.socket.emitWithAck('vote:cast', { ...ballot, playerId: 1 } as never)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    expect(await leader.client.socket.emitWithAck('vote:cast', ballot)).toEqual({ ok: true });
    expect(await leader.client.socket.emitWithAck('vote:cast', { ...ballot, approve: false })).toEqual({ ok: false, error: 'ALREADY_DONE' });
    await Promise.all(seats.filter((seat) => seat !== leader).map(({ client }) => client.socket.emitWithAck('vote:cast', ballot)));
    await until(() => state().votesRevealed, 'votos revelados');
    await everyone();

    expect(state().phase).toBe('MISSION');
    const { step } = state();
    const agent = loyal[0]!.client;
    expect(await agent.socket.emitWithAck('mission:action', sealAction({ step, action: 'success' }))).toEqual({ ok: false, error: 'NOT_AT_POINT' });
    await until(() => agent.entry, 'chegada à operação');
    placeAt(app, loyal[0]!, 'uplink');
    expect(await agent.interact('uplink')).toEqual({ ok: true });
    expect(await agent.socket.emitWithAck('mission:action', sealAction({ step, action: 'sabotage', method: 0 }))).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    expect(await agent.socket.emitWithAck('mission:action', { step, action: 'explode' } as never)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    expect(await agent.socket.emitWithAck('mission:action', sealAction({ step, action: 'success' }))).toEqual({ ok: true });
  });

  it('quem cai volta com a mesma identidade; quem é de fora não entra', async () => {
    const seats = await startMatch(5);
    const { client, session } = seats[2]!;
    const { self } = client.game!;
    client.close();
    expect(await connect().join(session.room.code, 'Curiosa')).toEqual({ ok: false, error: 'MATCH_IN_PROGRESS' });
    const back = unwrap(await connect().resume(session.room.code, session.sessionToken));
    expect(back.game.self).toEqual(self);
    expect(back.game.state.phase).toBe('PREPARATION');
  });

  it('quem sai no meio mantém a cadeira na mesa, mas não pode mais voltar', async () => {
    const seats = await startMatch(5);
    const { client, session, id } = seats[1]!;
    client.socket.emit('room:leave');
    const watcher = seats[0]!.client;
    await until(() => watcher.roster.some((entry) => entry.id === id && !entry.connected), 'saída visível');
    expect(watcher.match?.order).toContain(id);
    expect(await connect().resume(session.room.code, session.sessionToken)).toEqual({ ok: false, error: 'SESSION_EXPIRED' });
    // A mesa segue sem ele: os quatro restantes bastam para avançar.
    const { step } = watcher.match!;
    for (const seat of seats) if (seat.id !== id) await seat.client.socket.emitWithAck('game:ready', { step });
    await until(() => watcher.match?.phase === 'EXPLORATION', 'exploração');
  });
});
