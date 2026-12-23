import { levelOf } from '@veil/game-rules';
import { useEffect, useState } from 'react';
import { accountStrings as text, apiErrorText } from '../../app/strings-account';
import type { ApiError, ApiResult } from '../../net/account-api';

/** Nível e quanto falta para o próximo. */
export function LevelBar({ xp }: { readonly xp: number }) {
  const { level, current, needed } = levelOf(xp);
  return (
    <div className="level">
      <strong>{text.level(level)}</strong>
      <progress max={needed || 1} value={needed ? current : 1} aria-label={text.level(level)} />
      <span>{text.xp(current, needed)}</span>
    </div>
  );
}

export function ApiErrorLine({ error }: { readonly error: ApiError | null }) {
  return (
    <p className="form-error" role="alert">
      {error && apiErrorText[error]}
    </p>
  );
}

export type Loaded<T> = { readonly state: 'loading' } | { readonly state: 'failed'; readonly error: ApiError } | { readonly state: 'ready'; readonly data: T };

/** Busca ao abrir a tela. `load` precisa ser estável entre renderizações. */
export function useLoaded<T>(load: () => Promise<ApiResult<T>>): Loaded<T> {
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: 'loading' });
  useEffect(() => {
    let cancelled = false;
    void load().then((result) => {
      if (!cancelled) setLoaded(result.ok ? { state: 'ready', data: result.data } : { state: 'failed', error: result.error });
    });
    return () => {
      cancelled = true;
    };
  }, [load]);
  return loaded;
}

export function LoadingLine({ loaded }: { readonly loaded: Loaded<unknown> }) {
  if (loaded.state === 'failed') return <ApiErrorLine error={loaded.error} />;
  return loaded.state === 'loading' ? <p className="hint">{text.loading}</p> : null;
}
