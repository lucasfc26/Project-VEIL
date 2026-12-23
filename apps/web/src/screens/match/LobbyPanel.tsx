import { ROOM } from '@veil/game-config';
import { isValidInfiltratorCount } from '@veil/game-rules';
import { Button, Panel } from '@veil/ui';
import { matchStrings as text, phaseNames } from '../../app/strings-match';
import type { GameClient } from '../../net/game-client';
import { useSession } from '../../state/session.store';
import { RoomRules } from './RoomRules';
import { nameIn, useCountdown } from './use-match';

/** Contagem de uma sala aberta. */
function StartsIn() {
  return <p className="is-good">{text.startsIn(useCountdown())}</p>;
}

/** Sala de espera: cada um se declara pronto e o anfitrião começa. */
export function LobbyPanel({ client }: { readonly client: GameClient }) {
  const { game, session, roster, restarting } = useSession();
  if (!session || game?.state.phase !== 'WAITING') return null;
  const { hostId, ready, startsInMs } = game.state;
  const { settings } = game;
  const isHost = session.self.id === hostId;
  const isReady = ready.includes(session.self.id);
  const missingPlayers = ROOM.minPlayersToStart - roster.length;
  const missingReady = roster.filter(({ id, connected }) => id !== hostId && (!connected || !ready.includes(id))).length;

  const validRules = missingPlayers > 0 || settings.infiltrators === null || isValidInfiltratorCount(settings.infiltrators, roster.length);

  const status = (): string => {
    if (restarting) return text.restarting;
    if (missingPlayers > 0) return text.needPlayers(missingPlayers);
    if (!validRules) return text.invalidRules(roster.length);
    if (missingReady > 0) return text.needReady(missingReady);
    return isHost || hostId === null ? text.canStart : text.hostWaits(nameIn(roster, hostId));
  };

  return (
    <Panel className="action" title={phaseNames.WAITING}>
      <p aria-live="polite">{status()}</p>
      {startsInMs !== null && !restarting && <StartsIn />}
      <RoomRules client={client} settings={settings} players={roster.length} editable={isHost} />
      {isHost ? (
        <Button disabled={missingPlayers > 0 || missingReady > 0 || !validRules || restarting} onClick={() => void client.startMatch()}>
          {text.start}
        </Button>
      ) : (
        <Button onClick={() => void client.setReady(!isReady)}>{isReady ? text.notReady : text.ready}</Button>
      )}
    </Panel>
  );
}
