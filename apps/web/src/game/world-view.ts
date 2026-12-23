import type { EnvironmentEvent } from '@veil/game-config';
import { parseGameMap, type GameMap, type MapProp } from '@veil/shared';
import Phaser from 'phaser';
import { Atmosphere } from './atmosphere';
import { DEPTH } from './depths';
import { Lighting } from './lighting';
import { moodOf } from './mood';
import { StatefulProp } from './stateful-prop';

const mapKey = (mapId: string): string => `map-${mapId}`;
/** Cada mapa tem o próprio tileset, com o mesmo nome dele. */
const tilesetKey = (mapId: string): string => `tiles-${mapId}`;

export function readMap(scene: Phaser.Scene, mapId: string): GameMap {
  return parseGameMap(mapId, scene.cache.json.get(mapKey(mapId)));
}

/**
 * Põe na fila de carregamento da cena o que um mapa usa: o arquivo dele, o tileset e, assim que se sabe
 * quais são, as imagens dos objetos. O que já está na memória não é pedido de novo.
 */
export function queueMap(scene: Phaser.Scene, mapId: string): void {
  const image = (key: string, path: string): void => void (scene.textures.exists(key) || scene.load.image(key, path));
  const queueProps = (): void => {
    const images = new Set(readMap(scene, mapId).props.flatMap((prop) => prop.frames.map((frame) => frame.image)));
    // Os caminhos do .tmj são relativos à pasta do mapa, como o Tiled os grava.
    for (const path of images) image(path, new URL(path, new URL('/maps/', location.origin)).pathname);
  };
  image(tilesetKey(mapId), `/environments/${mapId}.png`);
  if (scene.cache.json.exists(mapKey(mapId))) return queueProps();
  scene.load.once(`filecomplete-json-${mapKey(mapId)}`, () => {
    try {
      queueProps();
    } catch (error) {
      // A cena que usa o mapa vai falhar ao abri-lo e avisar o jogador.
      console.error('Mapa inválido', error);
    }
  });
  scene.load.json(mapKey(mapId), `/maps/${mapId}.tmj`);
}

/** Cenário completo de um mapa: camadas de tiles, objetos ordenados por profundidade e luzes. */
export class WorldView {
  private readonly lighting: Lighting;
  private readonly atmosphere: Atmosphere;
  /** Por identificador do objeto interativo. */
  private readonly stateful = new Map<string, StatefulProp>();
  private readonly animated: Phaser.GameObjects.Sprite[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    readonly map: GameMap,
  ) {
    this.createTileLayers();
    const sprites = map.props.map((prop) => this.createProp(prop));
    for (const { id, prop, initialState } of map.objects) {
      const [sprite, value] = prop === null ? [] : [sprites[prop], map.props[prop]];
      if (sprite && value?.states) this.stateful.set(id, new StatefulProp(sprite, value, initialState));
    }
    this.lighting = new Lighting(scene, map.lights, moodOf(null));
    const panels = map.objects.filter(({ kind }) => kind === 'ElectricalPanel' || kind === 'Generator');
    this.atmosphere = new Atmosphere(scene, panels.map(({ area }) => ({ x: area.x + area.width / 2, y: area.y + 12 })), moodOf(null));
    scene.cameras.main.setBounds(0, 0, map.width, map.height).setBackgroundColor(0x090e14);
  }

  /** Centraliza a câmera em um ponto, sempre em pixels inteiros. */
  lookAt(x: number, y: number): void {
    const camera = this.scene.cameras.main;
    camera.setScroll(Math.round(x) - camera.width / 2, Math.round(y) - camera.height / 2);
    camera.scrollX = camera.clampX(camera.scrollX);
    camera.scrollY = camera.clampY(camera.scrollY);
  }

  /** Estado de portas e armários, por identificador. */
  setStates(states: Readonly<Record<string, string>>): void {
    for (const [id, prop] of this.stateful) prop.setState(states[id]);
  }

  setEvent(event: EnvironmentEvent | null): void {
    const mood = moodOf(event);
    this.lighting.setMood(mood);
    this.atmosphere.setMood(mood);
    for (const sprite of this.animated) {
      if (mood.frozen) sprite.anims.pause();
      else sprite.anims.resume();
    }
  }

  set onSpark(listener: (point: { readonly x: number; readonly y: number }) => void) {
    this.atmosphere.onSpark = listener;
  }

  update(timeMs: number): void {
    for (const prop of this.stateful.values()) prop.update(timeMs);
    this.atmosphere.update(timeMs);
    this.lighting.update(timeMs);
  }

  private createTileLayers(): void {
    const key = mapKey(this.map.id);
    if (!this.scene.cache.tilemap.exists(key)) {
      this.scene.cache.tilemap.add(key, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: this.scene.cache.json.get(key) });
    }
    const tilemap = this.scene.make.tilemap({ key });
    const tileset = tilemap.addTilesetImage(this.map.id, tilesetKey(this.map.id));
    if (!tileset) throw new Error(`Tileset "${this.map.id}" não encontrado no mapa`);
    for (const [name, depth] of [
      ['Ground', DEPTH.ground],
      ['GroundShadow', DEPTH.groundShadow],
      ['GroundDecoration', DEPTH.groundDecoration],
      ['AbovePlayer', DEPTH.abovePlayer],
    ] as const) {
      tilemap.createLayer(name, tileset)?.setDepth(depth);
    }
  }

  private createProp(prop: MapProp): Phaser.GameObjects.Sprite {
    const [first] = prop.frames;
    if (!first) throw new Error('Objeto do mapa sem imagem');
    const sprite = this.scene.add
      .sprite(prop.x, prop.y, first.image)
      .setOrigin(0)
      .setDepth(prop.flat ? DEPTH.flatProps : prop.sortY);
    if (prop.frames.length > 1 && !prop.states) {
      if (!this.scene.anims.exists(first.image)) {
        this.scene.anims.create({
          key: first.image,
          repeat: -1,
          frames: prop.frames.map(({ image, durationMs }) => ({ key: image, duration: durationMs })),
          // A duração vem de cada quadro; a base precisa ser desprezível.
          frameRate: 1000,
        });
      }
      sprite.play({ key: first.image, startFrame: Math.floor((prop.x * 7 + prop.y) % prop.frames.length) });
      this.animated.push(sprite);
    }
    return sprite;
  }
}
