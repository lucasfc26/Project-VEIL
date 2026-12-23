import { ACHIEVEMENT_KEYS, ACHIEVEMENTS, TITLE_KEYS, type TitleKey } from '@veil/game-config';
import { canUseTitle, levelOf } from '@veil/game-rules';
import type { Account, FactionStats, PlayerStats } from '@veil/shared';
import { OptionPicker, Panel } from '@veil/ui';
import { useState } from 'react';
import { accountStrings as text, achievementText, titleNames } from '../../app/strings-account';
import { factionText } from '../../app/strings-match';
import { accountApi } from '../../net/account-api';
import { editProfile, useAccount } from '../../state/account.store';
import { AccountForm } from './AccountForm';
import { AccountSettings } from './AccountSettings';
import { MatchHistory } from './MatchHistory';
import { ApiErrorLine, LevelBar, LoadingLine, useLoaded } from './parts';

export function ProfilePanel() {
  const { status, account } = useAccount();
  return (
    <Panel title={text.profile} className="profile">
      {account ? (
        <Profile account={account} />
      ) : status === 'guest' ? (
        <AccountForm />
      ) : (
        <p>{status === 'disabled' ? text.disabled : status === 'unreachable' ? text.unreachable : text.loading}</p>
      )}
    </Panel>
  );
}

type Tab = keyof typeof text.tabs;
const TABS = Object.keys(text.tabs) as Tab[];
const NO_TITLE = 'none';

function Profile({ account }: { readonly account: Account }) {
  const saveError = useAccount((state) => state.saveError);
  const [tab, setTab] = useState<Tab>('stats');
  const standing = { level: levelOf(account.xp).level, achievements: new Set(account.achievements.map(({ key }) => key)) };
  const titles = [NO_TITLE, ...TITLE_KEYS.filter((title) => canUseTitle(title, standing))] as const;
  return (
    <>
      <h3 className="profile__name">{account.name}</h3>
      <LevelBar xp={account.xp} />
      <OptionPicker
        label={text.title}
        options={titles}
        value={account.title ?? NO_TITLE}
        format={(title) => (title === NO_TITLE ? text.noTitle : titleNames[title as TitleKey])}
        onChange={(title) => editProfile({ title: title === NO_TITLE ? null : (title as TitleKey) })}
      />
      <ApiErrorLine error={saveError} />
      <div className="choices" role="group" aria-label={text.profile}>
        {TABS.map((option) => (
          <button key={option} type="button" className="choice" aria-pressed={option === tab} onClick={() => setTab(option)}>
            {text.tabs[option]}
          </button>
        ))}
      </div>
      <div className="profile__body">
        {tab === 'stats' && <Stats />}
        {tab === 'achievements' && <Achievements account={account} />}
        {tab === 'history' && <MatchHistory />}
        {tab === 'account' && <AccountSettings account={account} />}
      </div>
    </>
  );
}

const winRate = ({ played, won }: FactionStats): string => (played === 0 ? '–' : `${Math.round((won / played) * 100)}%`);

function Stats() {
  const loaded = useLoaded(accountApi.stats);
  return loaded.state === 'ready' ? <StatsTable stats={loaded.data} /> : <LoadingLine loaded={loaded} />;
}

function StatsTable({ stats }: { readonly stats: PlayerStats }) {
  const { resistance, infiltrator } = stats;
  const rows = [
    [factionText.resistance.name, resistance],
    [factionText.infiltrator.name, infiltrator],
    [text.total, { played: resistance.played + infiltrator.played, won: resistance.won + infiltrator.won }],
  ] as const;
  return (
    <>
      <table className="stats">
        <thead>
          <tr>
            <td />
            <th scope="col">{text.played}</th>
            <th scope="col">{text.wins}</th>
            <th scope="col">{text.winRate}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, side]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{side.played}</td>
              <td>{side.won}</td>
              <td>{winRate(side)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="rules">
        <dt>{text.missionsJoined}</dt>
        <dd>{stats.missionsJoined}</dd>
        <dt>{text.tasksDone}</dt>
        <dd>{stats.tasksDone}</dd>
        <dt>{text.abandoned}</dt>
        <dd>{stats.abandoned}</dd>
      </dl>
    </>
  );
}

function Achievements({ account }: { readonly account: Account }) {
  const unlocked = new Map(account.achievements.map(({ key, unlockedAt }) => [key, unlockedAt]));
  return (
    <ul className="achievements">
      {ACHIEVEMENT_KEYS.map((key) => {
        const date = unlocked.get(key);
        return (
          <li key={key} className={date ? 'is-unlocked' : ''} title={date && text.unlockedOn(date)}>
            <strong>{achievementText[key].name}</strong>
            <span>{text.gained(ACHIEVEMENTS[key])}</span>
            <p>{achievementText[key].goal}</p>
          </li>
        );
      })}
    </ul>
  );
}
