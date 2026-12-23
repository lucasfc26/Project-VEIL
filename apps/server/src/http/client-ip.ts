import type { IncomingMessage } from 'node:http';

/**
 * Endereço de quem fez a requisição. Cada proxy de confiança acrescenta um endereço ao fim de
 * `X-Forwarded-For`; o que vier antes deles foi escrito pelo próprio cliente e não vale nada.
 */
export function clientIp(request: Pick<IncomingMessage, 'headers' | 'socket'>, trustedProxies: number): string {
  const direct = request.socket.remoteAddress ?? 'desconhecido';
  if (trustedProxies === 0) return direct;
  const forwarded = String(request.headers['x-forwarded-for'] ?? '').split(',').map((address) => address.trim()).filter(Boolean);
  return forwarded.at(-trustedProxies) ?? direct;
}
