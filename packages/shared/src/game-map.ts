import { AMBIENT_SOUNDS, LIGHT_CIRCUITS, type AmbientSound, type LightCircuit } from '@veil/game-config';
import { z } from 'zod';
import { isObjectKind, readObjects, type MapObject } from './map-objects.js';
import { tiledMapSchema, type TiledMap, type TiledObject, type TiledProperties, type TiledTile } from './tiled.js';

export interface MapRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface MapRoom extends MapRect {
  readonly id: string;
  readonly label: string;
}

export type LightEffect = 'steady' | 'flicker' | 'pulse';

export interface MapLight {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly color: number;
  readonly intensity: number;
  readonly effect: LightEffect;
  /** Quando a luz acende: sempre que há energia, em emergência ou com o gerador reserva. */
  readonly circuit: LightCircuit;
}

/** Som contínuo de um ponto do mapa. */
export interface MapSound {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly sound: AmbientSound;
}

export interface MapProp extends MapRect {
  /** Caminhos de imagem relativos ao arquivo do mapa. Mais de um quadro indica animação. */
  readonly frames: readonly { readonly image: string; readonly durationMs: number }[];
  /** Desenhado no chão, sempre abaixo dos personagens. */
  readonly flat: boolean;
  /** Quadro de cada estado, para objetos que mudam de aparência. Os quadros entre eles são a transição. */
  readonly states: Readonly<Record<string, number>> | null;
  /** Linha de base usada para ordenar o objeto com os personagens. */
  readonly sortY: number;
}

/** Mapa já validado, na forma que servidor e cliente consomem. */
export interface GameMap {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly solids: readonly MapRect[];
  readonly spawns: readonly { readonly x: number; readonly y: number }[];
  readonly rooms: readonly MapRoom[];
  readonly lights: readonly MapLight[];
  readonly props: readonly MapProp[];
  readonly objects: readonly MapObject[];
  readonly sounds: readonly MapSound[];
}

export const TILE_LAYERS = ['Ground', 'GroundDecoration', 'AbovePlayer'] as const;
export const OBJECT_LAYERS = ['Objects', 'Collision', 'Interaction', 'SpawnPoints', 'Lighting'] as const;

/** Bits altos do gid guardam espelhamento/rotação no formato do Tiled. */
const GID_MASK = 0x1fffffff;

const lightPropsSchema = z.object({
  color: z
    .string()
    .regex(/^#([0-9a-f]{2})?[0-9a-f]{6}$/i)
    .transform((hex) => Number.parseInt(hex.slice(-6), 16)),
  radius: z.number().positive(),
  intensity: z.number().min(0).max(1).default(1),
  effect: z.enum(['steady', 'flicker', 'pulse']).default('steady'),
  circuit: z.enum(LIGHT_CIRCUITS).default('main'),
});
const soundPropsSchema = z.object({ sound: z.enum(AMBIENT_SOUNDS), radius: z.number().positive() });
const roomPropsSchema = z.object({ label: z.string().min(1) });
/** `estado=quadro` separados por vírgula. O quadro conta a partir do próprio tile no tileset. */
const statesSchema = z
  .string()
  .regex(/^\w+=\d+(,\w+=\d+)*$/)
  .transform((text) => Object.fromEntries(text.split(',').map((entry) => entry.split('=') as [string, string]).map(([name, frame]) => [name, Number(frame)])));
const propPropsSchema = z.object({ flat: z.boolean().default(false), sortOffset: z.number().default(0), states: statesSchema.optional() });

export class MapFormatError extends Error {
  constructor(mapId: string, detail: string) {
    super(`Mapa "${mapId}" inválido: ${detail}`);
    this.name = 'MapFormatError';
  }
}

export function parseGameMap(mapId: string, json: unknown): GameMap {
  const parsed = tiledMapSchema.safeParse(json);
  if (!parsed.success) throw new MapFormatError(mapId, z.prettifyError(parsed.error));
  const map = parsed.data;

  for (const name of TILE_LAYERS) {
    const layer = map.layers.find((candidate) => candidate.name === name);
    if (layer?.type !== 'tilelayer') throw new MapFormatError(mapId, `falta a camada de tiles "${name}"`);
    if (layer.data.length !== map.width * map.height) throw new MapFormatError(mapId, `camada "${name}" incompleta`);
  }

  const objectsOf = (name: (typeof OBJECT_LAYERS)[number]): TiledObject[] => {
    const layer = map.layers.find((candidate) => candidate.name === name);
    if (layer?.type !== 'objectgroup') throw new MapFormatError(mapId, `falta a camada de objetos "${name}"`);
    return layer.objects;
  };
  const read = <T>(schema: z.ZodType<T>, object: TiledObject, context: string): T => {
    const result = schema.safeParse(propertiesToRecord(object.properties));
    if (!result.success) throw new MapFormatError(mapId, `${context}: ${z.prettifyError(result.error)}`);
    return result.data;
  };

  const props: MapProp[] = [];
  const objects: MapObject[] = [];
  const solids: MapRect[] = [];

  const place = (source: TiledObject, placement: Omit<Parameters<typeof readObjects>[0], 'id'>): MapObject[] => {
    const id = source.name || `${placement.kind}-${objects.length + 1}`;
    try {
      const placed = readObjects({ ...placement, id, properties: { ...placement.properties, ...propertiesToRecord(source.properties) } });
      objects.push(...placed);
      return placed;
    } catch (error) {
      throw new MapFormatError(mapId, `objeto "${id}" em (${source.x}, ${source.y}): ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  for (const object of objectsOf('Collision')) {
    if (object.width <= 0 || object.height <= 0 || object.rotation !== 0) {
      throw new MapFormatError(mapId, `colisão em (${object.x}, ${object.y}) precisa ser um retângulo sem rotação`);
    }
    solids.push({ x: object.x, y: object.y, width: object.width, height: object.height });
  }

  for (const object of objectsOf('Objects')) {
    const { prop, collisions, kind, properties } = resolveProp(mapId, map, object);
    props.push(prop);
    const placed = isObjectKind(kind)
      ? place(object, { kind, properties, rect: prop, prop: { index: props.length - 1, value: prop }, collisions })
      : [];
    // O que abre e fecha não faz parte do cenário fixo.
    if (placed.every(({ gates }) => gates.length === 0)) solids.push(...collisions);
  }

  for (const object of objectsOf('Interaction')) {
    if (object.type === 'Room' || object.type === 'Sound') continue;
    if (!isObjectKind(object.type)) throw new MapFormatError(mapId, `tipo de interação desconhecido "${object.type}" em (${object.x}, ${object.y})`);
    const { x, y, width, height } = object;
    place(object, { kind: object.type, properties: {}, rect: { x, y, width, height }, prop: null, collisions: [] });
  }
  checkReferences(mapId, objects, objectsOf('Interaction'));

  const spawns = objectsOf('SpawnPoints').map(({ x, y }) => ({ x, y }));
  if (spawns.length === 0) throw new MapFormatError(mapId, 'nenhum ponto de spawn');

  return {
    id: mapId,
    width: map.width * map.tilewidth,
    height: map.height * map.tileheight,
    solids,
    spawns,
    rooms: objectsOf('Interaction')
      .filter((object) => object.type === 'Room')
      .map((object) => ({
        id: object.name,
        label: read(roomPropsSchema, object, `sala "${object.name}"`).label,
        x: object.x,
        y: object.y,
        width: object.width,
        height: object.height,
      })),
    lights: objectsOf('Lighting').map((object) => ({
      x: object.x,
      y: object.y,
      ...read(lightPropsSchema, object, `luz em (${object.x}, ${object.y})`),
    })),
    props,
    objects,
    sounds: objectsOf('Interaction')
      .filter((object) => object.type === 'Sound')
      .map((object) => ({ x: object.x, y: object.y, ...read(soundPropsSchema, object, `som em (${object.x}, ${object.y})`) })),
  };
}

/** Identificadores únicos, passagens que levam a algum lugar e câmeras de salas que existem. */
function checkReferences(mapId: string, objects: readonly MapObject[], interactions: readonly TiledObject[]): void {
  const ids = new Set<string>();
  for (const { id } of objects) {
    if (ids.has(id)) throw new MapFormatError(mapId, `objeto "${id}" repetido`);
    ids.add(id);
  }
  const rooms = new Set(interactions.filter(({ type }) => type === 'Room').map(({ name }) => name));
  for (const { id, target, views } of objects) {
    if (target !== null && !ids.has(target)) throw new MapFormatError(mapId, `objeto "${id}" leva a "${target}", que não existe`);
    for (const view of views) if (!rooms.has(view)) throw new MapFormatError(mapId, `objeto "${id}" mostra a sala "${view}", que não existe`);
  }
}

export function roomAt(map: GameMap, x: number, y: number): MapRoom | undefined {
  return map.rooms.find((room) => x >= room.x && x < room.x + room.width && y >= room.y && y < room.y + room.height);
}

/** Sala que contém o ponto ou, fora de todas, a mais próxima dele. */
export function nearestRoom(map: GameMap, x: number, y: number): MapRoom | undefined {
  const distance = (room: MapRoom): number =>
    Math.hypot(Math.max(room.x - x, 0, x - room.x - room.width), Math.max(room.y - y, 0, y - room.y - room.height));
  return map.rooms.reduce<MapRoom | undefined>((best, room) => (best && distance(best) <= distance(room) ? best : room), undefined);
}

interface ResolvedProp {
  readonly prop: MapProp;
  readonly collisions: MapRect[];
  /** Classe do tile no Tiled: o tipo do objeto interativo, se for um. */
  readonly kind: string;
  readonly properties: Record<string, unknown>;
}

function resolveProp(mapId: string, map: TiledMap, object: TiledObject): ResolvedProp {
  const where = `objeto em (${object.x}, ${object.y})`;
  if (object.gid === undefined) throw new MapFormatError(mapId, `${where} não usa imagem de tileset`);

  const gid = object.gid & GID_MASK;
  const tileset = map.tilesets.findLast((candidate) => candidate.firstgid <= gid);
  const tile = tileset?.tiles.find((candidate) => candidate.id === gid - tileset.firstgid);
  if (!tileset || !tile) throw new MapFormatError(mapId, `${where} aponta para um tile inexistente (gid ${gid})`);

  const imageOf = (id: number): string => {
    const image = tileset.tiles.find((candidate) => candidate.id === id)?.image;
    if (!image) throw new MapFormatError(mapId, `${where}: tile ${id} de "${tileset.name}" sem imagem`);
    return image;
  };
  const options = propPropsSchema.safeParse(propertiesToRecord(tile.properties));
  if (!options.success) throw new MapFormatError(mapId, `${where}: ${z.prettifyError(options.error)}`);

  const { flat, sortOffset, states } = options.data;

  // No Tiled a origem de um objeto-tile é o canto inferior esquerdo.
  const top = object.y - object.height;
  return {
    prop: {
      x: object.x,
      y: top,
      width: object.width,
      height: object.height,
      frames: states
        ? Array.from({ length: Math.max(...Object.values(states)) + 1 }, (_, i) => ({ image: imageOf(tile.id + i), durationMs: 0 }))
        : (tile.animation?.map((frame) => ({ image: imageOf(frame.tileid), durationMs: frame.duration })) ?? [{ image: imageOf(tile.id), durationMs: 0 }]),
      states: states ?? null,
      flat,
      sortY: object.y + sortOffset,
    },
    kind: tile.type,
    properties: propertiesToRecord(tile.properties),
    collisions: collisionShapes(tile).map((shape) => ({
      x: object.x + shape.x,
      y: top + shape.y,
      width: shape.width,
      height: shape.height,
    })),
  };
}

function collisionShapes(tile: TiledTile): TiledObject[] {
  return tile.objectgroup?.objects ?? [];
}

function propertiesToRecord(properties: TiledProperties): Record<string, unknown> {
  return Object.fromEntries(properties.map(({ name, value }) => [name, value]));
}
