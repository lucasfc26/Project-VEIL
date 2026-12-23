import type Phaser from 'phaser';
import { DEPTH } from './depths';
import { createLabelTexture } from './pixel-text';

export const KEY_TEXTURE = 'key-interact';
export const MARKER_TEXTURE = 'focus-marker';
const GAP = 3;
/** Oscilação da seta, em pixels e milissegundos. */
const BOB = { height: 2, periodMs: 700 } as const;
const BAR = { width: 40, height: 5 } as const;

/** Dica aos pés do personagem (tecla e ação, ou o andamento de um conserto) e seta sobre o objeto em foco. */
export class PromptView {
  private readonly key: Phaser.GameObjects.Image;
  private readonly label: Phaser.GameObjects.Image;
  private readonly marker: Phaser.GameObjects.Image;
  private readonly bar: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.key = scene.add.image(0, 0, KEY_TEXTURE).setOrigin(0).setDepth(DEPTH.labels).setVisible(false);
    this.label = scene.add.image(0, 0, KEY_TEXTURE).setOrigin(0).setDepth(DEPTH.labels).setVisible(false);
    this.marker = scene.add.image(0, 0, MARKER_TEXTURE).setOrigin(0).setDepth(DEPTH.labels).setVisible(false);
    this.bar = scene.add.graphics().setDepth(DEPTH.labels);
  }

  hide(): void {
    this.key.setVisible(false);
    this.label.setVisible(false);
    this.marker.setVisible(false);
    this.bar.clear();
  }

  /** Aponta para o alto de um objeto, ou some com `null`. */
  pointAt(target: { readonly x: number; readonly y: number } | null): void {
    this.marker.setVisible(target !== null);
    if (!target) return;
    const bob = Math.sin((this.scene.time.now / BOB.periodMs) * Math.PI * 2) > 0 ? BOB.height : 0;
    this.marker.setPosition(Math.round(target.x - this.marker.width / 2), Math.round(target.y) - this.marker.height - bob);
  }

  showAction(text: string, x: number, y: number): void {
    this.bar.clear();
    const texture = `prompt:${text}`;
    createLabelTexture(this.scene, texture, text, 0xf3efdc);
    this.label.setTexture(texture).setVisible(true);
    const left = Math.round(x - (this.key.width + GAP + this.label.width) / 2);
    const top = Math.round(y);
    this.key.setPosition(left, top).setVisible(true);
    this.label.setPosition(left + this.key.width + GAP, top - 1);
  }

  showProgress(fraction: number, x: number, y: number): void {
    this.marker.setVisible(false);
    this.key.setVisible(false);
    this.label.setVisible(false);
    const left = Math.round(x - BAR.width / 2);
    const top = Math.round(y);
    this.bar.clear().fillStyle(0x090e14).fillRect(left, top, BAR.width, BAR.height);
    this.bar.fillStyle(0x55b88a).fillRect(left + 1, top + 1, Math.round((BAR.width - 2) * Math.min(1, fraction)), BAR.height - 2);
  }
}
