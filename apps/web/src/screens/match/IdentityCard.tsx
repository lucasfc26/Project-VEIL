import { Panel } from '@veil/ui';
import type { ReactNode } from 'react';
import { factionText, matchStrings as text } from '../../app/strings-match';
import type { MatchView } from './use-match';

/** Identidade secreta do próprio jogador. Aparece na preparação e enquanto a tecla I estiver pressionada. */
export function IdentityCard({ match: { self, nameOf }, children }: { readonly match: MatchView; readonly children?: ReactNode }) {
  const { name, goal } = factionText[self.faction];
  return (
    <Panel className={`card card--${self.faction}`}>
      <img src={`/ui/faction-${self.faction}.png`} width={144} height={144} alt="" />
      <p className="card__kicker">{text.yourIdentity}</p>
      <h2>{name}</h2>
      <p>{goal}</p>
      {self.allies.length > 0 && (
        <p>
          {text.allies}: <strong>{self.allies.map(nameOf).join(', ')}</strong>
        </p>
      )}
      {children}
    </Panel>
  );
}
