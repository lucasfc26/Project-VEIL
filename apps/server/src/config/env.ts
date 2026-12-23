import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** `z.coerce.boolean` aceitaria "false" como verdadeiro. */
const flag = z.enum(['true', 'false']).transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3001),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((list) => list.split(',').map((origin) => origin.trim()).filter(Boolean)),
  /** Metade do que uma CPU de mesa aguentou no teste de carga. Meça a máquina de verdade com `load-test`. */
  MAX_ROOMS: z.coerce.number().int().positive().default(50),
  /** Folga para uma escola ou uma casa cheia atrás do mesmo endereço. */
  MAX_CONNECTIONS_PER_IP: z.coerce.number().int().positive().default(40),
  /** Ao encerrar, quanto esperar pelas partidas em andamento. Zero sai na hora. */
  DRAIN_TIMEOUT_S: z.coerce.number().int().min(0).default(0),
  ASSETS_DIR: z.string().default(join(dirname(fileURLToPath(import.meta.url)), '../../../../assets')),
  /** Sem ela o servidor roda só com visitantes: nada é gravado e não há contas. */
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }).optional(),
  /** Quantos proxies de confiança há na frente do servidor. Zero ignora `X-Forwarded-For`. */
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  /** Cookie de sessão só por HTTPS. */
  COOKIE_SECURE: flag.optional(),
});

export type Env = Omit<z.infer<typeof envSchema>, 'COOKIE_SECURE'> & { readonly COOKIE_SECURE: boolean };
export const ENV = Symbol('ENV');

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Uma variável presente e vazia, comum em arquivos de Compose, vale como ausente.
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const parsed = envSchema.safeParse(present);
  if (!parsed.success) throw new Error(`Variáveis de ambiente inválidas:\n${z.prettifyError(parsed.error)}`);
  return { ...parsed.data, COOKIE_SECURE: parsed.data.COOKIE_SECURE ?? parsed.data.NODE_ENV === 'production' };
}
