import { PrismaPg } from '@prisma/adapter-pg';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';
import { PrismaClient } from '../src/generated/prisma/client.js';

/** Banco só desta execução, no PostgreSQL de desenvolvimento: criado no começo e apagado no fim. */
const DEFAULT_URL = `postgresql://veil:veil-dev@127.0.0.1:55432/veil_test_${process.pid}`;

declare module 'vitest' {
  interface ProvidedContext {
    databaseUrl: string | null;
  }
}

/**
 * Prepara o banco dos testes de integração. Sem PostgreSQL no ar eles são pulados, com aviso; no CI,
 * onde ele tem de existir, a falta é erro.
 */
export default async function setup(project: TestProject): Promise<(() => Promise<void>) | undefined> {
  const url = process.env.TEST_DATABASE_URL ?? DEFAULT_URL;
  try {
    await recreate(url);
  } catch (error) {
    if (process.env.CI || process.env.TEST_DATABASE_URL) throw error;
    console.warn(`\n⚠ Testes de contas e histórico PULADOS: não foi possível usar o PostgreSQL de desenvolvimento (${reason(error)}). Suba o banco com \`pnpm db:up\`.\n`);
    project.provide('databaseUrl', null);
    return undefined;
  }
  const cwd = fileURLToPath(new URL('..', import.meta.url));
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { cwd, env: { ...process.env, DATABASE_URL: url }, stdio: ['ignore', 'ignore', 'inherit'] });
  project.provide('databaseUrl', url);
  return () => administer(url, (admin, name) => admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`));
}

const reason = (error: unknown): string => (error instanceof Error ? (error.message.trim().split('\n').at(-1) ?? error.name) : String(error));

function recreate(url: string): Promise<void> {
  return administer(url, async (admin, name) => {
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
  });
}

async function administer(url: string, work: (admin: PrismaClient, name: string) => Promise<unknown>): Promise<void> {
  const target = new URL(url);
  const name = target.pathname.slice(1);
  if (!/^[a-z_]*test[a-z0-9_]*$/.test(name)) throw new Error(`"${name}" não parece um banco de testes; ele seria apagado`);
  target.pathname = '/postgres';
  const admin = new PrismaClient({ adapter: new PrismaPg({ connectionString: target.href, connectionTimeoutMillis: 2000 }) });
  try {
    await work(admin, name);
  } finally {
    await admin.$disconnect();
  }
}
