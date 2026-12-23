import type { GameClient } from '../net/game-client';
import { Hud } from '../screens/Hud';
import { MenuScreen } from '../screens/MenuScreen';
import { useSession } from '../state/session.store';
import { useUi } from '../state/ui.store';
import { GameCanvas } from './GameCanvas';
import { worldStrings } from './strings-world';

export function App({ client }: { readonly client: GameClient }) {
  const phase = useSession((state) => state.phase);
  const scenery = useUi((state) => state.scenery);
  const inRoom = phase === 'playing' || phase === 'reconnecting';
  return (
    <>
      <GameCanvas client={client} />
      {scenery !== 'ready' && (
        <p className={`scenery ${scenery === 'failed' ? 'is-bad' : ''}`} role="status">
          {scenery === 'failed' ? worldStrings.loadingFailed : worldStrings.loading}
        </p>
      )}
      {inRoom ? <Hud client={client} /> : <MenuScreen client={client} />}
    </>
  );
}
