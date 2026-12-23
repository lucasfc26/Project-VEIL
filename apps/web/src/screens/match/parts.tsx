import { Button } from '@veil/ui';
import type { PlayerId } from '@veil/shared';
import { matchStrings as text } from '../../app/strings-match';
import type { GameClient } from '../../net/game-client';
import type { MatchView } from './use-match';

type IconName = 'leader' | 'team' | 'approve' | 'reject' | 'abstain' | 'waiting';

/** `label` vazio é para ícones cujo sentido já está escrito ao lado. */
export function Icon({ name, label = '' }: { readonly name: IconName; readonly label?: string }) {
  return <img className="icon" src={`/ui/icon-${name}.png`} width={32} height={32} alt={label} title={label || undefined} />;
}

export const voteIcon = (approve: boolean | null): IconName => (approve === null ? 'abstain' : approve ? 'approve' : 'reject');
export const voteLabel = (approve: boolean | null): string => (approve === null ? text.abstained : approve ? text.approve : text.reject);

export function TeamNames({ team, nameOf }: { readonly team: readonly PlayerId[]; readonly nameOf: MatchView['nameOf'] }) {
  return (
    <ul className="team-names">
      {team.map((id) => (
        <li key={id}>{nameOf(id)}</li>
      ))}
    </ul>
  );
}

interface ReadyProps {
  readonly client: GameClient;
  readonly match: MatchView;
  readonly label: string;
}

/** Botão das fases que terminam quando todos dizem que já podem seguir. */
export function ReadyButton({ client, match: { state, me }, label }: ReadyProps) {
  return (
    <div className="ready">
      <Button disabled={state.ready.includes(me)} onClick={() => void client.markReady(state.step)}>
        {label}
      </Button>
      <span className="hint">{text.waitingReady(state.ready.length, state.order.length)}</span>
    </div>
  );
}
