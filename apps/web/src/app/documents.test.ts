import { OPERATION_SPECS, ROOM } from '@veil/game-config';
import { parseGameMap } from '@veil/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { documents } from './documents';

const mapIds = [ROOM.defaultMapId, ...Object.values(OPERATION_SPECS).map(({ mapId }) => mapId)];
const maps = mapIds.map((id) => parseGameMap(id, JSON.parse(readFileSync(new URL(`../../../../assets/maps/${id}.tmj`, import.meta.url), 'utf8'))));

describe('documentos dos mapas', () => {
  const used = new Set(maps.flatMap((map) => map.objects.flatMap(({ document }) => (document === null ? [] : [document]))));

  it('todo documento citado em um mapa tem texto', () => {
    for (const id of used) expect(documents[id]?.body.length, id).toBeGreaterThan(0);
  });

  it('todo texto pode ser encontrado em algum mapa', () => {
    expect(Object.keys(documents).filter((id) => !used.has(id))).toEqual([]);
  });
});
