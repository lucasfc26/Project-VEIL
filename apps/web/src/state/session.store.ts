import type { EnvironmentEvent } from '@veil/game-config';
import type { ChatMessage, GameView, MatchError, MatchReward, ObjectsState, PlayerId, RoomError, RoomSession, RosterEntry, WorldError } from '@veil/shared';
import { create } from 'zustand';

export type Phase = 'menu' | 'connecting' | 'playing' | 'reconnecting';
export type ClientError = RoomError | 'UNREACHABLE' | 'SESSION_REPLACED' | 'IDLE' | 'SERVER_RESTARTED' | 'OUTDATED';
/** Motivo de um comando não ter valido. */
export type Notice = MatchError | WorldError | 'NO_REPLY' | 'REPORT_SENT';

/** Objeto em uso pelo próprio jogador. */
export interface Usage {
  readonly objectId: string;
  /** Início, no relógio de `performance.now()`. */
  readonly since: number;
}

interface SessionState {
  readonly phase: Phase;
  readonly session: RoomSession | null;
  readonly roster: readonly RosterEntry[];
  readonly error: ClientError | null;
  readonly pingMs: number | null;
  /** Nome da sala do mapa onde o personagem está. */
  readonly location: string | null;
  readonly game: GameView | null;
  /** Fim da fase atual, no relógio de `performance.now()`. */
  readonly phaseEndsAt: number;
  readonly notice: Notice | null;
  readonly objects: ObjectsState;
  readonly event: EnvironmentEvent | null;
  readonly chat: readonly ChatMessage[];
  readonly using: Usage | null;
  /** Jogadores cujas mensagens não chegam à tela. Só vale nesta sala. */
  readonly muted: ReadonlySet<PlayerId>;
  /** O que a última partida desta sala rendeu à conta. */
  readonly reward: MatchReward | null;
  /** O servidor avisou que vai reiniciar. */
  readonly restarting: boolean;
}

export const initialSession: SessionState = {
  phase: 'menu',
  session: null,
  roster: [],
  error: null,
  pingMs: null,
  location: null,
  game: null,
  phaseEndsAt: 0,
  notice: null,
  objects: { states: {}, busy: [] },
  event: null,
  chat: [],
  using: null,
  muted: new Set(),
  reward: null,
  restarting: false,
};

export const useSession = create<SessionState>()(() => initialSession);
