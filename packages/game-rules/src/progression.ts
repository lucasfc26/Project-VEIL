import {
  ACHIEVEMENT_GOALS,
  COSMETIC_REQUIREMENTS,
  COSMETIC_SLOTS,
  COSMETICS,
  EMOTE_REQUIREMENTS,
  LEVELS,
  MATCH,
  TITLES,
  XP,
  type AchievementKey,
  type Appearance,
  type CosmeticSlot,
  type Emote,
  type Faction,
  type Requirement,
  type TitleKey,
} from '@veil/game-config';
import type { RandomInt } from './match.js';

/** Participação de um jogador em uma partida encerrada. */
export interface MatchFacts {
  readonly faction: Faction;
  readonly winner: Faction;
  readonly endReason: 'missions' | 'rejections';
  readonly successes: number;
  readonly failures: number;
  readonly missionsJoined: number;
  /** Equipes com infiltrado postas em votação, e quantas este jogador rejeitou. */
  readonly suspectTeams: number;
  readonly suspectTeamsRejected: number;
}

/** Tudo o que o jogador já fez, contando a partida que acabou de terminar. */
export interface Career {
  readonly played: number;
  readonly tasksDone: number;
  readonly wins: Readonly<Record<Faction, number>>;
}

/** Não depende das tarefas feitas nem da ação escolhida, para nenhuma das duas virar obrigação. */
export function matchXp({ faction, winner, missionsJoined }: Pick<MatchFacts, 'faction' | 'winner' | 'missionsJoined'>): number {
  return XP.match + (faction === winner ? XP.win : 0) + missionsJoined * XP.mission;
}

export interface LevelProgress {
  readonly level: number;
  /** XP já acumulado dentro do nível atual. */
  readonly current: number;
  /** XP que o nível pede ao todo; zero no último. */
  readonly needed: number;
}

export function levelOf(xp: number): LevelProgress {
  let level = 1;
  let current = Math.max(0, Math.floor(xp));
  for (let needed: number = LEVELS.first; ; needed += LEVELS.growth, level++) {
    if (level >= LEVELS.max) return { level, current: 0, needed: 0 };
    if (current < needed) return { level, current, needed };
    current -= needed;
  }
}

/** Conquistas cujas condições esta partida satisfaz. Quem grava descarta as que o jogador já tinha. */
export function achievementsFor(match: MatchFacts, career: Career): AchievementKey[] {
  const won = match.faction === match.winner;
  const infiltrator = match.faction === 'infiltrator';
  const conditions: Record<AchievementKey, boolean> = {
    first_operation: career.played >= 1,
    free_cell: won && !infiltrator,
    double_life: won && infiltrator,
    clean_sweep: won && !infiltrator && match.failures === 0,
    last_light: won && match.successes + match.failures === MATCH.missions,
    gridlock: won && infiltrator && match.endReason === 'rejections',
    above_suspicion: won && infiltrator && match.missionsJoined >= ACHIEVEMENT_GOALS.missionsUnseen,
    sharp_eye: !infiltrator && match.suspectTeams >= ACHIEVEMENT_GOALS.suspectTeams && match.suspectTeamsRejected === match.suspectTeams,
    handy: career.tasksDone >= ACHIEVEMENT_GOALS.tasks,
    regular: career.played >= ACHIEVEMENT_GOALS.regular,
    veteran: career.played >= ACHIEVEMENT_GOALS.veteran,
    both_sides: Math.min(career.wins.resistance, career.wins.infiltrator) >= ACHIEVEMENT_GOALS.winsEachSide,
  };
  return (Object.keys(conditions) as AchievementKey[]).filter((key) => conditions[key]);
}

export interface Standing {
  readonly level: number;
  readonly achievements: ReadonlySet<AchievementKey>;
}

export function meets(requirement: Requirement, { level, achievements }: Standing): boolean {
  return 'level' in requirement ? level >= requirement.level : achievements.has(requirement.achievement);
}

export type LockedSlot = CosmeticSlot | 'emote';
/** Item do catálogo que precisa ser conquistado, com a chave usada para dizer quem o possui. */
export interface LockedItem {
  readonly slot: LockedSlot;
  readonly key: string;
  readonly requirement: Requirement;
}

export const itemId = (slot: LockedSlot, key: string): string => `${slot}/${key}`;

const listOf = (slot: LockedSlot, requirements: Readonly<Record<string, Requirement>>): LockedItem[] =>
  Object.entries(requirements).map(([key, requirement]) => ({ slot, key, requirement }));

export const LOCKED_ITEMS: readonly LockedItem[] = [
  ...Object.entries(COSMETIC_REQUIREMENTS).flatMap(([slot, options]) => listOf(slot as CosmeticSlot, options as Record<string, Requirement>)),
  ...listOf('emote', EMOTE_REQUIREMENTS as Record<string, Requirement>),
];
const LOCKED = new Map(LOCKED_ITEMS.map((item) => [itemId(item.slot, item.key), item]));

export function requirementOf(slot: LockedSlot, key: string): Requirement | null {
  return LOCKED.get(itemId(slot, key))?.requirement ?? null;
}

/** Livre para todos, ou já conquistado. `owned` usa as chaves de `itemId`. */
export function isAvailable(slot: LockedSlot, key: string, owned: ReadonlySet<string>): boolean {
  const id = itemId(slot, key);
  return !LOCKED.has(id) || owned.has(id);
}

export function canWear(appearance: Appearance, owned: ReadonlySet<string>): boolean {
  return (Object.entries(appearance) as [CosmeticSlot, string][]).every(([slot, key]) => isAvailable(slot, key, owned));
}

export function canEmote(emote: Emote, owned: ReadonlySet<string>): boolean {
  return isAvailable('emote', emote, owned);
}

/** Aparência sorteada entre o que o jogador pode usar. */
export function randomAppearance(owned: ReadonlySet<string>, random: RandomInt): Appearance {
  const pick = (slot: CosmeticSlot): string => {
    const options = COSMETICS[slot].filter((key) => isAvailable(slot, key, owned));
    return options[random(options.length)]!;
  };
  return Object.fromEntries(COSMETIC_SLOTS.map((slot) => [slot, pick(slot)])) as Appearance;
}

export function canUseTitle(title: TitleKey, standing: Standing): boolean {
  return meets(TITLES[title], standing);
}
