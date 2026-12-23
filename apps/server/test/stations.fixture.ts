import { MINIGAMES } from '@veil/game-config';
import type { TaskStation } from '@veil/game-rules';

/** Pontos de tarefa para testes de regras, que não carregam mapas: um de cada minigame. */
export const STATIONS: readonly TaskStation[] = MINIGAMES.map((minigame) => ({ id: `ponto-${minigame}`, minigame }));
