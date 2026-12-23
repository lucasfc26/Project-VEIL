import type { INestApplication } from '@nestjs/common';
import { DEFAULT_SETTINGS } from '@veil/game-config';
import type { PlayerId } from '@veil/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RoomRegistry } from '../src/rooms/room.registry.js';
import { gather, startServer, until, type Seat, type TestClient } from './harness.js';

let app: INestApplication;
let url: string;
beforeAll(async () => ({ app, url } = await startServer()));
afterAll(() => app.close());

const activityOf = (client: TestClient, id: PlayerId): string | undefined => client.snapshot?.players.find((player) => player.id === id)?.activity;

describe.concurrent('base interativa', () => {
  it('fora de alcance, inexistente ou sem evento, o uso é recusado', async (context) => {
    const [{ client }] = (await gather(url, context, 1)) as [Seat];
    expect(await client.interact('door-armory')).toEqual({ ok: false, error: 'OUT_OF_REACH' });
    expect(await client.interact('nao-existe')).toEqual({ ok: false, error: 'UNAVAILABLE' });
    expect(await client.interact('electrical-panel')).toEqual({ ok: false, error: 'UNAVAILABLE' });
    expect(await client.socket.emitWithAck('player:interact', { objectId: 7 } as never)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
  });

  it('uma cadeira só aceita uma pessoa, e todos a veem sentada até levantar', async (context) => {
    const [ana, bia] = (await gather(url, context, 2)) as [Seat, Seat];
    const chair = 'desk-operations';
    await ana.client.goTo(app, ana.session, chair);
    await bia.client.goTo(app, bia.session, chair);
    expect(await ana.client.interact(chair)).toEqual({ ok: true });
    expect(await bia.client.interact(chair)).toEqual({ ok: false, error: 'BUSY' });
    await until(() => activityOf(bia.client, ana.id) === 'read', 'leitura visível para Bia');
    await until(() => bia.client.objects.busy.includes(chair), 'objeto ocupado para Bia');
    await ana.client.walk(0, 1, 3);
    await until(() => activityOf(bia.client, ana.id) === undefined, 'Ana largou o documento');
    expect(await bia.client.interact(chair)).toEqual({ ok: true });
  });

  it('a porta fechada barra a passagem e a aberta não', { timeout: 20_000 }, async (context) => {
    const [{ client, session, id }] = (await gather(url, context, 1)) as [Seat];
    const door = 'door-laboratory';
    expect(session.objects.states[door]).toBe('closed');
    // No corredor, de frente para o meio do vão.
    await client.goTo(app, session, { x: 256, y: 536 });
    const before = client.position(id)!;
    await client.walk(0, -1, 25);
    await until(() => client.ack === client.seq, 'passos processados');
    const blocked = client.position(id)!;
    expect(before.y - blocked.y).toBeLessThan(30);
    expect(await client.interact(door)).toEqual({ ok: true });
    await until(() => client.objects.states[door] === 'open', 'porta aberta');
    await client.walk(0, -1, 25);
    await until(() => client.ack === client.seq, 'passos processados');
    expect(blocked.y - client.position(id)!.y).toBeGreaterThan(50);
  });

  it('só o anfitrião configura, e a escolha chega a todos', async (context) => {
    const [ana, bia] = (await gather(url, context, 2)) as [Seat, Seat];
    const settings = { ...DEFAULT_SETTINGS, chatRange: 'near' as const, infiltrators: 1 };
    expect(await bia.client.socket.emitWithAck('room:configure', settings)).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    expect(await ana.client.socket.emitWithAck('room:configure', settings)).toEqual({ ok: true });
    await until(() => bia.client.game?.settings.chatRange === 'near', 'configuração para Bia');
    expect(bia.client.game?.settings).toEqual(settings);
    expect(await ana.client.socket.emitWithAck('room:configure', { ...settings, extra: 1 } as never)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
  });

  it('uma quantidade inválida de infiltrados impede o início', async (context) => {
    const seats = await gather(url, context, 7);
    const [host] = seats as [Seat];
    expect(await host.client.socket.emitWithAck('room:configure', { ...DEFAULT_SETTINGS, infiltrators: 1 })).toEqual({ ok: true });
    for (const { client } of seats.slice(1)) await client.socket.emitWithAck('room:ready', { ready: true });
    expect(await host.client.socket.emitWithAck('room:start')).toEqual({ ok: false, error: 'INVALID_SETTINGS' });
    expect(await host.client.socket.emitWithAck('room:configure', { ...DEFAULT_SETTINGS, infiltrators: 2 })).toEqual({ ok: true });
    for (const { client } of seats.slice(1)) await client.socket.emitWithAck('room:ready', { ready: true });
    expect(await host.client.socket.emitWithAck('room:start')).toEqual({ ok: true });
    await until(() => seats.every(({ client }) => client.game?.self), 'partida iniciada');
    expect(seats.filter(({ client }) => client.game?.self?.faction === 'infiltrator')).toHaveLength(2);
  });

  it('um evento ambiental chega igual a todos, e o conserto o encerra para todos', { timeout: 20_000 }, async (context) => {
    const [ana, bia] = (await gather(url, context, 2)) as [Seat, Seat];
    const room = app.get(RoomRegistry).find(ana.session.room.code)!;
    room.areas.base.environment.set('POWER_OUTAGE', Date.now());
    await until(() => [ana, bia].every(({ client }) => client.environment?.event === 'POWER_OUTAGE'), 'apagão para os dois');

    await ana.client.goTo(app, ana.session, 'electrical-panel');
    expect(await ana.client.interact('electrical-panel')).toEqual({ ok: true });
    await until(() => activityOf(bia.client, ana.id) === 'repair', 'conserto visível');
    await until(() => [ana, bia].every(({ client }) => client.environment?.event === null), 'energia de volta', 7000);
  });
});
