import { RAMP } from '../palette.js';
import { hairShort } from './parts-extra.js';
import { add, boxRegion, capsule, cut, ellipsoid, roundBox, vec, type Paint, type Shape } from './sdf.js';
import type { Skeleton } from './skeleton.js';

/** Itens conquistados jogando. Seguem o mesmo cuidado dos livres: nenhum lembra o Diretório nem a Resistência. */

const PRIMARY: Paint = { ramp: 'primary' };

export function hairPonytail(s: Skeleton): Shape[] {
  const h = s.head;
  return [
    ...hairShort(s),
    capsule(add(h, 0, -6, 3.4), add(h, 0, -7.4, 0), 1.9, 2.3, PRIMARY),
    capsule(add(h, 0, -7.4, 0), add(h, 0, -6.6 - s.sway * 0.4, -7), 2.3, 1.2, { ramp: 'primary', shift: -1 }),
    ellipsoid(add(h, 0, -5.8, 3.6), vec(1.6, 1.2, 1.6), { ramp: RAMP.amber }),
  ];
}

export function beret(s: Skeleton): Shape[] {
  const h = s.head;
  return [
    cut(ellipsoid(add(h, 0, -0.4, 1.2), vec(6.7, 6.6, 6), { ramp: RAMP.amber, shift: -2 }), boxRegion(add(h, -12, -12, -20), add(h, 12, 12, 3.2)), boxRegion(add(h, -12, -12, 4.6), add(h, 12, 12, 20))),
    ellipsoid(add(h, -2, -1, 5.2), vec(7, 6.6, 1.9), { ramp: RAMP.amber, shift: -1 }),
    ellipsoid(add(h, -1.4, -0.8, 7.2), vec(0.8, 0.8, 1), { ramp: RAMP.amber, shift: -1 }),
  ];
}

export function fedora(s: Skeleton): Shape[] {
  const h = s.head;
  const felt = (shift: number): Paint => ({ ramp: RAMP.paleWood, shift });
  return [
    ellipsoid(add(h, 0, 1, 3.2), vec(8.6, 8.4, 0.9), felt(-1)),
    // Vinco no topo e duas pinças na frente, que o distinguem de um capacete.
    cut(
      roundBox(add(h, 0, -0.4, 5.6), vec(5.2, 5.2, 3.2), 1.8, (p) => (p.z < h.z + 5.2 ? { ramp: RAMP.rubber, shift: 1 } : felt(p.z > h.z + 7.8 ? 1 : 0))),
      boxRegion(add(h, -0.9, -4, 7.8), add(h, 0.9, 3.4, 20)),
      boxRegion(add(h, 2.9, 3, 6.6), add(h, 12, 12, 20)),
      boxRegion(add(h, -12, 3, 6.6), add(h, -2.9, 12, 20)),
    ),
  ];
}

/** Metade de baixo do rosto. */
export function bandana(s: Skeleton): Shape[] {
  const h = s.head;
  const cloth = (x: number, z: number): Paint => ({ ramp: RAMP.paper, shift: (Math.round(x * 0.7) + Math.round(z * 0.7)) % 3 === 0 ? -2 : 0 });
  return [
    cut(ellipsoid(add(h, 0, 0.5, -2.4), vec(5.9, 5.9, 4.9), (p) => cloth(p.x - h.x, p.z - h.z)), boxRegion(add(h, -12, -12, -2.1), add(h, 12, 12, 20))),
    capsule(add(h, -0.8, -5.4, -3), add(h, -2, -6.6, -6.4), 1.1, 0.8, { ramp: RAMP.paper, shift: -1 }),
  ];
}

export function respirator(s: Skeleton): Shape[] {
  const h = s.head;
  const strap = cut(
    ellipsoid(add(h, 0, 0, -1.6), vec(6.1, 6, 6.1), { ramp: RAMP.rubber, shift: 1 }),
    boxRegion(add(h, -12, -12, -2.2), add(h, 12, 12, 20)),
    boxRegion(add(h, -12, -12, -20), add(h, 12, 12, -4)),
  );
  return [
    strap,
    ellipsoid(add(h, 0, 4.8, -3.9), vec(3.2, 2.4, 2.5), { ramp: RAMP.rubber, shift: 1 }),
    ellipsoid(add(h, 0, 6.6, -4), vec(1.2, 1, 1.2), { ramp: RAMP.steel }),
    ...[-3.4, 3.4].map((x) => ellipsoid(add(h, x, 5, -4.6), vec(1.9, 2, 1.9), (p) => (p.y > h.y + 5.9 ? { ramp: RAMP.amber } : { ramp: RAMP.steel, shift: 1 }))),
  ];
}

/** Faixa luminosa na altura dos olhos. */
export function visor(s: Skeleton): Shape[] {
  const h = s.head;
  const band = (paint: Paint | ((p: { x: number; z: number }) => Paint), front: boolean): Shape =>
    cut(
      ellipsoid(add(h, 0, 0, -0.4), vec(6.6, 6.5, 6.9), paint),
      boxRegion(add(h, -12, -12, 1.4), add(h, 12, 12, 20)),
      boxRegion(add(h, -12, -12, -20), add(h, 12, 12, -2.4)),
      front ? boxRegion(add(h, -12, -20, -20), add(h, 12, 1.4, 20)) : boxRegion(add(h, -12, 1.4, -20), add(h, 12, 20, 20)),
    );
  return [
    band({ ramp: RAMP.steel, shift: -1 }, false),
    band((p) => ({ ramp: RAMP.sky, shift: p.z > h.z + 0.4 ? -1 : Math.abs(p.x - h.x + 2) < 1 ? 2 : 0 }), true),
  ];
}

export function satchel(s: Skeleton): Shape[] {
  const bag = add(s.pelvis, 6.2, -1.2, 0.2);
  const strap: Paint = { ramp: RAMP.wood, shift: -1 };
  return [
    roundBox(bag, vec(2, 3.4, 3.2), 1, (p) => (p.z > bag.z + 0.4 ? { ramp: RAMP.paleWood, shift: Math.abs(p.y - bag.y) < 0.7 && p.z < bag.z + 1.4 ? 2 : -1 } : { ramp: RAMP.wood, shift: 1 })),
    capsule(add(s.chest, -4, 3.4, 5), add(s.pelvis, 5, 3.2, 3.4), 0.9, 0.9, strap),
    capsule(add(s.chest, -4, -3.4, 5), add(s.pelvis, 5, -3.2, 3.4), 0.9, 0.9, strap),
    capsule(add(s.chest, -4, 3.4, 5), add(s.chest, -4, -3.4, 5), 0.9, 0.9, strap),
  ];
}

export function scarf(s: Skeleton): Shape[] {
  const knit = (x: number, shift: number): Paint => ({ ramp: RAMP.amber, shift: Math.sin(x * 2.4) > 0.4 ? shift - 1 : shift });
  return [
    ellipsoid(add(s.chest, 0, 0.5, 5.9), vec(5.2, 4.7, 2), (p) => knit(p.x, 0)),
    capsule(add(s.chest, 2.2, 4, 4.8), add(s.chest, 2.8, 4.5 + s.sway * 0.3, -1.4), 1.4, 1.5, (p) => (p.z < s.chest.z - 1.6 ? { ramp: RAMP.amber, shift: 1 } : knit(p.z, -1))),
  ];
}

const between = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, t: number) => vec(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);

export function armband(s: Skeleton): Shape[] {
  const [shoulder] = s.shoulders;
  const [elbow] = s.elbows;
  const middle = between(shoulder, elbow, 0.62);
  return [capsule(between(shoulder, elbow, 0.45), between(shoulder, elbow, 0.8), 2.8, 2.7, (p) => ({ ramp: RAMP.paper, shift: Math.abs(p.z - middle.z) < 0.7 ? -2 : 0 }))];
}

export function toolbelt(s: Skeleton): Shape[] {
  const waist = add(s.pelvis, 0, 0, 1.6);
  return [
    roundBox(waist, vec(6, 4.2, 1.3), 1, (p) => (Math.abs(p.x) < 1.2 && p.y > 0 ? { ramp: RAMP.steel, shift: 2 } : { ramp: RAMP.wood, shift: 1 })),
    ...[-4.4, 4.4].flatMap((x) => [
      roundBox(add(waist, x, 3, -2), vec(1.8, 1.5, 2.1), 0.6, { ramp: RAMP.paleWood, shift: -1 }),
      capsule(add(waist, x, 3.6, 0), add(waist, x, 3.6, 1.8), 0.6, 0.8, { ramp: RAMP.steel, shift: 1 }),
    ]),
    roundBox(add(waist, 0, -4, -1.8), vec(2.6, 1.3, 1.9), 0.6, { ramp: RAMP.paleWood, shift: -1 }),
  ];
}

export function medal(s: Skeleton): Shape[] {
  const pin = add(s.chest, -2.9, 4.2, 2.4);
  return [roundBox(add(pin, 0, 0, 1), vec(1.1, 0.7, 1.3), 0.2, { ramp: RAMP.sky }), ellipsoid(add(pin, 0, 0.3, -1.2), vec(1.6, 0.9, 1.6), { ramp: RAMP.amber, shift: 1 })];
}
