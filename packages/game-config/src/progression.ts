import type { CosmeticSlot, COSMETICS } from './cosmetics.js';
import type { Emote } from './world.js';

/**
 * Progressão. Só libera aparência, emotes e títulos: nada aqui muda uma regra, um tempo ou uma
 * informação da partida, e nenhum item indica facção.
 */
export const XP = {
  match: 100,
  win: 50,
  /** Por missão em que o jogador esteve na equipe. */
  mission: 10,
} as const;

export const LEVELS = {
  /** XP do nível 1 ao 2. Cada nível seguinte pede `growth` a mais que o anterior. */
  first: 200,
  growth: 50,
  max: 50,
} as const;

/** XP de cada conquista. As condições ficam em `achievementsFor`, em game-rules. */
export const ACHIEVEMENTS = {
  /** Terminar a primeira partida. */
  first_operation: 50,
  /** Vencer pela Resistência. */
  free_cell: 50,
  /** Vencer como infiltrado. */
  double_life: 50,
  /** Vencer pela Resistência sem nenhuma missão fracassada. */
  clean_sweep: 100,
  /** Vencer na quinta missão. */
  last_light: 75,
  /** Vencer como infiltrado por cinco rejeições. */
  gridlock: 100,
  /** Vencer como infiltrado tendo participado de três missões. */
  above_suspicion: 100,
  /** Pela Resistência, votar contra toda equipe com infiltrado em uma partida com ao menos três delas. */
  sharp_eye: 100,
  /** Cumprir 25 tarefas. */
  handy: 75,
  /** Terminar 10 partidas. */
  regular: 75,
  /** Terminar 50 partidas. */
  veteran: 250,
  /** Vencer cinco vezes com cada facção. */
  both_sides: 200,
} as const;
export type AchievementKey = keyof typeof ACHIEVEMENTS;
export const ACHIEVEMENT_KEYS = Object.keys(ACHIEVEMENTS) as AchievementKey[];

export const ACHIEVEMENT_GOALS = { tasks: 25, regular: 10, veteran: 50, winsEachSide: 5, missionsUnseen: 3, suspectTeams: 3 } as const;

/** O que precisa ter sido alcançado para um item ficar disponível. */
export type Requirement = { readonly level: number } | { readonly achievement: AchievementKey };

/** Itens que precisam ser conquistados. O que não está aqui é livre, inclusive para visitantes. */
export const COSMETIC_REQUIREMENTS: { readonly [Slot in CosmeticSlot]?: { readonly [Option in (typeof COSMETICS)[Slot][number]]?: Requirement } } = {
  hair: { ponytail: { level: 2 } },
  top: { poncho: { level: 6 }, overalls: { achievement: 'handy' } },
  headgear: { fedora: { achievement: 'sharp_eye' }, beret: { level: 10 } },
  face: { respirator: { level: 4 }, visor: { level: 8 } },
  backpack: { satchel: { level: 5 } },
  accessory: { armband: { level: 2 }, toolbelt: { level: 3 }, medal: { achievement: 'veteran' } },
};

export const EMOTE_REQUIREMENTS: { readonly [Key in Emote]?: Requirement } = {
  salute: { level: 3 },
  hush: { level: 5 },
  dance: { achievement: 'regular' },
};

/** Títulos exibidos ao lado do nome. */
export const TITLES = {
  recruit: { level: 1 },
  courier: { level: 3 },
  operative: { level: 6 },
  handler: { level: 12 },
  legend: { level: 25 },
  analyst: { achievement: 'sharp_eye' },
  technician: { achievement: 'handy' },
  diplomat: { achievement: 'both_sides' },
  veteran: { achievement: 'veteran' },
} as const satisfies Record<string, Requirement>;
export type TitleKey = keyof typeof TITLES;
export const TITLE_KEYS = Object.keys(TITLES) as [TitleKey, ...TitleKey[]];
