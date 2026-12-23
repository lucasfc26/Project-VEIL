import { Inject, Injectable } from '@nestjs/common';
import type { AchievementKey, TitleKey } from '@veil/game-config';
import { canUseTitle, canWear, levelOf } from '@veil/game-rules';
import { appearanceSchema, type Account, type loginSchema, type passwordChangeSchema, type profileUpdateSchema, type registerSchema } from '@veil/shared';
import type { z } from 'zod';
import { Database } from '../database/database.js';
import { Prisma } from '../generated/prisma/client.js';
import { TermFilter } from '../moderation/term-filter.js';
import { AccountFailure } from './failure.js';
import { hashPassword, pretendToVerify, verifyPassword } from './password.js';
import { Sessions } from './sessions.js';
import { grantItems, HOLDER_INCLUDE, ownedBy } from './standing.js';

/** Conta que ocupa uma vaga em uma sala. */
export interface SeatOwner {
  readonly profileId: string;
  readonly name: string;
  readonly level: number;
  readonly title: TitleKey | null;
  readonly owned: ReadonlySet<string>;
}

const PROFILE_INCLUDE = { user: { select: { email: true } }, ...HOLDER_INCLUDE } as const;
type Profile = Prisma.PlayerProfileGetPayload<{ include: typeof PROFILE_INCLUDE }>;

@Injectable()
export class Accounts {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(Sessions) private readonly sessions: Sessions,
    @Inject(TermFilter) private readonly terms: TermFilter,
  ) {}

  get enabled(): boolean {
    return this.database.enabled;
  }

  /** Cria a conta e já a deixa conectada. */
  async register({ email, password, name, appearance }: z.output<typeof registerSchema>): Promise<string> {
    if (this.terms.isOffensive(name)) throw new AccountFailure('NAME_NOT_ALLOWED');
    if (!canWear(appearance, new Set())) throw new AccountFailure('ITEM_LOCKED');
    const passwordHash = await hashPassword(password);
    try {
      const user = await this.database.client.user.create({ data: { email, passwordHash, profile: { create: { displayName: name, appearance } } } });
      return await this.sessions.open(user.id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new AccountFailure('EMAIL_TAKEN');
      throw error;
    }
  }

  async login({ email, password }: z.output<typeof loginSchema>): Promise<string> {
    const user = await this.database.client.user.findUnique({ where: { email } });
    if (!user) await pretendToVerify(password);
    if (!user || !(await verifyPassword(password, user.passwordHash))) throw new AccountFailure('WRONG_CREDENTIALS');
    return this.sessions.open(user.id);
  }

  /** Usuário de uma sessão válida; sem ela, a operação é recusada. */
  async require(token: string | null): Promise<string> {
    const userId = token && (await this.sessions.userOf(token));
    if (!userId) throw new AccountFailure('SIGN_IN_REQUIRED');
    return userId;
  }

  async account(userId: string): Promise<Account> {
    return toAccount(await this.profile(userId));
  }

  /** Quem a sessão representa em uma sala, ou `null` se ela não vale mais. */
  async seatOwner(token: string | null): Promise<SeatOwner | null> {
    const userId = token && (await this.sessions.userOf(token));
    if (!userId) return null;
    const profile = await this.profile(userId);
    return { profileId: profile.id, name: profile.displayName, level: levelOf(profile.xp).level, title: profile.title as TitleKey | null, owned: new Set(ownedBy(profile)) };
  }

  async update(userId: string, { name, appearance, title }: z.output<typeof profileUpdateSchema>): Promise<Account> {
    const profile = await this.profile(userId);
    if (name !== undefined && this.terms.isOffensive(name)) throw new AccountFailure('NAME_NOT_ALLOWED');
    if (appearance && !canWear(appearance, new Set(ownedBy(profile)))) throw new AccountFailure('ITEM_LOCKED');
    if (title && !canUseTitle(title, standingOf(profile))) throw new AccountFailure('ITEM_LOCKED');
    const updated = await this.database.client.playerProfile.update({
      where: { id: profile.id },
      data: { ...(name === undefined ? {} : { displayName: name }), ...(appearance ? { appearance } : {}), ...(title === undefined ? {} : { title }) },
      include: PROFILE_INCLUDE,
    });
    return toAccount(updated);
  }

  /** Troca a senha e encerra as sessões abertas em outros lugares. */
  async changePassword(userId: string, token: string, { current, next }: z.output<typeof passwordChangeSchema>): Promise<void> {
    await this.confirm(userId, current);
    await this.database.client.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
    await this.sessions.closeOthers(userId, token);
  }

  /** Apaga a conta e o perfil. As partidas ficam, sem nada que as ligue à pessoa. */
  async remove(userId: string, password: string): Promise<void> {
    await this.confirm(userId, password);
    const { client } = this.database;
    const profile = await client.playerProfile.findUniqueOrThrow({ where: { userId } });
    await client.$transaction([
      client.matchPlayer.updateMany({ where: { profileId: profile.id }, data: { name: REMOVED_NAME } }),
      client.playerReport.updateMany({ where: { reporterProfileId: profile.id }, data: { reporterProfileId: null, reporterName: REMOVED_NAME } }),
      client.user.delete({ where: { id: userId } }),
    ]);
  }

  private async confirm(userId: string, password: string): Promise<void> {
    const user = await this.database.client.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(password, user.passwordHash))) throw new AccountFailure('WRONG_CREDENTIALS');
  }

  private async profile(userId: string): Promise<Profile> {
    const where = { userId };
    const profile = await this.database.client.playerProfile.findUnique({ where, include: PROFILE_INCLUDE });
    if (!profile) throw new AccountFailure('SIGN_IN_REQUIRED');
    const granted = await grantItems(this.database.client, profile);
    return granted.length === 0 ? profile : this.database.client.playerProfile.findUniqueOrThrow({ where, include: PROFILE_INCLUDE });
  }
}

const REMOVED_NAME = 'Conta removida';

const standingOf = ({ xp, achievements }: Profile) => ({
  level: levelOf(xp).level,
  achievements: new Set(achievements.map(({ achievementKey }) => achievementKey as AchievementKey)),
});

function toAccount(profile: Profile): Account {
  return {
    email: profile.user.email,
    name: profile.displayName,
    appearance: appearanceSchema.parse(profile.appearance),
    title: profile.title as TitleKey | null,
    xp: profile.xp,
    achievements: profile.achievements.map(({ achievementKey, unlockedAt }) => ({ key: achievementKey as AchievementKey, unlockedAt: unlockedAt.toISOString() })),
    owned: ownedBy(profile),
  };
}
