import {
  CHAT_RANGES,
  ROOM,
  SABOTAGE_METHODS,
  type ChatRange,
  type Faction,
  type MatchPhase,
  type MissionAction,
  type Operation,
  type RoomSettings,
} from '@veil/game-config';
import type { Puzzle } from '@veil/game-rules';
import { z } from 'zod';
import { paddingFor, SECRET_SIZE } from './padding.js';
import type { PlayerId } from './player.js';

/** Conta as trocas de fase. Um comando que chega tarde, de um passo anterior, é recusado. */
const stepSchema = z.int().min(1);
const playerIdSchema = z.int().min(1);

export const roomReadySchema = z.strictObject({ ready: z.boolean() });
export const gameReadySchema = z.strictObject({ step: stepSchema });
export const teamProposeSchema = z.strictObject({
  step: stepSchema,
  members: z.array(playerIdSchema).max(ROOM.maxPlayers),
  /** `false` só mostra aos outros a escolha em andamento. */
  confirm: z.boolean(),
});
/** Enchimento que iguala o tamanho das mensagens secretas. O conteúdo é ignorado. */
const padSchema = z.string().max(128);

export const voteCastSchema = z.strictObject({ step: stepSchema, approve: z.boolean(), pad: padSchema });
export const missionActionSchema = z.discriminatedUnion('action', [
  z.strictObject({ step: stepSchema, action: z.literal('success'), pad: padSchema }),
  z.strictObject({ step: stepSchema, action: z.literal('sabotage'), method: z.int().min(0).max(SABOTAGE_METHODS - 1), pad: padSchema }),
]);
export const missionSolveSchema = z.strictObject({
  step: stepSchema,
  taskId: z.string().min(1).max(64),
  answer: z.array(z.int().min(0).max(255)).max(32),
});

const chatRanges = Object.keys(CHAT_RANGES) as [ChatRange, ...ChatRange[]];
export const roomConfigureSchema = z.strictObject({
  infiltrators: z.int().min(1).max(ROOM.maxPlayers).nullable(),
  chatRange: z.enum(chatRanges),
  environment: z.boolean(),
  open: z.boolean(),
}) satisfies z.ZodType<RoomSettings>;

export type RoomReadyRequest = z.infer<typeof roomReadySchema>;
export type GameReadyRequest = z.infer<typeof gameReadySchema>;
export type TeamProposeRequest = z.infer<typeof teamProposeSchema>;
export type VoteCastRequest = z.infer<typeof voteCastSchema>;
export type Vote = Omit<VoteCastRequest, 'pad'>;
export type MissionActionRequest = z.infer<typeof missionActionSchema>;
export type MissionChoice = { readonly step: number } & ({ readonly action: 'success' } | { readonly action: 'sabotage'; readonly method: number });
export type MissionSolveRequest = z.infer<typeof missionSolveSchema>;

export const MATCH_ERRORS = [
  'INVALID_PAYLOAD',
  'RATE_LIMITED',
  'NOT_IN_ROOM',
  /** A fase, o papel ou a facção não permitem a ação. */
  'NOT_ALLOWED',
  'STALE',
  'ALREADY_DONE',
  'INVALID_TEAM',
  'NOT_ENOUGH_PLAYERS',
  'PLAYERS_NOT_READY',
  /** A quantidade de infiltrados escolhida não serve para o número de jogadores. */
  'INVALID_SETTINGS',
  /** A tarefa ou a ação exige estar usando o objeto certo do mapa. */
  'NOT_AT_POINT',
  'WRONG_ANSWER',
  /** O servidor vai reiniciar: só as partidas em andamento continuam. */
  'SERVER_RESTARTING',
] as const;
export type MatchError = (typeof MATCH_ERRORS)[number];

export type MatchReply = { readonly ok: true } | { readonly ok: false; readonly error: MatchError };

export interface PublicLobbyState {
  readonly phase: 'WAITING';
  readonly hostId: PlayerId | null;
  readonly ready: readonly PlayerId[];
  /** Tempo até a partida começar sozinha, no momento do envio. Só em sala aberta com gente suficiente. */
  readonly startsInMs: number | null;
}

/** Votação encerrada. `approve` nulo é abstenção. */
export interface PublicBallot {
  readonly leaderId: PlayerId;
  readonly votes: readonly { readonly playerId: PlayerId; readonly approve: boolean | null }[];
  readonly team: readonly PlayerId[];
  readonly approved: boolean;
}

/** Tarefas feitas pela equipe inteira, sem dizer por quem. */
export interface TaskProgress {
  readonly done: number;
  readonly total: number;
}

export interface MissionResult {
  readonly success: boolean;
  readonly sabotages: number;
  /** Como sabotaram, em ordem crescente: a ordem das ações não é divulgada. */
  readonly methods: readonly number[];
  readonly tasks: TaskProgress;
}

export interface PublicMission {
  readonly operation: Operation;
  readonly teamSize: number;
  readonly sabotagesToFail: number;
  readonly ballots: readonly PublicBallot[];
  /** Resultado coletivo. Nunca diz quem agiu de que forma. */
  readonly result: MissionResult | null;
}

export interface MatchOutcome {
  readonly winner: Faction;
  readonly reason: 'missions' | 'rejections';
  readonly infiltrators: readonly PlayerId[];
}

/** O que toda a mesa pode saber. */
export interface PublicMatchState {
  readonly phase: Exclude<MatchPhase, 'WAITING'>;
  readonly step: number;
  /** Tempo até a fase encerrar, no momento do envio. */
  readonly remainingMs: number;
  /** Ordem da mesa, por onde a liderança circula. */
  readonly order: readonly PlayerId[];
  readonly missions: readonly PublicMission[];
  /** Índice em `missions`. */
  readonly missionIndex: number;
  readonly leaderId: PlayerId;
  /** Quem assume depois do líder atual. */
  readonly nextLeaderId: PlayerId;
  /** Equipe em escolha, proposta ou em missão, conforme a fase. */
  readonly team: readonly PlayerId[];
  readonly rejections: number;
  /** Quem já votou, nunca o quê. */
  readonly voted: readonly PlayerId[];
  /** Os votos da votação atual já estão em `missions`. */
  readonly votesRevealed: boolean;
  /** Quantos integrantes já agiram na missão, sem dizer quais. */
  readonly acted: number;
  readonly ready: readonly PlayerId[];
  /** Só existe com a partida encerrada. */
  readonly outcome: MatchOutcome | null;
}

/** Tarefa individual em uma operação. Não influi no resultado da missão. */
export interface MissionTask {
  /** Objeto do mapa em que ela é feita. */
  readonly id: string;
  readonly puzzle: Puzzle;
  readonly done: boolean;
}

/** O que um integrante da equipe sabe enquanto está na operação. */
export interface MissionBriefing {
  readonly tasks: readonly MissionTask[];
  readonly team: TaskProgress;
}

/** O que só o próprio jogador pode saber. */
export interface PrivatePlayerState {
  readonly faction: Faction;
  /** Demais infiltrados, se o jogador for um deles. Sempre vazio para a Resistência. */
  readonly allies: readonly PlayerId[];
  readonly vote: boolean | null;
  readonly action: MissionAction | null;
  /** Só para quem está em missão. */
  readonly mission: MissionBriefing | null;
}

/** Projeção entregue a um jogador: a parte pública e a dele. */
export interface GameView {
  /** Regras escolhidas pelo anfitrião, conhecidas por todos. */
  readonly settings: RoomSettings;
  readonly state: PublicLobbyState | PublicMatchState;
  readonly self: PrivatePlayerState | null;
  /** Só enchimento, para o tamanho da mensagem não contar o que há em `self`. */
  readonly pad: string;
}

/** Mensagens secretas do cliente, sempre do mesmo tamanho. */
export const sealVote = (vote: Vote): VoteCastRequest => ({ ...vote, pad: paddingFor(vote, SECRET_SIZE.vote) });
export const sealAction = (choice: MissionChoice): MissionActionRequest => ({ ...choice, pad: paddingFor(choice, SECRET_SIZE.action) });

const PAUSES: ReadonlySet<MatchPhase> = new Set(['PREPARATION', 'EXPLORATION', 'DISCUSSION', 'RESULTS', 'FINISHED']);

/** Fases que terminam assim que todos se dizem prontos. */
export function acceptsReady({ phase, votesRevealed }: Pick<PublicMatchState, 'phase' | 'votesRevealed'>): boolean {
  return PAUSES.has(phase) || (phase === 'VOTING' && votesRevealed);
}
