import { ACHIEVEMENTS, DEFAULT_APPEARANCE, type AchievementKey } from '@veil/game-config';
import { hashPassword } from '../src/accounts/password.js';
import { grantItems, HOLDER_INCLUDE } from '../src/accounts/standing.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';

/** Só para desenvolvimento: um perfil já avançado, para ver itens, títulos e níveis sem jogar dezenas de partidas. */
export const DEMO_ACCOUNT = { email: 'demo@veil.test', password: 'celula-de-teste', name: 'Coruja', xp: 2500 } as const;
const UNLOCKED: readonly AchievementKey[] = ['first_operation', 'free_cell', 'handy'];

/** Recria a conta do zero a cada execução. */
export async function seedDemoAccount(client: PrismaClient): Promise<void> {
  const { email, password, name, xp } = DEMO_ACCOUNT;
  await client.user.deleteMany({ where: { email } });
  const { profile } = await client.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      profile: { create: { displayName: name, appearance: DEFAULT_APPEARANCE, xp, achievements: { create: UNLOCKED.map((achievementKey) => ({ achievementKey })) } } },
    },
    include: { profile: { include: HOLDER_INCLUDE } },
  });
  if (!profile) throw new Error('A conta de demonstração ficou sem perfil');
  await grantItems(client, profile);
  console.log(`${UNLOCKED.length} de ${Object.keys(ACHIEVEMENTS).length} conquistas liberadas.`);
}
