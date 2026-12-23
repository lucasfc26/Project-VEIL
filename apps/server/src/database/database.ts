import { Inject, Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { setTimeout as delay } from 'node:timers/promises';
import { AccountFailure } from '../accounts/failure.js';
import { ENV, type Env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { syncCatalog } from './catalog.js';

const STATUS_TIMEOUT_MS = 2000;

/** Conexão com o PostgreSQL. Sem `DATABASE_URL` o jogo funciona só com visitantes. */
@Injectable()
export class Database implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(Database.name);
  private readonly connection: PrismaClient | null;

  constructor(@Inject(ENV) { DATABASE_URL: connectionString }: Env) {
    this.connection = connectionString
      ? new PrismaClient({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5000, max: 10 }) })
      : null;
  }

  get enabled(): boolean {
    return this.connection !== null;
  }

  get client(): PrismaClient {
    if (!this.connection) throw new AccountFailure('ACCOUNTS_DISABLED');
    return this.connection;
  }

  /** Nunca lança: é para quem observa o servidor de fora. */
  async status(): Promise<'up' | 'down' | 'disabled'> {
    if (!this.connection) return 'disabled';
    const answered = this.connection.$queryRaw`SELECT 1`.then(
      () => true,
      () => false,
    );
    return (await Promise.race([answered, delay(STATUS_TIMEOUT_MS, false, { ref: false })])) ? 'up' : 'down';
  }

  async onModuleInit(): Promise<void> {
    if (!this.connection) {
      this.logger.warn('DATABASE_URL não definida: sem contas, histórico nem denúncias. Todos jogam como visitantes');
      return;
    }
    try {
      await syncCatalog(this.connection);
    } catch (error) {
      throw new Error('Não foi possível preparar o banco. Ele está no ar (`pnpm db:up`) e com as migrations aplicadas (`pnpm db:migrate`)?', { cause: error });
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.connection?.$disconnect();
  }
}
