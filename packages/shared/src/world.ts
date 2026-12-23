import { EMOTES, type Emote, type EnvironmentEvent } from '@veil/game-config';
import { z } from 'zod';
import type { PlayerId } from './player.js';

export const interactSchema = z.strictObject({ objectId: z.string().min(1).max(64).nullable() });
export const emoteSchema = z.strictObject({ emote: z.enum(Object.keys(EMOTES) as [Emote, ...Emote[]]) });

export type InteractRequest = z.infer<typeof interactSchema>;
export type EmoteRequest = z.infer<typeof emoteSchema>;

export const WORLD_ERRORS = [
  'INVALID_PAYLOAD',
  'RATE_LIMITED',
  'NOT_IN_ROOM',
  /** Canal fechado para este jogador nesta fase. */
  'NOT_ALLOWED',
  'OUT_OF_REACH',
  'BUSY',
  /** Há alguém no vão da porta. */
  'BLOCKED',
  /** O objeto não existe ou só funciona durante outro evento. */
  'UNAVAILABLE',
] as const;
export type WorldError = (typeof WORLD_ERRORS)[number];
export type WorldReply = { readonly ok: true } | { readonly ok: false; readonly error: WorldError };

export interface ObjectsState {
  /** Estado de cada objeto que tem estados, por identificador. */
  readonly states: Readonly<Record<string, string>>;
  /** Objetos com alguém usando. */
  readonly busy: readonly string[];
}

export interface EnvironmentState {
  readonly event: EnvironmentEvent | null;
  /** Tempo até a normalidade, no momento do envio. */
  readonly remainingMs: number;
}

export interface EmoteNotice {
  readonly playerId: PlayerId;
  readonly emote: Emote;
}
