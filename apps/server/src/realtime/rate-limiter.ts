import { Buckets, type Allowance } from '../http/buckets.js';

/** Limites por conexão, por grupo de eventos. */
export const LIMITS = {
  /** 30 comandos por segundo em uso normal, com folga para rajadas após oscilação de rede. */
  move: { burst: 60, perSecond: 40 },
  room: { burst: 6, perSecond: 0.5 },
  /** Comandos de partida. O líder monta a equipe clicando em vários nomes seguidos. */
  match: { burst: 24, perSecond: 6 },
  interact: { burst: 8, perSecond: 4 },
  emote: { burst: 3, perSecond: 0.6 },
  chat: { burst: 6, perSecond: 1 },
  report: { burst: 3, perSecond: 0.02 },
  ping: { burst: 4, perSecond: 1 },
} as const satisfies Record<string, Allowance>;

/** Mensagens recusadas até a conexão ser encerrada por abuso. */
export const MAX_REJECTED = 600;

export class RateLimiter {
  private readonly buckets = new Buckets();
  rejected = 0;

  allow(group: keyof typeof LIMITS, now = Date.now()): boolean {
    if (this.buckets.take(group, LIMITS[group], now)) return true;
    this.rejected++;
    return false;
  }
}
