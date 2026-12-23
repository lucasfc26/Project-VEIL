import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import { Buckets, type Allowance } from '../http/buckets.js';
import { clientIp } from '../http/client-ip.js';
import { Metrics } from '../monitoring/metrics.js';
import { MAX_REJECTED, RateLimiter, type LIMITS } from './rate-limiter.js';
import type { GameSocket } from './room.publisher.js';

/**
 * Salas novas por endereço. Uma sala abandonada ainda ocupa o servidor por 30 s; sem este limite, um só
 * endereço encheria todas trocando de conexão.
 */
const NEW_ROOMS: Allowance = { burst: 20, perSecond: 0.2 };

/** Controle de frequência, compartilhado por todos os gateways. */
@Injectable()
export class ConnectionGuard {
  private readonly logger = new Logger(ConnectionGuard.name);
  private readonly limiters = new WeakMap<GameSocket, RateLimiter>();
  private readonly newRooms = new Buckets();

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(Metrics) private readonly metrics: Metrics,
  ) {}

  allow(socket: GameSocket, group: keyof typeof LIMITS): boolean {
    let limiter = this.limiters.get(socket);
    if (!limiter) this.limiters.set(socket, (limiter = new RateLimiter()));
    if (limiter.allow(group)) return true;
    this.metrics.refused.inc({ limit: group });
    if (limiter.rejected === MAX_REJECTED) {
      this.logger.warn(`Conexão ${socket.id} encerrada por excesso de mensagens`);
      socket.disconnect(true);
    }
    return false;
  }

  allowNewRoom(socket: GameSocket): boolean {
    if (this.newRooms.take(clientIp(socket.request, this.env.TRUST_PROXY), NEW_ROOMS)) return true;
    this.metrics.refused.inc({ limit: 'new_rooms' });
    return false;
  }
}
