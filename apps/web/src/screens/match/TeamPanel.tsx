import type { PlayerId } from '@veil/shared';
import { Button } from '@veil/ui';
import { useState } from 'react';
import { matchStrings as text } from '../../app/strings-match';
import type { GameClient } from '../../net/game-client';
import { TeamNames } from './parts';
import type { MatchView } from './use-match';

interface Props {
  readonly client: GameClient;
  readonly match: MatchView;
}

/** O líder monta a equipe à vista de todos; a escolha em andamento aparece para a mesa. */
export function TeamPanel({ client, match }: Props) {
  const { state, me, nameOf } = match;
  if (state.leaderId === me) return <TeamPicker key={state.step} client={client} match={match} />;
  return (
    <>
      <p>{text.isChoosing(nameOf(state.leaderId))}</p>
      <TeamNames team={state.team} nameOf={nameOf} />
    </>
  );
}

function TeamPicker({ client, match: { state, nameOf } }: Props) {
  const { step, order } = state;
  const size = state.missions[state.missionIndex]?.teamSize ?? 0;
  // Rascunho local: partir do eco do servidor perderia o primeiro de dois cliques rápidos.
  const [draft, setDraft] = useState<readonly PlayerId[]>(state.team);

  const toggle = (id: PlayerId): void => {
    const members = draft.includes(id) ? draft.filter((member) => member !== id) : [...draft, id];
    setDraft(members);
    void client.propose({ step, members, confirm: false });
  };
  return (
    <>
      <p>{text.chooseTeam(size)}</p>
      <div className="choices">
        {order.map((id) => {
          const chosen = draft.includes(id);
          return (
            <button key={id} type="button" className="choice" aria-pressed={chosen} disabled={!chosen && draft.length >= size} onClick={() => toggle(id)}>
              {nameOf(id)}
            </button>
          );
        })}
      </div>
      <Button disabled={draft.length !== size} onClick={() => void client.propose({ step, members: [...draft], confirm: true })}>
        {text.propose} ({draft.length}/{size})
      </Button>
    </>
  );
}
