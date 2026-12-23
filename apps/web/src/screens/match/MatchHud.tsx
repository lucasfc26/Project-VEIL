import { matchStrings as text } from '../../app/strings-match';
import type { GameClient } from '../../net/game-client';
import { ActionPanel } from './ActionPanel';
import { HistoryPanel } from './HistoryPanel';
import { IdentityCard } from './IdentityCard';
import { LobbyPanel } from './LobbyPanel';
import { ReadyButton } from './parts';
import { PhaseBar } from './PhaseBar';
import { MissionResultCard, OutcomeCard } from './ResultCards';
import { useMatch } from './use-match';

interface Props {
  readonly client: GameClient;
  readonly showHistory: boolean;
  readonly showIdentity: boolean;
}

/** Interface da sala de espera e da partida. Um cartão central por vez. */
export function MatchHud({ client, showHistory, showIdentity }: Props) {
  const match = useMatch();
  if (!match) return <LobbyPanel client={client} />;
  const { phase } = match.state;

  const card = (() => {
    if (showHistory) return <HistoryPanel match={match} />;
    if (phase === 'PREPARATION') {
      return (
        <IdentityCard match={match}>
          <ReadyButton client={client} match={match} label={text.understood} />
        </IdentityCard>
      );
    }
    if (showIdentity) return <IdentityCard match={match} />;
    if (phase === 'RESULTS') return <MissionResultCard client={client} match={match} />;
    if (phase === 'FINISHED') return <OutcomeCard client={client} match={match} />;
    return null;
  })();

  return (
    <>
      <PhaseBar match={match} />
      <ActionPanel client={client} match={match} />
      {card && <div className="hud__card">{card}</div>}
    </>
  );
}
