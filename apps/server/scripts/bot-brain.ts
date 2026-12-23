import type { ClientToServerEvents, GameView, MatchReply, PlayerId, PrivatePlayerState, PublicMatchState, ServerToClientEvents } from '@veil/shared';
import { acceptsReady, sealVote } from '@veil/shared';
import type { Socket } from 'socket.io-client';

export type BotSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface BotMove {
  /** Identifica a decisão, para não ser tomada de novo enquanto nada muda. */
  readonly key: string;
  send(socket: BotSocket): Promise<MatchReply>;
}

const REPLY_MS = 2000;
/** Com que frequência um infiltrado sabota, em vez de esperar uma hora melhor. */
export const SABOTAGE_CHANCE = 0.75;
type Random = () => number;

/** Escolhe a próxima jogada na mesa usando só o que o servidor contou a este jogador. A missão é com `bot-mission.ts`. */
export function decide({ state, self }: GameView, me: PlayerId, random: Random = Math.random): BotMove | null {
  if (state.phase === 'WAITING') {
    if (state.hostId === me || state.ready.includes(me)) return null;
    return { key: 'room:ready', send: (socket) => socket.timeout(REPLY_MS).emitWithAck('room:ready', { ready: true }) };
  }
  if (!self) return null;
  const { step } = state;

  if (acceptsReady(state)) {
    if (state.ready.includes(me)) return null;
    return { key: `ready:${step}`, send: (socket) => socket.timeout(REPLY_MS).emitWithAck('game:ready', { step }) };
  }
  if (state.phase === 'TEAM_SELECTION' && state.leaderId === me) {
    const members = chooseTeam(state, self, me, random);
    return { key: `team:${step}`, send: (socket) => socket.timeout(REPLY_MS).emitWithAck('team:propose', { step, members, confirm: true }) };
  }
  if (state.phase === 'VOTING' && self.vote === null) {
    const approve = chooseVote(state, self, me, random);
    return { key: `vote:${step}`, send: (socket) => socket.timeout(REPLY_MS).emitWithAck('vote:cast', sealVote({ step, approve })) };
  }
  return null;
}

/** Joga sozinho até a função devolvida ser chamada. `thinkMs` dá ritmo humano às respostas. */
export function autoplay(socket: BotSocket, me: PlayerId, view: () => GameView | undefined, thinkMs: () => number, pollMs = 20): () => void {
  let planned: { key: string; at: number } | null = null;
  let busy = false;
  const timer = setInterval(() => {
    const current = view();
    const move = current && decide(current, me);
    if (busy || !move) return;
    if (planned?.key !== move.key) planned = { key: move.key, at: Date.now() + thinkMs() };
    if (Date.now() < planned.at) return;
    busy = true;
    move
      .send(socket)
      .then(
        // Recusado por excesso de mensagens: espera um pouco e tenta de novo.
        (reply) => void (!reply.ok && (planned = { key: move.key, at: Date.now() + 250 })),
        () => undefined,
      )
      .finally(() => (busy = false));
  }, pollMs);
  return () => clearInterval(timer);
}

/** Quanto cada jogador esteve ligado a missões fracassadas. Informação pública. */
function suspicion(state: PublicMatchState): Map<PlayerId, number> {
  const scores = new Map(state.order.map((id) => [id, 0]));
  for (const { result, ballots } of state.missions) {
    const team = ballots.at(-1)?.team ?? [];
    if (!result || team.length === 0) continue;
    const weight = result.sabotages > 0 ? result.sabotages / team.length : -0.2;
    for (const id of team) scores.set(id, (scores.get(id) ?? 0) + weight);
  }
  return scores;
}

export function chooseTeam(state: PublicMatchState, self: PrivatePlayerState, me: PlayerId, random: Random): PlayerId[] {
  const scores = suspicion(state);
  const size = state.missions[state.missionIndex]?.teamSize ?? 0;
  const others = state.order
    // Infiltrado evita levar um aliado: duas sabotagens juntas chamam atenção.
    .filter((id) => id !== me && !(self.allies.includes(id) && random() < 0.7))
    .map((id) => ({ id, score: (scores.get(id) ?? 0) + random() * 0.3 }))
    .sort((a, b) => a.score - b.score)
    .map(({ id }) => id);
  const rest = state.order.filter((id) => id !== me && !others.includes(id));
  return [me, ...others, ...rest].slice(0, size);
}

export function chooseVote(state: PublicMatchState, self: PrivatePlayerState, me: PlayerId, random: Random): boolean {
  if (self.faction === 'infiltrator') return state.team.some((id) => id === me || self.allies.includes(id)) ? random() < 0.85 : random() < 0.35;
  // Uma quinta rejeição entrega a partida aos infiltrados.
  if (state.rejections >= 4) return true;
  const scores = suspicion(state);
  const worst = Math.max(...state.team.filter((id) => id !== me).map((id) => scores.get(id) ?? 0));
  return worst > 0.3 ? random() < 0.2 : random() < (state.team.includes(me) ? 0.9 : 0.6);
}
