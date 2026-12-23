import { TileCatalog } from './catalog.js';
import { addDecor } from './decor.js';
import { addFloors } from './floors.js';
import { FIELD_THEMES } from './themes.js';
import { addWalls } from './walls.js';

export interface Tileset {
  /** Nome do arquivo em `assets/environments`. */
  readonly name: string;
  readonly tiles: TileCatalog;
}

/** Mapas com tileset próprio. O da base é o primeiro. */
export const TILESET_NAMES: readonly string[] = ['headquarters', ...Object.keys(FIELD_THEMES)];

export function buildTileset(name: string): Tileset {
  const theme = FIELD_THEMES[name];
  const tiles = new TileCatalog();
  addFloors(tiles);
  addWalls(tiles, theme);
  addDecor(tiles, theme?.sign);
  if (theme) {
    tiles.tint(['concrete', 'plate', 'wood', 'grate', 'cap', 'face'], theme.tint);
    // Depois do tingimento: este piso já nasce nas cores do lugar.
    tiles.slice('special', theme.floor());
  } else if (name !== 'headquarters') throw new Error(`Tileset desconhecido: ${name}`);
  return { name, tiles };
}
