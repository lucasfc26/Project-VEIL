import { victoryOf } from '@veil/game-rules';
import { Panel } from '@veil/ui';
import { matchStrings as text, operationNames, outcomeText } from '../../app/strings-match';
import { operationText } from '../../app/strings-mission';
import type { GameClient } from '../../net/game-client';
import { ReadyButton } from './parts';
import { RewardSummary } from './RewardSummary';
import type { MatchView } from './use-match';

interface Props {
  readonly client: GameClient;
  readonly match: MatchView;
}

const countResults = ({ state }: MatchView, success: boolean): number => state.missions.filter((mission) => mission.result?.success === success).length;

function Score({ match }: Pick<Props, 'match'>) {
  return (
    <dl className="score" aria-label={text.score}>
      <dt>{text.successes}</dt>
      <dd className="is-good">{countResults(match, true)}</dd>
      <dt>{text.failures}</dt>
      <dd className="is-bad">{countResults(match, false)}</dd>
    </dl>
  );
}

export function MissionResultCard({ client, match }: Props) {
  const { state, nameOf } = match;
  const mission = state.missions[state.missionIndex];
  if (!mission?.result) return null;
  const { success, sabotages, methods, tasks } = mission.result;
  const isDecided = victoryOf({ successes: countResults(match, true), failures: countResults(match, false), rejections: 0 }) !== null;
  return (
    <Panel className={`card ${success ? 'card--resistance' : 'card--infiltrator'}`}>
      <img src={`/ui/mission-${success ? 'success' : 'failure'}.png`} width={112} height={112} alt="" />
      <p className="card__kicker">{operationNames[mission.operation]}</p>
      <h2>{success ? text.missionSuccess : text.missionFailure}</h2>
      <p>{text.sabotages(sabotages)}</p>
      {methods.length > 0 && <p>{text.methods(methods.map((method) => operationText[mission.operation].sabotages[method]?.trace ?? ''))}</p>}
      <p className="hint">{text.tasksDone(tasks.done, tasks.total)}</p>
      <Score match={match} />
      {!isDecided && (
        <p>
          {text.nextLeader}: <strong>{nameOf(state.nextLeaderId)}</strong>
        </p>
      )}
      <ReadyButton client={client} match={match} label={text.continue} />
    </Panel>
  );
}

export function OutcomeCard({ client, match }: Props) {
  const { state, self, nameOf } = match;
  if (!state.outcome) return null;
  const { winner, reason, infiltrators } = state.outcome;
  return (
    <Panel className={`card card--${winner}`}>
      <img src={`/ui/faction-${winner}.png`} width={144} height={144} alt="" />
      <p className="card__kicker">{self.faction === winner ? text.victory : text.defeat}</p>
      <h2>{text.winner[winner]}</h2>
      <p>{outcomeText[winner][reason]}</p>
      <Score match={match} />
      <p>
        {text.infiltratorsWere}: <strong>{infiltrators.map(nameOf).join(', ')}</strong>
      </p>
      <RewardSummary />
      <ReadyButton client={client} match={match} label={text.backToLobby} />
    </Panel>
  );
}
