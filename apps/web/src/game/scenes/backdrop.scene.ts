import { ROOM } from '@veil/game-config';
import Phaser from 'phaser';
import { readMap, WorldView } from '../world-view';

/** Fundo do menu: a própria base, com a câmera passeando devagar pelas salas. */
export class BackdropScene extends Phaser.Scene {
  private view: WorldView | null = null;

  constructor() {
    super('backdrop');
  }

  create(): void {
    this.view = new WorldView(this, readMap(this, ROOM.defaultMapId));
  }

  override update(time: number): void {
    if (!this.view) return;
    const { width } = this.view.map;
    const sway = Math.sin(time / 26_000);
    this.view.lookAt(width / 2 + sway * width * 0.22, 250 + Math.sin(time / 17_000) * 24);
    this.view.update(time);
  }
}
