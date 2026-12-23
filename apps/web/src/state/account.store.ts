import type { Account, LoginRequest, ProfileUpdate, RegisterRequest } from '@veil/shared';
import { create } from 'zustand';
import { accountApi, type ApiError, type ApiResult } from '../net/account-api';

/** `disabled`: o servidor não tem banco, e todos jogam como visitantes. */
type AccountStatus = 'loading' | 'unreachable' | 'disabled' | 'guest' | 'member';

interface AccountState {
  readonly status: AccountStatus;
  readonly account: Account | null;
  /** Por que a última mudança de perfil não foi salva. */
  readonly saveError: ApiError | null;
}

export const useAccount = create<AccountState>()(() => ({ status: 'loading', account: null, saveError: null }));

const RETRY_MS = 5000;
const SAVE_DELAY_MS = 500;
let retryTimer = 0;
let saveTimer = 0;
let unsaved: ProfileUpdate = {};
let saving: Promise<void> = Promise.resolve();

const signedIn = (account: Account): void => useAccount.setState({ status: 'member', account, saveError: null });
const signedOut = (): void => useAccount.setState({ status: 'guest', account: null, saveError: null });

/** Pergunta ao servidor quem está conectado. Sem resposta, tenta de novo sozinho. */
export async function refreshAccount(): Promise<void> {
  window.clearTimeout(retryTimer);
  await flushProfile();
  const result = await accountApi.session();
  if (!result.ok) {
    // Quem já estava conectado continua assim na tela: a falha é da rede, não da conta.
    if (!useAccount.getState().account) useAccount.setState({ status: 'unreachable' });
    retryTimer = window.setTimeout(() => void refreshAccount(), RETRY_MS);
    return;
  }
  const { accounts, account } = result.data;
  if (account) signedIn(account);
  else useAccount.setState({ status: accounts ? 'guest' : 'disabled', account: null });
}

async function enter(request: Promise<ApiResult<Account>>): Promise<ApiError | null> {
  const result = await request;
  if (!result.ok) return result.error;
  signedIn(result.data);
  return null;
}

export const register = (request: RegisterRequest): Promise<ApiError | null> => enter(accountApi.register(request));
export const login = (request: LoginRequest): Promise<ApiError | null> => enter(accountApi.login(request));

export async function logout(): Promise<ApiError | null> {
  await flushProfile();
  const result = await accountApi.logout();
  if (!result.ok) return result.error;
  signedOut();
  return null;
}

export async function deleteAccount(password: string): Promise<ApiError | null> {
  const result = await accountApi.remove(password);
  if (!result.ok) return result.error;
  signedOut();
  return null;
}

/** Muda o perfil na hora e salva em seguida, juntando cliques seguidos em um envio. */
export function editProfile(change: ProfileUpdate): void {
  const { account } = useAccount.getState();
  if (!account) return;
  useAccount.setState({ account: { ...account, ...change }, saveError: null });
  unsaved = { ...unsaved, ...change };
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void flushProfile(), SAVE_DELAY_MS);
}

/** Salva já o que estiver pendente. Quem entra em uma sala precisa disso: o nome de lá vem do servidor. */
export function flushProfile(): Promise<void> {
  window.clearTimeout(saveTimer);
  const change = unsaved;
  if (Object.keys(change).length === 0) return saving;
  unsaved = {};
  saving = saving.then(() => save(change));
  return saving;
}

async function save(change: ProfileUpdate): Promise<void> {
  const result = await accountApi.update(change);
  if (result.ok) {
    // Só o que não foi mexido enquanto o pedido viajava.
    useAccount.setState({ account: { ...result.data, ...unsaved } });
    return;
  }
  if (result.error === 'SIGN_IN_REQUIRED') return signedOut();
  useAccount.setState({ saveError: result.error });
  // A tela volta a mostrar o que o servidor tem de fato.
  const current = await accountApi.session();
  if (current.ok && current.data.account) useAccount.setState({ account: { ...current.data.account, ...unsaved } });
}
