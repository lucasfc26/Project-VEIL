import type { INestApplication } from '@nestjs/common';
import { MISSION, OPERATION_SPECS } from '@veil/game-config';
import { solvePuzzle } from '@veil/game-rules';
import { sealAction, sealVote } from '@veil/shared';
import { afterAll, beforeAll, describe, expect, it, type TestContext } from 'vitest';
import { gather, placeAt, startServer, TestClient, until, unwrap, wait, type Seat } from './harness.js';

let app: INestApplication;
let url: string;
beforeAll(async () => ({ app, url } = await startServer()));
afterAll(() => app.close());

const FIELD = OPERATION_SPECS.BLACKOUT.mapId;
const isInfiltrator = ({ client }: Seat): boolean => client.game?.self?.faction === 'infiltrator';

/** Mesa de cinco com a primeira equipe já dentro da operação. A equipe leva um infiltrado e um membro da Resistência. */
async function onMission(context: TestContext): Promise<{ seats: Seat[]; spy: Seat; loyal: Seat; outsiders: Seat[] }> {
  const seats = await gather(url, context, 5);
  for (const { client } of seats.slice(1)) await client.socket.emitWithAck('room:ready', { ready: true });
  expect(await seats[0]!.client.socket.emitWithAck('room:start')).toEqual({ ok: true });
  await until(() => seats.every(({ client }) => client.match), 'partida iniciada');
  const state = () => seats[0]!.client.match!;
  const all = async (send: (seat: Seat, step: number) => Promise<unknown>): Promise<void> => {
    const { step } = state();
    await Promise.all(seats.map((seat) => send(seat, step)));
    await until(() => seats.every(({ client }) => client.match!.step > step || client.match!.votesRevealed), 'próxima fase');
  };
  const ready = () => all(({ client }, step) => client.socket.emitWithAck('game:ready', { step }));
  await ready();
  await ready();
  const spy = seats.find(isInfiltrator)!;
  const loyal = seats.find((seat) => !isInfiltrator(seat))!;
  const leader = seats.find(({ id }) => id === state().leaderId)!;
  expect(await leader.client.socket.emitWithAck('team:propose', { step: state().step, members: [spy.id, loyal.id], confirm: true })).toEqual({ ok: true });
  await until(() => state().phase === 'DISCUSSION', 'discussão');
  await ready();
  await all(({ client }, step) => client.socket.emitWithAck('vote:cast', sealVote({ step, approve: true })));
  const { step } = state();
  await Promise.all(seats.map(({ client }) => client.socket.emitWithAck('game:ready', { step })));
  await until(() => seats.every(({ client }) => client.match!.phase === 'MISSION') && spy.client.entry && loyal.client.entry, 'equipe na operação');
  return { seats, spy, loyal, outsiders: seats.filter((seat) => seat !== spy && seat !== loyal) };
}

const work = async (seat: Seat, objectId: string): Promise<void> => {
  placeAt(app, seat, objectId);
  expect(await seat.client.interact(objectId)).toEqual({ ok: true });
};

describe.concurrent('operação', () => {
  it('a equipe vai para outro mapa, e quem ficou não recebe nada de lá', async (context) => {
    const { spy, loyal, outsiders } = await onMission(context);
    expect(spy.client.entry).toMatchObject({ mapId: FIELD, self: { id: spy.id } });
    for (const { client } of outsiders) expect(client.entry).toBeUndefined();

    const marks = new Map(outsiders.map(({ client }) => [client, client.received.length]));
    const taskId = loyal.client.game!.self!.mission!.tasks[0]!.id;
    await work(loyal, taskId);
    placeAt(app, spy, taskId);
    await spy.client.walk(0, 1, 3);
    expect(await spy.client.socket.emitWithAck('player:emote', { emote: 'alert' })).toEqual({ ok: true });
    expect(await spy.client.say('proximity', 'Cheguei.')).toEqual({ ok: true });
    await until(() => loyal.client.emotes.length === 1 && loyal.client.chat.some(({ text }) => text === 'Cheguei.'), 'emote e fala dentro da operação');
    await wait(200);

    const inside = loyal.client.snapshot!.players.map(({ id }) => id).sort();
    expect(inside).toEqual([spy.id, loyal.id].sort());
    for (const { client } of outsiders) {
      expect(client.snapshot!.players.map(({ id }) => id).sort()).toEqual(outsiders.map(({ id }) => id).sort());
      const since = client.received.slice(marks.get(client));
      expect(since.filter((message) => !message.startsWith('["world:snapshot"') && !message.startsWith('["world:event"'))).toEqual([]);
      for (const message of client.received) expect(message).not.toMatch(/puzzle|circuit-|breakers-|panel-control|power-plant/);
    }
  });

  it('cada um recebe só as próprias tarefas, e elas exigem estar no ponto certo', async (context) => {
    const { spy, loyal } = await onMission(context);
    const { step } = loyal.client.match!;
    const [task] = loyal.client.game!.self!.mission!.tasks;
    const { id: taskId, puzzle } = task!;
    const answer = [...solvePuzzle(puzzle)];
    expect(spy.client.received.some((message) => message.includes(`"${taskId}"`) && message.startsWith('["game:state"'))).toBe(false);

    const send = (seat: Seat, body: object) => seat.client.socket.emitWithAck('mission:solve', { step, taskId, answer, ...body });
    expect(await send(loyal, {})).toEqual({ ok: false, error: 'NOT_AT_POINT' });
    placeAt(app, spy, taskId);
    expect(await spy.client.interact(taskId)).toEqual({ ok: false, error: 'UNAVAILABLE' });
    expect(await send(spy, {})).toEqual({ ok: false, error: 'NOT_ALLOWED' });

    await work(loyal, taskId);
    expect(await send(loyal, { answer: [-1] })).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    expect(await send(loyal, { answer: [200, 200] })).toEqual({ ok: false, error: 'WRONG_ANSWER' });
    expect(await send(loyal, {})).toEqual({ ok: true });
    await until(() => spy.client.game?.self?.mission?.team.done === 1, 'andamento da equipe');
    expect(await loyal.client.interact(taskId)).toEqual({ ok: false, error: 'UNAVAILABLE' });
  });

  it('na metade das tarefas o evento da operação atinge só quem está nela', async (context) => {
    const { spy, loyal, outsiders } = await onMission(context);
    const { step } = loyal.client.match!;
    for (const { id: taskId, puzzle } of loyal.client.game!.self!.mission!.tasks) {
      await work(loyal, taskId);
      expect(await loyal.client.socket.emitWithAck('mission:solve', { step, taskId, answer: [...solvePuzzle(puzzle)] })).toEqual({ ok: true });
    }
    expect(MISSION.eventAtProgress).toBe(0.5);
    await until(() => [spy, loyal].every(({ client }) => client.environment?.event === OPERATION_SPECS.BLACKOUT.event), 'evento na operação');
    for (const { client } of outsiders) expect(client.environment?.event ?? null).toBeNull();
  });

  it('o ponto de decisão atende os dois ao mesmo tempo, e todos voltam à base com o resultado', async (context) => {
    const { seats, spy, loyal, outsiders } = await onMission(context);
    const { step } = loyal.client.match!;
    for (const seat of [spy, loyal]) await work(seat, 'uplink');
    expect(await loyal.client.socket.emitWithAck('mission:action', sealAction({ step, action: 'success' }))).toEqual({ ok: true });
    expect(await loyal.client.interact('uplink')).toEqual({ ok: false, error: 'UNAVAILABLE' });
    expect(await spy.client.socket.emitWithAck('mission:action', sealAction({ step, action: 'sabotage', method: 2 }))).toEqual({ ok: true });
    await until(() => seats.every(({ client }) => client.match?.phase === 'RESULTS'), 'resultado');
    expect(outsiders[0]!.client.match!.missions[0]!.result).toEqual({ success: false, sabotages: 1, methods: [2], tasks: { done: 0, total: 4 } });
    await until(() => seats.every(({ client }) => client.snapshot?.players.length === 5), 'todos juntos na base');
    expect(spy.client.entry?.mapId).toBe('headquarters');
  });

  it('quem cai durante a operação volta para dentro dela', async (context) => {
    const { loyal } = await onMission(context);
    const { client, session, id } = loyal;
    const { tasks } = client.game!.self!.mission!;
    client.close();
    const again = new TestClient(url);
    context.onTestFinished(() => again.close());
    const back = unwrap(await again.resume(session.room.code, session.sessionToken));
    expect(back.room.mapId).toBe(FIELD);
    expect(back.self.id).toBe(id);
    expect(back.game.self!.mission!.tasks).toEqual(tasks);
  });
});
