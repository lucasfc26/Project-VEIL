import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../../assets');
export const CHARACTERS_DIR = join(ASSETS_DIR, 'characters');

export const characterPath = (name: string): string => join(CHARACTERS_DIR, `${name}.png`);

/**
 * Arquivos listados em `assets/hand-made.json` foram substituídos por arte final
 * e nunca são sobrescritos pelo gerador.
 */
const handMadeFile = join(ASSETS_DIR, 'hand-made.json');
const handMade = new Set<string>(existsSync(handMadeFile) ? (JSON.parse(readFileSync(handMadeFile, 'utf8')) as string[]) : []);

export function writeArt(path: string, file: { save(path: string): void }): void {
  const name = relative(ASSETS_DIR, path).replaceAll('\\', '/');
  if (handMade.has(name)) {
    console.log(`mantido (arte final): ${name}`);
    return;
  }
  file.save(path);
}
