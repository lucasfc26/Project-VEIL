import { NETWORK, TICK_MS } from '@veil/game-config';
import { fork, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { ClientOrder, ClientReport } from './load/client.js';

/**
 * Sobe um servidor só para o teste, enche de partidas com todos andando sem parar e mede se ele acompanha:
 * `pnpm --filter @veil/server load-test --rooms 100`. Compile antes (`pnpm build`): mede-se o código de produção.
 */
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: {
    rooms: { type: 'string', default: '50' },
    players: { type: 'string', default: '10' },
    seconds: { type: 'string', default: '30' },
    processes: { type: 'string', default: '4' },
    port: { type: 'string', default: '3999' },
    /** Outro ponto de entrada do servidor, para rodá-lo sob um perfilador. */
    entry: { type: 'string' },
  },
});
const [rooms, players, seconds, processes] = [values.rooms, values.players, values.seconds, values.processes].map(Number) as [number, number, number, number];
const url = `http://127.0.0.1:${values.port}`;
const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** Valores de `/metrics` pelo nome completo, com rótulos. */
async function scrape(): Promise<Map<string, number>> {
  const text = await (await fetch(`${url}/metrics`)).text();
  return new Map(
    text
      .split('\n')
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => [line.slice(0, line.lastIndexOf(' ')), Number(line.slice(line.lastIndexOf(' ') + 1))]),
  );
}

const percentile = (sorted: readonly number[], share: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? NaN;
const ms = (value: number): string => `${value.toFixed(1)} ms`;

const server = spawn(process.execPath, [values.entry ?? here('../dist/main.js')], {
  stdio: ['ignore', 'ignore', 'inherit'],
  // Sem banco: o que se mede é a simulação e a rede.
  env: { ...process.env, NODE_ENV: 'production', PORT: values.port, MAX_ROOMS: String(rooms), TRUST_PROXY: '1', DATABASE_URL: '' },
});
const crews: ChildProcess[] = [];
const stopAll = (): void => [server, ...crews].forEach((child) => child.kill());
process.on('exit', stopAll);

for (let attempt = 0; ; attempt++) {
  if (await fetch(`${url}/health`).then((reply) => reply.ok, () => false)) break;
  if (attempt > 100) throw new Error('O servidor de teste não subiu');
  await new Promise((resolve) => setTimeout(resolve, 100));
}

const all = Array.from({ length: rooms }, (_, i) => i);
for (let i = 0; i < processes; i++) crews.push(fork(here('./load/client.ts'), { execArgv: ['--import', 'tsx'] }));
const ready = crews.map((crew) => once(crew, 'message'));
crews.forEach((crew, i) => crew.send({ url, rooms: all.filter((room) => room % processes === i), players, measureMs: seconds * 1000 } satisfies ClientOrder));
await Promise.all(ready);
// As partidas ainda estão começando; espera o ritmo se firmar.
await new Promise((resolve) => setTimeout(resolve, 5000));

const before = await scrape();
const startedAt = performance.now();
const pending = crews.map((crew) => once(crew, 'message') as Promise<[ClientReport]>);
crews.forEach((crew) => crew.send('measure'));
const reports = (await Promise.all(pending)).map(([report]) => report);
const elapsed = (performance.now() - startedAt) / 1000;
const after = await scrape();

const grew = (name: string): number => (after.get(name) ?? 0) - (before.get(name) ?? 0);
const total = (key: 'joined' | 'drops' | 'matches'): number => reports.reduce((sum, report) => sum + report[key], 0);
const sorted = (key: 'gaps' | 'pings'): number[] => reports.flatMap((report) => report[key]).sort((a, b) => a - b);
const gaps = sorted('gaps');
const pings = sorted('pings');
const failures = reports.flatMap(({ failures: list }) => list);
const ticks = grew('veil_tick_duration_seconds_count');
const slow = ticks - grew('veil_tick_duration_seconds_bucket{le="0.02"}');
const expectedGap = TICK_MS * NETWORK.snapshotEveryTicks;

console.log(`
${rooms} salas de ${players}, ${seconds} s medidos
  jogadores          ${total('joined')} de ${rooms * players}, ${total('matches')} salas em partida, ${total('drops')} quedas
  recusas            ${failures.length}${failures.length ? ` (${[...new Set(failures)].join(', ')})` : ''}
  passo da simulação ${ms((grew('veil_tick_duration_seconds_sum') / ticks) * 1000)} em média, ${((slow / ticks) * 100).toFixed(2)}% acima de 20 ms, ${grew('veil_ticks_dropped_total')} descartes
  ritmo              ${(ticks / elapsed).toFixed(1)} passos/s de ${(1000 / TICK_MS).toFixed(0)}
  snapshots          a cada ${ms(percentile(gaps, 0.5))} (esperado ${ms(expectedGap)}), 99% em até ${ms(percentile(gaps, 0.99))}
  resposta           ${ms(percentile(pings, 0.5))} mediana, 99% em até ${ms(percentile(pings, 0.99))}
  servidor           ${((grew('process_cpu_seconds_total') / elapsed) * 100).toFixed(0)}% de um núcleo, ${((after.get('process_resident_memory_bytes') ?? 0) / 2 ** 20).toFixed(0)} MB
`);
const healthy = total('joined') === rooms * players && total('drops') === 0 && ticks / elapsed > (1000 / TICK_MS) * 0.98 && percentile(gaps, 0.99) < expectedGap * 2;
console.log(healthy ? 'O servidor acompanhou.' : 'O servidor NÃO acompanhou.');
process.exit(healthy ? 0 : 1);
