import { Button, Panel } from '@veil/ui';
import { useCallback, useEffect, useState } from 'react';
import { strings } from '../app/strings';
import { noticeText } from '../app/strings-match';
import { isTyping } from '../game/keyboard';
import type { GameClient } from '../net/game-client';
import { useSession } from '../state/session.store';
import { MatchHud } from './match/MatchHud';
import { RosterPanel } from './match/RosterPanel';
import { SettingsPanel } from './SettingsPanel';
import { DevicePanel, OperationBanner } from './mission/MissionPanels';
import { ChatPanel } from './world/ChatPanel';
import { CameraPanel, DocumentPanel, EmoteBar, EventBanner, LocationBanner } from './world/WorldPanels';

export function Hud({ client }: { readonly client: GameClient }) {
  const { phase, session, location, notice } = useSession();
  const [showHistory, setShowHistory] = useState(false);
  const [showIdentity, setShowIdentity] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const closeEmotes = useCallback(() => setShowEmotes(false), []);

  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    const onPress = (event: KeyboardEvent): void => {
      if (isTyping(event)) return;
      if (event.code === 'Tab') event.preventDefault();
      if (event.repeat) return;
      if (event.code === 'Tab') setShowHistory((visible) => !visible);
      if (event.code === 'KeyQ') setShowEmotes((visible) => !visible);
      if (event.code === 'Escape') onEscape();
      if (event.code === 'KeyI') setShowIdentity(true);
    };
    // Esc fecha primeiro o que estiver aberto; só então abre o menu.
    const onEscape = (): void => {
      setShowEmotes(false);
      if (useSession.getState().using) void client.interact(null);
      else setPaused((open) => !open);
    };
    window.addEventListener('keydown', onPress, { signal });
    window.addEventListener('keyup', (event) => event.code === 'KeyI' && setShowIdentity(false), { signal });
    // Sem o keyup, a identidade ficaria exposta ao trocar de janela.
    window.addEventListener('blur', () => setShowIdentity(false), { signal });
    return () => listeners.abort();
  }, [client]);

  if (!session) return null;
  return (
    <div
      className="hud"
      onClick={(event) => {
        // Um botão clicado com o mouse não fica com o foco: Enter e espaço voltam a ser do jogo.
        if (event.detail > 0 && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      }}
    >
      <Panel className="hud__room">
        <RoomCode code={session.room.code} />
        <span className="hud__location">{location ?? ' '}</span>
      </Panel>

      <RosterPanel client={client} />
      <LocationBanner />
      <OperationBanner />
      <EventBanner />
      <CameraPanel client={client} />
      <DocumentPanel client={client} />
      <DevicePanel client={client} />
      <ChatPanel client={client} />
      {showEmotes && <EmoteBar client={client} onClose={closeEmotes} />}
      <MatchHud client={client} showHistory={showHistory} showIdentity={showIdentity} />

      <ul className="hud__controls">
        {strings.controls.map(([key, action]) => (
          <li key={key}>
            <kbd>{key}</kbd> {action}
          </li>
        ))}
      </ul>

      {(phase === 'reconnecting' || notice) && (
        <div className="hud__banner" role="status">
          {phase === 'reconnecting' ? strings.reconnecting : notice && noticeText[notice]}
        </div>
      )}

      {paused && (
        <div className="hud__overlay">
          <Panel title={strings.paused} className="hud__pause">
            <Button autoFocus onClick={() => setPaused(false)}>
              {strings.resume}
            </Button>
            <SettingsPanel />
            <Button onClick={() => client.leave()}>{strings.leave}</Button>
          </Panel>
        </div>
      )}
    </div>
  );
}

function RoomCode({ code }: { readonly code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button type="button" className="hud__code" title={strings.copy} onClick={() => void copy().catch(() => undefined)}>
      {strings.room} <strong>{copied ? strings.copied : code}</strong>
    </button>
  );
}
