import { Raster } from '../raster.js';

export const TILE = 32;
const COLUMNS = 16;

/** Tileset em construção: cada tile tem um nome estável e recebe um índice pela ordem de criação. */
export class TileCatalog {
  private readonly tiles: Raster[] = [];
  private readonly indexByName = new Map<string, number>();

  add(name: string, tile: Raster): void {
    if (this.indexByName.has(name)) throw new Error(`Tile duplicado: ${name}`);
    this.indexByName.set(name, this.tiles.length);
    this.tiles.push(tile);
  }

  draw(name: string, paint: (c: Raster) => void): void {
    const tile = new Raster(TILE, TILE);
    paint(tile);
    this.add(name, tile);
  }

  /** Fatia uma textura maior em tiles `nome_coluna_linha`. */
  slice(name: string, texture: Raster): void {
    for (let row = 0; row < texture.height / TILE; row++) {
      for (let col = 0; col < texture.width / TILE; col++) {
        this.add(`${name}_${col}_${row}`, texture.crop(col * TILE, row * TILE, TILE, TILE));
      }
    }
  }

  /** Multiplica os canais de cor dos tiles cujo nome começa com um dos prefixos. */
  tint(prefixes: readonly string[], [red, green, blue]: readonly [number, number, number]): void {
    for (const [name, index] of this.indexByName) {
      const tile = this.tiles[index];
      if (!tile || !prefixes.some((prefix) => name.startsWith(prefix))) continue;
      for (let i = 0; i < tile.data.length; i += 4) {
        tile.data[i] = (tile.data[i] ?? 0) * red;
        tile.data[i + 1] = (tile.data[i + 1] ?? 0) * green;
        tile.data[i + 2] = (tile.data[i + 2] ?? 0) * blue;
      }
    }
  }

  index(name: string): number {
    const index = this.indexByName.get(name);
    if (index === undefined) throw new Error(`Tile inexistente: ${name}`);
    return index;
  }

  get size(): number {
    return this.tiles.length;
  }

  get columns(): number {
    return COLUMNS;
  }

  names(): string[] {
    return [...this.indexByName.keys()];
  }

  toImage(): Raster {
    const image = new Raster(COLUMNS * TILE, Math.ceil(this.tiles.length / COLUMNS) * TILE);
    this.tiles.forEach((tile, i) => image.draw(tile, (i % COLUMNS) * TILE, Math.floor(i / COLUMNS) * TILE));
    return image;
  }
}
