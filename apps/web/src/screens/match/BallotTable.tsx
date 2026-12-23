import type { Operation } from '@veil/game-config';
import type { MissionResult } from '@veil/shared';
import { matchStrings as text, operationNames } from '../../app/strings-match';
import { Icon, voteIcon, voteLabel } from './parts';

interface Props {
  /** Jogadores na ordem da mesa. */
  readonly voters: readonly { readonly id: number; readonly name: string }[];
  readonly missions: readonly {
    readonly operation: Operation;
    readonly result: MissionResult | null;
    readonly ballots: readonly {
      readonly leaderId: number;
      readonly team: readonly number[];
      readonly approved: boolean;
      readonly votes: readonly { readonly playerId: number; readonly approve: boolean | null }[];
    }[];
  }[];
}

/** Propostas, votos de cada um e resultados. Serve à partida em curso e às que já acabaram. */
export function BallotTable({ voters, missions }: Props) {
  const names = new Map(voters.map(({ id, name }) => [id, name]));
  return (
    <>
      <div className="ballots">
        <table>
          <thead>
            <tr>
              <th scope="col">{text.leader}</th>
              {voters.map(({ id, name }) => (
                <th key={id} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          {missions.map(({ operation, result, ballots }) => (
            <tbody key={operation}>
              <tr>
                <th scope="rowgroup" colSpan={voters.length + 1}>
                  {operationNames[operation]}
                  {result && (
                    <span className={result.success ? 'is-good' : 'is-bad'}>
                      {' '}
                      {result.success ? text.missionSuccess : text.missionFailure}. {text.sabotages(result.sabotages)}
                    </span>
                  )}
                </th>
              </tr>
              {ballots.map((ballot, index) => (
                <tr key={index} className={ballot.approved ? 'is-approved' : ''}>
                  <td>{names.get(ballot.leaderId)}</td>
                  {ballot.votes.map(({ playerId, approve }) => (
                    <td key={playerId} className={ballot.team.includes(playerId) ? 'is-member' : ''}>
                      <Icon name={voteIcon(approve)} label={voteLabel(approve)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="hint">
        <span className="ballots__key" /> {text.historyKey}
      </p>
    </>
  );
}
