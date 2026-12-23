import type { Appearance, TitleKey } from '@veil/game-config';
import { useMemo } from 'react';
import { editProfile, useAccount } from './account.store';
import { useGuest } from './profile.store';

export interface Identity {
  readonly name: string;
  readonly appearance: Appearance;
  readonly title: TitleKey | null;
  /** Itens conquistados; vazio para visitantes. */
  readonly owned: ReadonlySet<string>;
  /** Joga com a conta: o servidor usa o nome dela, não o que o cliente disser. */
  readonly account: boolean;
}

/** Quem está jogando neste navegador, com conta ou como visitante. */
export function useIdentity(): Identity {
  const account = useAccount((state) => state.account);
  const guest = useGuest();
  return useMemo(
    () =>
      account
        ? { name: account.name, appearance: account.appearance, title: account.title, owned: new Set(account.owned), account: true }
        : { name: guest.name, appearance: guest.appearance, title: null, owned: new Set<string>(), account: false },
    [account, guest],
  );
}

export function changeIdentity(change: { readonly name?: string; readonly appearance?: Appearance }): void {
  if (useAccount.getState().account) editProfile(change);
  else useGuest.setState(change);
}
