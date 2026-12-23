import { MATCH } from '@veil/game-config';
import type { PublicMission } from '@veil/shared';
import { matchStrings as text, operationNames, phaseNames } from '../../app/strings-match';
import { useCountdown, type MatchView } from './use-match';

const HURRY_SECONDS = 10;

function medalOf(mission: PublicMission, isCurrent: boolean): string {
  if (mission.result) return mission.result.success ? 'success' : 'failure';
  return isCurrent ? 'current' : 'pending';
}

/** Fase, relógio, placar das cinco missões e rejeições seguidas. */
export function PhaseBar({ match: { state } }: { readonly match: MatchView }) {
  const seconds = useCountdown();
  const mission = state.missions[state.missionIndex];
  return (
    <header className="phase-bar">
      <div className="phase-bar__title">
        <strong>{phaseNames[state.phase]}</strong>
        <time className={seconds <= HURRY_SECONDS ? 'is-urgent' : ''}>{text.seconds(seconds)}</time>
      </div>
      <ol className="phase-bar__missions">
        {state.missions.map((item, index) => {
          const medal = medalOf(item, index === state.missionIndex);
          return (
            <li key={item.operation} style={{ backgroundImage: `url(/ui/mission-${medal}.png)` }} title={`${operationNames[item.operation]}: ${text.teamOf(item.teamSize)}`}>
              {!item.result && item.teamSize}
              {!item.result && item.sabotagesToFail > 1 && <sup title={text.needsTwo}>2×</sup>}
            </li>
          );
        })}
      </ol>
      {mission && (
        <p>
          {text.mission(state.missionIndex + 1)}: <em>{operationNames[mission.operation]}</em>
          {mission.sabotagesToFail > 1 && <span className="hint-inline"> · {text.needsTwo}</span>}
        </p>
      )}
      <div className="phase-bar__rejections" role="img" aria-label={text.rejections(state.rejections, MATCH.maxRejections)} title={text.rejections(state.rejections, MATCH.maxRejections)}>
        {Array.from({ length: MATCH.maxRejections }, (_, i) => (
          <span key={i} className={i < state.rejections ? 'is-on' : ''} />
        ))}
      </div>
    </header>
  );
}
