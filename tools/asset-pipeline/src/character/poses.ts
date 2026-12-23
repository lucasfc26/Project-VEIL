import type { Activity } from '@veil/game-config';
import { vec, type Vec3 } from './sdf.js';

/** Pose parada, descrita só pelo que foge da postura em pé. Lados: esquerdo, depois direito. */
export interface Stance {
  /** Altura do quadril em relação a quem está em pé. */
  readonly bob?: number;
  readonly lean?: number;
  /** Inclinação da cabeça: x para o lado, y para a frente, z para baixo. */
  readonly head?: Vec3;
  readonly hands: readonly [Vec3, Vec3];
  readonly feet?: readonly [Vec3, Vec3];
  /** Objeto de mão, desenhado junto do corpo. */
  readonly item?: 'paper' | 'tool';
}

const mirrored = (x: number, y: number, z: number): [Vec3, Vec3] => [vec(-x, y, z), vec(x, y, z)];
const REST = vec(-7.1, 0.8, 12.5);
const at = <T>(list: readonly T[], frame: number): T => list[frame % list.length] as T;

/** Um quadro por chamada. Deslocamentos de corpo e cabeça são inteiros para o rosto não tremer. */
export const STANCES: Record<Activity, (frame: number) => Stance> = {
  sit: (frame) => ({ bob: -5, head: vec(0, 0, -at([0, 1], frame)), hands: mirrored(4.6, 4.6, 10.5), feet: mirrored(2.9, 6.6, 2.6) }),
  interact: (frame) => ({ lean: at([0, 1, 1, 0], frame), hands: [REST, vec(4.6, at([3, 6.4, 7.4, 6], frame), at([15, 18.5, 20, 18], frame))] }),
  computer: (frame) => ({
    lean: 1,
    head: vec(0, 0, -1),
    hands: [vec(-3.8, 6.8, at([17, 18.2, 17, 16.6], frame)), vec(3.8, 6.8, at([18, 16.8, 17.6, 18.2], frame))],
  }),
  read: (frame) => ({ head: vec(at([0, 0, 1, 1], frame) - 0.5, 1, -1), hands: mirrored(3.6, 6, at([17, 17, 17.6, 17.6], frame)), item: 'paper' }),
  repair: (frame) => ({
    bob: -4,
    lean: 3,
    head: vec(0, 0, -1),
    hands: [vec(-3.4, 7.4, 11), vec(3.6, at([6.4, 7.4, 8.4, 7.4], frame), at([16, 13.6, 11, 13.6], frame))],
    feet: [vec(-3.2, 4.4, 2.6), vec(3.2, -3.6, 2.8)],
    item: 'tool',
  }),
  celebrate: (frame) => {
    const jump = at([0, 2, 3, 1], frame);
    return { bob: jump, hands: mirrored(at([8.4, 9.2, 9.4, 8.8], frame), -0.6, at([28, 31.5, 32.5, 30], frame)), feet: mirrored(2.7, 0, 2.6 + jump) };
  },
  defeat: (frame) => ({ bob: -1, lean: 2, head: vec(at([-1, 0, 1, 0], frame), 1, -2), hands: mirrored(5.8, 3.2, 10.6) }),
  suspect: (frame) => ({ lean: -1, head: vec(at([0, 0, 1, 1], frame), 1, 0), hands: [vec(2.6, 4.6, 16.6), vec(2.4, 6, at([23, 23, 23.8, 23.8], frame))] }),
  salute: (frame) => ({ head: vec(0, 0, at([0, 0, 0, -1], frame)), hands: [REST, vec(5.4, 4.6, at([31, 33, 33, 33], frame))] }),
  hush: (frame) => ({ lean: 1, head: vec(at([0, 0, 1, 0], frame), 1, -1), hands: [REST, vec(1, 7.2, at([26, 26.6, 26.6, 26.6], frame))] }),
  dance: (frame) => {
    const side = at([-1, 0, 1, 0], frame);
    const hop = at([0, 1, 0, 1], frame);
    return {
      bob: hop,
      head: vec(side, 0, 0),
      hands: [vec(-8.6, 1.4, side < 0 ? 27 : side > 0 ? 15 : 21), vec(8.6, 1.4, side > 0 ? 27 : side < 0 ? 15 : 21)],
      feet: [vec(-3 + Math.min(0, side), side < 0 ? 1.6 : 0, 2.6 + (side < 0 ? 1.6 : 0)), vec(3 + Math.max(0, side), side > 0 ? 1.6 : 0, 2.6 + (side > 0 ? 1.6 : 0))],
    };
  },
  talk: (frame) => ({ head: vec(0, 0, -at([0, 1, 0, 0], frame)), hands: [vec(-6, 4.8, at([15, 18, 19.5, 17], frame)), vec(6, 5, at([19.5, 17, 15, 18], frame))] }),
};
