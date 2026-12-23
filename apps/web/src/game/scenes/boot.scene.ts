import { EMOTES, ROOM, type Emote } from '@veil/game-config';
import Phaser from 'phaser';
import { useUi } from '../../state/ui.store';
import { DUST_TEXTURE, HAZE_TEXTURE, SPARK_TEXTURE } from '../atmosphere';
import { MARK_TEXTURES, SHADOW_TEXTURE } from '../character-view';
import { LIGHT_TEXTURE } from '../lighting';
import { emoteTexture } from '../overhead';
import { OBJECTIVE_TEXTURES } from '../objectives';
import { LABEL_FONT } from '../pixel-text';
import { KEY_TEXTURE, MARKER_TEXTURE } from '../prompt-view';
import { queueMap } from '../world-view';

/** Carrega a base e as imagens comuns a todos os mapas, e só então libera as outras cenas. */
export class BootScene extends Phaser.Scene {
  constructor(private readonly onReady: () => void) {
    super('boot');
  }

  preload(): void {
    queueMap(this, ROOM.defaultMapId);
    this.load.image(LIGHT_TEXTURE, '/effects/light.png');
    this.load.image(SHADOW_TEXTURE, '/effects/character-shadow.png');
    this.load.image(HAZE_TEXTURE, '/effects/smoke.png');
    this.load.image(DUST_TEXTURE, '/effects/dust.png');
    this.load.image(SPARK_TEXTURE, '/effects/spark.png');
    this.load.image(KEY_TEXTURE, '/ui/key-interact.png');
    this.load.image(MARKER_TEXTURE, '/ui/marker.png');
    for (const [kind, texture] of Object.entries(OBJECTIVE_TEXTURES)) this.load.image(texture, `/ui/objective-${kind}.png`);
    for (const emote of Object.keys(EMOTES) as Emote[]) this.load.image(emoteTexture(emote), `/ui/emote-${emote}.png`);
    this.load.image(MARK_TEXTURES.leader, '/ui/icon-leader.png');
    this.load.image(MARK_TEXTURES.team, '/ui/icon-team.png');
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => console.error(`Falha ao carregar ${file.src}`));
  }

  create(): void {
    void this.finish();
  }

  private async finish(): Promise<void> {
    try {
      // Os nomes são desenhados em canvas, então a fonte precisa estar pronta antes.
      await document.fonts.load(`8px ${LABEL_FONT}`);
    } catch (error) {
      console.error('Fonte dos nomes indisponível; usando a padrão', error);
    }
    try {
      this.onReady();
    } catch (error) {
      console.error('Falha ao iniciar a cena', error);
      useUi.setState({ scenery: 'failed' });
    }
  }
}
