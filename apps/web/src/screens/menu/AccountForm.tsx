import { PLAYER_NAME } from '@veil/game-config';
import { loginSchema, PASSWORD, registerSchema } from '@veil/shared';
import { Button, TextField } from '@veil/ui';
import { useState, type FormEvent } from 'react';
import { strings } from '../../app/strings';
import { accountStrings as text } from '../../app/strings-account';
import type { ApiError } from '../../net/account-api';
import { login, register } from '../../state/account.store';
import { useGuest } from '../../state/profile.store';
import { ApiErrorLine } from './parts';

/** Entrar ou criar conta. A conta nova começa com o nome e a aparência do visitante. */
export function AccountForm() {
  const guest = useGuest();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState(guest.name);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const isNew = mode === 'register';
  const registration = { email, password, name, appearance: guest.appearance };
  const valid = isNew ? registerSchema.safeParse(registration).success : loginSchema.safeParse({ email, password }).success;

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    const failure = await (isNew ? register(registration) : login({ email, password }));
    setBusy(false);
    setError(failure);
  };

  return (
    <form className="account-form" onSubmit={(event) => void submit(event)}>
      <p>{text.why}</p>
      {isNew && <TextField label={strings.name} placeholder={strings.namePlaceholder} value={name} maxLength={PLAYER_NAME.maxLength} onChange={(event) => setName(event.target.value)} />}
      <TextField label={text.email} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      <TextField label={text.password} type="password" autoComplete={isNew ? 'new-password' : 'current-password'} value={password} maxLength={PASSWORD.maxLength} onChange={(event) => setPassword(event.target.value)} />
      {isNew && (
        <p className="hint">
          {text.passwordHint(PASSWORD.minLength)} {text.noRecovery}
        </p>
      )}
      <ApiErrorLine error={error} />
      <Button type="submit" disabled={!valid || busy}>
        {isNew ? text.signUp : text.signIn}
      </Button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setMode(isNew ? 'login' : 'register');
          setError(null);
        }}
      >
        {isNew ? text.haveAccount : text.noAccount}
      </button>
    </form>
  );
}
