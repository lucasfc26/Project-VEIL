import type { Faction } from '@veil/game-config';
import type { MatchFacts } from '@veil/game-rules';
import type { PlayerId } from '@veil/shared';
import type { MatchRecord } from '../match/match-record.js';

export const factionIn = ({ infiltrators }: MatchRecord, player: PlayerId): Faction => (infiltrators.includes(player) ? 'infiltrator' : 'resistance');

/** Missões em que o jogador esteve na equipe que foi a campo. */
export const missionsJoined = ({ missions }: MatchRecord, player: PlayerId): number =>
  missions.filter(({ result, ballots }) => result && ballots.at(-1)?.team.includes(player)).length;

/** A partida pelos olhos de um jogador, no formato em que as regras de progressão a leem. */
export function factsFor(record: MatchRecord, player: PlayerId): MatchFacts {
  const { missions, victory, infiltrators } = record;
  const suspect = missions.flatMap(({ ballots }) => ballots).filter(({ team }) => team.some((member) => infiltrators.includes(member)));
  return {
    faction: factionIn(record, player),
    winner: victory.winner,
    endReason: victory.reason,
    successes: missions.filter(({ result }) => result?.success === true).length,
    failures: missions.filter(({ result }) => result?.success === false).length,
    missionsJoined: missionsJoined(record, player),
    suspectTeams: suspect.length,
    suspectTeamsRejected: suspect.filter(({ votes }) => votes.some(({ playerId, approve }) => playerId === player && approve === false)).length,
  };
}
