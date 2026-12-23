import { CHARACTER_FRAME, type Facing } from '@veil/game-config';
import { KEY_LEVELS } from '@veil/shared';
import { Raster } from '../raster.js';
import { vec, type Shape, type Vec3 } from './sdf.js';

const { width: W, height: H, anchorX, anchorY } = CHARACTER_FRAME;

/** Inclinação da câmera: 3/4 de RPG, vendo frente e um pouco do topo. */
const PITCH = (24 * Math.PI) / 180;
const SIN = Math.sin(PITCH);
const COS = Math.cos(PITCH);

/** Luz principal: cima, esquerda, na direção de quem olha. */
const LIGHT = normalize(vec(-0.5, 0.45, 0.78));
const FAR = -40;
const NEAR = 40;

export interface DepthFrame {
  /** Profundidade por pixel (maior = mais perto); -Infinity onde não há superfície. */
  readonly depth: Float32Array;
  readonly shape: Int16Array;
}

interface Hit extends DepthFrame {
  readonly normals: (Vec3 | null)[];
  readonly points: (Vec3 | null)[];
}

export interface Basis {
  readonly fx: number;
  readonly fy: number;
}

/** Vetor "frente" do personagem no plano do chão; y cresce para o sul da tela. */
export function basisFor(facing: Facing): Basis {
  const angle = Math.PI / 2 - (facing * Math.PI) / 4;
  return { fx: Math.cos(angle), fy: Math.sin(angle) };
}

function toLocal(wx: number, wy: number, z: number, { fx, fy }: Basis): Vec3 {
  return vec(-wx * fy + wy * fx, wx * fx + wy * fy, z);
}

/** Projeta um ponto do personagem para o quadro, com sua profundidade. */
export function project(p: Vec3, { fx, fy }: Basis): { x: number; y: number; depth: number } {
  const wx = -p.x * fy + p.y * fx;
  const wy = p.x * fx + p.y * fy;
  return { x: anchorX + wx, y: anchorY + wy * SIN - p.z * COS, depth: wy * COS + p.z * SIN };
}

function march(shapes: readonly Shape[], basis: Basis): Hit {
  const depth = new Float32Array(W * H).fill(-Infinity);
  const shape = new Int16Array(W * H).fill(-1);
  const normals: (Vec3 | null)[] = new Array(W * H).fill(null);
  const points: (Vec3 | null)[] = new Array(W * H).fill(null);

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const sx = px + 0.5 - anchorX;
      const sy = py + 0.5 - anchorY;
      let d = NEAR;
      for (let step = 0; step < 40 && d > FAR; step++) {
        const point = toLocal(sx, sy * SIN + d * COS, -sy * COS + d * SIN, basis);
        let nearest = Infinity;
        let index = -1;
        for (let i = 0; i < shapes.length; i++) {
          const distance = shapes[i]!.distance(point);
          if (distance < nearest) {
            nearest = distance;
            index = i;
          }
        }
        if (nearest < 0.04) {
          const i = py * W + px;
          depth[i] = d;
          shape[i] = index;
          points[i] = point;
          normals[i] = worldNormal(shapes[index]!, point, basis);
          break;
        }
        d -= Math.max(nearest, 0.04);
      }
    }
  }
  return { depth, shape, normals, points };
}

function worldNormal(shape: Shape, p: Vec3, { fx, fy }: Basis): Vec3 {
  const e = 0.08;
  const x = shape.distance(vec(p.x + e, p.y, p.z)) - shape.distance(vec(p.x - e, p.y, p.z));
  const y = shape.distance(vec(p.x, p.y + e, p.z)) - shape.distance(vec(p.x, p.y - e, p.z));
  const z = shape.distance(vec(p.x, p.y, p.z + e)) - shape.distance(vec(p.x, p.y, p.z - e));
  return normalize(vec(-x * fy + y * fx, x * fx + y * fy, z));
}

function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z) || 1;
  return vec(v.x / length, v.y / length, v.z / length);
}

function toneFor(normal: Vec3): number {
  const light = normal.x * LIGHT.x + normal.y * LIGHT.y + normal.z * LIGHT.z;
  if (light < 0) return 0;
  if (light < 0.42) return 1;
  if (light < 0.82) return 2;
  if (light < 0.965) return 3;
  return 4;
}

export function depthOf(shapes: readonly Shape[], basis: Basis): DepthFrame {
  return march(shapes, basis);
}

/**
 * Renderiza uma camada. `below` é a geometria das camadas inferiores: onde ela está mais perto da
 * câmera, a camada é recortada. Assim a sobreposição em ordem fixa respeita a oclusão real.
 */
export function renderLayer(shapes: readonly Shape[], basis: Basis, below: DepthFrame | null): Raster {
  const hit = march(shapes, basis);
  const out = new Raster(W, H);
  const visible = (i: number): boolean => (hit.shape[i] ?? -1) >= 0 && (hit.depth[i] ?? 0) >= (below?.depth[i] ?? -Infinity) - 0.35;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const point = hit.points[i];
      const normal = hit.normals[i];
      if (!visible(i) || !point || !normal) continue;

      const paint = shapes[hit.shape[i] ?? 0]!.paint(point);
      let tone = toneFor(normal) + (paint.shift ?? 0);
      if (isOccluded(hit, x, y)) tone -= 1;
      tone = Math.min(4, Math.max(0, tone));

      if (paint.ramp === 'primary') {
        const key = KEY_LEVELS[tone] ?? 0;
        out.set(x, y, (key << 16) | key);
      } else {
        out.set(x, y, paint.ramp[tone] ?? 0);
      }
    }
  }
  return out;
}

/** Sombra de contato: há outra peça bem mais perto da câmera encostada neste pixel. */
function isOccluded(hit: Hit, x: number, y: number): boolean {
  const i = y * W + x;
  const own = hit.depth[i] ?? 0;
  const nearer = (nx: number, ny: number): boolean => {
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
    const j = ny * W + nx;
    return hit.shape[j] !== hit.shape[i] && (hit.depth[j] ?? -Infinity) > own + 1.4;
  };
  return nearer(x - 1, y) || nearer(x + 1, y) || nearer(x, y - 1);
}
