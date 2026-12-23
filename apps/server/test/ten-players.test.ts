import type { INestApplication } from '@nestjs/common';
import { ROOM, TICK_RATE } from '@veil/game-config';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { startServer, TestClient, until, unwrap, wait } from './harness.js';

let app: INestApplication;
let url: string;
beforeAll(async () => ({ app, url } = await startServer()));
afterAll(() => app.close());

it.each([5, ROOM.maxPlayers])('%i jogadores se movendo juntos veem o mesmo mundo', async (count) => {
  const clients = Array.from({ length: count }, () => new TestClient(url));
  const host = clients[0]!;
  const { room } = unwrap(await host.create('Jogador 1'));
  for (const [i, client] of clients.entries()) if (i > 0) unwrap(await client.join(room.code, `Jogador ${i + 1}`));

  const arrivals: number[] = [];
  host.socket.on('world:snapshot', () => arrivals.push(performance.now()));
  await Promise.all(clients.map((client, i) => client.walk(([1, 0, -1] as const)[i % 3]!, i % 2 ? 1 : -1, 60, i % 2 === 0)));

  await until(() => clients.every((client) => client.ack === client.seq), 'todos os comandos confirmados');
  await wait(400);
  const worlds = clients.map((client) => JSON.stringify(client.snapshot?.players));
  expect(new Set(worlds).size).toBe(1);
  expect(host.snapshot?.players).toHaveLength(count);

  const rate = ((arrivals.length - 1) * 1000) / (arrivals.at(-1)! - arrivals[0]!);
  expect(rate).toBeGreaterThan(TICK_RATE / 2 - 2);
  expect(rate).toBeLessThan(TICK_RATE / 2 + 2);
  clients.forEach((client) => client.close());
});
