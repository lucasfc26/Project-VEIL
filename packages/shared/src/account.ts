import { TITLE_KEYS, type AchievementKey, type Appearance, type Faction, type Operation, type TitleKey } from '@veil/game-config';
import { z } from 'zod';
import type { MatchOutcome, MissionResult } from './match.js';
import { appearanceSchema, playerNameSchema } from './player.js';

export const PASSWORD = { minLength: 10, maxLength: 128 } as const;

const emailSchema = z.string().max(254).transform((email) => email.trim().toLowerCase()).pipe(z.email());
/** Só o tamanho é exigido: regras de composição levam a senhas piores. */
const newPasswordSchema = z.string().min(PASSWORD.minLength).max(PASSWORD.maxLength);
const passwordSchema = z.string().min(1).max(PASSWORD.maxLength);

export const registerSchema = z.strictObject({ email: emailSchema, password: newPasswordSchema, name: playerNameSchema, appearance: appearanceSchema });
export const loginSchema = z.strictObject({ email: emailSchema, password: passwordSchema });
export const profileUpdateSchema = z
  .strictObject({ name: playerNameSchema, appearance: appearanceSchema, title: z.enum(TITLE_KEYS).nullable() })
  .partial();
export const passwordChangeSchema = z.strictObject({ current: passwordSchema, next: newPasswordSchema });
export const accountDeleteSchema = z.strictObject({ password: passwordSchema });
export const matchPageSchema = z.strictObject({ before: z.uuid().optional() });

export type RegisterRequest = z.input<typeof registerSchema>;
export type LoginRequest = z.input<typeof loginSchema>;
export type ProfileUpdate = z.input<typeof profileUpdateSchema>;
export type PasswordChange = z.input<typeof passwordChangeSchema>;

export const ACCOUNT_ERRORS = [
  'INVALID_PAYLOAD',
  'RATE_LIMITED',
  /** O servidor está sem banco de dados: só há jogo como visitante. */
  'ACCOUNTS_DISABLED',
  'ACCOUNT_UNAVAILABLE',
  'EMAIL_TAKEN',
  'WRONG_CREDENTIALS',
  'SIGN_IN_REQUIRED',
  'ITEM_LOCKED',
  'NAME_NOT_ALLOWED',
  'NOT_FOUND',
] as const;
export type AccountError = (typeof ACCOUNT_ERRORS)[number];

/** O que o próprio dono vê da conta. */
export interface Account {
  readonly email: string;
  readonly name: string;
  readonly appearance: Appearance;
  readonly title: TitleKey | null;
  readonly xp: number;
  readonly achievements: readonly { readonly key: AchievementKey; readonly unlockedAt: string }[];
  /** Itens conquistados, no formato de `itemId`. */
  readonly owned: readonly string[];
}

/** Resposta de `GET /api/session`: `accounts` falso indica servidor sem banco. */
export interface SessionInfo {
  readonly accounts: boolean;
  readonly account: Account | null;
}

export interface FactionStats {
  readonly played: number;
  readonly won: number;
}

export interface PlayerStats {
  readonly resistance: FactionStats;
  readonly infiltrator: FactionStats;
  /** Partidas deixadas antes do fim. Não contam como jogadas. */
  readonly abandoned: number;
  readonly missionsJoined: number;
  readonly tasksDone: number;
}

export interface MatchSummary {
  readonly id: string;
  readonly endedAt: string;
  readonly durationMs: number;
  readonly playerCount: number;
  readonly faction: Faction;
  readonly winner: Faction;
  readonly endReason: MatchOutcome['reason'];
  readonly abandoned: boolean;
  readonly xpGained: number;
}

export interface MatchPage {
  readonly matches: readonly MatchSummary[];
  /** Passe em `before` para continuar; nulo no fim da lista. */
  readonly next: string | null;
}

/** Partida encerrada, como a mesa a viu. Não diz quem sabotou: esse segredo é permanente. */
export interface MatchDetail extends MatchSummary {
  readonly seat: number;
  readonly players: readonly { readonly seat: number; readonly name: string; readonly faction: Faction; readonly abandoned: boolean }[];
  readonly missions: readonly {
    readonly number: number;
    readonly operation: Operation;
    readonly teamSize: number;
    readonly result: MissionResult | null;
    readonly ballots: readonly {
      readonly leader: number;
      readonly team: readonly number[];
      readonly approved: boolean;
      readonly votes: readonly { readonly seat: number; readonly approve: boolean | null }[];
    }[];
  }[];
}

/** O que uma partida rendeu à conta do destinatário. */
export interface MatchReward {
  readonly matchId: string;
  readonly xpGained: number;
  readonly xp: number;
  readonly achievements: readonly AchievementKey[];
  readonly items: readonly string[];
}

export const REPORT_REASONS = ['offensive', 'harassment', 'cheating', 'sabotage_game', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const playerReportSchema = z.strictObject({ playerId: z.int().min(1), reason: z.enum(REPORT_REASONS) });
export type PlayerReportRequest = z.infer<typeof playerReportSchema>;
