import type { MapProp } from '@veil/shared';
import type Phaser from 'phaser';

const FRAME_MS = 60;

/** Objeto que muda de aparência conforme o estado, passando pelos quadros intermediários. */
export class StatefulProp {
  private frame: number;
  private target: number;
  private nextFrameAt = 0;

  constructor(
    private readonly sprite: Phaser.GameObjects.Sprite,
    private readonly prop: MapProp,
    initialState: string | null,
  ) {
    this.frame = this.target = this.frameOf(initialState);
    this.draw();
  }

  setState(state: string | undefined): void {
    this.target = this.frameOf(state ?? null);
  }

  update(timeMs: number): void {
    if (this.frame === this.target || timeMs < this.nextFrameAt) return;
    this.frame += Math.sign(this.target - this.frame);
    this.nextFrameAt = timeMs + FRAME_MS;
    this.draw();
  }

  private frameOf(state: string | null): number {
    return (state !== null ? this.prop.states?.[state] : undefined) ?? 0;
  }

  private draw(): void {
    const image = this.prop.frames[this.frame]?.image;
    if (image) this.sprite.setTexture(image);
  }
}
