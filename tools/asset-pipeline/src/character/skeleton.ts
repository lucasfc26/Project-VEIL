import { CHARACTER_ANIMATIONS, type CharacterAnimation } from '@veil/game-config';
import { STANCES, type Stance } from './poses.js';
import { vec, type Vec3 } from './sdf.js';

export interface Skeleton {
  readonly pelvis: Vec3;
  readonly chest: Vec3;
  readonly head: Vec3;
  readonly shoulders: readonly [Vec3, Vec3];
  readonly elbows: readonly [Vec3, Vec3];
  readonly hands: readonly [Vec3, Vec3];
  readonly hips: readonly [Vec3, Vec3];
  readonly knees: readonly [Vec3, Vec3];
  readonly ankles: readonly [Vec3, Vec3];
  /** Balanço da barra de roupas longas, positivo para a frente. */
  readonly sway: number;
  readonly item: Stance['item'] | null;
}

const SIDES = [-1, 1] as const;
const LEG = { upper: 5.8, lower: 5.6 };

/** Pose de um quadro. Deslocamentos do corpo são inteiros para o rosto não tremer entre quadros. */
export function poseFor(motion: CharacterAnimation, frame: number): Skeleton {
  if (motion !== 'idle' && motion !== 'walk' && motion !== 'run') return standing(STANCES[motion](frame));
  const phase = (frame / CHARACTER_ANIMATIONS[motion].frames) * Math.PI * 2;
  if (motion === 'idle') {
    const breath = frame >= 2 ? -1 : 0;
    return build({ bob: breath, lean: 0, stride: 0, lift: 0, armSwing: 0, handZ: 12.5, handY: 0.8, phase: 0 });
  }
  if (motion === 'walk') {
    const bob = Math.cos(phase * 2) < 0 ? -1 : 0;
    return build({ bob, lean: 0, stride: 4.4, lift: 2.6, armSwing: 4, handZ: 13, handY: 0.6, phase });
  }
  const bob = Math.cos(phase * 2) < 0 ? -2 : 0;
  return build({ bob, lean: 2, stride: 6.8, lift: 5, armSwing: 5, handZ: 17, handY: 2.6, phase });
}

interface PoseParams {
  readonly bob: number;
  readonly lean: number;
  readonly stride: number;
  readonly lift: number;
  readonly armSwing: number;
  readonly handZ: number;
  readonly handY: number;
  readonly phase: number;
}

function build(p: PoseParams): Skeleton {
  const ankles = pair((side) => {
    const phase = p.phase + (side < 0 ? 0 : Math.PI);
    return vec(side * 2.7, p.stride * Math.sin(phase), 2.6 + p.lift * Math.max(0, Math.cos(phase)));
  });
  const hands = pair((side) => {
    const phase = p.phase + (side < 0 ? Math.PI : 0);
    return vec(side * 7.1, p.lean * 0.6 + p.handY + p.armSwing * Math.sin(phase), p.handZ + p.bob);
  });
  return assemble({ bob: p.bob, lean: p.lean, hands, ankles, sway: p.stride * 0.35 * Math.sin(p.phase) });
}

function standing({ bob = 0, lean = 0, head, hands, feet, item }: Stance): Skeleton {
  const ankles = feet ?? pair((side) => vec(side * 2.7, 0, 2.6));
  return assemble({ bob, lean, hands, ankles, sway: 0, ...(head ? { tilt: head } : {}), ...(item ? { item } : {}) });
}

interface Joints {
  readonly bob: number;
  readonly lean: number;
  readonly tilt?: Vec3;
  readonly hands: readonly [Vec3, Vec3];
  readonly ankles: readonly [Vec3, Vec3];
  readonly sway: number;
  readonly item?: Stance['item'];
}

/** Completa o corpo a partir das extremidades. */
function assemble({ bob, lean, tilt = vec(0, 0, 0), hands, ankles, sway, item }: Joints): Skeleton {
  const pelvis = vec(0, 0, 13 + bob);
  const chest = vec(0, lean * 0.6, 19 + bob);
  const head = vec(tilt.x, lean + tilt.y, 31 + bob + tilt.z);
  const hips = pair((side) => vec(side * 2.7, 0, 12.5 + bob));
  const knees = pair((_, i) => bend(hips[i], ankles[i], LEG.upper, LEG.lower, 1));
  const shoulders = pair((side) => vec(side * 5.9, chest.y, 23 + bob));
  // Com o braço erguido o cotovelo aponta para trás, longe do rosto.
  const elbows = pair((_, i) => bend(shoulders[i], hands[i], 5.6, 5.8, hands[i].z > shoulders[i].z ? 1 : -1));
  return { pelvis, chest, head, shoulders, elbows, hands, hips, knees, ankles, sway, item: item ?? null };
}

function pair(make: (side: -1 | 1, index: 0 | 1) => Vec3): [Vec3, Vec3] {
  return [make(SIDES[0], 0), make(SIDES[1], 1)];
}

/** Junta intermediária por cinemática inversa no plano frente/altura. */
function bend(from: Vec3, to: Vec3, upper: number, lower: number, direction: 1 | -1): Vec3 {
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const length = Math.min(Math.hypot(dy, dz), upper + lower - 0.01);
  const along = (upper * upper - lower * lower + length * length) / (2 * length);
  const offset = Math.sqrt(Math.max(0, upper * upper - along * along)) * direction;
  const uy = dy / length;
  const uz = dz / length;
  return vec((from.x + to.x) / 2, from.y + uy * along - uz * offset, from.z + uz * along + uy * offset);
}
