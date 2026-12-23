import type { Account, AccountError, LoginRequest, MatchDetail, MatchPage, PasswordChange, PlayerStats, ProfileUpdate, RegisterRequest, SessionInfo } from '@veil/shared';
import { SERVER_URL } from './server-url';

export type ApiError = AccountError | 'UNREACHABLE';
export type ApiResult<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ApiError };

const TIMEOUT_MS = 10_000;

async function request<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`${SERVER_URL}/api${path}`, {
      method,
      credentials: 'include',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    const text = await response.text();
    const data: unknown = text ? JSON.parse(text) : null;
    if (response.ok) return { ok: true, data: data as T };
    return { ok: false, error: (data as { error?: AccountError } | null)?.error ?? 'ACCOUNT_UNAVAILABLE' };
  } catch {
    // Sem rede, tempo esgotado ou uma resposta que não veio do servidor do jogo.
    return { ok: false, error: 'UNREACHABLE' };
  }
}

/** Conversa com a API de contas. A sessão fica em um cookie que o JavaScript não lê. */
export const accountApi = {
  session: () => request<SessionInfo>('GET', '/session'),
  register: (body: RegisterRequest) => request<Account>('POST', '/auth/register', body),
  login: (body: LoginRequest) => request<Account>('POST', '/auth/login', body),
  logout: () => request<null>('POST', '/auth/logout'),
  update: (body: ProfileUpdate) => request<Account>('PATCH', '/me', body),
  changePassword: (body: PasswordChange) => request<null>('POST', '/me/password', body),
  remove: (password: string) => request<null>('DELETE', '/me', { password }),
  stats: () => request<PlayerStats>('GET', '/me/stats'),
  matches: (before: string | null) => request<MatchPage>('GET', `/me/matches${before ? `?before=${before}` : ''}`),
  match: (id: string) => request<MatchDetail>('GET', `/me/matches/${id}`),
};
