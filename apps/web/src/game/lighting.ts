import type { LightCircuit } from '@veil/game-config';
import type { MapLight } from '@veil/shared';
import Phaser from 'phaser';
import { DEPTH } from './depths';
import type { Mood } from './mood';
import { useSettings } from '../state/settings.store';

export const LIGHT_TEXTURE = 'fx-light';
const LIGHT_TEXTURE_RADIUS = 64;
const GLOW_ALPHA = 0.13;
/** Tempo para a luz se acomodar a uma nova situação. */
const SETTLE_MS = 260;
const INVISIBLE = 0.01;

interface Lamp {
  readonly light: MapLight;
  readonly glow: Phaser.GameObjects.Image;
  readonly phase: number;
}

/**
 * Iluminação em uma passada: as luzes visíveis são somadas em uma textura do tamanho da tela,
 * que escurece o cenário por multiplicação. O custo depende só das luzes em vista.
 */
export class Lighting {
  private readonly lamps: Lamp[];
  private readonly stamp: Phaser.GameObjects.Image;
  private darkness: Phaser.GameObjects.RenderTexture;
  private readonly power: Record<LightCircuit, number>;
  private ambient: [number, number, number];
  private previousMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    lights: readonly MapLight[],
    private mood: Mood,
  ) {
    this.power = { ...mood.circuits };
    this.ambient = channels(mood.ambient);
    this.stamp = scene.make.image({ key: LIGHT_TEXTURE, add: false }).setBlendMode(Phaser.BlendModes.ADD);
    this.lamps = lights.map((light, i) => ({
      light,
      phase: i * 1.7,
      glow: scene.add
        .image(light.x, light.y, LIGHT_TEXTURE)
        .setScale(light.radius / LIGHT_TEXTURE_RADIUS)
        .setTint(light.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH.glow),
    }));
    this.darkness = this.createDarkness();
  }

  setMood(mood: Mood): void {
    this.mood = mood;
  }

  update(timeMs: number): void {
    this.settle(timeMs);
    const camera = this.scene.cameras.main;
    if (this.darkness.width !== camera.width || this.darkness.height !== camera.height) {
      this.darkness.destroy();
      this.darkness = this.createDarkness();
    }
    this.darkness.clear().fill(Phaser.Display.Color.GetColor(...this.ambient));
    this.darkness.beginDraw();
    const steady = useSettings.getState().reduceFlashing;
    for (const { light, glow, phase } of this.lamps) {
      const x = light.x - camera.scrollX;
      const y = light.y - camera.scrollY;
      const power = this.power[light.circuit];
      const visible = power > INVISIBLE && x > -light.radius && y > -light.radius && x < camera.width + light.radius && y < camera.height + light.radius;
      glow.setVisible(visible);
      if (!visible) continue;
      const strength = light.intensity * power * (steady ? 1 : flicker(light, timeMs, phase));
      glow.setAlpha(strength * GLOW_ALPHA);
      this.stamp.setScale(light.radius / LIGHT_TEXTURE_RADIUS).setTint(light.color).setAlpha(strength);
      this.darkness.batchDraw(this.stamp, x, y);
    }
    this.darkness.endDraw();
  }

  /** Aproxima as luzes da situação atual, sem depender da taxa de quadros. */
  private settle(timeMs: number): void {
    const blend = 1 - Math.exp(-Math.max(0, timeMs - this.previousMs) / SETTLE_MS);
    this.previousMs = timeMs;
    for (const circuit of Object.keys(this.power) as LightCircuit[]) this.power[circuit] += (this.mood.circuits[circuit] - this.power[circuit]) * blend;
    const target = channels(this.mood.ambient);
    this.ambient = this.ambient.map((value, i) => value + ((target[i] ?? value) - value) * blend) as [number, number, number];
  }

  private createDarkness(): Phaser.GameObjects.RenderTexture {
    const { width, height } = this.scene.cameras.main;
    return this.scene.add
      .renderTexture(0, 0, width, height)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.darkness)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);
  }
}

const channels = (color: number): [number, number, number] => [color >> 16, (color >> 8) & 0xff, color & 0xff];

function flicker({ effect }: MapLight, timeMs: number, phase: number): number {
  if (effect === 'pulse') return 0.88 + 0.12 * Math.sin(timeMs / 620 + phase);
  if (effect === 'steady') return 1;
  // Lâmpada com mau contato: falhas curtas e irregulares, sem estroboscópio.
  const t = timeMs / 1000 + phase * 3;
  const fault = Math.sin(t * 1.3) + Math.sin(t * 2.9) * 0.6 > 1.25;
  return fault && Math.floor(t * 11) % 3 !== 0 ? 0.35 : 1;
}
