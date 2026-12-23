import type { Appearance } from '@veil/game-config';
import { blendLayer, characterLayers, outlineSheet } from '@veil/shared';
import { join } from 'node:path';
import { Raster } from '../raster.js';

/** Mesma composição que o cliente faz em tempo de execução. */
export function composeCharacter(charactersDir: string, appearance: Appearance): Raster {
  let sheet: Raster | null = null;
  for (const layer of characterLayers(appearance)) {
    const source = Raster.load(join(charactersDir, `${layer.sheet}.png`));
    sheet ??= new Raster(source.width, source.height);
    blendLayer(sheet.data, source.data, layer.ramp);
  }
  if (!sheet) throw new Error('Personagem sem camadas');
  outlineSheet(sheet.data, sheet.width, sheet.height);
  return sheet;
}
