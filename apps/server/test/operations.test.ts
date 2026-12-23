import { afterEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { OUTDATED, PROTOCOL_VERSION } from '@veil/shared';
import { io } from 'socket.io-client';
import { Drain } from '../src/rooms/drain.js';
import { gather, startServer, TestClient, until, unwrap, wait } from './harness.js';

/** O que mantém o servidor de pé em produção: limites por endereço, métricas e encerramento. */
const running: INestApplication[] = [];
async function server(env: NodeJS.ProcessEnv): Promise<{ app: INestApplication; url: string }> {
  const started = await startServer(env);
  running.push(started.app);
  return started;
}
afterEach(async () => {
  await Promise.all(running.splice(0).map((app) => app.close()));
});

const from = (ip: string): Record<string, string> => ({ 'x-forwarded-for': ip });

describe('limites por endereço', () => {
  it('recusa conexões demais de um endereço, sem afetar os outros, e volta a aceitar quando uma fecha', async (context) => {
    const { url } = await server({ TRUST_PROXY: '1', MAX_CONNECTIONS_PER_IP: '2' });
    const connect = async (ip: string): Promise<{ client: TestClient; connected: boolean }> => {
      const client = new TestClient(url, from(ip));
      context.onTestFinished(() => client.close());
      const connected = await new Promise<boolean>((resolve) => {
        client.socket.once('connect', () => resolve(true));
        client.socket.once('connect_error', () => resolve(false));
      });
      return { client, connected };
    };
    const first = await connect('10.0.0.1');
    expect(first.connected).toBe(true);
    expect((await connect('10.0.0.1')).connected).toBe(true);
    expect((await connect('10.0.0.1')).connected).toBe(false);
    expect((await connect('10.0.0.2')).connected).toBe(true);
    first.client.close();
    await wait(100);
    expect((await connect('10.0.0.1')).connected).toBe(true);
  });

  it('trocar de conexão não permite abrir salas sem fim', async (context) => {
    const { url } = await server({ TRUST_PROXY: '1' });
    const outcomes: string[] = [];
    for (let i = 0; i < 22; i++) {
      const client = new TestClient(url, from('10.0.0.3'));
      const result = await client.create('Insistente');
      outcomes.push(result.ok ? 'ok' : result.error);
      client.close();
    }
    expect(outcomes.slice(0, 20).every((outcome) => outcome === 'ok')).toBe(true);
    expect(outcomes.at(-1)).toBe('RATE_LIMITED');
    const other = new TestClient(url, from('10.0.0.4'));
    context.onTestFinished(() => other.close());
    unwrap(await other.create('Vizinha'));
  });
});

it('métricas e saúde contam o que há no servidor', async (context) => {
  const { url } = await server({});
  await gather(url, context, 3);
  await wait(100);
  const metrics = await (await fetch(`${url}/metrics`)).text();
  expect(metrics).toMatch(/^veil_rooms 1$/m);
  expect(metrics).toMatch(/^veil_players 3$/m);
  expect(metrics).toMatch(/^veil_tick_duration_seconds_count [1-9]/m);
  // Sem banco configurado não há o que vigiar.
  expect(metrics).not.toMatch(/^veil_database_up \d/m);
  expect(await (await fetch(`${url}/health`)).json()).toEqual({ status: 'ok', rooms: 1, database: 'disabled' });
});

it('recusa na conexão uma página de outra versão do protocolo', async (context) => {
  const { url } = await server({});
  const refusal = (auth: object): Promise<string> =>
    new Promise((resolve) => {
      const socket = io(url, { transports: ['websocket'], reconnection: false, forceNew: true, auth });
      context.onTestFinished(() => void socket.disconnect());
      socket.once('connect', () => resolve('aceita'));
      socket.once('connect_error', ({ message }) => resolve(message));
    });
  expect(await refusal({ protocol: PROTOCOL_VERSION })).toBe('aceita');
  expect(await refusal({ protocol: PROTOCOL_VERSION - 1 })).toBe(OUTDATED);
  expect(await refusal({})).toBe(OUTDATED);
});

describe('encerramento', () => {
  it('avisa, recusa gente nova e partidas novas, e deixa quem já estava retomar a vaga', async (context) => {
    const { app, url } = await server({ DRAIN_TIMEOUT_S: '30' });
    const [host] = await gather(url, context, 5);
    const warned = new Promise<void>((resolve) => host!.client.socket.once('server:restarting', resolve));
    // Sem partida em andamento não há o que esperar.
    const startedAt = Date.now();
    await app.get(Drain).run();
    expect(Date.now() - startedAt).toBeLessThan(1000);
    await warned;

    const { code } = host!.session.room;
    const late = new TestClient(url);
    context.onTestFinished(() => late.close());
    expect(await late.quick('Atrasada')).toEqual({ ok: false, error: 'SERVER_RESTARTING' });
    expect(await late.join(code, 'Atrasada')).toEqual({ ok: false, error: 'SERVER_RESTARTING' });
    expect(await host!.client.socket.emitWithAck('room:start')).toEqual({ ok: false, error: 'SERVER_RESTARTING' });
    expect((await late.resume(code, host!.session.sessionToken)).ok).toBe(true);
  });

  it('espera a partida em andamento até o prazo', async (context) => {
    const { app, url } = await server({ DRAIN_TIMEOUT_S: '1' });
    const seats = await gather(url, context, 5);
    for (const { client } of seats.slice(1)) await client.socket.emitWithAck('room:ready', { ready: true });
    expect(await seats[0]!.client.socket.emitWithAck('room:start')).toEqual({ ok: true });
    await until(() => seats[0]!.client.match, 'partida em andamento');
    const startedAt = Date.now();
    await app.get(Drain).run();
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(1000);
    expect(seats.every(({ client }) => client.socket.connected)).toBe(true);
  });
});
