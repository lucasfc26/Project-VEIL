import { existsSync } from 'node:fs';
import { ConsoleLogger, Logger } from '@nestjs/common';
import { loadEnv } from './config/env.js';
import { createApp } from './create-app.js';
import { Drain } from './rooms/drain.js';

// Opcional em desenvolvimento; variáveis já definidas no ambiente têm prioridade.
if (existsSync('.env')) process.loadEnvFile('.env');

const env = loadEnv();
// Uma linha JSON por registro em produção, para ferramentas de log; texto colorido no terminal.
const app = await createApp(env, { logger: new ConsoleLogger({ json: env.NODE_ENV === 'production' }) });
await app.listen(env.PORT);
const logger = new Logger('Bootstrap');
logger.log(`Servidor em http://localhost:${env.PORT} (origens: ${env.CORS_ORIGINS.join(', ')})`);

let stopping = false;
async function stop(signal: NodeJS.Signals): Promise<void> {
  if (stopping) {
    logger.warn(`${signal} repetido: saindo sem esperar`);
    process.exit(1);
  }
  stopping = true;
  try {
    await app.get(Drain).run();
    await app.close();
    process.exit(0);
  } catch (error) {
    logger.error('Falha ao encerrar', error instanceof Error ? error.stack : String(error));
    process.exit(1);
  }
}
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => void stop(signal));
