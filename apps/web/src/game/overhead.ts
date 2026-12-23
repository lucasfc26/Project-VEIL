import type { Emote } from '@veil/game-config';
import type Phaser from 'phaser';
import { DEPTH } from './depths';
import { createBubbleTexture } from './pixel-text';

export const emoteTexture = (emote: Emote): string => `emote-${emote}`;

const SPEECH_MS = { base: 2200, perLetter: 55 } as const;
let nextBubble = 0;

/** O que aparece por um instante sobre a cabeça de um personagem: fala ou emote. */
export class Overhead {
  private image: Phaser.GameObjects.Image | null = null;
  private bubbleKey: string | null = null;
  private until = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  get isVisible(): boolean {
    return this.image !== null;
  }

  say(text: string): void {
    this.clear();
    this.bubbleKey = `bubble-${nextBubble++}`;
    createBubbleTexture(this.scene, this.bubbleKey, text);
    this.show(this.bubbleKey, SPEECH_MS.base + text.length * SPEECH_MS.perLetter);
  }

  emote(emote: Emote, durationMs: number): void {
    this.clear();
    this.show(emoteTexture(emote), durationMs);
  }

  update(x: number, y: number, depth: number, timeMs: number): void {
    if (!this.image) return;
    if (timeMs >= this.until) return this.clear();
    // Origem em pixel inteiro: larguras ímpares não podem cair em meio pixel.
    this.image.setPosition(x - Math.floor(this.image.width / 2), y - this.image.height).setDepth(DEPTH.bubbles + depth);
  }

  clear(): void {
    this.image?.destroy();
    this.image = null;
    if (this.bubbleKey) this.scene.textures.remove(this.bubbleKey);
    this.bubbleKey = null;
  }

  private show(texture: string, durationMs: number): void {
    this.image = this.scene.add.image(0, 0, texture).setOrigin(0).setDepth(DEPTH.bubbles);
    this.until = this.scene.time.now + durationMs;
  }
}
