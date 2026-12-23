import { CHAT, type ChatChannel, type Emote, type RoomSettings } from '@veil/game-config';
import {
  OUTDATED,
  PROTOCOL_VERSION,
  sealAction,
  sealVote,
  type ClientToServerEvents,
  type EmoteNotice,
  type GameView,
  type MatchReply,
  type MissionChoice,
  type MissionSolveRequest,
  type MoveCommand,
  type PlayerId,
  type ReportReason,
  type Result,
  type RoomSession,
  type ServerToClientEvents,
  type TeamProposeRequest,
  type Vote,
  type WorldEntry,
  type WorldReply,
  type WorldSnapshot,
} from '@veil/shared';
import { io, type Socket } from 'socket.io-client';
import { flushProfile, refreshAccount } from '../state/account.store';
import type { Identity } from '../state/identity';
import { initialSession, useSession, type ClientError, type Notice } from '../state/session.store';
import { refresh, sessionMemory } from './session-storage';

const REPLY_TIMEOUT_MS = 6000;
const PING_INTERVAL_MS = 2000;
const NOTICE_MS = 4000;

type Entry = (socket: GameSocket) => Promise<Result<RoomSession>>;
type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Conexão com o servidor. Publica o estado no store e entrega snapshots ao motor do jogo. */
export class GameClient {
  /** Consumido pela cena do mundo; snapshots não passam pelo React. */
  onSnapshot: ((snapshot: WorldSnapshot) => void) | null = null;
  onEmote: ((notice: EmoteNotice) => void) | null = null;

  private readonly socket: GameSocket;
  private noticeTimer = 0;
  /** Último comando de movimento enviado: a numeração continua de um mapa para outro. */
  private sentSeq = 0;

  constructor(url: string) {
    this.socket = io(url, { autoConnect: false, transports: ['websocket'], withCredentials: true, auth: { protocol: PROTOCOL_VERSION }, reconnectionDelay: 500, reconnectionDelayMax: 3000 });
    this.socket.on('connect', () => void this.resumeAfterDrop());
    this.socket.on('connect_error', ({ message }) => {
      if (message !== OUTDATED) return;
      if (refresh.reload()) return;
      this.reset('OUTDATED');
    });
    this.socket.on('disconnect', () => {
      if (useSession.getState().phase === 'playing') useSession.setState({ phase: 'reconnecting', pingMs: null });
    });
    this.socket.on('room:roster', (roster) => useSession.setState({ roster }));
    this.socket.on('world:enter', (entry) => this.travel(entry));
    this.socket.on('world:snapshot', (snapshot) => this.onSnapshot?.(snapshot));
    this.socket.on('world:objects', (objects) => useSession.setState({ objects }));
    this.socket.on('world:event', ({ event }) => useSession.setState({ event }));
    this.socket.on('player:emote', (notice) => this.onEmote?.(notice));
    this.socket.on('chat:message', (message) =>
      useSession.setState(({ chat, muted }) => (muted.has(message.from) ? {} : { chat: [...chat, message].slice(-CHAT.historySize) })),
    );
    this.socket.on('match:reward', (reward) => {
      useSession.setState({ reward });
      void refreshAccount();
    });
    this.socket.on('game:state', (game) => {
      // A recompensa pertence à partida que acabou; a próxima começa sem ela.
      const { reward } = useSession.getState();
      useSession.setState({ ...gameState(game), reward: game.state.phase === 'PREPARATION' ? null : reward });
    });
    this.socket.on('session:replaced', () => this.reset('SESSION_REPLACED'));
    this.socket.on('room:removed', () => this.reset('IDLE'));
    this.socket.on('server:restarting', () => {
      useSession.setState({ restarting: true });
      this.notify('SERVER_RESTARTING');
    });
    setInterval(() => void this.measurePing(), PING_INTERVAL_MS);
  }

  /** Uma sala aberta qualquer. */
  quick(identity: Identity): Promise<void> {
    return this.enter((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('room:quick', entrant(identity)));
  }

  create(identity: Identity): Promise<void> {
    return this.enter((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('room:create', entrant(identity)));
  }

  join(code: string, identity: Identity): Promise<void> {
    return this.enter((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('room:join', { ...entrant(identity), code }));
  }

  /** Retoma a partida desta aba após recarregar a página. */
  async restore(): Promise<void> {
    const stored = sessionMemory.load();
    if (!stored || useSession.getState().phase !== 'menu') return;
    await this.enter((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('room:resume', stored));
  }

  leave(): void {
    this.socket.emit('room:leave');
    this.reset(null);
  }

  send(command: MoveCommand): void {
    // Sem fila offline: após uma queda, comandos antigos não têm mais sentido.
    if (!this.socket.connected) return;
    this.sentSeq = command.seq;
    this.socket.emit('player:move', command);
  }

  setReady(ready: boolean): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('room:ready', { ready }));
  }

  configure(settings: RoomSettings): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('room:configure', settings));
  }

  /** Usa um objeto; `null` larga o que está em uso. */
  async interact(objectId: string | null): Promise<boolean> {
    const accepted = await this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('player:interact', { objectId }));
    if (accepted) useSession.setState({ using: objectId === null ? null : { objectId, since: performance.now() } });
    return accepted;
  }

  emote(emote: Emote): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('player:emote', { emote }));
  }

  say(channel: ChatChannel, text: string): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('chat:message', { channel, text }));
  }

  /** Só neste navegador: some com o que a pessoa já disse e com o que disser até sair da sala. */
  setMuted(playerId: PlayerId, mute: boolean): void {
    useSession.setState(({ chat, muted }) => {
      const next = new Set(muted);
      if (mute) next.add(playerId);
      else next.delete(playerId);
      return { muted: next, chat: mute ? chat.filter(({ from }) => from !== playerId) : chat };
    });
  }

  async report(playerId: PlayerId, reason: ReportReason): Promise<void> {
    if (await this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('player:report', { playerId, reason }))) this.notify('REPORT_SENT');
  }

  startMatch(): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('room:start'));
  }

  /** Dispensa o tempo restante da fase. Ela termina quando todos fizerem o mesmo. */
  markReady(step: number): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('game:ready', { step }));
  }

  propose(request: TeamProposeRequest): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('team:propose', request));
  }

  vote(vote: Vote): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('vote:cast', sealVote(vote)));
  }

  act(choice: MissionChoice): Promise<boolean> {
    return this.command((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('mission:action', sealAction(choice)));
  }

  /** Entrega a solução de uma tarefa. Devolve o motivo da recusa, ou `null` se foi aceita. */
  async solve(request: MissionSolveRequest): Promise<Notice | null> {
    try {
      const reply = await this.socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('mission:solve', request);
      return reply.ok ? null : reply.error;
    } catch {
      return 'NO_REPLY';
    }
  }

  /** O novo estado chega por `game:state`; aqui só interessa avisar se o comando não valeu. */
  private async command(request: (socket: GameSocket) => Promise<MatchReply | WorldReply>): Promise<boolean> {
    try {
      const reply = await request(this.socket);
      if (!reply.ok) this.notify(reply.error);
      return reply.ok;
    } catch {
      this.notify('NO_REPLY');
      return false;
    }
  }

  notify(notice: Notice): void {
    window.clearTimeout(this.noticeTimer);
    useSession.setState({ notice });
    this.noticeTimer = window.setTimeout(() => useSession.setState({ notice: null }), NOTICE_MS);
  }

  private travel({ mapId, self, lastSeq, objects, environment }: WorldEntry): void {
    const { session } = useSession.getState();
    if (!session) return;
    useSession.setState({
      session: { ...session, self, lastSeq: Math.max(lastSeq, this.sentSeq), room: { ...session.room, mapId } },
      objects,
      event: environment.event,
      using: null,
      location: null,
    });
  }

  private async enter(request: Entry): Promise<void> {
    if (useSession.getState().phase !== 'menu') return;
    useSession.setState({ phase: 'connecting', error: null });
    await flushProfile();
    this.socket.connect();
    await this.settle(request);
  }

  private async resumeAfterDrop(): Promise<void> {
    const stored = sessionMemory.load();
    if (useSession.getState().phase !== 'reconnecting' || !stored) return;
    await this.settle((socket) => socket.timeout(REPLY_TIMEOUT_MS).emitWithAck('room:resume', stored));
  }

  private async settle(request: Entry): Promise<void> {
    try {
      const result = await request(this.socket);
      if (!result.ok) return this.reset(result.error);
      const session = result.data;
      this.sentSeq = session.lastSeq;
      sessionMemory.save({ code: session.room.code, sessionToken: session.sessionToken });
      const { roster, objects, chat, environment } = session;
      useSession.setState({ phase: 'playing', session, roster, objects, chat, event: environment.event, using: null, error: null, ...gameState(session.game) });
    } catch {
      // Caiu no meio da retomada: o próximo `connect` tenta outra vez. No menu, a recusa já foi explicada.
      if (useSession.getState().phase === 'connecting') this.reset('UNREACHABLE');
    }
  }

  private reset(cause: ClientError | null): void {
    // Uma vaga que some depois do aviso de reinício não expirou: o servidor é outro.
    const error = cause === 'SESSION_EXPIRED' && useSession.getState().restarting ? 'SERVER_RESTARTED' : cause;
    // Falha de rede ao recarregar não invalida a vaga; os demais casos sim.
    if (error !== 'UNREACHABLE') sessionMemory.clear();
    this.socket.disconnect();
    useSession.setState({ ...initialSession, error });
    // Uma partida pode ter rendido XP, ou a sessão da conta ter vencido.
    void refreshAccount();
  }

  private async measurePing(): Promise<void> {
    if (!this.socket.connected || useSession.getState().phase !== 'playing') return;
    const start = performance.now();
    try {
      await this.socket.timeout(PING_INTERVAL_MS).emitWithAck('net:ping');
      if (useSession.getState().phase === 'playing') useSession.setState({ pingMs: Math.round(performance.now() - start) });
    } catch {
      // Sem resposta a tempo; a própria conexão sinaliza a queda.
    }
  }
}

const entrant = ({ name, appearance, account }: Identity) => ({ name, appearance, account });

function gameState(game: GameView): { game: GameView; phaseEndsAt: number } {
  const remaining = game.state.phase === 'WAITING' ? (game.state.startsInMs ?? 0) : game.state.remainingMs;
  return { game, phaseEndsAt: performance.now() + remaining };
}
