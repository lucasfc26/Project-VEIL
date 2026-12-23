import { matchStrings as text } from '../../app/strings-match';
import type { GameClient } from '../../net/game-client';
import { Icon, ReadyButton, TeamNames, voteIcon, voteLabel } from './parts';
import { SecretChoice } from './SecretChoice';
import type { MatchView } from './use-match';

const OPTIONS = [
  { value: 'approve', label: text.approve },
  { value: 'reject', label: text.reject },
] as const;

export function VotePanel({ client, match }: { readonly client: GameClient; readonly match: MatchView }) {
  const { state, self, nameOf } = match;
  const ballot = state.missions[state.missionIndex]?.ballots.at(-1);

  if (state.votesRevealed && ballot) {
    return (
      <>
        <h3 className={ballot.approved ? 'is-good' : 'warning'}>{ballot.approved ? text.approved : text.rejected}</h3>
        <ul className="votes">
          {ballot.votes.map(({ playerId, approve }) => (
            <li key={playerId}>
              <Icon name={voteIcon(approve)} label={voteLabel(approve)} /> {nameOf(playerId)}
            </li>
          ))}
        </ul>
        <ReadyButton client={client} match={match} label={text.continue} />
      </>
    );
  }
  return (
    <>
      <p>{text.proposedBy(nameOf(state.leaderId))}</p>
      <TeamNames team={state.team} nameOf={nameOf} />
      {self.vote === null ? (
        <SecretChoice key={state.step} legend={text.question} options={OPTIONS} confirmLabel={text.confirmVote} onConfirm={(value) => void client.vote({ step: state.step, approve: value === 'approve' })} />
      ) : (
        <p aria-live="polite">
          {text.voteSaved} {text.waitingVotes(state.order.length - state.voted.length)}
        </p>
      )}
    </>
  );
}
