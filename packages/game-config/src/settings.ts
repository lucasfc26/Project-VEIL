import type { ChatRange } from './chat.js';

/** Escolhas do anfitrião para a sala. Os valores padrão são as regras oficiais. */
export interface RoomSettings {
  /** `null` usa a quantidade oficial para o número de jogadores. */
  readonly infiltrators: number | null;
  readonly chatRange: ChatRange;
  readonly environment: boolean;
  /** Sala aberta: o JOGAR pode trazer desconhecidos. Fechada, só entra quem tem o código. */
  readonly open: boolean;
}

export const DEFAULT_SETTINGS: RoomSettings = { infiltrators: null, chatRange: 'normal', environment: true, open: false };
