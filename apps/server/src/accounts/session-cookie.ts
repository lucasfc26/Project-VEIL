export const SESSION_DAYS = 30;

/** Com HTTPS, o prefixo faz o navegador recusar o cookie se ele não for seguro e deste domínio exato. */
const nameFor = (secure: boolean): string => (secure ? '__Host-veil_session' : 'veil_session');

/** `null` apaga o cookie. */
export function sessionCookie(token: string | null, secure: boolean): string {
  const maxAge = token === null ? 0 : SESSION_DAYS * 24 * 60 * 60;
  return `${nameFor(secure)}=${token ?? ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function readSessionToken(cookieHeader: string | undefined, secure: boolean): string | null {
  const prefix = `${nameFor(secure)}=`;
  const pair = (cookieHeader ?? '').split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return pair?.slice(prefix.length) || null;
}
