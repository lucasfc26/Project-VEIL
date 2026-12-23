import { ROOM, type RoomSettings } from '@veil/game-config';
import { z } from 'zod';
import type { MatchReward, PlayerReportRequest } from './account.js';
import type { ChatMessage, ChatRequest } from './chat.js';
import type {
  GameReadyRequest,
  GameView,
  MatchReply,
  MissionActionRequest,
  MissionSolveRequest,
  RoomReadyRequest,
  TeamProposeRequest,
  VoteCastRequest,
} from './match.js';
import { appearanceSchema, playerNameSchema, type PlayerSnapshot, type RosterEntry } from './player.js';
import type { EmoteNotice, EmoteRequest, EnvironmentState, InteractRequest, ObjectsState, WorldReply } from './world.js';

/**
 * Aumente a cada mudança incompatível nas mensagens. Uma página aberta desde antes da atualização é recusada na conexão
 * e se recarrega, em vez de falhar no meio do jogo.
 */
export const PROTOCOL_VERSION = 1;
/** Recusa na conexão por versão diferente. */
export const OUTDATED = 'OUTDATED';

export const roomCodeSchema = z
  .string()
  .max(16)
  .transform((code) => code.trim().toUpperCase())
  .pipe(z.string().length(ROOM.codeLength).regex(new RegExp(`^[${ROOM.codeAlphabet}]+$`)));

const identitySchema = z.strictObject({
  /** Ignorado quando `account` é verdadeiro: vale o nome da conta. */
  name: playerNameSchema,
  appearance: appearanceSchema,
  /** Entrar com a conta do cookie de sessão. Se ela não valer mais, a entrada é recusada em vez de virar visita. */
  account: z.boolean(),
});

export const roomCreateSchema = identitySchema;
export const roomQuickSchema = identitySchema;
export const roomJoinSchema = identitySchema.extend({ code: roomCodeSchema });
export const roomResumeSchema = z.strictObject({ code: roomCodeSchema, sessionToken: z.uuid() });

const axisSchema = z.union([z.literal(-1), z.literal(0), z.literal(1)]);

/** Um passo de simulação pedido pelo cliente. O servidor calcula o deslocamento. */
export const moveCommandSchema = z.strictObject({
  seq: z.int().min(1),
  dx: axisSchema,
  dy: axisSchema,
  run: z.boolean(),
});

export type RoomCreateRequest = z.input<typeof roomCreateSchema>;
export type RoomJoinRequest = z.input<typeof roomJoinSchema>;
export type RoomResumeRequest = z.input<typeof roomResumeSchema>;
export type MoveCommand = z.infer<typeof moveCommandSchema>;

export const ROOM_ERRORS = [
  'INVALID_PAYLOAD',
  'RATE_LIMITED',
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'NAME_TAKEN',
  'SESSION_EXPIRED',
  'ALREADY_IN_ROOM',
  'SERVER_FULL',
  'MATCH_IN_PROGRESS',
  'SIGN_IN_REQUIRED',
  /** O servidor não conseguiu consultar a conta. */
  'ACCOUNT_UNAVAILABLE',
  'ITEM_LOCKED',
  'NAME_NOT_ALLOWED',
  /** O servidor vai reiniciar e não abre salas novas. */
  'SERVER_RESTARTING',
] as const;
export type RoomError = (typeof ROOM_ERRORS)[number];

export type Result<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: RoomError };

export interface RoomSession {
  readonly room: { readonly code: string; readonly mapId: string; readonly maxPlayers: number };
  readonly self: PlayerSnapshot;
  /** Segredo do próprio jogador, usado para retomar a vaga. Nunca vai para outros clientes. */
  readonly sessionToken: string;
  /** Último comando já aplicado; o cliente continua a numeração a partir daqui. */
  readonly lastSeq: number;
  readonly roster: readonly RosterEntry[];
  readonly game: GameView;
  readonly objects: ObjectsState;
  readonly environment: EnvironmentState;
  /** O que este jogador já podia ter lido, para quem recarrega a página. */
  readonly chat: readonly ChatMessage[];
}

/** Chegada a um mapa: a área de uma operação, ou a volta à base. O servidor decide quem vai e quando. */
export type WorldEntry = Pick<RoomSession, 'self' | 'lastSeq' | 'objects' | 'environment'> & { readonly mapId: string };

/** Jogador em um snapshot. `seq` é o último comando dele já aplicado: cada cliente procura o seu para conferir a predição. */
export type MovingPlayer = PlayerSnapshot & { readonly seq: number };

/** Igual para todos os que estão no mesmo mapa, o que permite ao servidor codificá-lo uma vez só. */
export interface WorldSnapshot {
  readonly tick: number;
  /** Só quem está no mesmo mapa que o destinatário. */
  readonly players: readonly MovingPlayer[];
}

export interface ClientToServerEvents {
  'room:create': (request: RoomCreateRequest, reply: (result: Result<RoomSession>) => void) => void;
  /** Entra em uma sala aberta com vaga ou, se não houver, cria uma. */
  'room:quick': (request: RoomCreateRequest, reply: (result: Result<RoomSession>) => void) => void;
  'room:join': (request: RoomJoinRequest, reply: (result: Result<RoomSession>) => void) => void;
  'room:resume': (request: RoomResumeRequest, reply: (result: Result<RoomSession>) => void) => void;
  'room:leave': () => void;
  'room:ready': (request: RoomReadyRequest, reply: (result: MatchReply) => void) => void;
  /** Só o anfitrião, na sala de espera. */
  'room:configure': (request: RoomSettings, reply: (result: MatchReply) => void) => void;
  'room:start': (reply: (result: MatchReply) => void) => void;
  'game:ready': (request: GameReadyRequest, reply: (result: MatchReply) => void) => void;
  'team:propose': (request: TeamProposeRequest, reply: (result: MatchReply) => void) => void;
  'vote:cast': (request: VoteCastRequest, reply: (result: MatchReply) => void) => void;
  'mission:action': (request: MissionActionRequest, reply: (result: MatchReply) => void) => void;
  /** Entrega a solução de uma tarefa, usando o objeto dela. */
  'mission:solve': (request: MissionSolveRequest, reply: (result: MatchReply) => void) => void;
  'player:move': (command: MoveCommand) => void;
  /** Usa um objeto ao alcance; `null` larga o que está em uso. */
  'player:interact': (request: InteractRequest, reply: (result: WorldReply) => void) => void;
  'player:emote': (request: EmoteRequest, reply: (result: WorldReply) => void) => void;
  'chat:message': (request: ChatRequest, reply: (result: WorldReply) => void) => void;
  'player:report': (request: PlayerReportRequest, reply: (result: WorldReply) => void) => void;
  'net:ping': (reply: () => void) => void;
}

export interface ServerToClientEvents {
  'room:roster': (roster: readonly RosterEntry[]) => void;
  'world:snapshot': (snapshot: WorldSnapshot) => void;
  'world:enter': (entry: WorldEntry) => void;
  /** Estado completo dos objetos, a cada mudança. */
  'world:objects': (objects: ObjectsState) => void;
  /** Evento ambiental em curso, ou o fim dele. */
  'world:event': (environment: EnvironmentState) => void;
  'player:emote': (notice: EmoteNotice) => void;
  /** Só chega a quem pode ouvir o canal. */
  'chat:message': (message: ChatMessage) => void;
  /** Estado da sala de espera ou da partida, já projetado para o destinatário. */
  'game:state': (view: GameView) => void;
  /** O que a partida rendeu, só para quem jogou com conta. */
  'match:reward': (reward: MatchReward) => void;
  /** A mesma sessão foi aberta em outra conexão; esta será encerrada. */
  'session:replaced': () => void;
  /** Parado demais na sala de espera: a vaga foi liberada. */
  'room:removed': () => void;
  /** O servidor vai reiniciar assim que as partidas em andamento terminarem. */
  'server:restarting': () => void;
}
