import type { GameMap, MapObject, PrivatePlayerState } from '@veil/shared';
import type Phaser from 'phaser';
import { DEPTH } from './depths';
import { isOffered } from './interaction';

/** Tarefa pendente e ponto de decisão, em `assets/ui/objective-*.png`. */
export const OBJECTIVE_TEXTURES = { task: 'objective-task', decision: 'objective-decision' } as const;

/** Parte da tela livre de painéis, em pixels a partir de cada borda. */
const MARGIN = { x: 16, top: 84, bottom: 28 } as const;
/** Distância do personagem em que fica o sinal de um objetivo fora de vista. */
const RING = { x: 92, y: 70 } as const;
const LIFT = 6;
const BOB = { height: 2, periodMs: 900 } as const;

interface Point {
  readonly x: number;
  readonly y: number;
}
interface View extends Point {
  readonly width: number;
  readonly height: number;
}

/** Posição do sinal: sobre o objetivo, se ele está à vista; se não, em volta do personagem, na direção dele. */
export function signalPosition(target: Point, view: View, from: Point): Point {
  const isInView =
    target.x >= view.x + MARGIN.x && target.x <= view.x + view.width - MARGIN.x && target.y >= view.y + MARGIN.top && target.y <= view.y + view.height - MARGIN.bottom;
  const [dx, dy] = [target.x - from.x, target.y - from.y];
  const distance = Math.hypot(dx / RING.x, dy / RING.y);
  if (isInView || distance <= 1) return target;
  return { x: from.x + dx / distance, y: from.y + dy / distance };
}

/** Sinais do que este jogador ainda tem a fazer na operação. */
export class Objectives {
  private readonly signals = new Map<string, Phaser.GameObjects.Image>();
  private shown: PrivatePlayerState | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GameMap,
  ) {}

  /** `from` é a posição do próprio personagem. */
  update(self: PrivatePlayerState | null, isBusy: boolean, from: Point): void {
    if (self !== this.shown) this.rebuild(self);
    const { scrollX, scrollY, width, height } = this.scene.cameras.main;
    const bob = Math.sin((this.scene.time.now / BOB.periodMs) * Math.PI * 2) > 0 ? BOB.height : 0;
    for (const [id, signal] of this.signals) {
      const target = this.targetOf(id);
      const { x, y } = signalPosition(target, { x: scrollX, y: scrollY, width, height }, from);
      const isHere = x === target.x && y === target.y;
      signal.setVisible(!isBusy).setAlpha(isHere ? 1 : 0.75);
      signal.setPosition(Math.round(x), Math.round(y) - (isHere ? bob : 0));
    }
  }

  private rebuild(self: PrivatePlayerState | null): void {
    this.shown = self;
    for (const signal of this.signals.values()) signal.destroy();
    this.signals.clear();
    for (const object of this.map.objects) {
      if ((object.task === null && object.kind !== 'DecisionPoint') || !isOffered(object, self)) continue;
      const texture = object.kind === 'DecisionPoint' ? OBJECTIVE_TEXTURES.decision : OBJECTIVE_TEXTURES.task;
      this.signals.set(object.id, this.scene.add.image(0, 0, texture).setOrigin(0.5, 1).setDepth(DEPTH.labels - 1));
    }
  }

  private targetOf(id: string): Point {
    const { prop, area }: MapObject = this.map.objects.find((object) => object.id === id)!;
    const { x, y, width } = (prop === null ? undefined : this.map.props[prop]) ?? area;
    return { x: x + width / 2, y: y - LIFT };
  }
}
