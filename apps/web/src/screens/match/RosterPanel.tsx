import { acceptsReady, REPORT_REASONS, type PlayerId, type ReportReason, type RosterEntry } from '@veil/shared';
import { Button, Panel } from '@veil/ui';
import { useState } from 'react';
import { strings } from '../../app/strings';
import { accountStrings, reportReasonNames, titleNames } from '../../app/strings-account';
import { matchStrings } from '../../app/strings-match';
import type { GameClient } from '../../net/game-client';
import { useSession } from '../../state/session.store';
import { Icon } from './parts';
import { useMatch } from './use-match';

/** Lista da célula, na ordem da mesa durante a partida, com o que é público sobre cada um. */
export function RosterPanel({ client }: { readonly client: GameClient }) {
  const { session, roster, pingMs, game, muted } = useSession();
  const match = useMatch();
  const [selected, setSelected] = useState<PlayerId | null>(null);
  if (!session) return null;

  const lobby = game?.state.phase === 'WAITING' ? game.state : null;
  const entries = match ? match.state.order.flatMap((id) => roster.find((entry) => entry.id === id) ?? []) : roster;
  const isDone = (id: PlayerId): boolean => {
    if (!match) return lobby?.ready.includes(id) ?? false;
    const { state } = match;
    return acceptsReady(state) ? state.ready.includes(id) : state.phase === 'VOTING' && state.voted.includes(id);
  };

  return (
    <Panel className="hud__roster" title={`${strings.players} ${roster.length}/${session.room.maxPlayers}`}>
      <ul>
        {entries.map((entry) => {
          const { id, name, connected, level, title } = entry;
          const isSelf = id === session.self.id;
          return (
            <li key={id} className={connected ? '' : 'is-offline'}>
              <span className="hud__role">
                {match?.state.leaderId === id ? <Icon name="leader" label={matchStrings.leader} /> : match?.state.team.includes(id) && <Icon name="team" label={matchStrings.onTeam} />}
              </span>
              <span>
                {isSelf ? (
                  name
                ) : (
                  <button type="button" className="hud__player" aria-expanded={selected === id} title={accountStrings.playerActions(name)} onClick={() => setSelected(selected === id ? null : id)}>
                    {name}
                  </button>
                )}
                {isSelf && <small>{strings.you}</small>}
                {lobby?.hostId === id && <small>{matchStrings.host}</small>}
                {!connected && <small>{strings.offline}</small>}
                {muted.has(id) && <small>{accountStrings.muted}</small>}
                {lobby && level !== null && (
                  <small className="hud__standing">
                    {accountStrings.levelShort(level)}
                    {title && ` · ${titleNames[title]}`}
                  </small>
                )}
              </span>
              {isDone(id) && <Icon name="approve" label={matchStrings.done} />}
              {selected === id && !isSelf && <PlayerActions key={id} client={client} player={entry} onClose={() => setSelected(null)} />}
            </li>
          );
        })}
      </ul>
      {pingMs !== null && <p className="hint">{pingMs} ms</p>}
    </Panel>
  );
}

/** Silenciar vale só neste navegador; a denúncia vai para quem cuida do servidor. */
function PlayerActions({ client, player: { id }, onClose }: { readonly client: GameClient; readonly player: RosterEntry; readonly onClose: () => void }) {
  const isMuted = useSession((state) => state.muted.has(id));
  const [reporting, setReporting] = useState(false);
  const toggleMute = (): void => {
    client.setMuted(id, !isMuted);
    onClose();
  };
  const report = (reason: ReportReason): void => {
    void client.report(id, reason);
    onClose();
  };
  return (
    <div className="hud__actions">
      <Button onClick={toggleMute}>{isMuted ? accountStrings.unmute : accountStrings.mute}</Button>
      <Button aria-expanded={reporting} onClick={() => setReporting((open) => !open)}>
        {accountStrings.report}
      </Button>
      {reporting && (
        <div className="choices choices--stack" role="group" aria-label={accountStrings.reportWhy}>
          <p className="hint">{accountStrings.reportNote}</p>
          {REPORT_REASONS.map((reason) => (
            <button key={reason} type="button" className="choice" onClick={() => report(reason)}>
              {reportReasonNames[reason]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
