import type { IncomingMessage } from 'node:http';
import { describe, expect, it } from 'vitest';
import { clientIp } from './client-ip.js';

const request = (forwarded?: string) =>
  ({ headers: forwarded === undefined ? {} : { 'x-forwarded-for': forwarded }, socket: { remoteAddress: '10.0.0.9' } }) as unknown as IncomingMessage;

describe('clientIp', () => {
  it('sem proxy, ignora o cabeçalho, que qualquer um pode escrever', () => {
    expect(clientIp(request('1.2.3.4'), 0)).toBe('10.0.0.9');
  });

  it('com proxy, vale só o endereço que ele acrescentou', () => {
    expect(clientIp(request('6.6.6.6, 1.2.3.4'), 1)).toBe('1.2.3.4');
    expect(clientIp(request('6.6.6.6, 1.2.3.4, 172.16.0.1'), 2)).toBe('1.2.3.4');
  });

  it('sem o cabeçalho, usa a conexão', () => {
    expect(clientIp(request(), 1)).toBe('10.0.0.9');
  });
});
