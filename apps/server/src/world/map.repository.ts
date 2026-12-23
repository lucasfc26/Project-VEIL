import { Inject, Injectable } from '@nestjs/common';
import { CollisionWorld } from '@veil/game-rules';
import { parseGameMap, type GameMap } from '@veil/shared';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENV, type Env } from '../config/env.js';

export interface LoadedMap {
  readonly map: GameMap;
  readonly collision: CollisionWorld;
}

/** Mapas são imutáveis: cada um é lido uma vez e compartilhado entre todas as salas. */
@Injectable()
export class MapRepository {
  private readonly loaded = new Map<string, LoadedMap>();

  constructor(@Inject(ENV) private readonly env: Env) {}

  get(mapId: string): LoadedMap {
    const cached = this.loaded.get(mapId);
    if (cached) return cached;
    const map = parseGameMap(mapId, JSON.parse(readFileSync(join(this.env.ASSETS_DIR, 'maps', `${mapId}.tmj`), 'utf8')));
    const entry = { map, collision: new CollisionWorld(map.width, map.height, map.solids) };
    this.loaded.set(mapId, entry);
    return entry;
  }
}
