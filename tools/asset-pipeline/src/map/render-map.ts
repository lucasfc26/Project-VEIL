import { parseGameMap } from '@veil/shared';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { z } from 'zod';
import { Raster } from '../raster.js';

const rawSchema = z.object({
  width: z.number(),
  height: z.number(),
  layers: z.array(z.object({ name: z.string(), data: z.array(z.number()).optional() })),
  tilesets: z.array(z.object({ image: z.string().optional(), columns: z.number() })),
});

/** Desenha um .tmj inteiro, sem iluminação, para revisão visual. Com `showSolids`, marca as colisões. */
export function renderMap(path: string, showSolids = false): Raster {
  const json: unknown = JSON.parse(readFileSync(path, 'utf8'));
  const raw = rawSchema.parse(json);
  const map = parseGameMap('preview', json);
  const tileset = raw.tilesets.find((candidate) => candidate.image);
  if (!tileset?.image) throw new Error('Mapa sem tileset de imagem');
  const sheet = Raster.load(resolve(dirname(path), tileset.image));
  const out = new Raster(map.width, map.height);

  const drawTiles = (name: string): void => {
    raw.layers.find((layer) => layer.name === name)?.data?.forEach((gid, i) => {
      if (gid === 0) return;
      const id = gid - 1;
      const tile = sheet.crop((id % tileset.columns) * 32, Math.floor(id / tileset.columns) * 32, 32, 32);
      out.draw(tile, (i % raw.width) * 32, Math.floor(i / raw.width) * 32);
    });
  };
  drawTiles('Ground');
  drawTiles('GroundShadow');
  drawTiles('GroundDecoration');
  const order = (flat: boolean, y: number): number => (flat ? -1e6 : 0) + y;
  const initial = new Map(map.objects.filter(({ prop }) => prop !== null).map(({ prop, initialState }) => [map.props[prop!], initialState]));
  for (const prop of [...map.props].sort((a, b) => order(a.flat, a.sortY) - order(b.flat, b.sortY))) {
    const frame = prop.states?.[initial.get(prop) ?? ''] ?? 0;
    out.draw(Raster.load(resolve(dirname(path), prop.frames[frame]!.image)), prop.x, prop.y);
  }
  drawTiles('AbovePlayer');
  for (const { area, seat, gates } of showSolids ? map.objects : []) {
    out.rect(Math.round(area.x), Math.round(area.y), Math.round(area.width), Math.round(area.height), 0xf0c040, 0.3);
    for (const gate of gates) out.rect(gate.x, gate.y, gate.width, gate.height, 0x60a0ff, 0.5);
    if (seat) out.rect(Math.round(seat.x) - 2, Math.round(seat.y) - 2, 4, 4, 0x40e0ff);
  }
  if (showSolids) for (const solid of map.solids) out.rect(solid.x, solid.y, solid.width, solid.height, 0xff4060, 0.35);
  for (const spawn of showSolids ? map.spawns : []) out.rect(spawn.x - 3, spawn.y - 3, 6, 6, 0x40ff80);
  return out;
}
