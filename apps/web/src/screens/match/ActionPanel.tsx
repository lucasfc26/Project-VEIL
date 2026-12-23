import { Panel } from '@veil/ui';
import { matchStrings as text, phaseNames } from '../../app/strings-match';
import type { GameClient } from '../../net/game-client';
import { MissionPanel } from '../mission/MissionPanels';
import { ReadyButton, TeamNames } from './parts';
import { TeamPanel } from './TeamPanel';
import type { MatchView } from './use-match';
import { VotePanel } from './VotePanel';

interface Props {
  readonly client: GameClient;
  readonly match: MatchView;
}

/** O que este jogador pode fazer na fase atual. Fica embaixo, para a base continuar à vista. */
export function ActionPanel(props: Props) {
  const { phase } = props.match.state;
  // Estas fases têm cartões próprios no centro da tela.
  if (phase === 'PREPARATION' || phase === 'RESULTS' || phase === 'FINISHED') return null;
  return (
    <Panel className="action" title={phaseNames[phase]}>
      <PhaseContent {...props} />
    </Panel>
  );
}

function PhaseContent({ client, match }: Props) {
  const { state, nameOf } = match;
  switch (state.phase) {
    case 'TEAM_SELECTION':
      return <TeamPanel client={client} match={match} />;
    case 'DISCUSSION':
      return (
        <>
          <p>{text.proposedBy(nameOf(state.leaderId))}</p>
          <TeamNames team={state.team} nameOf={nameOf} />
          <p className="hint">{text.discuss}</p>
          <ReadyButton client={client} match={match} label={text.toVote} />
        </>
      );
    case 'VOTING':
      return <VotePanel client={client} match={match} />;
    case 'MISSION':
      return <MissionPanel client={client} match={match} />;
    default:
      return (
        <>
          <p>{text.explore}</p>
          <ReadyButton client={client} match={match} label={text.ready} />
        </>
      );
  }
}
