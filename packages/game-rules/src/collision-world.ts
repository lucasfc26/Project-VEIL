import { overlaps, type Rect } from './geometry.js';

const CELL = 64;

/** O que o movimento precisa saber sobre o que bloqueia o caminho. */
export interface Obstacles {
  isFree(box: Rect): boolean;
  /** Move a caixa em um eixo e devolve a nova coordenada, encostando no primeiro obstáculo. */
  sweepX(box: Rect, delta: number): number;
  sweepY(box: Rect, delta: number): number;
}

/** Sólidos estáticos de um mapa, indexados em grade para consulta barata a cada passo. */
export class CollisionWorld implements Obstacles {
  private readonly cells = new Map<number, Rect[]>();
  private readonly columns: number;

  constructor(
    readonly width: number,
    readonly height: number,
    solids: readonly Rect[],
  ) {
    this.columns = Math.ceil(width / CELL) + 1;
    for (const solid of solids) {
      this.forEachCell(solid, (key) => {
        const bucket = this.cells.get(key);
        if (bucket) bucket.push(solid);
        else this.cells.set(key, [solid]);
      });
    }
  }

  isFree(box: Rect): boolean {
    if (box.x < 0 || box.y < 0 || box.x + box.width > this.width || box.y + box.height > this.height) return false;
    return !this.collides(box);
  }

  sweepX(box: Rect, delta: number): number {
    if (delta === 0) return box.x;
    let x = clamp(box.x + delta, 0, this.width - box.width);
    const swept = { x: Math.min(box.x, x), y: box.y, width: box.width + Math.abs(x - box.x), height: box.height };
    this.forEachOverlap(swept, (solid) => {
      if (delta > 0) x = Math.min(x, Math.max(box.x, solid.x - box.width));
      else x = Math.max(x, Math.min(box.x, solid.x + solid.width));
    });
    return x;
  }

  sweepY(box: Rect, delta: number): number {
    if (delta === 0) return box.y;
    let y = clamp(box.y + delta, 0, this.height - box.height);
    const swept = { x: box.x, y: Math.min(box.y, y), width: box.width, height: box.height + Math.abs(y - box.y) };
    this.forEachOverlap(swept, (solid) => {
      if (delta > 0) y = Math.min(y, Math.max(box.y, solid.y - box.height));
      else y = Math.max(y, Math.min(box.y, solid.y + solid.height));
    });
    return y;
  }

  private collides(box: Rect): boolean {
    let hit = false;
    this.forEachOverlap(box, () => {
      hit = true;
    });
    return hit;
  }

  private forEachOverlap(area: Rect, visit: (solid: Rect) => void): void {
    this.forEachCell(area, (key) => {
      for (const solid of this.cells.get(key) ?? []) if (overlaps(area, solid)) visit(solid);
    });
  }

  private forEachCell(area: Rect, visit: (key: number) => void): void {
    const x1 = Math.floor((area.x + area.width) / CELL);
    const y1 = Math.floor((area.y + area.height) / CELL);
    for (let cy = Math.floor(area.y / CELL); cy <= y1; cy++) {
      for (let cx = Math.floor(area.x / CELL); cx <= x1; cx++) visit(cy * this.columns + cx);
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
