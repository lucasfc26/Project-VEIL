import { DEFAULT_APPEARANCE, ENVIRONMENT, OBJECT_KINDS } from '@veil/game-config';
import { CollisionWorld } from '@veil/game-rules';
import type { GameMap, MapObject } from '@veil/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { Player } from '../rooms/player.js';
import { RoomWorld } from './room-world.js';

const object = (id: string, kind: MapObject['kind'], x: number, extra: Partial<MapObject> = {}): MapObject => ({
  id, kind, label: id, area: { x, y: 100, width: 20, height: 10 }, seat: null, prop: null, gates: [], initialState: null,
  document: null, requires: null, triggers: null, target: null, views: [], task: null, ...extra,
});

const OBJECTS = [
  object('porta', 'Door', 100, { gates: [{ x: 100, y: 100, width: 20, height: 10 }], initialState: 'open' }),
  object('cadeira', 'Chair', 200, { seat: { x: 210, y: 106, facing: 4 } }),
  object('gerador', 'Generator', 300, { requires: 'POWER_OUTAGE', triggers: 'BACKUP_GENERATOR' }),
  object('quadro', 'ElectricalPanel', 400, { requires: 'VENTILATION_FAILURE', triggers: 'NONE' }),
  object('alçapão', 'Passage', 500, { seat: { x: 510, y: 110, facing: 0 }, target: 'saída' }),
  object('saída', 'Passage', 700, { seat: { x: 710, y: 110, facing: 0 }, target: 'alçapão' }),
];

let world: RoomWorld;
let players: Player[];
const at = (x: number, y = 120): Player => {
  const player = new Player(players.length + 1, `J${players.length + 1}`, DEFAULT_APPEARANCE, 'c', { x, y, facing: 0, motion: 'idle' });
  players.push(player);
  return player;
};

beforeEach(() => {
  players = [];
  const map = { objects: OBJECTS } as unknown as GameMap;
  world = new RoomWorld({ map, collision: new CollisionWorld(1000, 1000, []) }, () => 0, () => players);
});

describe('objetos', () => {
  it('recusa longe, inexistente e em uso', () => {
    const player = at(110);
    expect(world.interact(player, 'cadeira', 0)).toBe('OUT_OF_REACH');
    expect(world.interact(player, 'trono', 0)).toBe('UNAVAILABLE');
    expect(world.interact(at(210), 'cadeira', 0)).toBeNull();
    expect(world.interact(at(205), 'cadeira', 0)).toBe('BUSY');
  });

  it('sentar leva ao assento; andar devolve ao lugar de antes', () => {
    const player = at(195);
    expect(world.interact(player, 'cadeira', 0)).toBeNull();
    expect(player.snapshot()).toMatchObject({ x: 210, y: 106, facing: 4, activity: 'sit' });
    expect(world.state().busy).toEqual(['cadeira']);
    player.enqueue({ seq: 1, dx: 0, dy: 0, run: false });
    player.step(world.collision, 0);
    expect(player.using).toBe('cadeira');
    player.enqueue({ seq: 2, dx: -1, dy: 0, run: false });
    player.step(world.collision, 0);
    expect(player.snapshot()).toMatchObject({ y: 120, motion: 'walk' });
    expect(player.position.x).toBeLessThan(195);
    expect(player.snapshot()).not.toHaveProperty('activity');
    expect(world.state().busy).toEqual([]);
  });

  it('a porta fecha a passagem, mas não com alguém no vão', () => {
    const inside = at(110, 108);
    const operator = at(130, 112);
    expect(world.interact(operator, 'porta', 0)).toBe('BLOCKED');
    inside.moveTo({ x: 40, y: 108, facing: 0 });
    expect(world.interact(operator, 'porta', 0)).toBeNull();
    expect(world.state().states).toEqual({ porta: 'closed' });
    expect(world.collision.isFree({ x: 105, y: 102, width: 4, height: 4 })).toBe(false);
    // Enquanto a folha corre, ninguém mais mexe nela.
    expect(world.interact(inside, 'porta', 0)).toBe('OUT_OF_REACH');
    inside.moveTo({ x: 90, y: 108, facing: 0 });
    expect(world.interact(inside, 'porta', 0)).toBe('BUSY');
    world.advance(OBJECT_KINDS.Door.durationMs, false);
    expect(world.interact(inside, 'porta', 1000)).toBeNull();
    expect(world.collision.isFree({ x: 105, y: 102, width: 4, height: 4 })).toBe(true);
  });

  it('a passagem leva ao outro lado só ao fim do uso', () => {
    const player = at(505);
    world.interact(player, 'alçapão', 0);
    world.advance(OBJECT_KINDS.Passage.durationMs - 1, false);
    expect(player.position.x).toBe(505);
    world.advance(OBJECT_KINDS.Passage.durationMs, false);
    expect(player.position).toMatchObject({ x: 710, y: 110 });
    expect(player.using).toBeNull();
  });

  it('informa cada mudança uma única vez', () => {
    expect(world.takeChange()).toBe(false);
    world.interact(at(210), 'cadeira', 0);
    expect([world.takeChange(), world.takeChange()]).toEqual([true, false]);
  });
});

describe('consertos', () => {
  const { durationMs } = OBJECT_KINDS.Generator;

  it('o gerador só funciona na queda de energia e liga a iluminação auxiliar', () => {
    const player = at(310);
    expect(world.interact(player, 'gerador', 0)).toBe('UNAVAILABLE');
    world.environment.set('POWER_OUTAGE', 0);
    expect(world.interact(player, 'gerador', 0)).toBeNull();
    world.advance(durationMs - 1, false);
    expect(world.environment.event).toBe('POWER_OUTAGE');
    world.advance(durationMs, false);
    expect(world.environment.event).toBe('BACKUP_GENERATOR');
  });

  it('largar o conserto no meio não tem efeito', () => {
    const player = at(410);
    world.environment.set('VENTILATION_FAILURE', 0);
    world.interact(player, 'quadro', 0);
    player.enqueue({ seq: 1, dx: 1, dy: 0, run: false });
    player.step(world.collision, 100);
    world.advance(OBJECT_KINDS.ElectricalPanel.durationMs, false);
    expect(world.environment.event).toBe('VENTILATION_FAILURE');
  });

  it('o evento que acabou sozinho não volta quando o conserto termina', () => {
    const player = at(310);
    const start = ENVIRONMENT.durationMs.POWER_OUTAGE - 1000;
    world.environment.set('POWER_OUTAGE', 0);
    world.interact(player, 'gerador', start);
    world.advance(ENVIRONMENT.durationMs.POWER_OUTAGE, false);
    world.advance(start + durationMs, false);
    expect(world.environment.event).toBeNull();
  });
});
