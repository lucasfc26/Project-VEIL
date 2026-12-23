import type { Rect } from '@veil/game-rules';
import type { Tileset } from '../environment/tileset.js';
import { E, N, NE, normalizeMask, NW, S, SE, SW, W } from '../environment/walls.js';
import { propFrameName, PROPS } from '../objects/index.js';
import type { Blueprint } from './blueprint.js';

const TILE = 32;
type Property = { name: string; type: string; value: string | number | boolean };

/** Converte a planta em um mapa nativo do Tiled (.tmj), com tilesets embutidos. */
export function buildTiledMap(plan: Blueprint, { name: tilesetName, tiles }: Tileset): object {
  const { width, height, placements } = plan;
  const objectTiles = objectTileset(1 + tiles.size);
  let nextObjectId = 1;
  const object = (fields: object): object => ({ id: nextObjectId++, name: '', type: '', rotation: 0, visible: true, width: 0, height: 0, ...fields });

  const tileLayers: Record<string, number[]> = {};
  for (const name of ['Ground', 'GroundShadow', 'GroundDecoration', 'AbovePlayer']) tileLayers[name] = new Array<number>(width * height).fill(0);
  const put = (layer: string, x: number, y: number, tile: string): void => {
    const data = tileLayers[layer];
    if (data && x >= 0 && y >= 0 && x < width && y < height) data[y * width + x] = 1 + tiles.index(tile);
  };

  const details = new Map(placements.wallDetails.map(([x, y, variant]) => [`${x},${y}`, variant]));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const floor = plan.floorAt(x, y);
      if (floor) {
        put('Ground', x, y, floorTile(floor, x, y));
        const north = plan.isWall(x, y - 1);
        const west = plan.isWall(x - 1, y);
        if (north || west) put('GroundShadow', x, y, `shadow_${north ? 'n' : ''}${west ? 'w' : ''}`);
      } else {
        put('Ground', x, y, wallTile(plan, details, x, y));
      }
    }
  }

  for (const [px, py, w, h] of placements.platforms) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put('GroundDecoration', px + x, py + y, `platform_${slice(x, w)}_${slice(y, h)}`);
  }
  for (const [x, y, tile] of placements.decals) put('GroundDecoration', x, y, tile);
  for (const [x, y, length] of placements.ducts) for (let i = 0; i < length; i++) put('AbovePlayer', x + i, y, 'duct');
  for (const { x, y } of doorLintels(plan)) {
    put('AbovePlayer', x, y, 'lintel_0_0');
    put('AbovePlayer', x + 1, y, 'lintel_1_0');
  }

  const px = (tileUnits: number): number => Math.round(tileUnits * TILE);
  const objectLayers = {
    Objects: placements.props.map(([name, x, y, own = {}]) => {
      const tile = objectTiles.byName.get(name);
      if (!tile) throw new Error(`Objeto desconhecido na planta: ${name}`);
      const { id = '', ...rest } = own;
      return object({ name: id, ...withProperties(rest), gid: tile.gid, x: px(x), y: px(y), width: tile.width, height: tile.height });
    }),
    Collision: wallRects(plan).map((r) => object({ x: r.x * TILE, y: r.y * TILE, width: r.width * TILE, height: r.height * TILE })),
    Interaction: [
      ...placements.rooms.map(({ id, label, area: [x, y, w, h] }) =>
      object({ name: id, type: 'Room', x: x * TILE, y: y * TILE, width: w * TILE, height: h * TILE, properties: [{ name: 'label', type: 'string', value: label }] }),
      ),
      ...placements.areas.map(([type, x, y, w, h, { id = '', ...own }]) => object({ name: id, type, x: px(x), y: px(y), width: px(w), height: px(h), ...withProperties(own) })),
      ...placements.sounds.map(([x, y, radius, sound]) =>
        object({ type: 'Sound', point: true, x: px(x), y: px(y), properties: [{ name: 'radius', type: 'float', value: radius }, { name: 'sound', type: 'string', value: sound }] satisfies Property[] }),
      ),
    ],
    SpawnPoints: placements.spawns.map(([x, y], i) => object({ name: `spawn_${i + 1}`, type: 'Spawn', point: true, x: px(x), y: px(y) })),
    Lighting: placements.lights.map(([x, y, radius, color, intensity, effect, circuit = 'main']) =>
      object({
        type: 'Light',
        point: true,
        x: px(x),
        y: px(y),
        properties: [
          { name: 'circuit', type: 'string', value: circuit },
          { name: 'color', type: 'color', value: color.replace('#', '#ff') },
          { name: 'effect', type: 'string', value: effect },
          { name: 'intensity', type: 'float', value: intensity },
          { name: 'radius', type: 'float', value: radius },
        ] satisfies Property[],
      }),
    ),
  };

  const tileLayer = (name: string): object => ({ type: 'tilelayer', name, x: 0, y: 0, width, height, opacity: 1, visible: true, data: tileLayers[name] });
  const objectLayer = (name: keyof typeof objectLayers): object => ({ type: 'objectgroup', name, x: 0, y: 0, opacity: 1, visible: true, draworder: 'topdown', objects: objectLayers[name] });
  const layers = [
    tileLayer('Ground'),
    tileLayer('GroundShadow'),
    tileLayer('GroundDecoration'),
    objectLayer('Objects'),
    tileLayer('AbovePlayer'),
    objectLayer('Collision'),
    objectLayer('Interaction'),
    objectLayer('SpawnPoints'),
    objectLayer('Lighting'),
  ].map((layer, i) => ({ id: i + 1, ...layer }));

  const sheet = tiles.toImage();
  return {
    type: 'map',
    version: '1.10',
    tiledversion: '1.11.0',
    orientation: 'orthogonal',
    renderorder: 'right-down',
    infinite: false,
    compressionlevel: -1,
    width,
    height,
    tilewidth: TILE,
    tileheight: TILE,
    nextlayerid: layers.length + 1,
    nextobjectid: nextObjectId,
    layers,
    tilesets: [
      {
        firstgid: 1,
        name: tilesetName,
        image: `../environments/${tilesetName}.png`,
        imagewidth: sheet.width,
        imageheight: sheet.height,
        tilewidth: TILE,
        tileheight: TILE,
        columns: tiles.columns,
        tilecount: tiles.size,
        margin: 0,
        spacing: 0,
      },
      objectTiles.tileset,
    ],
  };
}

function withProperties(own: Readonly<Record<string, string>>): { properties?: Property[] } {
  const properties = Object.entries(own).map(([name, value]) => ({ name, type: 'string', value }));
  return properties.length > 0 ? { properties } : {};
}

function floorTile(floor: string, x: number, y: number): string {
  if (floor === 'grate') return 'grate';
  const [columns, rows] = floor === 'ops' || floor === 'special' ? [2, 2] : floor === 'wood' ? [4, 2] : [4, 4];
  return `${floor}_${x % columns}_${y % rows}`;
}

function wallTile(plan: Blueprint, details: ReadonlyMap<string, string>, x: number, y: number): string {
  const part = plan.wallPart(x, y);
  if (part !== 'cap') {
    const top = part === 'upper' ? y : y - 1;
    const floor = plan.floorAt(x, top + 2);
    const style = floor === 'ops' || floor === 'plate' || floor === 'special' ? 'metal' : 'block';
    return `face_${style}_${details.get(`${x},${top}`) ?? 'plain'}_0_${part === 'upper' ? 0 : 1}`;
  }
  const isCap = (cx: number, cy: number): boolean => {
    if (cx < 0 || cy < 0 || cx >= plan.width || cy >= plan.height) return true;
    return plan.isWall(cx, cy) && plan.wallPart(cx, cy) === 'cap';
  };
  let mask = 0;
  for (const [bit, dx, dy] of [[N, 0, -1], [E, 1, 0], [S, 0, 1], [W, -1, 0], [NE, 1, -1], [SE, 1, 1], [SW, -1, 1], [NW, -1, -1]] as const) {
    if (isCap(x + dx, y + dy)) mask |= bit;
  }
  return `cap_${normalizeMask(mask)}`;
}

const slice = (i: number, length: number): 0 | 1 | 2 => (i === 0 ? 0 : i === length - 1 ? 2 : 1);

/** Passagens norte-sul de dois tiles recebem uma verga na altura da face superior da parede. */
function doorLintels(plan: Blueprint): { x: number; y: number }[] {
  const doors: { x: number; y: number }[] = [];
  for (let y = 1; y < plan.height - 1; y++) {
    for (let x = 1; x < plan.width - 2; x++) {
      const open = !plan.isWall(x, y) && !plan.isWall(x + 1, y);
      const framed = plan.isWall(x - 1, y) && plan.isWall(x + 2, y);
      if (open && framed && plan.wallPart(x - 1, y) === 'upper' && plan.wallPart(x + 2, y) === 'upper') doors.push({ x, y });
    }
  }
  return doors;
}

/** Une tiles de parede vizinhos em retângulos grandes, fáceis de editar no Tiled. */
export function wallRects(plan: Blueprint): Rect[] {
  const used = new Set<number>();
  const free = (x: number, y: number): boolean => x < plan.width && y < plan.height && plan.isWall(x, y) && !used.has(y * plan.width + x);
  const rects: Rect[] = [];
  for (let y = 0; y < plan.height; y++) {
    for (let x = 0; x < plan.width; x++) {
      if (!free(x, y)) continue;
      let width = 1;
      while (free(x + width, y)) width++;
      let height = 1;
      while (Array.from({ length: width }, (_, i) => free(x + i, y + height)).every(Boolean)) height++;
      for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) used.add((y + dy) * plan.width + x + dx);
      rects.push({ x, y, width, height });
    }
  }
  return rects;
}

interface ObjectTile {
  readonly gid: number;
  readonly width: number;
  readonly height: number;
}

/** Coleção de imagens: animação e colisão ficam no próprio tile, como o Tiled espera. */
function objectTileset(firstgid: number): { tileset: object; byName: Map<string, ObjectTile> } {
  const byName = new Map<string, ObjectTile>();
  const tiles: object[] = [];
  let maxWidth = 0;
  let maxHeight = 0;
  for (const [name, spec] of Object.entries(PROPS)) {
    const firstId = tiles.length;
    spec.frames.forEach((frame, i) => {
      const first = i === 0;
      const properties: Property[] = [];
      if (spec.flat) properties.push({ name: 'flat', type: 'bool', value: true });
      if (spec.sortOffset) properties.push({ name: 'sortOffset', type: 'float', value: spec.sortOffset });
      if (spec.states) properties.push({ name: 'states', type: 'string', value: Object.entries(spec.states).map((state) => state.join('=')).join() });
      const { kind, ...behavior } = spec.object ?? { kind: undefined };
      for (const [name, value] of Object.entries(behavior)) properties.push({ name, type: 'string', value });
      tiles.push({
        id: firstId + i,
        ...(first && kind ? { type: kind } : {}),
        image: `../objects/${propFrameName(name, i)}.png`,
        imagewidth: frame.width,
        imageheight: frame.height,
        ...(first && properties.length > 0 ? { properties } : {}),
        ...(first && spec.frames.length > 1 && !spec.states ? { animation: spec.frames.map((_, f) => ({ tileid: firstId + f, duration: spec.frameMs ?? 200 })) } : {}),
        ...(first && spec.collision
          ? {
              objectgroup: {
                type: 'objectgroup',
                name: '',
                draworder: 'index',
                opacity: 1,
                visible: true,
                x: 0,
                y: 0,
                objects: spec.collision.map((r, id) => ({ id: id + 1, name: '', type: '', rotation: 0, visible: true, ...r })),
              },
            }
          : {}),
      });
      maxWidth = Math.max(maxWidth, frame.width);
      maxHeight = Math.max(maxHeight, frame.height);
    });
    const frame = spec.frames[0];
    if (frame) byName.set(name, { gid: firstgid + firstId, width: frame.width, height: frame.height });
  }
  return {
    byName,
    tileset: {
      firstgid,
      name: 'objects',
      columns: 0,
      grid: { orientation: 'orthogonal', width: 1, height: 1 },
      margin: 0,
      spacing: 0,
      tilewidth: maxWidth,
      tileheight: maxHeight,
      tilecount: tiles.length,
      tiles,
    },
  };
}
