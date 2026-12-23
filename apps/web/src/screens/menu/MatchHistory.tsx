import type { MatchDetail, MatchPage, MatchSummary } from '@veil/shared';
import { Button } from '@veil/ui';
import { useCallback, useState } from 'react';
import { accountStrings as text, formatDate } from '../../app/strings-account';
import { factionText, matchStrings, outcomeText } from '../../app/strings-match';
import { accountApi, type ApiError } from '../../net/account-api';
import { BallotTable } from '../match/BallotTable';
import { ApiErrorLine, LoadingLine, useLoaded } from './parts';

const loadFirst = () => accountApi.matches(null);

export function MatchHistory() {
  const first = useLoaded(loadFirst);
  const [opened, setOpened] = useState<string | null>(null);
  if (opened) return <Detail id={opened} onBack={() => setOpened(null)} />;
  if (first.state !== 'ready') return <LoadingLine loaded={first} />;
  return <MatchList first={first.data} onOpen={setOpened} />;
}

function MatchList({ first, onOpen }: { readonly first: MatchPage; readonly onOpen: (id: string) => void }) {
  const [page, setPage] = useState(first);
  const [error, setError] = useState<ApiError | null>(null);
  const more = async (): Promise<void> => {
    const result = await accountApi.matches(page.next);
    setError(result.ok ? null : result.error);
    if (result.ok) setPage({ matches: [...page.matches, ...result.data.matches], next: result.data.next });
  };
  if (page.matches.length === 0) return <p>{text.historyEmpty}</p>;
  return (
    <>
      <ul className="matches">
        {page.matches.map((match) => (
          <li key={match.id}>
            <button type="button" onClick={() => onOpen(match.id)}>
              <ResultName match={match} />
              <span>{factionText[match.faction].name}</span>
              <span>{formatDate(match.endedAt)}</span>
              <span>
                {text.players(match.playerCount)}, {text.minutes(match.durationMs)}
              </span>
              <span className="matches__xp">{match.xpGained > 0 && text.gained(match.xpGained)}</span>
            </button>
          </li>
        ))}
      </ul>
      <ApiErrorLine error={error} />
      {page.next && <Button onClick={() => void more()}>{text.more}</Button>}
    </>
  );
}

function ResultName({ match: { abandoned, faction, winner } }: { readonly match: MatchSummary }) {
  if (abandoned) return <strong>{text.left}</strong>;
  const won = faction === winner;
  return <strong className={won ? 'is-good' : 'is-bad'}>{won ? text.won : text.lost}</strong>;
}

function Detail({ id, onBack }: { readonly id: string; readonly onBack: () => void }) {
  const load = useCallback(() => accountApi.match(id), [id]);
  const loaded = useLoaded(load);
  return (
    <div className="match-detail">
      <Button onClick={onBack}>{text.back}</Button>
      {loaded.state === 'ready' ? <DetailBody match={loaded.data} /> : <LoadingLine loaded={loaded} />}
    </div>
  );
}

function DetailBody({ match }: { readonly match: MatchDetail }) {
  const infiltrators = match.players.filter(({ faction }) => faction === 'infiltrator').map(({ name }) => name);
  return (
    <>
      <h3>
        <ResultName match={match} /> {formatDate(match.endedAt)}
      </h3>
      <p>{outcomeText[match.winner][match.endReason]}</p>
      <p>
        {matchStrings.infiltratorsWere}: <strong>{infiltrators.join(', ')}</strong>
      </p>
      <BallotTable
        voters={match.players.map(({ seat, name }) => ({ id: seat, name }))}
        missions={match.missions.map((mission) => ({
          ...mission,
          ballots: mission.ballots.map(({ leader, team, approved, votes }) => ({ leaderId: leader, team, approved, votes: votes.map(({ seat, approve }) => ({ playerId: seat, approve })) })),
        }))}
      />
    </>
  );
}
