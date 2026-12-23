import { CHARACTER_FRAME, CHARACTER_SHEET_COLUMNS, DEFAULT_APPEARANCE, FACINGS, type Appearance } from '@veil/game-config';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composeCharacter } from '../character/compose.js';
import { buildTileset, TILESET_NAMES } from '../environment/tileset.js';
import { renderMap } from '../map/render-map.js';
import { crest, ICONS, missionMedal } from '../match-ui.js';
import { PROPS } from '../objects/index.js';
import { ASSETS_DIR, CHARACTERS_DIR } from '../output.js';
import { Raster } from '../raster.js';

/** Folhas de contato ampliadas, só para revisão visual. Não fazem parte do jogo. */
const PREVIEW_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../preview');
const FLOOR = 0x26323c;

const CAST: Partial<Appearance>[] = [
  {},
  { skin: 'umber', hair: 'curly', hairColor: 'black', top: 'vest', topColor: 'olive', pantsColor: 'khaki', headgear: 'none', backpack: 'radio' },
  { skin: 'porcelain', hair: 'long', hairColor: 'copper', top: 'coat', topColor: 'sand', pantsColor: 'navy', backpack: 'none' },
  { skin: 'honey', hair: 'mohawk', hairColor: 'teal', top: 'hoodie', topColor: 'slate', headgear: 'none', backpack: 'none', shoesColor: 'black' },
  { skin: 'espresso', hair: 'bun', hairColor: 'black', top: 'coat', topColor: 'plum', headgear: 'headset', backpack: 'none' },
  { skin: 'sand', hair: 'short', hairColor: 'blond', top: 'jacket', topColor: 'rust', headgear: 'goggles', pantsColor: 'moss' },
  { skin: 'porcelain', hair: 'none', top: 'vest', topColor: 'slate', headgear: 'beanie', backpack: 'rucksack' },
  { skin: 'umber', hair: 'short', hairColor: 'ash', top: 'hoodie', topColor: 'olive', headgear: 'cap', backpack: 'radio' },
];

/** `pnpm preview [mapa|maps]` — sem filtro, gera tudo. */
const filter = process.argv[2];
for (const name of TILESET_NAMES.filter((map) => !filter || filter === 'maps' || filter === map)) {
  const path = join(ASSETS_DIR, `maps/${name}.tmj`);
  if (!existsSync(path)) continue;
  renderMap(path).save(join(PREVIEW_DIR, `map-${name}.png`));
  renderMap(path, true).save(join(PREVIEW_DIR, `map-${name}-solids.png`));
}
if (filter) process.exit();

const { width, height } = CHARACTER_FRAME;
const sheets = CAST.map((look) => composeCharacter(CHARACTERS_DIR, { ...DEFAULT_APPEARANCE, ...look }));

const lineup = new Raster(width * FACINGS.length, height * sheets.length).rect(0, 0, 9999, 9999, FLOOR);
sheets.forEach((sheet, row) => {
  FACINGS.forEach((_, facing) => lineup.draw(sheet.crop(0, facing * height, width, height), facing * width, row * height));
});
lineup.scaled(4).save(join(PREVIEW_DIR, 'characters-lineup.png'));

/** Todas as animações de um personagem, em faixas de 18 colunas que cabem na tela. */
const STRIP = 18;
const first = sheets[0];
for (let from = 0; first && from < CHARACTER_SHEET_COLUMNS; from += STRIP) {
  const strip = first.crop(from * width, 0, STRIP * width, first.height);
  new Raster(strip.width, strip.height).rect(0, 0, 9999, 9999, FLOOR).draw(strip, 0, 0).scaled(3).save(join(PREVIEW_DIR, `characters-motion-${from / STRIP + 1}.png`));
}

const names = Object.keys(PROPS);
const cell = { width: 136, height: 92 };
const columns = 8;
const objects = new Raster(columns * cell.width, Math.ceil(names.length / columns) * cell.height).rect(0, 0, 9999, 9999, FLOOR);
names.forEach((name, i) => {
  const frame = PROPS[name]?.frames[0];
  if (frame) objects.draw(frame, (i % columns) * cell.width + 4, Math.floor(i / columns) * cell.height + 2);
});
objects.scaled(2).save(join(PREVIEW_DIR, 'objects.png'));
const tilesets = TILESET_NAMES.map((name) => buildTileset(name).tiles.toImage());
const tallest = Math.max(...tilesets.map(({ height }) => height));
const wall = new Raster(tilesets[0]!.width * 3, tallest * 2).rect(0, 0, 9999, 9999, 0x35434e);
tilesets.forEach((sheet, i) => wall.draw(sheet, (i % 3) * sheet.width, Math.floor(i / 3) * tallest));
wall.save(join(PREVIEW_DIR, 'tilesets.png'));

const signs = new Raster(320, 52).rect(0, 0, 9999, 9999, 0x101b2a);
Object.values(ICONS).forEach((icon, i) => signs.draw(icon, 4 + i * 18, 2));
(['pending', 'current', 'success', 'failure'] as const).forEach((state, i) => signs.draw(missionMedal(state), 4 + i * 30, 21));
signs.draw(crest('resistance'), 200, 2).draw(crest('infiltrator'), 252, 2);
signs.scaled(4).save(join(PREVIEW_DIR, 'match-ui.png'));

console.log(`Folhas de contato em ${PREVIEW_DIR}`);
