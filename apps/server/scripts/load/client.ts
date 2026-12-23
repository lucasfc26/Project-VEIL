import { DEFAULT_APPEARANCE, TICK_MS } from '@veil/game-config';
import { PROTOCOL_VERSION, type GameView, type PlayerId } from '@veil/shared';
import { io } from 'socket.io-client';
import { autoplay, type BotSocket } from '../bot-brain.js';

/** O que cada processo mede e devolve a `load-test.ts`. */
export interface ClientReport {
  readonly joined: number;
  readonly failures: readonly string[];
  readonly drops: number;
  readonly matches: number;
  /** Amostras em milissegundos: intervalo entre snapshots de um jogador e tempo de resposta do servidor. */
  readonly gaps: readonly number[];
  readonly pings: readonly number[];
}

export interface ClientOrder {
  readonly url: string;
  readonly rooms: readonly number[];
  readonly players: number;
  readonly measureMs: number;
}

const failures: string[] = [];
const gaps: number[] = [];
const pings: number[] = [];
let joined = 0;
let drops = 0;
let measuring = false;
const inMatch = new Set<string>();

const axis = (): -1 | 0 | 1 => (Math.floor(Math.random() * 3) - 1) as -1 | 0 | 1;

/** O pior caso de um jogador real: anda o tempo todo, a 30 comandos por segundo. */
function wander(socket: BotSocket, firstSeq: number): void {
  let seq = firstSeq;
  let [dx, dy] = [axis(), axis()];
  let next = performance.now();
  const step = (): void => {
    if (!socket.connected) return;
    if (Math.random() < 0.03) [dx, dy] = [axis(), axis()];
    socket.emit('player:move', { seq: ++seq, dx, dy, run: true });
    next += TICK_MS;
    setTimeout(step, Math.max(0, next - performance.now()));
  };
  setTimeout(step, Math.random() * TICK_MS);
}

function measure(socket: BotSocket): void {
  let last = 0;
  socket.on('world:snapshot', () => {
    const now = performance.now();
    if (measuring && last > 0) gaps.push(now - last);
    last = now;
  });
  setInterval(() => {
    if (!measuring || !socket.connected) return;
    const sentAt = performance.now();
    socket.timeout(5000).emitWithAck('net:ping').then(
      () => pings.push(performance.now() - sentAt),
      () => pings.push(5000),
    );
  }, 1000 + Math.random() * 200);
}

async function player(url: string, room: number, seat: number, code: string | null): Promise<string | null> {
  // Um endereço por sala, para valerem os mesmos limites de jogadores reais.
  const socket: BotSocket = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, auth: { protocol: PROTOCOL_VERSION }, extraHeaders: { 'x-forwarded-for': `10.${room >> 8}.${room & 255}.1` } });
  socket.on('disconnect', () => drops++);
  const entrant = { name: `Carga ${seat}`, appearance: DEFAULT_APPEARANCE, account: false };
  try {
    const reply = await (code ? socket.timeout(15_000).emitWithAck('room:join', { ...entrant, code }) : socket.timeout(15_000).emitWithAck('room:create', entrant));
    if (!reply.ok) throw new Error(reply.error);
    joined++;
    const { game, self, lastSeq } = reply.data;
    let view: GameView = game;
    socket.on('game:state', (next) => {
      view = next;
      if (next.state.phase !== 'WAITING') inMatch.add(reply.data.room.code);
    });
    autoplay(socket, self.id as PlayerId, () => view, () => 200 + Math.random() * 800, 250);
    if (!code) startWhenReady(socket, () => view);
    wander(socket, lastSeq);
    measure(socket);
    return reply.data.room.code;
  } catch (error) {
    failures.push(error instanceof Error ? error.message : String(error));
    return null;
  }
}

function startWhenReady(host: BotSocket, view: () => GameView): void {
  const timer = setInterval(() => {
    if (view().state.phase !== 'WAITING') clearInterval(timer);
    else void host.timeout(5000).emitWithAck('room:start').catch(() => undefined);
  }, 500);
}

process.on('message', (message: ClientOrder | 'measure') => {
  if (message === 'measure') {
    measuring = true;
    return;
  }
  const { url, rooms, players, measureMs } = message;
  void (async () => {
    for (const room of rooms) {
      const code = await player(url, room, 1, null);
      if (code) await Promise.all(Array.from({ length: players - 1 }, (_, i) => player(url, room, i + 2, code)));
    }
    process.send!('ready');
    while (!measuring) await new Promise((resolve) => setTimeout(resolve, 20));
    await new Promise((resolve) => setTimeout(resolve, measureMs));
    measuring = false;
    const report: ClientReport = { joined, failures, drops, matches: inMatch.size, gaps, pings };
    process.send!(report, () => process.exit(0));
  })();
});
