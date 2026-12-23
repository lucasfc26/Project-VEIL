import {
  CHARACTER_ANIMATIONS,
  CHARACTER_FRAME,
  CHARACTER_SHEET_COLUMNS,
  FACINGS,
  type CharacterAnimation,
  type Facing,
} from '@veil/game-config';
import { Raster } from '../raster.js';
import * as base from './parts-base.js';
import * as extra from './parts-extra.js';
import * as unlock from './parts-unlock.js';
import { basisFor, depthOf, project, renderLayer, type Basis, type DepthFrame } from './render.js';
import type { Shape } from './sdf.js';
import { poseFor, type Skeleton } from './skeleton.js';

type PartBuilder = (skeleton: Skeleton) => Shape[];

interface LayerSpec {
  readonly build: PartBuilder;
  /** Camadas inferiores usadas para recorte. */
  readonly below: readonly PartBuilder[];
  readonly eyes?: boolean;
}

const LOWER = [base.body, base.boots, base.cargoPants];
/** Camadas opcionais são recortadas contra uma roupa média, próxima de todas as variantes. */
const DRESSED = [...LOWER, base.jacket];
/** A mochila fica atrás da cabeça: sem o cabelo no recorte, a antena apareceria através dele. */
const DRESSED_WITH_HAIR = [...DRESSED, extra.hairShort];

export const CHARACTER_LAYERS: Record<string, LayerSpec> = {
  'body/base': { build: base.body, below: [], eyes: true },
  'shoes/boots': { build: base.boots, below: [base.body] },
  'pants/cargo': { build: base.cargoPants, below: [base.body, base.boots] },
  'top/jacket': { build: base.jacket, below: LOWER },
  'top/hoodie': { build: base.hoodie, below: LOWER },
  'top/coat': { build: base.coat, below: LOWER },
  'top/vest': { build: base.vest, below: LOWER },
  'top/poncho': { build: base.poncho, below: LOWER },
  'top/overalls': { build: base.overalls, below: LOWER },
  'hair/short': { build: extra.hairShort, below: DRESSED },
  'hair/long': { build: extra.hairLong, below: DRESSED },
  'hair/mohawk': { build: extra.hairMohawk, below: DRESSED },
  'hair/bun': { build: extra.hairBun, below: DRESSED },
  'hair/curly': { build: extra.hairCurly, below: DRESSED },
  'hair/ponytail': { build: unlock.hairPonytail, below: DRESSED },
  'headgear/beanie': { build: extra.beanie, below: DRESSED },
  'headgear/cap': { build: extra.cap, below: DRESSED },
  'headgear/goggles': { build: extra.goggles, below: DRESSED },
  'headgear/headset': { build: extra.headset, below: DRESSED },
  'headgear/beret': { build: unlock.beret, below: DRESSED },
  'headgear/fedora': { build: unlock.fedora, below: DRESSED },
  'face/bandana': { build: unlock.bandana, below: DRESSED },
  'face/respirator': { build: unlock.respirator, below: DRESSED },
  'face/visor': { build: unlock.visor, below: DRESSED },
  'accessory/scarf': { build: unlock.scarf, below: DRESSED },
  'accessory/armband': { build: unlock.armband, below: DRESSED },
  'accessory/toolbelt': { build: unlock.toolbelt, below: DRESSED },
  'accessory/medal': { build: unlock.medal, below: DRESSED },
  'backpack/satchel': { build: unlock.satchel, below: DRESSED_WITH_HAIR },
  'backpack/rucksack': { build: extra.rucksack, below: DRESSED_WITH_HAIR },
  'backpack/radio': { build: extra.radioPack, below: DRESSED_WITH_HAIR },
};

export function renderSheet(name: string): Raster {
  const spec = CHARACTER_LAYERS[name];
  if (!spec) throw new Error(`Camada de personagem desconhecida: ${name}`);
  const { width, height } = CHARACTER_FRAME;
  const sheet = new Raster(width * CHARACTER_SHEET_COLUMNS, height * FACINGS.length);

  for (const [motion, { start, frames }] of Object.entries(CHARACTER_ANIMATIONS)) {
    for (let frame = 0; frame < frames; frame++) {
      const skeleton = poseFor(motion as CharacterAnimation, frame);
      for (let facing = 0; facing < FACINGS.length; facing++) {
        sheet.draw(renderFrame(spec, skeleton, facing as Facing), (start + frame) * width, facing * height);
      }
    }
  }
  return sheet;
}

export function renderFrame(spec: LayerSpec, skeleton: Skeleton, facing: Facing): Raster {
  const basis = basisFor(facing);
  const below = spec.below.length > 0 ? depthOf(spec.below.flatMap((part) => part(skeleton)), basis) : null;
  const image = renderLayer(spec.build(skeleton), basis, below);
  if (spec.eyes) stampEyes(image, skeleton, basis, depthOf(spec.build(skeleton), basis));
  return image;
}

const EYE = 0x161420;

function stampEyes(image: Raster, skeleton: Skeleton, basis: Basis, depth: DepthFrame): void {
  for (const eye of base.eyes(skeleton)) {
    const { x, y, depth: eyeDepth } = project(eye, basis);
    const px = Math.floor(x);
    const py = Math.floor(y);
    const surface = depth.depth[py * CHARACTER_FRAME.width + px] ?? -Infinity;
    if (surface > eyeDepth + 1.2) continue;
    image.set(px, py, EYE);
    image.set(px, py + 1, EYE);
  }
}
