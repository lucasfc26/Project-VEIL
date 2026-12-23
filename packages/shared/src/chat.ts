import { CHAT, CHAT_CHANNELS, type ChatChannel } from '@veil/game-config';
import { z } from 'zod';
import type { PlayerId } from './player.js';

/** Controle, invisíveis e inversores de direção: serviriam para disfarçar ou embaralhar a mensagem. */
const FORBIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\u2028\u2029]/gu;

export const chatTextSchema = z
  .string()
  .max(CHAT.maxLength * 4)
  .transform((text) => text.normalize('NFC').replace(/\s+/g, ' ').replace(FORBIDDEN, '').trim())
  .pipe(z.string().min(1).max(CHAT.maxLength));

export const chatMessageSchema = z.strictObject({ channel: z.enum(CHAT_CHANNELS), text: chatTextSchema });
export type ChatRequest = z.input<typeof chatMessageSchema>;

export interface ChatMessage {
  readonly id: number;
  readonly channel: ChatChannel;
  readonly from: PlayerId;
  /** Acompanha a mensagem porque o autor pode sair da sala depois. */
  readonly name: string;
  readonly text: string;
}
