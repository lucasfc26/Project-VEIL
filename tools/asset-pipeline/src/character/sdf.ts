import type { ColorRamp } from '@veil/game-config';

/** Espaço do personagem: x = direita dele, y = frente dele, z = para cima. Unidade: pixel. */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
export const add = (a: Vec3, x: number, y: number, z: number): Vec3 => vec(a.x + x, a.y + y, a.z + z);

/** `primary` vira cor-chave recolorível; uma rampa literal mantém a cor na spritesheet. */
export interface Paint {
  readonly ramp: 'primary' | ColorRamp;
  /** Desloca o tom resultante: negativo escurece, positivo clareia. */
  readonly shift?: number;
}

export interface Shape {
  readonly distance: (p: Vec3) => number;
  readonly paint: (p: Vec3) => Paint;
}

type Painter = Paint | ((p: Vec3) => Paint);
const painter = (paint: Painter): Shape['paint'] => (typeof paint === 'function' ? paint : () => paint);

export function ellipsoid(c: Vec3, r: Vec3, paint: Painter): Shape {
  return {
    distance: (p) => {
      const x = (p.x - c.x) / r.x;
      const y = (p.y - c.y) / r.y;
      const z = (p.z - c.z) / r.z;
      const k0 = Math.hypot(x, y, z);
      const k1 = Math.hypot(x / r.x, y / r.y, z / r.z);
      return k1 === 0 ? -Math.min(r.x, r.y, r.z) : (k0 * (k0 - 1)) / k1;
    },
    paint: painter(paint),
  };
}

/** Segmento com raio variável, para membros. */
export function capsule(a: Vec3, b: Vec3, ra: number, rb: number, paint: Painter): Shape {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const lengthSq = abx * abx + aby * aby + abz * abz || 1;
  return {
    distance: (p) => {
      const t = Math.min(1, Math.max(0, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / lengthSq));
      return Math.hypot(p.x - a.x - abx * t, p.y - a.y - aby * t, p.z - a.z - abz * t) - (ra + (rb - ra) * t);
    },
    paint: painter(paint),
  };
}

export function roundBox(c: Vec3, half: Vec3, round: number, paint: Painter): Shape {
  return {
    distance: (p) => {
      const x = Math.abs(p.x - c.x) - half.x + round;
      const y = Math.abs(p.y - c.y) - half.y + round;
      const z = Math.abs(p.z - c.z) - half.z + round;
      return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - round;
    },
    paint: painter(paint),
  };
}

/** Tronco que afina: a meia-largura varia linearmente entre a base e o topo. */
export function taperedBox(c: Vec3, half: Vec3, topScale: number, round: number, paint: Painter): Shape {
  return {
    distance: (p) => {
      const t = Math.min(1, Math.max(0, (p.z - (c.z - half.z)) / (2 * half.z)));
      const scale = 1 + (topScale - 1) * t;
      const x = Math.abs(p.x - c.x) - half.x * scale + round;
      const y = Math.abs(p.y - c.y) - half.y * scale + round;
      const z = Math.abs(p.z - c.z) - half.z + round;
      const d = Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - round;
      return d * 0.85;
    },
    paint: painter(paint),
  };
}

/** Remove de `shape` a região onde `region` é negativa. */
export function cut(shape: Shape, ...regions: readonly ((p: Vec3) => number)[]): Shape {
  return { distance: (p) => regions.reduce((distance, region) => Math.max(distance, -region(p)), shape.distance(p)), paint: shape.paint };
}

export function boxRegion(min: Vec3, max: Vec3): (p: Vec3) => number {
  return (p) => Math.max(min.x - p.x, p.x - max.x, min.y - p.y, p.y - max.y, min.z - p.z, p.z - max.z);
}
