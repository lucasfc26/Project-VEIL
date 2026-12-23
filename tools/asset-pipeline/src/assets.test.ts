import { CHARACTER_FRAME, CHARACTER_SHEET_COLUMNS, COSMETICS, DEFAULT_APPEARANCE, ENVIRONMENT, FACINGS, MISSION, OPERATION_SPECS, OPERATIONS, ROOM, SOUNDS, type Appearance } from '@veil/game-config';
import { assignTasks, bodyHitbox, CollisionWorld, distanceToObject, isWithinReach, planMissions } from '@veil/game-rules';
import { characterLayers, parseGameMap, type GameMap } from '@veil/shared';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHARACTER_LAYERS } from './character/sheets.js';
import { TILESET_NAMES } from './environment/tileset.js';
import { ASSETS_DIR, characterPath } from './output.js';
import { Raster } from './raster.js';

const { width: W, height: H } = CHARACTER_FRAME;

describe.each(Object.keys(CHARACTER_LAYERS))('spritesheet %s', (name) => {
  const sheet = Raster.load(characterPath(name));

  it('segue a grade padrão', () => {
    expect([sheet.width, sheet.height]).toEqual([W * CHARACTER_SHEET_COLUMNS, H * FACINGS.length]);
  });

  it('deixa 1 px livre em cada quadro para o contorno', () => {
    const touching = new Set<string>();
    for (let y = 0; y < sheet.height; y++) {
      for (let x = 0; x < sheet.width; x++) {
        const edge = x % W === 0 || x % W === W - 1 || y % H === 0 || y % H === H - 1;
        if (edge && sheet.alphaAt(x, y) > 0) touching.add(`${FACINGS[Math.floor(y / H)]}:${Math.floor(x / W)}`);
      }
    }
    expect([...touching]).toEqual([]);
  });
});

it('todo cosmético do catálogo tem spritesheet', () => {
  for (const [slot, options] of Object.entries(COSMETICS)) {
    for (const option of options) {
      const look = { ...DEFAULT_APPEARANCE, [slot]: option } as Appearance;
      for (const { sheet } of characterLayers(look)) expect(existsSync(characterPath(sheet)), sheet).toBe(true);
    }
  }
});

it('todo som do catálogo tem um arquivo audível e sem distorção', () => {
  for (const name of Object.keys(SOUNDS)) {
    const wav = readFileSync(join(ASSETS_DIR, `audio/${name}.wav`));
    expect(wav.toString('latin1', 0, 4), name).toBe('RIFF');
    const samples = new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length));
    const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0) / 32_768;
    expect(peak, name).toBeGreaterThan(0.2);
    expect(peak, name).toBeLessThan(0.95);
  }
});

const TEAM_SIZES = Array.from({ length: ROOM.maxPlayers - ROOM.minPlayersToStart + 1 }, (_, i) => planMissions(ROOM.minPlayersToStart + i).map(({ teamSize }) => teamSize)).flat();
/** Integrantes da maior equipe possível. */
const LARGEST_TEAM = Math.max(...TEAM_SIZES);

const mapPath = (name: string): string => join(ASSETS_DIR, `maps/${name}.tmj`);
const loadMap = (name: string): GameMap => parseGameMap(name, JSON.parse(readFileSync(mapPath(name), 'utf8')));

describe.each(TILESET_NAMES)('mapa %s', (name) => {
  const path = mapPath(name);
  const map = loadMap(name);
  const world = new CollisionWorld(map.width, map.height, map.solids);
  const free = (x: number, y: number): boolean => world.isFree(bodyHitbox(x, y));

  it('referencia apenas imagens que existem', () => {
    const images = map.props.flatMap((prop) => prop.frames.map((frame) => frame.image));
    for (const image of images) expect(existsSync(resolve(dirname(path), image)), image).toBe(true);
  });

  it('tem um ponto de chegada livre e distinto por pessoa', () => {
    const people = name === ROOM.defaultMapId ? ROOM.maxPlayers : LARGEST_TEAM;
    expect(new Set(map.spawns.map(({ x, y }) => `${x},${y}`)).size).toBeGreaterThanOrEqual(people);
    for (const { x, y } of map.spawns) expect(free(x, y), `spawn ${x},${y}`).toBe(true);
  });

  const step = 4;
  const key = (x: number, y: number): number => (y / step) * 10_000 + x / step;
  /** Tudo que dá para pisar a partir do primeiro spawn, com as portas abertas. */
  const walkable = (): Map<number, { x: number; y: number }> => {
    const start = { x: Math.round(map.spawns[0]!.x / step) * step, y: Math.round(map.spawns[0]!.y / step) * step };
    const seen = new Map([[key(start.x, start.y), start]]);
    for (const { x, y } of seen.values()) {
      for (const [nx, ny] of [[x + step, y], [x - step, y], [x, y + step], [x, y - step]] as const) {
        if (!seen.has(key(nx, ny)) && free(nx, ny)) seen.set(key(nx, ny), { x: nx, y: ny });
      }
    }
    return seen;
  };
  const reached = walkable();

  it('todas as salas são alcançáveis a pé e não têm bolsões isolados', () => {
    for (const room of map.rooms) {
      let open = 0;
      let inside = 0;
      for (let y = Math.ceil(room.y / step) * step; y < room.y + room.height; y += step) {
        for (let x = Math.ceil(room.x / step) * step; x < room.x + room.width; x += step) {
          if (!free(x, y)) continue;
          open++;
          if (reached.has(key(x, y))) inside++;
        }
      }
      expect(open, room.label).toBeGreaterThan(500);
      expect(inside / open, `${room.label}: área alcançável`).toBeGreaterThan(0.97);
    }
  });

  it('todo objeto interativo pode ser alcançado de algum lugar', () => {
    const spots = [...reached.values()];
    for (const { id, area } of map.objects) expect(spots.some((spot) => isWithinReach(spot, area)), id).toBe(true);
  });

  it('as passagens saem em lugar livre', () => {
    for (const { id, seat } of map.objects.filter(({ kind }) => kind === 'Passage')) expect(free(seat!.x, seat!.y), id).toBe(true);
  });

  it('nenhum objeto se confunde com o vizinho: de cada área há um ponto em que ele é o mais próximo', () => {
    const spots = [...reached.values()];
    for (const { id, area } of map.objects) {
      const chosen = spots.some((spot) => {
        if (!isWithinReach(spot, area)) return false;
        const distance = distanceToObject(spot, area);
        return map.objects.every((other) => other.id === id || distanceToObject(spot, other.area) >= distance);
      });
      expect(chosen, id).toBe(true);
    }
  });
});

describe('base', () => {
  const map = loadMap(ROOM.defaultMapId);

  it('tem os dez ambientes da base', () => {
    expect(map.rooms.map(({ id }) => id).sort()).toEqual(
      ['armory', 'communications', 'corridor', 'dormitory', 'entrance', 'laboratory', 'mess', 'operations', 'storage', 'workshop'],
    );
  });

  it('todo evento que os jogadores podem resolver tem onde ser resolvido', () => {
    const solvable = new Set(map.objects.filter(({ triggers }) => triggers !== null).map(({ requires }) => requires));
    for (const event of ENVIRONMENT.spontaneous) expect(solvable.has(event), event).toBe(true);
  });
});

describe.each(OPERATIONS)('operação %s', (operation) => {
  const { mapId, minigames } = OPERATION_SPECS[operation];
  const { objects } = loadMap(mapId);
  const stations = objects.flatMap(({ id, task }) => (task === null ? [] : [{ id, minigame: task }]));

  it('tem pontos dos três minigames para a maior equipe, sem repetir tarefa', () => {
    expect(new Set(stations.map(({ minigame }) => minigame))).toEqual(new Set(minigames));
    const team = Array.from({ length: LARGEST_TEAM }, (_, i) => i);
    for (let round = 0; round < 50; round++) {
      const tasks = assignTasks(team, stations, MISSION.tasksPerMember, (max) => Math.floor(Math.random() * max));
      for (const own of tasks.values()) expect(new Set(own.map(({ minigame }) => minigame)).size).toBe(MISSION.tasksPerMember);
    }
  });

  it('tem um único ponto de decisão', () => {
    expect(objects.filter(({ kind }) => kind === 'DecisionPoint')).toHaveLength(1);
  });
});
