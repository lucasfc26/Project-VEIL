import { accountDeleteSchema, PASSWORD, passwordChangeSchema, type Account } from '@veil/shared';
import { Button, TextField } from '@veil/ui';
import { useState, type FormEvent } from 'react';
import { strings } from '../../app/strings';
import { accountStrings as text } from '../../app/strings-account';
import { accountApi, type ApiError } from '../../net/account-api';
import { deleteAccount, logout } from '../../state/account.store';
import { ApiErrorLine } from './parts';

export function AccountSettings({ account }: { readonly account: Account }) {
  const [open, setOpen] = useState<'password' | 'delete' | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  return (
    <div className="account-settings">
      <p>
        {text.email}: <strong>{account.email}</strong>
      </p>
      <Button onClick={() => void logout().then(setError)}>{text.signOut}</Button>
      <ApiErrorLine error={error} />
      {open !== 'password' && <Button onClick={() => setOpen('password')}>{text.changePassword}</Button>}
      {open === 'password' && <PasswordForm />}
      {open !== 'delete' && <Button onClick={() => setOpen('delete')}>{text.deleteAccount}</Button>}
      {open === 'delete' && <DeleteForm onCancel={() => setOpen(null)} />}
    </div>
  );
}

/** Aqui só a senha é pedida: falar em e-mail, como na entrada, confundiria. */
function PasswordError({ error }: { readonly error: ApiError | null }) {
  if (error !== 'WRONG_CREDENTIALS') return <ApiErrorLine error={error} />;
  return (
    <p className="form-error" role="alert">
      {text.wrongPassword}
    </p>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [result, setResult] = useState<ApiError | 'done' | null>(null);
  const valid = passwordChangeSchema.safeParse({ current, next }).success;
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const response = await accountApi.changePassword({ current, next });
    setResult(response.ok ? 'done' : response.error);
    if (!response.ok) return;
    setCurrent('');
    setNext('');
  };
  return (
    <form onSubmit={(event) => void submit(event)}>
      <TextField label={text.currentPassword} type="password" autoComplete="current-password" value={current} maxLength={PASSWORD.maxLength} onChange={(event) => setCurrent(event.target.value)} />
      <TextField label={text.newPassword} type="password" autoComplete="new-password" value={next} maxLength={PASSWORD.maxLength} onChange={(event) => setNext(event.target.value)} />
      <p className="hint">{text.passwordHint(PASSWORD.minLength)}</p>
      {result === 'done' ? <p role="status">{text.passwordChanged}</p> : <PasswordError error={result} />}
      <Button type="submit" disabled={!valid}>
        {text.changePassword}
      </Button>
    </form>
  );
}

function DeleteForm({ onCancel }: { readonly onCancel: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const valid = accountDeleteSchema.safeParse({ password }).success;
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const failure = await deleteAccount(password);
    if (failure) setError(failure);
  };
  return (
    <form className="is-danger" onSubmit={(event) => void submit(event)}>
      <p>{text.deleteWarning}</p>
      <TextField label={text.currentPassword} type="password" autoComplete="current-password" value={password} maxLength={PASSWORD.maxLength} onChange={(event) => setPassword(event.target.value)} />
      <PasswordError error={error} />
      <Button type="submit" disabled={!valid}>
        {text.deleteConfirm}
      </Button>
      <Button onClick={onCancel}>{strings.cancel}</Button>
    </form>
  );
}
