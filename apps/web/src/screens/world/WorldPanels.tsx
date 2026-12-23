import { EMOTES, ROOM, type Emote } from '@veil/game-config';
import { canEmote } from '@veil/game-rules';
import { Button, Panel } from '@veil/ui';
import { useEffect, useMemo } from 'react';
import { documents } from '../../app/documents';
import { emoteNames, eventText, fieldEventHint, worldStrings as text } from '../../app/strings-world';
import { isTyping } from '../../game/keyboard';
import type { GameClient } from '../../net/game-client';
import { useSession } from '../../state/session.store';
import { useIdentity } from '../../state/identity';
import { useUi } from '../../state/ui.store';
import { useUsedObject } from './use-world';

/** Nome do ambiente, por um instante, ao entrar nele. */
export function LocationBanner() {
  const location = useSession((state) => state.location);
  return location ? (
    <p key={location} className="location-banner" aria-hidden="true">
      {location}
    </p>
  ) : null;
}

/** Evento ambiental em curso e o que se pode fazer a respeito. */
export function EventBanner() {
  const { event, session } = useSession();
  if (!event) return null;
  const { title, hint } = eventText[event];
  const isAtBase = session?.room.mapId === ROOM.defaultMapId;
  return (
    <p className={`event-banner ${event === 'BACKUP_GENERATOR' ? 'is-calm' : ''}`} role="status">
      <strong>{title}</strong> {isAtBase ? hint : fieldEventHint[event]}
    </p>
  );
}

/** Documento, terminal ou rádio em uso. */
export function DocumentPanel({ client }: { readonly client: GameClient }) {
  const object = useUsedObject();
  const content = object?.document ? documents[object.document] : undefined;
  if (!content) return null;
  return (
    <div className="hud__card">
      <Panel title={content.title} className="document">
        {content.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <footer>
          <Button onClick={() => void client.interact(null)}>{text.close}</Button>
          <span className="hint">{text.closeHint}</span>
        </footer>
      </Panel>
    </div>
  );
}

/** Troca de câmera enquanto a central de câmeras está em uso. */
export function CameraPanel({ client }: { readonly client: GameClient }) {
  const object = useUsedObject();
  const { watching, map } = useUi();
  if (object?.kind !== 'SecurityCamera' || watching === null) return null;
  return (
    <>
      <div className="camera-frame" aria-hidden="true" />
      <Panel title={text.cameras} className="cameras">
        <div className="choices">
          {object.views.map((id) => (
            <button key={id} type="button" className="choice" aria-pressed={id === watching} onClick={() => useUi.setState({ watching: id })}>
              {map?.rooms.find((room) => room.id === id)?.label ?? id}
            </button>
          ))}
        </div>
        <Button onClick={() => void client.interact(null)}>{text.close}</Button>
      </Panel>
    </>
  );
}

const EMOTE_LIST = Object.keys(EMOTES) as Emote[];

/** Barra com os emotes que o jogador tem: clique ou teclas de 1 a 9. */
export function EmoteBar({ client, onClose }: { readonly client: GameClient; readonly onClose: () => void }) {
  const { owned } = useIdentity();
  const emotes = useMemo(() => EMOTE_LIST.filter((emote) => canEmote(emote, owned)), [owned]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const emote = emotes[Number(event.key) - 1];
      if (!emote || isTyping(event)) return;
      void client.emote(emote);
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [client, emotes, onClose]);

  return (
    <Panel title={text.emotes} className="emotes">
      <div className="emotes__list">
        {emotes.map((emote, index) => (
          <button
            key={emote}
            type="button"
            className="emotes__item"
            onClick={() => {
              void client.emote(emote);
              onClose();
            }}
          >
            <img className="icon" src={`/ui/emote-${emote}.png`} width={42} height={46} alt="" />
            <span>
              {index < 9 && <kbd>{index + 1}</kbd>} {emoteNames[emote]}
            </span>
          </button>
        ))}
      </div>
    </Panel>
  );
}
