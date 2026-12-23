export const CHAT_CHANNELS = ['global', 'proximity', 'secret'] as const;
export type ChatChannel = (typeof CHAT_CHANNELS)[number];

/** Alcance do chat de proximidade, em pixels do mapa (1 tile = 32 px). */
export const CHAT_RANGES = { near: 96, normal: 160, far: 256 } as const;
export type ChatRange = keyof typeof CHAT_RANGES;

export const CHAT = {
  maxLength: 160,
  /** Mensagens guardadas por sala, para devolver a conversa a quem reconecta. */
  historySize: 60,
  /** Por quanto tempo o personagem gesticula ao falar em voz alta. */
  talkMs: 1800,
} as const;
