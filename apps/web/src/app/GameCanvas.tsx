import { useEffect, useRef } from 'react';
import type { GameClient } from '../net/game-client';
import { useUi } from '../state/ui.store';

/** Hospeda o Phaser. O motor é carregado sob demanda para o menu aparecer antes. */
export function GameCanvas({ client }: { readonly client: GameClient }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let game: { destroy(): void } | null = null;
    import('../game/create-game').then(
      ({ createGame }) => {
        if (!cancelled) game = createGame(host, client);
      },
      (error: unknown) => {
        console.error('Falha ao carregar o motor do jogo', error);
        useUi.setState({ scenery: 'failed' });
      },
    );
    return () => {
      cancelled = true;
      game?.destroy();
    };
  }, [client]);

  return <div ref={hostRef} className="game-canvas" />;
}
