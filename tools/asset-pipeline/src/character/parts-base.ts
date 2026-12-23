import { RAMP } from '../palette.js';
import { add, boxRegion, capsule, cut, ellipsoid, roundBox, taperedBox, vec, type Paint, type Shape, type Vec3 } from './sdf.js';
import type { Skeleton } from './skeleton.js';

const PRIMARY: Paint = { ramp: 'primary' };
const both = (make: (i: 0 | 1) => Shape[]): Shape[] => [...make(0), ...make(1)];

export function body(s: Skeleton): Shape[] {
  return [
    ellipsoid(s.head, vec(5.7, 5.5, 6), PRIMARY),
    ellipsoid(add(s.head, 0, 1.2, -2.6), vec(4.3, 4, 3.6), PRIMARY),
    capsule(add(s.chest, 0, 0, 3), add(s.head, 0, -0.5, -3), 2.1, 2.1, { ramp: 'primary', shift: -1 }),
    ...both((i) => [
      ellipsoid(add(s.head, (i ? 1 : -1) * 5.6, -0.3, -0.8), vec(1.1, 1.3, 1.7), PRIMARY),
      ellipsoid(s.hands[i], vec(1.8, 1.9, 1.9), PRIMARY),
      capsule(s.elbows[i], s.hands[i], 1.4, 1.3, PRIMARY),
    ]),
    ...heldItem(s),
  ];
}

/** Faz parte do corpo para que as roupas sejam recortadas contra ele em qualquer direção. */
function heldItem({ item, hands: [left, right] }: Skeleton): Shape[] {
  if (item === 'paper') {
    const center = vec((left.x + right.x) / 2, left.y + 0.8, left.z + 1.4);
    return [roundBox(center, vec(4, 0.6, 3.4), 0.3, (p) => ({ ramp: RAMP.paper, shift: Math.round(p.z * 1.2) % 3 === 0 && Math.abs(p.x) < 2.8 ? -2 : 0 }))];
  }
  if (item === 'tool') return [capsule(add(right, 0, 0.6, 0.6), add(right, 0, 3.4, 3.2), 0.9, 1.3, { ramp: RAMP.steel, shift: 1 })];
  return [];
}

/** Posições dos olhos no espaço do personagem; são carimbados em pixels inteiros no render. */
export function eyes(s: Skeleton): readonly Vec3[] {
  return [add(s.head, -2.3, 5.2, -0.9), add(s.head, 2.3, 5.2, -0.9)];
}

export function boots(s: Skeleton): Shape[] {
  return both((i) => {
    const ankle = s.ankles[i];
    const sole: Paint = { ramp: RAMP.rubber, shift: -1 };
    return [
      roundBox(add(ankle, 0, 1, -1), vec(2.2, 3.5, 1.7), 1.4, (p) => (p.z < ankle.z - 1.9 ? sole : PRIMARY)),
      capsule(ankle, add(ankle, 0, 0, 2.4), 2.1, 2.3, (p) => (p.z > ankle.z + 2.6 ? { ramp: 'primary', shift: 1 } : PRIMARY)),
    ];
  });
}

export function cargoPants(s: Skeleton): Shape[] {
  const belt: Paint = { ramp: RAMP.rubber };
  const buckle: Paint = { ramp: RAMP.amber, shift: 1 };
  return [
    roundBox(add(s.pelvis, 0, 0, 0.4), vec(5, 3.2, 2.6), 1.8, (p) => {
      if (p.z < s.pelvis.z + 0.9) return PRIMARY;
      return Math.abs(p.x) < 1 && p.y > 0 ? buckle : belt;
    }),
    ...both((i) => [
      capsule(s.hips[i], s.knees[i], 2.6, 2.4, PRIMARY),
      capsule(s.knees[i], add(s.ankles[i], 0, 0, 1.6), 2.4, 2.1, PRIMARY),
      roundBox(add(s.knees[i], (i ? 1 : -1) * 2, 0, 1.6), vec(0.9, 1.6, 1.6), 0.5, { ramp: 'primary', shift: -1 }),
    ]),
  ];
}

function sleeves(s: Skeleton, upper: Paint, lower: Paint, bulk = 0): Shape[] {
  return both((i) => [
    capsule(s.shoulders[i], s.elbows[i], 2.5 + bulk, 2.1 + bulk, upper),
    capsule(s.elbows[i], add(s.hands[i], 0, -0.2, 1.3), 2.1 + bulk, 1.8 + bulk, lower),
  ]);
}

function torso(s: Skeleton, paint: (p: Vec3) => Paint, bulk = 0): Shape {
  return taperedBox(add(s.chest, 0, 0, 0.2), vec(5 + bulk, 3.2 + bulk, 6), 1.12, 2.2, paint);
}

const front = (p: Vec3, s: Skeleton): boolean => p.y > s.chest.y + 1.4;

export function jacket(s: Skeleton): Shape[] {
  return [
    torso(s, (p) => {
      const z = p.z - s.chest.z;
      const x = Math.abs(p.x);
      if (front(p, s) && z > 2.2 && x < (z - 1.4) * 0.6) return { ramp: RAMP.paper, shift: -1 };
      if (front(p, s) && x < 0.55) return { ramp: 'primary', shift: -2 };
      if (z < -4.2) return { ramp: 'primary', shift: -1 };
      if (front(p, s) && z < -0.6 && z > -1.6 && x > 1.8 && x < 4.2) return { ramp: 'primary', shift: -1 };
      return PRIMARY;
    }),
    ...sleeves(s, PRIMARY, PRIMARY),
    ...both((i) => [capsule(add(s.chest, (i ? 1 : -1) * 1.6, 1.8, 4.6), add(s.chest, (i ? 1 : -1) * 2.8, -1.8, 5.8), 1, 1.1, { ramp: 'primary', shift: 1 })]),
  ];
}

export function hoodie(s: Skeleton): Shape[] {
  return [
    torso(
      s,
      (p) => {
        const z = p.z - s.chest.z;
        const x = Math.abs(p.x);
        if (front(p, s) && z < -0.8 && z > -4.2 && x < 3.4 - (z + 4) * 0.2) return { ramp: 'primary', shift: -1 };
        if (front(p, s) && x > 0.9 && x < 1.9 && z > 1.6) return { ramp: RAMP.paper, shift: 0 };
        return PRIMARY;
      },
      0.3,
    ),
    ...sleeves(s, PRIMARY, PRIMARY, 0.2),
    ellipsoid(add(s.chest, 0, -2.4, 5.6), vec(4.6, 2.9, 2.7), { ramp: 'primary', shift: 0 }),
    capsule(add(s.chest, -3, 1, 5.4), add(s.chest, 3, 1, 5.4), 1.5, 1.5, { ramp: 'primary', shift: 0 }),
  ];
}

export function coat(s: Skeleton): Shape[] {
  const hem = add(s.pelvis, 0, s.sway * 0.4, -3.2);
  const skirt = taperedBox(hem, vec(5.9, 4.1, 4.6), 0.82, 1.6, (p) => {
    if (p.y > 0 && Math.abs(p.x) < 0.6) return { ramp: 'primary', shift: -2 };
    return p.z < hem.z - 3.2 ? { ramp: 'primary', shift: -1 } : PRIMARY;
  });
  return [
    torso(s, (p) => {
      const z = p.z - s.chest.z;
      if (z < -4 && z > -5.4) return p.y > 0 && Math.abs(p.x) < 1.1 ? { ramp: RAMP.amber, shift: 1 } : { ramp: RAMP.rubber, shift: 1 };
      if (front(p, s) && Math.abs(p.x + 1.4) < 0.5) return { ramp: 'primary', shift: -2 };
      if (front(p, s) && Math.abs(p.x - 1.2) < 0.55 && (Math.round(z) + 9) % 3 === 0) return { ramp: RAMP.amber, shift: 0 };
      return PRIMARY;
    }),
    cut(skirt, boxRegion(vec(-0.5, 2, -20), vec(0.5, 20, hem.z + 2))),
    ...sleeves(s, PRIMARY, PRIMARY, 0.1),
    ...both((i) => [capsule(add(s.chest, (i ? 1 : -1) * 2.2, 2, 4.4), add(s.chest, (i ? 1 : -1) * 3.4, -1.8, 6.4), 1.3, 1.6, { ramp: 'primary', shift: 1 })]),
  ];
}

export function vest(s: Skeleton): Shape[] {
  const shirt: Paint = { ramp: RAMP.steel };
  return [
    torso(
      s,
      (p) => {
        const z = p.z - s.chest.z;
        if (Math.abs(p.x) > 4.7) return { ramp: RAMP.rubber };
        if (front(p, s) && Math.abs(p.x) < 0.5) return { ramp: 'primary', shift: -2 };
        return z < -4.4 ? { ramp: 'primary', shift: -1 } : PRIMARY;
      },
      0.55,
    ),
    ...both((i) => {
      const side = i ? 1 : -1;
      return [
        roundBox(add(s.chest, side * 2.6, 3.8, -2), vec(1.6, 1, 1.5), 0.5, (p) => ({ ramp: 'primary', shift: p.z > s.chest.z - 1.4 ? 1 : 0 })),
        roundBox(add(s.chest, side * 2.7, 3.6, 2.4), vec(1.3, 0.8, 1.1), 0.4, { ramp: 'primary', shift: 0 }),
      ];
    }),
    ...sleeves(s, shirt, shirt),
  ];
}

export function poncho(s: Skeleton): Shape[] {
  const center = add(s.chest, 0, s.sway * 0.2, -1.6);
  return [
    taperedBox(center, vec(8.4, 5.4, 7), 0.68, 3, (p) => {
      const z = Math.round(p.z - center.z);
      if (z === -4 || z === -2) return { ramp: RAMP.paper, shift: -1 };
      return z < -5 ? { ramp: 'primary', shift: -1 } : PRIMARY;
    }),
    ellipsoid(add(s.chest, 0, 0.2, 5.6), vec(4.6, 4, 1.9), { ramp: 'primary', shift: 1 }),
    ...both((i) => [capsule(s.elbows[i], add(s.hands[i], 0, -0.2, 1.3), 2, 1.7, { ramp: RAMP.steel })]),
  ];
}

export function overalls(s: Skeleton): Shape[] {
  const shirt: Paint = { ramp: RAMP.paper, shift: -1 };
  return [
    torso(s, (p) => {
      const z = p.z - s.chest.z;
      const x = Math.abs(p.x);
      if (z > 1.6 && x > 1.9 && x < 3.4) return { ramp: 'primary', shift: front(p, s) && z < 2.8 ? 2 : 0 };
      if (z > 1.6 || x > 4.3) return shirt;
      if (front(p, s) && x < 1.8 && z > -2.4 && z < 0) return { ramp: 'primary', shift: -1 };
      return PRIMARY;
    }),
    ...sleeves(s, shirt, shirt),
  ];
}
