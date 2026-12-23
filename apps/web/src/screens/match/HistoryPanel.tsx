import { Panel } from '@veil/ui';
import { matchStrings as text } from '../../app/strings-match';
import { BallotTable } from './BallotTable';
import type { MatchView } from './use-match';

/** Tudo o que a mesa já viu na partida em curso. */
export function HistoryPanel({ match: { state, nameOf } }: { readonly match: MatchView }) {
  const played = state.missions.filter((mission) => mission.ballots.length > 0);
  return (
    <Panel className="history" title={text.history}>
      {played.length === 0 ? <p>{text.historyEmpty}</p> : <BallotTable voters={state.order.map((id) => ({ id, name: nameOf(id) }))} missions={played} />}
    </Panel>
  );
}
