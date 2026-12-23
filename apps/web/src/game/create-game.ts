import Phaser from 'phaser';
import { GameAudio } from '../audio/game-audio';
import type { GameClient } from '../net/game-client';
import { useSession } from '../state/session.store';
import { useUi } from '../state/ui.store';
import { BackdropScene } from './scenes/backdrop.scene';
import { BootScene } from './scenes/boot.scene';
import { WorldScene } from './scenes/world.scene';
import { computeViewport } from './viewport';

export function createGame(parent: HTMLElement, client: GameClient): { destroy(): void } {
  const measure = () => computeViewport(parent.clientWidth, parent.clientHeight, window.devicePixelRatio);
  const initial = measure();
  const teardown = new AbortController();
  const audio = new GameAudio();

  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent,
    backgroundColor: '#090E14',
    pixelArt: true,
    roundPixels: true,
    banner: false,
    // O teclado é lido por conta própria para não capturar teclas dos campos da interface.
    input: { keyboard: false, mouse: false, touch: false },
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.NONE, width: initial.width, height: initial.height, zoom: initial.cssZoom },
    scene: [new BootScene(followSession), new BackdropScene(), new WorldScene(client, audio)],
  });

  const resize = (): void => {
    const { width, height, cssZoom } = measure();
    game.scale.resize(width, height);
    game.scale.setZoom(cssZoom);
  };
  window.addEventListener('resize', resize, { signal: teardown.signal });

  /** Troca a cena conforme a sessão: base ao fundo no menu, o mapa em que se está durante a partida. */
  function followSession(): void {
    let current = '';
    const sync = ({ phase, session } = useSession.getState()): void => {
      const mapId = session && (phase === 'playing' || phase === 'reconnecting') ? session.room.mapId : null;
      const wanted = mapId === null ? 'backdrop' : `world:${mapId}`;
      if (wanted === current) return;
      if (current) game.scene.stop(current.startsWith('world') ? 'world' : 'backdrop');
      current = wanted;
      // Ir para uma operação, ou voltar dela, recomeça a cena no outro mapa.
      game.scene.start(mapId === null ? 'backdrop' : 'world');
    };
    sync();
    useUi.setState({ scenery: 'ready' });
    const unsubscribe = useSession.subscribe((state) => sync(state));
    teardown.signal.addEventListener('abort', unsubscribe);
  }

  return {
    destroy: () => {
      teardown.abort();
      audio.destroy();
      game.destroy(true);
    },
  };
}
