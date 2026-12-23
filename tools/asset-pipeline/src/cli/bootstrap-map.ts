import { parseGameMap } from '@veil/shared';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTileset, TILESET_NAMES } from '../environment/tileset.js';
import { Blueprint } from '../map/blueprint.js';
import { buildTiledMap } from '../map/tiled-writer.js';
import { ASSETS_DIR } from '../output.js';

/**
 * Cria um mapa inicial a partir da planta: `pnpm map:bootstrap <nome|all> [--force]`. Depois disso o .tmj é a
 * fonte da verdade e deve ser editado no Tiled; por isso um mapa existente só é recriado com --force.
 */
const [wanted] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const names = wanted === 'all' ? TILESET_NAMES : TILESET_NAMES.filter((name) => name === wanted);
if (names.length === 0) {
  console.error(`Informe o mapa: ${TILESET_NAMES.join(', ')} ou all.`);
  process.exit(1);
}
const directory = join(ASSETS_DIR, 'maps');
mkdirSync(directory, { recursive: true });

for (const name of names) {
  const target = join(directory, `${name}.tmj`);
  if (existsSync(target) && !process.argv.includes('--force')) {
    console.error(`${target} já existe. Edite-o no Tiled, ou use --force para recriá-lo e perder as edições.`);
    process.exitCode = 1;
    continue;
  }
  const map = buildTiledMap(Blueprint.load(name), buildTileset(name));
  parseGameMap(name, map);
  writeFileSync(target, `${JSON.stringify(map)}\n`);
  console.log(`Mapa criado: ${target}`);
}
