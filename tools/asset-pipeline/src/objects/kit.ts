import type { ColorRamp, EnvironmentEvent, MinigameKind, ObjectKindName } from '@veil/game-config';
import type { Rect } from '@veil/game-rules';
import { INK, RAMP } from '../palette.js';
import { Raster, seededRandom } from '../raster.js';

/** Torna o objeto interativo no mapa. Cada exemplar pode trocar estes valores no Tiled. */
export interface PropObject {
  readonly kind: ObjectKindName;
  readonly label: string;
  /** Lugares para sentar, ou a saída de uma passagem: `x,y,direção;…` relativos à imagem. */
  readonly seats?: string;
  readonly requires?: EnvironmentEvent;
  readonly triggers?: EnvironmentEvent | 'NONE';
  readonly task?: MinigameKind;
}

export interface PropSpec {
  readonly frames: readonly Raster[];
  readonly frameMs?: number;
  /** Desenhado no chão, abaixo dos personagens. */
  readonly flat?: boolean;
  /** Ajuste da linha de ordenação em relação à base da imagem. */
  readonly sortOffset?: number;
  /** Área sólida no chão, relativa ao canto superior esquerdo da imagem. */
  readonly collision?: readonly Rect[];
  readonly object?: PropObject;
  /** Quadro de cada estado. Os quadros entre eles são a transição, e a imagem deixa de ser uma animação contínua. */
  readonly states?: Readonly<Record<string, number>>;
}

/** Margem para contorno e sombra em volta de cada objeto. */
export const PAD = 3;

/**
 * Bloco em perspectiva 3/4: tampo com profundidade `d` e frente com altura `h`.
 * É a base de quase todo o mobiliário, o que mantém perspectiva e luz iguais entre objetos.
 */
export function block(c: Raster, x: number, y: number, w: number, d: number, h: number, ramp: ColorRamp, topRamp = ramp): void {
  c.rect(x, y, w, d, topRamp[3]).hline(x, y, w, topRamp[4]).vline(x, y, d, topRamp[4], 0.6).vline(x + w - 1, y, d, topRamp[2]);
  if (d > 6) c.rect(x + 2, y + d - 3, w - 4, 1, topRamp[2], 0.6);
  c.rect(x, y + d, w, h, ramp[2]).hline(x, y + d, w, ramp[4], 0.55);
  if (h > 5) c.rect(x, y + d + h - 3, w, 3, ramp[1]);
  c.vline(x, y + d, h, ramp[3], 0.6).vline(x + w - 1, y + d, h, ramp[1]);
}

/** Área que um bloco ocupa no chão: o tampo projetado para baixo pela altura. */
export function footprint(x: number, y: number, w: number, d: number, h: number): Rect {
  const depth = Math.max(8, d);
  return { x, y: y + d + h - depth, width: w, height: depth };
}

export type ScreenKind = 'text' | 'map' | 'wave' | 'radar' | 'off';

export function screen(c: Raster, x: number, y: number, w: number, h: number, kind: ScreenKind, frame = 0, ramp: ColorRamp = RAMP.green): void {
  c.rect(x, y, w, h, INK).rect(x + 1, y + 1, w - 2, h - 2, kind === 'off' ? RAMP.navy[1] : ramp[0]);
  if (kind === 'off') {
    c.line(x + 2, y + h - 3, x + Math.min(w, h) - 2, y + 2, RAMP.navy[3], 0.6);
    return;
  }
  const random = seededRandom(w * 31 + h * 7 + x);
  if (kind === 'text') {
    for (let row = y + 2; row < y + h - 2; row += 2) {
      const length = 2 + Math.floor(random() * (w - 6));
      const last = row >= y + h - 4;
      c.hline(x + 2, row, last ? Math.max(1, (length + frame * 2) % (w - 4)) : length, last ? ramp[4] : ramp[random() < 0.35 ? 3 : 2]);
    }
  } else if (kind === 'wave') {
    for (let px = 0; px < w - 4; px++) {
      c.set(x + 2 + px, Math.round(y + h / 2 + Math.sin(px * 0.7 + frame * 1.6) * (h / 2 - 3) * Math.sin(px * 0.22 + 1)), ramp[4]);
    }
    c.hline(x + 2, y + Math.floor(h / 2), w - 4, ramp[2], 0.5);
  } else if (kind === 'radar') {
    const cx = x + Math.floor(w / 2);
    const cy = y + Math.floor(h / 2);
    const r = Math.floor(Math.min(w, h) / 2) - 2;
    for (let a = 0; a < 40; a++) c.set(Math.round(cx + Math.cos(a * 0.157) * r), Math.round(cy + Math.sin(a * 0.157) * r), ramp[2]);
    c.line(cx, cy, Math.round(cx + Math.cos(frame * 1.57 + 0.5) * r), Math.round(cy + Math.sin(frame * 1.57 + 0.5) * r), ramp[4]);
    c.set(cx - 2, cy + 1, ramp[3]).set(cx + 3, cy - 2, ramp[3]);
  } else {
    for (let i = 0; i < (w * h) / 40; i++) {
      const bx = x + 2 + Math.floor(random() * (w - 9));
      const by = y + 2 + Math.floor(random() * (h - 6));
      c.rect(bx, by, 3 + Math.floor(random() * 5), 2 + Math.floor(random() * 2), ramp[1]).hline(bx, by, 3, ramp[2]);
    }
    c.vline(x + 2 + ((frame * 7) % (w - 4)), y + 1, h - 2, ramp[3], 0.35);
  }
  c.hline(x + 1, y + 1, w - 2, ramp[4], 0.18);
}

/** Contorna a silhueta e projeta uma sombra curta no chão, à direita e abaixo. */
export function finish(c: Raster, shadow: Rect | null): Raster {
  c.outline(INK);
  if (shadow) {
    for (let y = shadow.y + 1; y < shadow.y + shadow.height + 2; y++) {
      for (let x = shadow.x; x < shadow.x + shadow.width + 3; x++) if (c.alphaAt(x, y) === 0) c.set(x, y, 0x05080c, 0.42);
    }
  }
  return c;
}

/** Objeto formado a partir de um desenho por quadro, com sombra e colisão derivadas da base. */
export function prop(
  width: number,
  height: number,
  base: Rect | null,
  draw: (c: Raster, frame: number) => void,
  options: Omit<PropSpec, 'frames' | 'collision'> & { frameCount?: number; solid?: boolean; shadow?: boolean } = {},
): PropSpec {
  const { frameCount = 1, solid = true, shadow = true, ...rest } = options;
  const frames = Array.from({ length: frameCount }, (_, frame) => {
    const c = new Raster(width, height);
    draw(c, frame);
    return finish(c, shadow ? base : null);
  });
  return { ...rest, frames, ...(base && solid ? { collision: [base] } : {}) };
}
