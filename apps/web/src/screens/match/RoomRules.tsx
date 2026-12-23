import { CHAT_RANGES, ROOM, type ChatRange, type RoomSettings } from '@veil/game-config';
import { infiltratorCount, infiltratorRange } from '@veil/game-rules';
import { OptionPicker } from '@veil/ui';
import { accountStrings } from '../../app/strings-account';
import { chatRangeNames, worldStrings as text } from '../../app/strings-world';
import type { GameClient } from '../../net/game-client';

interface Props {
  readonly client: GameClient;
  readonly settings: RoomSettings;
  readonly players: number;
  readonly editable: boolean;
}

const RANGES = Object.keys(CHAT_RANGES) as ChatRange[];
const OFFICIAL = 'official';

/** Regras da sala: o anfitrião escolhe, todos veem. */
export function RoomRules({ client, settings, players, editable }: Props) {
  const change = (patch: Partial<RoomSettings>): void => void client.configure({ ...settings, ...patch });
  // Com a mesa incompleta, vale a menor partida possível.
  const { min, max } = infiltratorRange(Math.max(players, ROOM.minPlayersToStart));
  const counts = [OFFICIAL, ...Array.from({ length: Math.max(0, max - min + 1) }, (_, i) => String(min + i))];
  const current = settings.infiltrators === null ? OFFICIAL : String(settings.infiltrators);
  const nameCount = (option: string): string => (option === OFFICIAL ? text.official(players >= ROOM.minPlayersToStart ? infiltratorCount(players) : null) : option);
  const nameSwitch = (option: 'on' | 'off'): string => text[option];
  const environment = settings.environment ? 'on' : 'off';
  const open = settings.open ? 'on' : 'off';

  if (!editable) {
    return (
      <dl className="rules">
        <dt>{text.infiltrators}</dt>
        <dd>{nameCount(current)}</dd>
        <dt>{text.chatRange}</dt>
        <dd>{chatRangeNames[settings.chatRange]}</dd>
        <dt>{text.environment}</dt>
        <dd>{nameSwitch(environment)}</dd>
        <dt>{accountStrings.roomOpen}</dt>
        <dd>{nameSwitch(open)}</dd>
      </dl>
    );
  }
  return (
    <div className="rules-editor">
      <OptionPicker label={text.infiltrators} options={counts.includes(current) ? counts : [...counts, current]} value={current} format={nameCount} onChange={(option) => change({ infiltrators: option === OFFICIAL ? null : Number(option) })} />
      <OptionPicker label={text.chatRange} options={RANGES} value={settings.chatRange} format={(range) => chatRangeNames[range]} onChange={(chatRange) => change({ chatRange })} />
      <OptionPicker label={text.environment} options={['on', 'off'] as const} value={environment} format={nameSwitch} onChange={(option) => change({ environment: option === 'on' })} />
      <OptionPicker label={accountStrings.roomOpen} options={['on', 'off'] as const} value={open} format={nameSwitch} onChange={(option) => change({ open: option === 'on' })} />
    </div>
  );
}
