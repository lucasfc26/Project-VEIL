import Phaser from 'phaser';
import { DEPTH } from './depths';
import type { Mood } from './mood';
import { useSettings } from '../state/settings.store';

export const HAZE_TEXTURE = 'fx-smoke';
export const DUST_TEXTURE = 'fx-dust';
export const SPARK_TEXTURE = 'fx-spark';

const SPARK_INTERVAL_MS = { min: 500, max: 2600 };
/** Margem fora da tela em que partículas nascem, para já entrarem em cena formadas. */
const MARGIN = 24;

/** Poeira, fumaça e faíscas. Só nascem partículas na área em vista, então o custo não cresce com o mapa. */
export class Atmosphere {
  private readonly area = new Phaser.Geom.Rectangle();
  private readonly haze: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private mood: Mood;
  private nextSparkAt = 0;
  onSpark: ((point: { readonly x: number; readonly y: number }) => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sparkPoints: readonly { readonly x: number; readonly y: number }[],
    mood: Mood,
  ) {
    this.mood = mood;
    const emitZone = { type: 'random' as const, source: this.area as Phaser.Types.GameObjects.Particles.RandomZoneSource };
    scene.add
      .particles(0, 0, DUST_TEXTURE, {
        emitZone,
        lifespan: { min: 5000, max: 9000 },
        frequency: 220,
        speedX: { min: -4, max: 5 },
        speedY: { min: -5, max: 2 },
        alpha: { onEmit: () => 0, onUpdate: (_particle, _key, t) => Math.sin(t * Math.PI) * 0.4 },
      })
      .setDepth(DEPTH.haze);
    this.haze = scene.add
      .particles(0, 0, HAZE_TEXTURE, {
        emitZone,
        lifespan: { min: 4000, max: 6500 },
        frequency: mood.hazeMs,
        speedX: { min: -8, max: 10 },
        speedY: { min: -9, max: -2 },
        scale: { min: 1, max: 3 },
        alpha: { onEmit: () => 0, onUpdate: (_particle, _key, t) => Math.sin(t * Math.PI) * this.mood.hazeAlpha },
      })
      .setDepth(DEPTH.haze);
    this.sparks = scene.add
      .particles(0, 0, SPARK_TEXTURE, {
        emitting: false,
        lifespan: { min: 250, max: 600 },
        speed: { min: 30, max: 110 },
        gravityY: 240,
        angle: { min: 20, max: 160 },
      })
      .setDepth(DEPTH.glow);
  }

  setMood(mood: Mood): void {
    this.mood = mood;
    this.haze.setFrequency(mood.hazeMs);
  }

  update(timeMs: number): void {
    const { scrollX, scrollY, width, height } = this.scene.cameras.main;
    this.area.setTo(scrollX - MARGIN, scrollY - MARGIN, width + MARGIN * 2, height + MARGIN * 2);
    if (!this.mood.sparks || timeMs < this.nextSparkAt) return;
    this.nextSparkAt = timeMs + Phaser.Math.Between(SPARK_INTERVAL_MS.min, SPARK_INTERVAL_MS.max);
    const visible = this.sparkPoints.filter(({ x, y }) => this.area.contains(x, y));
    const point = visible[Phaser.Math.Between(0, visible.length - 1)];
    if (!point) return;
    if (!useSettings.getState().reduceFlashing) this.sparks.explode(9, point.x, point.y);
    this.onSpark?.(point);
  }
}
