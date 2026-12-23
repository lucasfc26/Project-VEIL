import { ACHIEVEMENTS, type AchievementKey } from '@veil/game-config';
import { LOCKED_ITEMS } from '@veil/game-rules';
import type { PrismaClient } from '../generated/prisma/client.js';

/**
 * Copia para o banco os itens e conquistas definidos em game-config. Roda no seed e a cada subida do
 * servidor: uma versão com itens novos não depende de um passo manual. O que saiu do catálogo fica,
 * para não apagar o que alguém já conquistou.
 */
export async function syncCatalog(client: PrismaClient): Promise<void> {
  const items = LOCKED_ITEMS.map(({ slot, key, requirement }) => ({
    slot,
    key,
    unlockLevel: 'level' in requirement ? requirement.level : null,
    achievementKey: 'achievement' in requirement ? requirement.achievement : null,
  }));
  const achievements = (Object.keys(ACHIEVEMENTS) as AchievementKey[]).map((key) => ({ key, xpReward: ACHIEVEMENTS[key] }));
  await client.$transaction([
    ...items.map((item) => client.cosmeticItem.upsert({ where: { slot_key: { slot: item.slot, key: item.key } }, create: item, update: item })),
    ...achievements.map((achievement) => client.achievement.upsert({ where: { key: achievement.key }, create: achievement, update: achievement })),
  ]);
}
