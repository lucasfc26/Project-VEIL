import { RAMP } from '../palette.js';
import { add, boxRegion, capsule, cut, ellipsoid, roundBox, vec, type Paint, type Shape, type Vec3 } from './sdf.js';
import type { Skeleton } from './skeleton.js';

const PRIMARY: Paint = { ramp: 'primary' };

/** Abre o rosto em um volume de cabelo: remove a frente abaixo da linha da franja. */
function faceOpening(head: Vec3, fringe: number, halfWidth: number): (p: Vec3) => number {
  const front = boxRegion(add(head, -halfWidth, 0.6, -20), add(head, halfWidth, 20, fringe));
  const profile = boxRegion(add(head, -20, 1.9, -20), add(head, 20, 20, fringe));
  return (p) => Math.min(front(p), profile(p));
}

/** Mechas: listras verticais de tom, estáveis entre quadros porque seguem a cabeça. */
function strands(head: Vec3): (p: Vec3) => Paint {
  return (p) => {
    const angle = Math.atan2(p.x - head.x, p.y - head.y) * 4.2 + (p.z - head.z) * 0.25;
    return { ramp: 'primary', shift: Math.sin(angle * 2) > 0.75 ? -1 : 0 };
  };
}

export function hairShort(s: Skeleton): Shape[] {
  const h = s.head;
  return [
    cut(cut(ellipsoid(add(h, 0, -0.5, 0.9), vec(6.5, 6.4, 6.5), strands(h)), faceOpening(h, 3.3, 5.2)), boxRegion(add(h, -9, -9, -20), add(h, 9, 9, -2.6))),
    capsule(add(h, -3.6, 3.8, 4.4), add(h, 2.4, 4.4, 4), 1.6, 1.1, strands(h)),
  ];
}

export function hairLong(s: Skeleton): Shape[] {
  const h = s.head;
  return [
    cut(ellipsoid(add(h, 0, -0.4, 0.8), vec(6.7, 6.5, 6.6), strands(h)), faceOpening(h, 3.3, 5)),
    cut(roundBox(add(h, 0, -2.6, -4.6), vec(6.4, 3.6, 6), 2.6, strands(h)), boxRegion(add(h, -4.4, 0, -20), add(h, 4.4, 20, 20))),
    capsule(add(h, 0.8, 4.2, 4.6), add(h, -4.6, 3, 2), 1.4, 1, strands(h)),
  ];
}

export function hairMohawk(s: Skeleton): Shape[] {
  const h = s.head;
  return [
    cut(
      cut(ellipsoid(add(h, 0, -0.4, 0.3), vec(5.95, 5.9, 6.1), { ramp: 'primary', shift: -1 }), faceOpening(h, 3, 4.9)),
      boxRegion(add(h, -9, -9, -20), add(h, 9, 9, -1)),
    ),
    ...[-4.6, -2.2, 0.4, 3].map((y, i) => ellipsoid(add(h, 0, y, 5.6 - Math.abs(y - 0.4) * 0.55), vec(1.7, 2, 3.4 - (i === 0 ? 0.6 : 0)), PRIMARY)),
  ];
}

export function hairBun(s: Skeleton): Shape[] {
  const h = s.head;
  return [
    cut(cut(ellipsoid(add(h, 0, -0.3, 0.7), vec(6.3, 6.2, 6.3), strands(h)), faceOpening(h, 3.4, 5)), boxRegion(add(h, -9, -9, -20), add(h, 9, 9, -2.8))),
    ellipsoid(add(h, 0, -4, 6.4), vec(3, 3, 2.8), strands(h)),
    capsule(add(h, -1.2, 4.3, 4.4), add(h, 4.6, 2.6, 3), 1.2, 1, strands(h)),
  ];
}

export function hairCurly(s: Skeleton): Shape[] {
  const h = s.head;
  const curls: [number, number, number, number][] = [
    [0, 3.6, 5, 2.7], [-3.6, 2.8, 4.2, 2.6], [3.6, 2.8, 4.2, 2.6], [-5.4, -0.6, 2, 2.7], [5.4, -0.6, 2, 2.7],
    [-5, -2, -1.6, 2.6], [5, -2, -1.6, 2.6], [0, 0, 6.6, 3.2], [-3.2, -2.6, 5, 3], [3.2, -2.6, 5, 3],
    [0, -5, 2.2, 3.2], [-3, -4.8, -1.2, 2.9], [3, -4.8, -1.2, 2.9],
  ];
  return curls.map(([x, y, z, r], i) => ellipsoid(add(h, x, y, z), vec(r, r, r), { ramp: 'primary', shift: i % 3 === 1 ? -1 : 0 }));
}

export function beanie(s: Skeleton): Shape[] {
  const h = s.head;
  const below = (z: number) => boxRegion(add(h, -12, -12, -20), add(h, 12, 12, z));
  return [
    cut(ellipsoid(add(h, 0, -0.5, 1.4), vec(7, 6.9, 7), (p) => ({ ramp: RAMP.amber, shift: Math.sin(p.x * 2.6) > 0.7 ? -2 : -1 })), below(3.4)),
    cut(cut(ellipsoid(add(h, 0, -0.3, 1), vec(7.3, 7.2, 7.4), { ramp: RAMP.amber, shift: -1 }), below(1.6)), boxRegion(add(h, -12, -12, 4), add(h, 12, 12, 20))),
  ];
}

export function cap(s: Skeleton): Shape[] {
  const h = s.head;
  const dome: Paint = { ramp: RAMP.navy, shift: 1 };
  return [
    cut(ellipsoid(add(h, 0, -0.4, 1.3), vec(6.9, 6.8, 6.4), (p) => (p.y > 3 && Math.abs(p.x) < 1.2 && p.z > h.z + 3.8 && p.z < h.z + 6 ? { ramp: RAMP.paper } : dome)), boxRegion(add(h, -12, -12, -20), add(h, 12, 12, 2.4))),
    ellipsoid(add(h, 0, 6.2, 2.4), vec(5, 4, 1), { ramp: RAMP.navy }),
  ];
}

export function goggles(s: Skeleton): Shape[] {
  const h = s.head;
  const strap = cut(
    cut(ellipsoid(add(h, 0, -0.3, 0.8), vec(7, 7, 6.9), { ramp: RAMP.rubber, shift: 1 }), boxRegion(add(h, -12, -12, -20), add(h, 12, 12, 2.4))),
    boxRegion(add(h, -12, -12, 4.2), add(h, 12, 12, 20)),
  );
  return [
    strap,
    ...[-2.6, 2.6].map((x) =>
      ellipsoid(add(h, x, 5.6, 3.5), vec(2.6, 1.8, 2.1), (p) =>
        Math.hypot(p.x - h.x - x, (p.z - h.z - 3.5) * 1.15) < 1.7 ? { ramp: RAMP.sky, shift: 1 } : { ramp: RAMP.steel },
      ),
    ),
  ];
}

export function headset(s: Skeleton): Shape[] {
  const h = s.head;
  const band = cut(
    cut(ellipsoid(add(h, 0, -0.3, 0.6), vec(7.2, 7.4, 7.4), { ramp: RAMP.rubber, shift: 1 }), boxRegion(add(h, -12, 0.9, -20), add(h, 12, 20, 20))),
    boxRegion(add(h, -12, -20, -20), add(h, 12, -1.4, 20)),
  );
  return [
    cut(band, boxRegion(add(h, -12, -12, -20), add(h, 12, 12, 0))),
    ...[-6.4, 6.4].map((x) =>
      ellipsoid(add(h, x, -0.2, -0.6), vec(1.8, 2.5, 2.8), (p) => (Math.abs(p.x - h.x) > 7.4 ? { ramp: RAMP.green, shift: 1 } : { ramp: RAMP.steel })),
    ),
    capsule(add(h, -6.6, 1, -2), add(h, -3.4, 5.6, -4), 0.7, 0.7, { ramp: RAMP.rubber, shift: 2 }),
  ];
}

function straps(s: Skeleton): Shape[] {
  return [-3.4, 3.4].map((x) => capsule(add(s.chest, x, 3.6, 4.4), add(s.chest, x * 1.06, 3.5, -1.6), 0.9, 0.9, { ramp: RAMP.wood }));
}

export function rucksack(s: Skeleton): Shape[] {
  const c = add(s.chest, 0, -5.6, -0.6);
  return [
    roundBox(c, vec(4.6, 2.6, 5.4), 1.8, (p) => {
      if (p.z > c.z + 2.4) return { ramp: RAMP.cloth, shift: 1 };
      if (Math.abs(Math.abs(p.x) - 2.2) < 0.55 && p.y < c.y) return { ramp: RAMP.wood, shift: 1 };
      return { ramp: RAMP.cloth };
    }),
    roundBox(add(c, 0, -2.4, -2.2), vec(3, 1.2, 2), 0.9, { ramp: RAMP.cloth, shift: -1 }),
    capsule(add(c, -4, -0.2, 6), add(c, 4, -0.2, 6), 1.6, 1.6, { ramp: RAMP.wood, shift: 1 }),
    ...straps(s),
  ];
}

export function radioPack(s: Skeleton): Shape[] {
  const c = add(s.chest, 0, -5.4, 0);
  return [
    roundBox(c, vec(4.4, 2.3, 5.2), 0.8, (p) => {
      if (p.y < c.y - 1.4 && p.z > c.z + 2 && p.z < c.z + 3.4 && p.x > 1.4 && p.x < 3.2) return { ramp: RAMP.green, shift: 2 };
      if (p.y < c.y - 1.4 && p.z < c.z + 0.6 && Math.round(p.z) % 2 === 0 && Math.abs(p.x) < 3) return { ramp: RAMP.steel, shift: -1 };
      return { ramp: RAMP.steel };
    }),
    capsule(add(c, -3.4, 0, 5), add(c, -3.6, -0.4, 14.5), 0.65, 0.6, { ramp: RAMP.steel, shift: 1 }),
    ellipsoid(add(c, -3.6, -0.4, 15), vec(1, 1, 1), { ramp: RAMP.green, shift: 2 }),
    ...straps(s),
  ];
}
