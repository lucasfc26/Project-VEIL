import { CollisionWorld, type Obstacles } from './collision-world.js';
import type { Rect } from './geometry.js';

/** Mapa estático, compartilhado entre salas, somado aos bloqueios móveis de uma delas (portas fechadas). */
export class GatedWorld implements Obstacles {
  private gates: CollisionWorld;

  constructor(private readonly base: CollisionWorld) {
    this.gates = new CollisionWorld(base.width, base.height, []);
  }

  setGates(gates: readonly Rect[]): void {
    this.gates = new CollisionWorld(this.base.width, this.base.height, gates);
  }

  isFree(box: Rect): boolean {
    return this.base.isFree(box) && this.gates.isFree(box);
  }

  sweepX(box: Rect, delta: number): number {
    return nearest(delta, this.base.sweepX(box, delta), this.gates.sweepX(box, delta));
  }

  sweepY(box: Rect, delta: number): number {
    return nearest(delta, this.base.sweepY(box, delta), this.gates.sweepY(box, delta));
  }
}

/** O mais curto de dois deslocamentos na mesma direção. */
const nearest = (delta: number, a: number, b: number): number => (delta > 0 ? Math.min(a, b) : Math.max(a, b));
