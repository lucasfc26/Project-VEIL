import { VOLUME_CHANNELS } from '@veil/game-config';
import { Button } from '@veil/ui';
import { useEffect, useId, useState } from 'react';
import { strings, volumeNames } from '../app/strings';
import { useSettings } from '../state/settings.store';

/** Som e imagem. Vale na hora e fica salvo neste navegador. */
export function SettingsPanel() {
  const { volumes, reduceFlashing, setVolume } = useSettings();
  const id = useId();
  return (
    <div className="settings">
      {VOLUME_CHANNELS.map((channel) => {
        const percent = Math.round(volumes[channel] * 100);
        return (
          <div key={channel} className="volume">
            <label htmlFor={`${id}-${channel}`}>{volumeNames[channel]}</label>
            <input id={`${id}-${channel}`} type="range" min={0} max={100} step={5} value={percent} onChange={(event) => setVolume(channel, Number(event.target.value) / 100)} />
            <output>{percent}</output>
          </div>
        );
      })}
      <label className="settings__switch">
        <input type="checkbox" checked={reduceFlashing} onChange={(event) => useSettings.setState({ reduceFlashing: event.target.checked })} />
        {strings.reduceFlashing}
      </label>
      <FullscreenButton />
    </div>
  );
}

function FullscreenButton() {
  const [active, setActive] = useState(document.fullscreenElement !== null);
  useEffect(() => {
    const sync = (): void => setActive(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const toggle = (): Promise<void> => (active ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  return <Button onClick={() => void toggle().catch((error: unknown) => console.warn('Tela cheia recusada pelo navegador', error))}>{active ? strings.windowed : strings.fullscreen}</Button>;
}
