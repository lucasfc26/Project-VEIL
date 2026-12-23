import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadEnv } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

/** Roda um comando de operação com o banco aberto, e o fecha no fim. */
export async function withDatabase(command: (client: PrismaClient) => Promise<void>): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const { DATABASE_URL: connectionString } = loadEnv();
  if (!connectionString) throw new Error('Defina DATABASE_URL');
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await command(client);
  } finally {
    await client.$disconnect();
  }
}
