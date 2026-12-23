import { CHAT, type ChatChannel } from '@veil/game-config';
import { openChannels } from '@veil/game-rules';
import type { ChatMessage } from '@veil/shared';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { channelNames, worldStrings as text } from '../../app/strings-world';
import { isTyping } from '../../game/keyboard';
import type { GameClient } from '../../net/game-client';
import { useSession } from '../../state/session.store';

/** Mensagens à vista com o campo fechado. Aberto, o painel mostra a conversa toda. */
const GLANCE = 5;

/** Conversa por texto. O servidor decide quem recebe cada mensagem; aqui só se escolhe o canal. */
export function ChatPanel({ client }: { readonly client: GameClient }) {
  const { chat, game, session } = useSession();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [preferred, setPreferred] = useState<ChatChannel | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const channels = openChannels(game?.state.phase ?? 'WAITING', game?.self?.faction ?? null);
  // O primeiro canal aberto é sempre o da situação: a mesa nas reuniões, a proximidade na base.
  const channel = preferred && channels.includes(preferred) ? preferred : (channels[0] ?? 'proximity');

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Enter' || event.repeat || isTyping(event) || event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [chat, open]);

  const submit = async (): Promise<void> => {
    const message = draft.trim();
    if (!message) return setOpen(false);
    // O texto só some do campo se o servidor o aceitou.
    if (!(await client.say(channel, message))) return;
    setDraft('');
    setOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') setOpen(false);
    if (event.key === 'Enter' && !event.repeat) void submit();
    if (event.key === 'Tab') {
      event.preventDefault();
      setPreferred(channels[(channels.indexOf(channel) + 1) % channels.length] ?? null);
    }
  };

  const shown = open ? chat : chat.slice(-GLANCE);
  return (
    <section className={`chat ${open ? 'is-open' : ''}`} aria-label={text.chat}>
      <ul ref={listRef} className="chat__messages" aria-live="polite">
        {shown.map((message) => (
          <Message key={message.id} message={message} own={message.from === session?.self.id} />
        ))}
        {open && chat.length === 0 && <li className="hint">{text.chatEmpty}</li>}
      </ul>
      {open ? (
        <div className="chat__compose">
          <div className="chat__channels" role="group" aria-label={text.chatChannel} title={text.chatSwitch}>
            {channels.map((option) => (
              <button
                key={option}
                type="button"
                className={`chat__channel is-${option}`}
                aria-pressed={option === channel}
                // Mantém o foco no campo de texto.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setPreferred(option)}
              >
                {channelNames[option]}
              </button>
            ))}
          </div>
          <input
            ref={inputRef}
            value={draft}
            maxLength={CHAT.maxLength}
            placeholder={text.chatPlaceholder}
            aria-label={text.chatPlaceholder}
            autoComplete="off"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            onBlur={() => setOpen(false)}
          />
        </div>
      ) : (
        <button type="button" className="chat__open" onClick={() => setOpen(true)}>
          {text.chatHint}
        </button>
      )}
    </section>
  );
}

function Message({ message: { channel, name, text: content }, own }: { readonly message: ChatMessage; readonly own: boolean }) {
  return (
    <li className={`is-${channel}`}>
      <small>{channelNames[channel]}</small> <strong className={own ? 'is-own' : ''}>{name}</strong> {content}
    </li>
  );
}
