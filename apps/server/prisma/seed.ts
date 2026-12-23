import { PrismaPg } from '@prisma/adapter-pg';
import { syncCatalog } from '../src/database/catalog.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { DEMO_ACCOUNT, seedDemoAccount } from './demo-account.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Defina DATABASE_URL');

const client = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
await syncCatalog(client);
console.log('Catálogo de itens e conquistas gravado.');

// Uma conta com senha pública só pode existir em um banco desta máquina.
const isLocal = ['localhost', '127.0.0.1'].includes(new URL(connectionString).hostname) && process.env.NODE_ENV !== 'production';
if (isLocal) {
  await seedDemoAccount(client);
  console.log(`Conta de demonstração: ${DEMO_ACCOUNT.email} / ${DEMO_ACCOUNT.password}`);
}
await client.$disconnect();
