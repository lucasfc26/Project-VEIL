import type { GameMap } from '@veil/shared';
import { create } from 'zustand';

interface UiState {
  /** Carregamento do cenário, que acontece com o menu já na tela. */
  readonly scenery: 'loading' | 'ready' | 'failed';
  /** Mapa em cena, já interpretado pelo motor do jogo. */
  readonly map: GameMap | null;
  /** Sala vista pela central de câmeras, no lugar do próprio personagem. */
  readonly watching: string | null;
}

export const useUi = create<UiState>()(() => ({ scenery: 'loading', map: null, watching: null }));
