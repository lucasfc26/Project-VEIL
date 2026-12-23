import { AMBIENT_SOUNDS, LIGHT_CIRCUITS } from '@veil/game-config';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const HERE = dirname(fileURLToPath(import.meta.url));

const FLOORS = { c: 'concrete', p: 'plate', w: 'wood', o: 'ops', g: 'grate', s: 'special' } as const;
export type FloorKind = (typeof FLOORS)[keyof typeof FLOORS];

/** Propriedades do exemplar no Tiled. `id` vira o nome do objeto. */
const propertiesSchema = z.record(z.string(), z.string());

const placementsSchema = z.strictObject({
  rooms: z.array(z.strictObject({ id: z.string(), label: z.string(), area: z.tuple([z.number(), z.number(), z.number(), z.number()]) })),
  spawns: z.array(z.tuple([z.number(), z.number()])),
  wallDetails: z.array(z.tuple([z.number(), z.number(), z.enum(['vent', 'pipes', 'conduit'])])),
  platforms: z.array(z.tuple([z.number(), z.number(), z.number(), z.number()])),
  decals: z.array(z.tuple([z.number(), z.number(), z.string()])),
  ducts: z.array(z.tuple([z.number(), z.number(), z.number()])),
  props: z.array(z.tuple([z.string(), z.number(), z.number()]).rest(propertiesSchema)),
  /** Objetos interativos sem imagem própria: tipo, x, y, largura, altura. */
  areas: z.array(z.tuple([z.string(), z.number(), z.number(), z.number(), z.number(), propertiesSchema])),
  sounds: z.array(z.tuple([z.number(), z.number(), z.number(), z.enum(AMBIENT_SOUNDS)])),
  lights: z.array(z.tuple([z.number(), z.number(), z.number(), z.string(), z.number(), z.enum(['steady', 'flicker', 'pulse'])]).rest(z.enum(LIGHT_CIRCUITS))),
});
export type Placements = z.infer<typeof placementsSchema>;

/** Planta do mapa: `#` é parede; as demais letras são tipos de piso. Medidas em tiles. */
export class Blueprint {
  constructor(
    private readonly rows: readonly string[],
    readonly placements: Placements,
  ) {
    if (rows.some((row) => row.length !== this.width)) throw new Error('Todas as linhas da planta precisam ter a mesma largura');
  }

  static load(name: string): Blueprint {
    const rows = readFileSync(join(HERE, `${name}.layout.txt`), 'utf8').trimEnd().split(/\r?\n/);
    const json: unknown = JSON.parse(readFileSync(join(HERE, `${name}.placements.json`), 'utf8'));
    return new Blueprint(rows, placementsSchema.parse(json));
  }

  get width(): number {
    return this.rows[0]?.length ?? 0;
  }

  get height(): number {
    return this.rows.length;
  }

  floorAt(x: number, y: number): FloorKind | null {
    const code = this.rows[y]?.[x] ?? '#';
    if (code === '#') return null;
    const kind = FLOORS[code as keyof typeof FLOORS];
    if (!kind) throw new Error(`Piso desconhecido "${code}" em (${x}, ${y})`);
    return kind;
  }

  isWall(x: number, y: number): boolean {
    return this.floorAt(x, y) === null;
  }

  /** A face frontal ocupa os dois tiles de parede logo acima do piso. */
  wallPart(x: number, y: number): 'cap' | 'upper' | 'lower' {
    if (!this.isWall(x, y + 1)) return 'lower';
    if (y + 2 < this.height && !this.isWall(x, y + 2)) return 'upper';
    return 'cap';
  }
}
