import { describe, expect, it } from 'vitest';
import { MapFormatError, nearestRoom, parseGameMap, roomAt } from './game-map.js';

const tiles = (name: string) => ({ type: 'tilelayer', name, width: 2, height: 2, data: [1, 1, 1, 1] });
const objects = (name: string, list: object[] = []) => ({ type: 'objectgroup', name, objects: list });

function mapJson(overrides: Record<string, object[]> = {}) {
  return {
    orientation: 'orthogonal', infinite: false, width: 2, height: 2, tilewidth: 32, tileheight: 32,
    layers: [
      tiles('Ground'), tiles('GroundDecoration'), tiles('AbovePlayer'),
      objects('Objects', overrides.Objects), objects('Collision', overrides.Collision),
      objects('Interaction', [{ name: 'ops', type: 'Room', x: 0, y: 0, width: 32, height: 64, properties: [{ name: 'label', value: 'Operações' }] }, ...(overrides.Interaction ?? [])]),
      objects('SpawnPoints', overrides.SpawnPoints ?? [{ x: 10, y: 10 }]), objects('Lighting', overrides.Lighting),
    ],
    tilesets: [
      { firstgid: 1, name: 'ground', tilecount: 1, image: 'ground.png' },
      {
        firstgid: 2, name: 'props', tilecount: 2,
        tiles: [
          {
            id: 0, image: 'lamp_0.png', properties: [{ name: 'sortOffset', value: -4 }],
            animation: [{ tileid: 0, duration: 100 }, { tileid: 1, duration: 150 }],
            objectgroup: { objects: [{ x: 2, y: 10, width: 6, height: 4 }] },
          },
          { id: 1, image: 'lamp_1.png' },
        ],
      },
      {
        firstgid: 10, name: 'interactive', tilecount: 3,
        tiles: [
          { id: 0, image: 'door_0.png', type: 'Door', properties: [{ name: 'states', value: 'closed=0,open=1' }], objectgroup: { objects: [{ x: 0, y: 20, width: 20, height: 4 }] } },
          { id: 1, image: 'door_1.png' },
          { id: 2, image: 'bench.png', type: 'Chair', properties: [{ name: 'label', value: 'Banco' }, { name: 'seats', value: '4,8,s;14,8,n' }] },
        ],
      },
    ],
  };
}

describe('parseGameMap', () => {
  it('posiciona objeto, colisão e animação a partir do tile', () => {
    const map = parseGameMap('t', mapJson({ Objects: [{ gid: 2, x: 20, y: 40, width: 10, height: 16 }] }));
    expect(map.props[0]).toEqual({
      x: 20, y: 24, width: 10, height: 16, flat: false, sortY: 36, states: null,
      frames: [{ image: 'lamp_0.png', durationMs: 100 }, { image: 'lamp_1.png', durationMs: 150 }],
    });
    expect(map.solids).toEqual([{ x: 22, y: 34, width: 6, height: 4 }]);
  });

  it('lê cor de luz no formato ARGB do Tiled', () => {
    const light = { x: 5, y: 6, properties: [{ name: 'color', value: '#ff55b88a' }, { name: 'radius', value: 90 }] };
    expect(parseGameMap('t', mapJson({ Lighting: [light] })).lights[0]).toMatchObject({ color: 0x55b88a, radius: 90, effect: 'steady' });
  });

  it('encontra a sala de uma posição', () => {
    const map = parseGameMap('t', mapJson());
    expect(roomAt(map, 5, 5)?.label).toBe('Operações');
    expect(roomAt(map, 50, 5)).toBeUndefined();
    expect(nearestRoom(map, 50, 5)?.label).toBe('Operações');
  });

  it('falha com mensagem clara quando o mapa está incompleto', () => {
    const json = mapJson();
    json.layers = json.layers.filter((layer) => layer.name !== 'Collision');
    expect(() => parseGameMap('t', json)).toThrow(/falta a camada de objetos "Collision"/);
    expect(() => parseGameMap('t', mapJson({ SpawnPoints: [] }))).toThrow(MapFormatError);
    expect(() => parseGameMap('t', mapJson({ Objects: [{ gid: 99, x: 0, y: 0 }] }))).toThrow(/tile inexistente/);
    expect(() => parseGameMap('t', mapJson({ Collision: [{ x: 0, y: 0, width: 0, height: 5 }] }))).toThrow(/retângulo/);
  });
});

describe('objetos interativos', () => {
  const label = (value: string) => ({ name: 'label', value });
  const door = { gid: 10, name: 'porta', x: 10, y: 40, width: 20, height: 24, properties: [label('Porta')] };
  const parse = (Objects: object[], Interaction: object[] = []) => parseGameMap('t', mapJson({ Objects, Interaction }));

  it('a porta bloqueia só enquanto fechada, por isso não entra nos sólidos fixos', () => {
    const map = parse([door]);
    expect(map.solids).toEqual([]);
    expect(map.props[0]).toMatchObject({ states: { closed: 0, open: 1 }, frames: [{ image: 'door_0.png' }, { image: 'door_1.png' }] });
    expect(map.objects[0]).toMatchObject({ id: 'porta', kind: 'Door', prop: 0, initialState: 'closed', gates: [{ x: 10, y: 36, width: 20, height: 4 }] });
  });

  it('o exemplar pode mudar o que vem do tile', () => {
    const map = parse([{ ...door, properties: [label('Aberta'), { name: 'state', value: 'open' }] }]);
    expect(map.objects[0]).toMatchObject({ label: 'Aberta', initialState: 'open' });
  });

  it('um banco vira um lugar por assento', () => {
    const [left, right] = parse([{ gid: 12, name: 'banco', x: 100, y: 60, width: 20, height: 20 }]).objects;
    expect(left).toMatchObject({ id: 'banco:1', seat: { x: 104, y: 48, facing: 0 } });
    expect(right).toMatchObject({ id: 'banco:2', seat: { x: 114, y: 48, facing: 4 } });
  });

  it('aceita objetos só com área e sons ambientes', () => {
    const map = parse([], [
      { name: 'mapa', type: 'Document', x: 1, y: 2, width: 3, height: 4, properties: [label('Mapa'), { name: 'document', value: 'plano' }] },
      { type: 'Sound', x: 5, y: 6, properties: [{ name: 'sound', value: 'radio' }, { name: 'radius', value: 90 }] },
    ]);
    expect(map.objects[0]).toMatchObject({ id: 'mapa', document: 'plano', prop: null, area: { x: 1, y: 2, width: 3, height: 4 } });
    expect(map.sounds).toEqual([{ x: 5, y: 6, sound: 'radio', radius: 90 }]);
  });

  it.each([
    ['identificador repetido', [door, door], []],
    ['estado que o tipo não tem', [{ ...door, properties: [label('x'), { name: 'state', value: 'quebrada' }] }], []],
    ['objeto sem nome visível', [{ ...door, properties: [] }], []],
    ['tipo desconhecido', [], [{ name: 'x', type: 'Trampolim', x: 0, y: 0 }]],
    ['passagem sem destino', [], [{ name: 'x', type: 'Passage', x: 0, y: 0, properties: [label('x')] }]],
    ['passagem para lugar nenhum', [], [{ name: 'x', type: 'Passage', x: 0, y: 0, properties: [label('x'), { name: 'seats', value: '0,0,s' }, { name: 'target', value: 'y' }] }]],
    ['câmera de sala inexistente', [], [{ name: 'x', type: 'SecurityCamera', x: 0, y: 0, properties: [label('x'), { name: 'views', value: 'ops,lua' }] }]],
  ])('recusa %s', (_, props, interactions) => expect(() => parse(props, interactions)).toThrow(MapFormatError));
});
