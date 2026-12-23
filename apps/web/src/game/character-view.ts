import { CHARACTER_FRAME, CHARACTER_SHEET_COLUMNS, EMOTE_DURATION_MS, FACINGS, type CharacterAnimation, type Emote, type Facing } from '@veil/game-config';
import type { RosterEntry } from '@veil/shared';
import type Phaser from 'phaser';
import { appearanceKey, composeCharacter } from '../characters/character-composer';
import { animationColumn, isFootfall } from '../characters/frames';
import { DEPTH } from './depths';
import { Overhead } from './overhead';
import { createLabelTexture } from './pixel-text';

export const SHADOW_TEXTURE = 'fx-character-shadow';
const { width: W, height: H, anchorX, anchorY } = CHARACTER_FRAME;
const LABEL_OFFSET = 41;
const MARK_OFFSET = 60;
const OVERHEAD_OFFSET = 53;

/** Papel público do jogador na rodada, mostrado sobre o nome. */
export type CharacterMark = 'leader' | 'team';
export const MARK_TEXTURES: Record<CharacterMark, string> = { leader: 'mark-leader', team: 'mark-team' };

/** Personagem em cena: sombra, corpo composto e nome. */
export class CharacterView {
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly body: Phaser.GameObjects.Sprite;
  private readonly label: Phaser.GameObjects.Image;
  private readonly mark: Phaser.GameObjects.Image;
  private readonly overhead: Overhead;
  private hasMark = false;
  private animation: CharacterAnimation = 'idle';
  private animationStartedAt = 0;
  private column = 0;
  private destroyed = false;
  private isLoaded = false;
  private isPresent = true;

  constructor(scene: Phaser.Scene, entry: RosterEntry, isSelf: boolean) {
    this.shadow = scene.add.image(0, 0, SHADOW_TEXTURE).setDepth(DEPTH.characterShadow);
    this.body = scene.add.sprite(0, 0, '__MISSING').setOrigin(anchorX / W, anchorY / H).setVisible(false);
    const labelKey = `label:${isSelf ? 'self' : 'other'}:${entry.name}`;
    createLabelTexture(scene, labelKey, entry.name, isSelf ? 0xa6ecc4 : 0xddd8c3);
    this.label = scene.add.image(0, 0, labelKey).setOrigin(0.5, 1).setDepth(DEPTH.labels);
    this.mark = scene.add.image(0, 0, MARK_TEXTURES.team).setDepth(DEPTH.labels).setVisible(false);
    this.overhead = new Overhead(scene);
    this.setConnected(entry.connected);
    void this.loadBody(scene, entry);
  }

  get position(): { readonly x: number; readonly y: number } {
    return this.body;
  }

  /** Some da cena quem está em outro mapa. */
  setPresent(present: boolean): void {
    if (present === this.isPresent) return;
    this.isPresent = present;
    this.shadow.setVisible(present);
    this.label.setVisible(present);
    this.body.setVisible(present && this.isLoaded);
    if (present) return;
    this.mark.setVisible(false);
    this.overhead.clear();
  }

  setConnected(connected: boolean): void {
    this.body.setAlpha(connected ? 1 : 0.4);
    this.label.setAlpha(connected ? 1 : 0.4);
  }

  setMark(mark: CharacterMark | null): void {
    this.hasMark = mark !== null;
    if (mark) this.mark.setTexture(MARK_TEXTURES[mark]);
  }

  say(text: string): void {
    this.overhead.say(text);
  }

  emote(emote: Emote): void {
    this.overhead.emote(emote, EMOTE_DURATION_MS);
  }

  /** Desenha o personagem. Devolve `true` no quadro em que um pé toca o chão. */
  update(x: number, y: number, facing: Facing, animation: CharacterAnimation, timeMs: number): boolean {
    if (animation !== this.animation) {
      this.animation = animation;
      this.animationStartedAt = timeMs;
    }
    const px = Math.round(x);
    const py = Math.round(y);
    this.shadow.setPosition(px, py - 1).setVisible(animation !== 'sit');
    this.body.setPosition(px, py).setDepth(y);
    this.label.setPosition(px, py - LABEL_OFFSET);
    this.overhead.update(px, py - OVERHEAD_OFFSET, y, timeMs);
    this.mark.setPosition(px, py - MARK_OFFSET).setVisible(this.hasMark && !this.overhead.isVisible);
    const column = animationColumn(animation, timeMs - this.animationStartedAt);
    if (this.body.visible) this.body.setFrame(facing * CHARACTER_SHEET_COLUMNS + column);
    const landed = column !== this.column && isFootfall(animation, column);
    this.column = column;
    return landed;
  }

  destroy(): void {
    this.destroyed = true;
    this.shadow.destroy();
    this.body.destroy();
    this.label.destroy();
    this.mark.destroy();
    this.overhead.clear();
  }

  private async loadBody(scene: Phaser.Scene, entry: RosterEntry): Promise<void> {
    const key = `character:${appearanceKey(entry.appearance)}`;
    const canvas = await composeCharacter(entry.appearance);
    if (this.destroyed) return;
    if (!scene.textures.exists(key)) {
      const texture = scene.textures.addCanvas(key, canvas);
      for (let row = 0; row < FACINGS.length; row++) {
        for (let column = 0; column < CHARACTER_SHEET_COLUMNS; column++) texture?.add(row * CHARACTER_SHEET_COLUMNS + column, 0, column * W, row * H, W, H);
      }
    }
    this.body.setTexture(key, 0).setOrigin(anchorX / W, anchorY / H).setVisible(this.isPresent);
    this.isLoaded = true;
  }
}
