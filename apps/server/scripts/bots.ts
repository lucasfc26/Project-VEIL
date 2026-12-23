import { randomAppearance } from '@veil/game-rules';
import { PROTOCOL_VERSION, type Result, type RoomSession } from '@veil/shared';
import { parseArgs } from 'node:util';
import { io } from 'socket.io-client';
import { loadEnv } from '../src/config/env.js';
import { MapRepository } from '../src/world/map.repository.js';
import { autoplay, type BotSocket } from './bot-brain.js';
import { roam } from './bot-roam.js';

/**
 * Jogadores simulados, que usam a base, conversam e jogam a partida. `pnpm bots --room ABC23 --count 9` preenche uma sala;
 * sem `--room`, eles entram na sala aberta que houver, ou abrem uma, e a partida começa sozinha.
 */
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: {
    room: { type: 'string' },
    count: { type: 'string', default: '4' },
    url: { type: 'string', default: 'http://localhost:3001' },
  },
});

const maps = new MapRepository(loadEnv());
const NAMES = ['Corvo', 'Lince', 'Falcão', 'Raposa', 'Víbora', 'Coruja', 'Lobo', 'Garça', 'Mariposa'];
const appearance = () => randomAppearance(new Set(), (max) => Math.floor(Math.random() * max));

async function spawnBot(name: string, code: string | undefined): Promise<string | undefined> {
  const socket: BotSocket = io(values.url, { transports: ['websocket'], auth: { protocol: PROTOCOL_VERSION } });
  const join = (as: string): Promise<Result<RoomSession>> => {
    const entrant = { name: as, appearance: appearance(), account: false };
    return code ? socket.timeout(4000).emitWithAck('room:join', { ...entrant, code }) : socket.timeout(4000).emitWithAck('room:quick', entrant);
  };
  let joined = await join(name);
  // Permite completar uma sala que já tem bots.
  if (!joined.ok && joined.error === 'NAME_TAKEN') joined = await join(`${name} 2`);
  if (!joined.ok) {
    console.error(`${name}: ${joined.error}`);
    socket.disconnect();
    return;
  }

  const session = joined.data;
  console.log(`${session.roster.find((entry) => entry.id === session.self.id)?.name} entrou na sala ${session.room.code}`);
  let view = session.game;
  socket.on('game:state', (next) => (view = next));
  const stopPlaying = autoplay(socket, session.self.id, () => view, () => 700 + Math.random() * 2300);
  const stopRoaming = roam(socket, (id) => maps.get(id).map, session, () => view);
  socket.on('disconnect', (reason) => {
    console.error(`${name} caiu: ${reason}`);
    stopRoaming();
    stopPlaying();
    socket.disconnect();
  });
  return session.room.code;
}

const count = Math.min(NAMES.length, Number(values.count));
const [first, ...others] = NAMES.slice(0, count);
const code = await spawnBot(first!, values.room);
if (code) await Promise.all(others.map((name) => spawnBot(name, code)));
