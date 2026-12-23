import { ACHIEVEMENT_KEYS, COSMETICS, DEFAULT_APPEARANCE, EMOTES, LEVELS, TITLES, type AchievementKey, type CosmeticSlot } from '@veil/game-config';
import { describe, expect, it } from 'vitest';
import { achievementsFor, canEmote, canUseTitle, canWear, itemId, levelOf, LOCKED_ITEMS, matchXp, meets, randomAppearance, type Career, type MatchFacts } from './progression.js';

const LOSS: MatchFacts = { faction: 'resistance', winner: 'infiltrator', endReason: 'missions', successes: 1, failures: 3, missionsJoined: 1, suspectTeams: 2, suspectTeamsRejected: 0 };
const FIRST: Career = { played: 1, tasksDone: 2, wins: { resistance: 0, infiltrator: 0 } };
const earned = (match: Partial<MatchFacts>, career: Partial<Career> = {}): AchievementKey[] => achievementsFor({ ...LOSS, ...match }, { ...FIRST, ...career });

describe('XP e níveis', () => {
  it('soma participação, vitória e missões', () => {
    expect(matchXp(LOSS)).toBe(110);
    expect(matchXp({ faction: 'infiltrator', winner: 'infiltrator', missionsJoined: 3 })).toBe(180);
  });

  it('cada nível pede mais XP que o anterior', () => {
    expect(levelOf(0)).toEqual({ level: 1, current: 0, needed: 200 });
    expect(levelOf(199)).toEqual({ level: 1, current: 199, needed: 200 });
    expect(levelOf(200)).toEqual({ level: 2, current: 0, needed: 250 });
    expect(levelOf(460)).toEqual({ level: 3, current: 10, needed: 300 });
  });

  it('para no nível máximo', () => {
    expect(levelOf(10_000_000)).toEqual({ level: LEVELS.max, current: 0, needed: 0 });
  });
});

describe('conquistas', () => {
  it('uma derrota comum só rende a da primeira partida', () => {
    expect(earned({})).toEqual(['first_operation']);
  });

  it.each<[AchievementKey, Partial<MatchFacts>, Partial<Career>]>([
    ['free_cell', { winner: 'resistance' }, {}],
    ['double_life', { faction: 'infiltrator' }, {}],
    ['clean_sweep', { winner: 'resistance', successes: 3, failures: 0 }, {}],
    ['last_light', { winner: 'resistance', successes: 3, failures: 2 }, {}],
    ['gridlock', { faction: 'infiltrator', endReason: 'rejections' }, {}],
    ['above_suspicion', { faction: 'infiltrator', missionsJoined: 3 }, {}],
    ['sharp_eye', { suspectTeams: 3, suspectTeamsRejected: 3 }, {}],
    ['handy', {}, { tasksDone: 25 }],
    ['regular', {}, { played: 10 }],
    ['veteran', {}, { played: 50 }],
    ['both_sides', {}, { wins: { resistance: 5, infiltrator: 6 } }],
  ])('%s tem condição própria', (key, match, career) => {
    expect(earned(match, career)).toContain(key);
    expect(earned({})).not.toContain(key);
  });

  it.each<[AchievementKey, Partial<MatchFacts>, Partial<Career>]>([
    ['sharp_eye', { suspectTeams: 3, suspectTeamsRejected: 2 }, {}],
    ['sharp_eye', { suspectTeams: 2, suspectTeamsRejected: 2 }, {}],
    ['sharp_eye', { faction: 'infiltrator', suspectTeams: 3, suspectTeamsRejected: 3 }, {}],
    ['above_suspicion', { faction: 'infiltrator', winner: 'resistance', missionsJoined: 4 }, {}],
    ['both_sides', {}, { wins: { resistance: 20, infiltrator: 4 } }],
  ])('%s não vale pela metade', (key, match, career) => {
    expect(earned(match, career)).not.toContain(key);
  });
});

describe('itens conquistáveis', () => {
  const NONE = new Set<string>();

  it('a aparência padrão é livre, e cada slot tem ao menos uma opção livre', () => {
    expect(canWear(DEFAULT_APPEARANCE, NONE)).toBe(true);
    const locked = new Set(LOCKED_ITEMS.map(({ slot, key }) => itemId(slot, key)));
    for (const slot of Object.keys(COSMETICS) as CosmeticSlot[]) expect(COSMETICS[slot].some((key) => !locked.has(itemId(slot, key)))).toBe(true);
  });

  it('só quem possui o item pode usá-lo', () => {
    const appearance = { ...DEFAULT_APPEARANCE, face: 'visor' } as const;
    expect(canWear(appearance, NONE)).toBe(false);
    expect(canWear(appearance, new Set(['face/visor']))).toBe(true);
    expect(canEmote('agree', NONE)).toBe(true);
    expect(canEmote('dance', NONE)).toBe(false);
    expect(canEmote('dance', new Set(['emote/dance']))).toBe(true);
  });

  it('o sorteio de aparência respeita o que é possuído', () => {
    const last = (max: number): number => max - 1;
    expect(canWear(randomAppearance(NONE, last), NONE)).toBe(true);
    expect(randomAppearance(NONE, last).face).toBe('bandana');
    expect(randomAppearance(new Set(['face/visor']), last).face).toBe('visor');
  });

  it('todo item e todo título aponta para algo que existe e é alcançável', () => {
    const everything = { level: LEVELS.max, achievements: new Set(ACHIEVEMENT_KEYS) };
    for (const { slot, key, requirement } of LOCKED_ITEMS) {
      expect(slot === 'emote' ? Object.keys(EMOTES) : COSMETICS[slot]).toContain(key);
      expect(meets(requirement, everything)).toBe(true);
    }
    for (const title of Object.keys(TITLES) as (keyof typeof TITLES)[]) expect(canUseTitle(title, everything)).toBe(true);
    expect(canUseTitle('recruit', { level: 1, achievements: new Set() })).toBe(true);
    expect(canUseTitle('veteran', { level: LEVELS.max, achievements: new Set() })).toBe(false);
  });
});
