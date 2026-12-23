import { EMOTES, OBJECT_KINDS, TICK_MS, type ChatChannel, type Emote } from '@veil/game-config';
import { canEmote, openChannels } from '@veil/game-rules';
import type { GameMap, GameView, MapObject, RoomSession, WorldEntry } from '@veil/shared';
import type { BotSocket } from './bot-brain.js';
import { nextErrand, type Errand } from './bot-mission.js';
import { Walker } from './walker.js';

const REPLY_MS = 2000;
const FREE_EMOTES = (Object.keys(EMOTES) as Emote[]).filter((emote) => canEmote(emote, new Set()));
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const between = (min: number, max: number): number => min + Math.random() * (max - min);

/** Frases neutras: um bot não acusa ninguém nem finge ter prova. */
const LINES: Record<ChatChannel, readonly string[]> = {
  proximity: ['Tudo quieto por aqui.', 'Você ouviu isso?', 'Esse gerador me dá sono.', 'Vou dar uma volta.', 'Café?', 'Não encosta nessa porta.', 'Quem deixou isso aberto?'],
  global: ['Vamos com calma.', 'Quero ouvir todo mundo.', 'Alguém discorda?', 'Olhem o histórico de votos.', 'Essa equipe me parece boa.', 'Não tenho certeza dessa equipe.'],
  secret: ['Um de nós precisa entrar na equipe.', 'Finjam que não se conhecem.', 'Eu seguro a primeira missão.'],
};

/** Vida social de um bot: anda até um objeto, usa, conversa e gesticula. */
export function roam(socket: BotSocket, mapOf: (id: string) => GameMap, session: RoomSession, view: () => GameView): () => void {
  const me = session.self.id;
  let map = mapOf(session.room.mapId);
  let walker = new Walker(map, session.self, session.lastSeq, session.objects);
  let event = session.environment.event;
  let goal: MapObject | null = null;
  let errand: Errand | null = null;
  let running = false;
  let restUntil = 0;
  let busy = false;

  socket.on('world:enter', ({ mapId, self, lastSeq, objects, environment }: WorldEntry) => {
    map = mapOf(mapId);
    // A numeração continua: comandos já enviados podem ainda estar a caminho.
    walker = new Walker(map, self, Math.max(lastSeq, walker.seq), objects);
    event = environment.event;
    goal = errand = null;
    restUntil = Date.now() + between(300, 1500);
  });
  socket.on('world:objects', (objects) => walker.setObjects(objects));
  socket.on('world:event', (environment) => {
    event = environment.event;
    // Alguém costuma correr para consertar.
    if (event && Math.random() < 0.3) goal = null;
  });
  socket.on('world:snapshot', ({ players }) => {
    const self = players.find(({ id }) => id === me);
    if (self) walker.confirm(self, self.seq);
  });

  const request = (send: () => Promise<unknown>): void => {
    busy = true;
    void send()
      .catch(() => undefined)
      .finally(() => (busy = false));
  };

  const chooseGoal = (): void => {
    errand = nextErrand(map, view(), me);
    if (errand) {
      goal = errand.object;
      running = true;
      if (!walker.goToObject(goal)) goal = null;
      return;
    }
    const attractions = map.objects.filter(({ kind, requires, task }) => kind !== 'Door' && kind !== 'Passage' && kind !== 'DecisionPoint' && requires === null && task === null);
    const repairs = map.objects.filter(({ requires }) => requires !== null && requires === event);
    goal = pick(repairs.length > 0 && Math.random() < 0.5 ? repairs : attractions);
    running = Math.random() < 0.35 || repairs.includes(goal);
    if (!walker.goToObject(goal)) goal = null;
  };

  const timer = setInterval(() => {
    if (busy || Date.now() < restUntil) return;
    const step = walker.next(running);
    if (step && 'door' in step) return request(() => socket.timeout(REPLY_MS).emitWithAck('player:interact', { objectId: step.door }));
    if (step) return void socket.emit('player:move', step);
    if (!goal) return chooseGoal();
    const { id, kind } = goal;
    goal = null;
    if (errand) {
      const { workMs, finish } = errand;
      errand = null;
      restUntil = Date.now() + 400;
      return request(async () => {
        await socket.timeout(REPLY_MS).emitWithAck('player:interact', { objectId: id });
        await new Promise((resolve) => setTimeout(resolve, workMs));
        await finish(socket);
      });
    }
    const { durationMs } = OBJECT_KINDS[kind];
    restUntil = Date.now() + (durationMs ?? between(4000, 14_000)) + 400;
    request(() => socket.timeout(REPLY_MS).emitWithAck('player:interact', { objectId: id }));
  }, TICK_MS);

  let socialTimer: NodeJS.Timeout;
  const socialize = (): void => {
    const { state, self } = view();
    if (Math.random() < 0.4) void socket.timeout(REPLY_MS).emitWithAck('player:emote', { emote: pick(FREE_EMOTES) }).catch(() => undefined);
    else {
      const channel = pick(openChannels(state.phase, self?.faction ?? null));
      void socket.timeout(REPLY_MS).emitWithAck('chat:message', { channel, text: pick(LINES[channel]) }).catch(() => undefined);
    }
    socialTimer = setTimeout(socialize, between(9000, 30_000));
  };
  socialTimer = setTimeout(socialize, between(3000, 20_000));

  return () => {
    clearInterval(timer);
    clearTimeout(socialTimer);
  };
}
