export interface StoredSession {
  readonly code: string;
  readonly sessionToken: string;
}

const KEY = 'veil.session';

/** Por aba (sessionStorage): recarregar retoma a vaga, e outra aba pode ser outro jogador. */
export const sessionMemory = {
  load(): StoredSession | null {
    try {
      const value = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<StoredSession> | null;
      return value?.code && value.sessionToken ? { code: value.code, sessionToken: value.sessionToken } : null;
    } catch {
      return null;
    }
  },
  save(session: StoredSession): void {
    sessionStorage.setItem(KEY, JSON.stringify(session));
  },
  clear(): void {
    sessionStorage.removeItem(KEY);
  },
};

const REFRESHED_KEY = 'veil.refreshed';
const REFRESH_AGAIN_MS = 60_000;

/** Busca a versão nova do jogo. Uma vez por minuto no máximo: se recarregar não resolveu, insistir viraria um laço. */
export const refresh = {
  reload(now = Date.now()): boolean {
    if (now - Number(sessionStorage.getItem(REFRESHED_KEY) ?? 0) < REFRESH_AGAIN_MS) return false;
    sessionStorage.setItem(REFRESHED_KEY, String(now));
    window.location.reload();
    return true;
  },
};
