import { PLAYER_NAME, ROOM } from '@veil/game-config';
import { playerNameSchema, roomCodeSchema } from '@veil/shared';
import { Button, Panel, TextField } from '@veil/ui';
import { useEffect, useState, type FormEvent } from 'react';
import { errorText, strings } from '../app/strings';
import { accountStrings as text, titleNames } from '../app/strings-account';
import type { GameClient } from '../net/game-client';
import { useAccount } from '../state/account.store';
import { changeIdentity, useIdentity, type Identity } from '../state/identity';
import { useSession } from '../state/session.store';
import { CharacterEditor } from './CharacterEditor';
import { CharacterPreview } from './CharacterPreview';
import { LevelBar } from './menu/parts';
import { ProfilePanel } from './menu/ProfilePanel';
import { SettingsPanel } from './SettingsPanel';

type Section = 'join' | 'character' | 'profile' | 'settings';

export function MenuScreen({ client }: { readonly client: GameClient }) {
  const identity = useIdentity();
  const status = useAccount((state) => state.status);
  const { phase, error } = useSession();
  const [section, setSection] = useState<Section | null>(null);
  const [draft, setDraft] = useNameDraft(identity.name);
  const connecting = phase === 'connecting';
  // Antes da resposta sobre a conta, entrar significaria jogar como visitante sem querer.
  const ready = playerNameSchema.safeParse(draft).success && !connecting && status !== 'loading';
  const toggle = (option: Section): void => setSection((current) => (current === option ? null : option));

  return (
    <main className="menu">
      <header className="menu__title">
        <img src="/ui/emblem.png" alt="" width={96} height={96} />
        <div>
          <h1>Project Veil</h1>
          <p>{strings.tagline}</p>
        </div>
      </header>

      <Panel className="menu__play">
        <TextField label={strings.name} placeholder={strings.namePlaceholder} value={draft} maxLength={PLAYER_NAME.maxLength} onChange={(event) => setDraft(event.target.value)} />
        <Button className="menu__main" disabled={!ready} title={text.playHint} onClick={() => void client.quick(identity)}>
          {connecting ? strings.connecting : text.play}
        </Button>
        <Button disabled={!ready} title={text.createHint} onClick={() => void client.create(identity)}>
          {strings.createRoom}
        </Button>
        <Button aria-expanded={section === 'join'} onClick={() => toggle('join')}>
          {strings.joinWithCode}
        </Button>
        {section === 'join' && <JoinForm ready={ready} onJoin={(code) => void client.join(code, identity)} />}
        <Button aria-expanded={section === 'character'} onClick={() => toggle('character')}>
          {text.character}
        </Button>
        <Button aria-expanded={section === 'profile'} onClick={() => toggle('profile')}>
          {text.profile}
        </Button>
        <Button aria-expanded={section === 'settings'} onClick={() => toggle('settings')}>
          {strings.settings}
        </Button>
        <p className="menu__error" role="alert">
          {error && errorText[error]}
        </p>
      </Panel>

      {section === 'character' && <CharacterEditor />}
      {section === 'profile' && <ProfilePanel />}
      {section === 'settings' && (
        <Panel title={strings.settings} className="menu__settings">
          <SettingsPanel />
        </Panel>
      )}
      {(section === null || section === 'join') && <Presence identity={identity} />}
    </main>
  );
}

/** O texto do campo pode estar incompleto; só um codinome válido passa a valer. */
function useNameDraft(name: string): [string, (value: string) => void] {
  const [draft, setDraft] = useState(name);
  useEffect(() => setDraft(name), [name]);
  const change = (value: string): void => {
    setDraft(value);
    const parsed = playerNameSchema.safeParse(value);
    if (parsed.success) changeIdentity({ name: parsed.data });
  };
  return [draft, change];
}

function JoinForm({ ready, onJoin }: { readonly ready: boolean; readonly onJoin: (code: string) => void }) {
  const [code, setCode] = useState('');
  const codeReady = roomCodeSchema.safeParse(code).success;
  const join = (event: FormEvent): void => {
    event.preventDefault();
    if (ready && codeReady) onJoin(code);
  };
  return (
    <form className="menu__join" onSubmit={join}>
      <TextField autoFocus label={strings.roomCode} value={code} maxLength={ROOM.codeLength} onChange={(event) => setCode(event.target.value.toUpperCase())} />
      <Button type="submit" disabled={!ready || !codeReady}>
        {strings.joinRoom}
      </Button>
    </form>
  );
}

/** O personagem de quem está jogando, em pé diante da base. */
function Presence({ identity: { name, appearance, title } }: { readonly identity: Identity }) {
  const account = useAccount((state) => state.account);
  return (
    <section className="presence" aria-label={text.character}>
      <CharacterPreview appearance={appearance} facing={0} />
      <div className="presence__plate">
        <strong>{name || strings.name}</strong>
        <span>{title ? titleNames[title] : account ? '' : text.visitor}</span>
        {account && <LevelBar xp={account.xp} />}
      </div>
    </section>
  );
}
