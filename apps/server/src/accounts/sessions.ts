import { Inject, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { Database } from '../database/database.js';
import { SESSION_DAYS } from './session-cookie.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const digest = (token: string): string => createHash('sha256').update(token).digest('base64url');

/** Sessões de conta. O token tem 256 bits aleatórios, então um resumo simples basta para guardá-lo. */
@Injectable()
export class Sessions {
  constructor(@Inject(Database) private readonly database: Database) {}

  async open(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    await this.database.client.$transaction([
      this.database.client.authSession.deleteMany({ where: { expiresAt: { lt: new Date(now) } } }),
      this.database.client.authSession.create({ data: { tokenHash: digest(token), userId, expiresAt: new Date(now + SESSION_DAYS * DAY_MS) } }),
    ]);
    return token;
  }

  /** Dono da sessão, ou `null` se ela não existe mais. */
  async userOf(token: string): Promise<string | null> {
    const session = await this.database.client.authSession.findUnique({ where: { tokenHash: digest(token) } });
    return session && session.expiresAt.getTime() > Date.now() ? session.userId : null;
  }

  /** Na metade do prazo, renova. Devolve se o cookie também precisa ser renovado. */
  async renew(token: string): Promise<boolean> {
    const now = Date.now();
    const { count } = await this.database.client.authSession.updateMany({
      where: { tokenHash: digest(token), expiresAt: { gt: new Date(now), lt: new Date(now + (SESSION_DAYS / 2) * DAY_MS) } },
      data: { expiresAt: new Date(now + SESSION_DAYS * DAY_MS) },
    });
    return count > 0;
  }

  async close(token: string): Promise<void> {
    await this.database.client.authSession.deleteMany({ where: { tokenHash: digest(token) } });
  }

  async closeOthers(userId: string, token: string): Promise<void> {
    await this.database.client.authSession.deleteMany({ where: { userId, tokenHash: { not: digest(token) } } });
  }
}
