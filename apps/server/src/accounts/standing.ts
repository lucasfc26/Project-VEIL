import type { AchievementKey } from '@veil/game-config';
import { itemId, levelOf, LOCKED_ITEMS, meets, type LockedSlot } from '@veil/game-rules';
import type { Prisma } from '../generated/prisma/client.js';

interface Holder {
  readonly id: string;
  readonly xp: number;
  readonly achievements: readonly { readonly achievementKey: string }[];
  readonly cosmetics: readonly { readonly item: { readonly slot: string; readonly key: string } }[];
}

/** O que buscar de um perfil para saber o que ele possui. */
export const HOLDER_INCLUDE = { achievements: true, cosmetics: { include: { item: true } } } as const satisfies Prisma.PlayerProfileInclude;

export const ownedBy = ({ cosmetics }: Holder): string[] => cosmetics.map(({ item }) => itemId(item.slot as LockedSlot, item.key));

/**
 * Entrega os itens que o perfil já merece e ainda não tem: por ter subido de nível ou porque o
 * catálogo cresceu desde a última visita. Devolve só os novos.
 */
export async function grantItems(client: Prisma.TransactionClient, holder: Holder): Promise<string[]> {
  const standing = { level: levelOf(holder.xp).level, achievements: new Set(holder.achievements.map(({ achievementKey }) => achievementKey as AchievementKey)) };
  const owned = new Set(ownedBy(holder));
  const earned = LOCKED_ITEMS.filter(({ slot, key, requirement }) => !owned.has(itemId(slot, key)) && meets(requirement, standing));
  if (earned.length === 0) return [];
  const items = await client.cosmeticItem.findMany({ where: { OR: earned.map(({ slot, key }) => ({ slot, key })) } });
  await client.playerCosmetic.createMany({ data: items.map((item) => ({ profileId: holder.id, itemId: item.id })), skipDuplicates: true });
  return items.map(({ slot, key }) => itemId(slot as LockedSlot, key));
}
