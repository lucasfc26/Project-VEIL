import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { ENV, type Env } from '../config/env.js';
import { Buckets } from '../http/buckets.js';
import { clientIp } from '../http/client-ip.js';
import { AccountFailure } from './failure.js';

/** Por endereço. Várias pessoas podem dividir um, então a folga é maior que a de uma só. */
const READS = { burst: 60, perSecond: 2 };
const WRITES = { burst: 20, perSecond: 0.5 };
/** Entrar, cadastrar e trocar senha custam um cálculo pesado cada. */
const CREDENTIALS = { burst: 12, perSecond: 0.1 };
/** Tentativas de senha contra uma mesma conta, venham de onde vierem. */
const PER_ACCOUNT = { burst: 8, perSecond: 1 / 60 };

@Injectable()
export class AuthLimits {
  private readonly buckets = new Buckets();

  check(ip: string, group: 'read' | 'write' | 'credentials'): void {
    this.take(`${group}:${ip}`, group === 'read' ? READS : group === 'write' ? WRITES : CREDENTIALS);
  }

  checkAccount(key: string): void {
    this.take(`account:${key}`, PER_ACCOUNT);
  }

  private take(key: string, allowance: typeof READS): void {
    if (!this.buckets.take(key, allowance)) throw new AccountFailure('RATE_LIMITED');
  }
}

const CREDENTIAL_ROUTES = /^\/api\/(auth\/(login|register)|me\/password)\b/;

/** Frequência e origem, antes de qualquer rota. */
@Injectable()
export class AccountRequestGuard implements CanActivate {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(AuthLimits) private readonly limits: AuthLimits,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    const isRead = request.method === 'GET';
    const { url = '', method } = request;
    this.limits.check(clientIp(request, this.env.TRUST_PROXY), isRead ? 'read' : CREDENTIAL_ROUTES.test(url) || method === 'DELETE' ? 'credentials' : 'write');
    // Navegadores sempre enviam a origem ao escrever. Sem ela, ou de outro site, o pedido não é do jogo.
    if (!isRead && !this.env.CORS_ORIGINS.includes(request.headers.origin ?? '')) throw new AccountFailure('INVALID_PAYLOAD');
    return true;
  }
}
