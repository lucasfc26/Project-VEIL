import { EMOTES, type Emote } from '@veil/game-config';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { EFFECTS } from '../audio/effects.js';
import { MUSIC } from '../audio/music.js';
import { CHARACTER_LAYERS, renderSheet } from '../character/sheets.js';
import { characterShadow, lightTexture } from '../effects.js';
import { buildTileset, TILESET_NAMES } from '../environment/tileset.js';
import { crest, ICONS, missionMedal } from '../match-ui.js';
import { propFrameName, PROPS } from '../objects/index.js';
import { ASSETS_DIR, characterPath, writeArt } from '../output.js';
import { button, emblem, field, panel } from '../ui.js';
import { dust, emoteBalloon, focusMarker, interactKey, objectiveMarker, smoke, spark } from '../world-ui.js';

/** `pnpm assets:generate [scene|audio|characters|<camada>]` — sem filtro, gera tudo. */
if (isMainThread) {
  const started = performance.now();
  const filter = process.argv[2];
  if (!filter || filter === 'scene') generateScene();
  if (!filter || filter === 'audio') for (const [name, create] of Object.entries({ ...EFFECTS, ...MUSIC })) writeArt(join(ASSETS_DIR, `audio/${name}.wav`), create());
  if (filter !== 'scene' && filter !== 'audio') {
    const all = Object.keys(CHARACTER_LAYERS);
    await renderCharacters(!filter || filter === 'characters' ? all : all.filter((name) => name.includes(filter)));
  }
  console.log(`Arte gerada em ${((performance.now() - started) / 1000).toFixed(1)} s`);
} else {
  parentPort?.on('message', (name: string) => {
    writeArt(characterPath(name), renderSheet(name));
    parentPort?.postMessage(name);
  });
}

function generateScene(): void {
  const save = (path: string, image: Parameters<typeof writeArt>[1]): void => writeArt(join(ASSETS_DIR, path), image);
  for (const name of TILESET_NAMES) save(`environments/${name}.png`, buildTileset(name).tiles.toImage());
  for (const [name, spec] of Object.entries(PROPS)) {
    spec.frames.forEach((frame, i) => save(`objects/${propFrameName(name, i)}.png`, frame));
  }
  save('effects/light.png', lightTexture());
  save('effects/character-shadow.png', characterShadow());
  save('effects/smoke.png', smoke());
  save('effects/dust.png', dust());
  save('effects/spark.png', spark());
  for (const emote of Object.keys(EMOTES) as Emote[]) save(`ui/emote-${emote}.png`, emoteBalloon(emote));
  save('ui/key-interact.png', interactKey());
  save('ui/marker.png', focusMarker());
  for (const kind of ['task', 'decision'] as const) save(`ui/objective-${kind}.png`, objectiveMarker(kind));
  save('ui/panel.png', panel());
  for (const state of ['idle', 'hover', 'active', 'disabled'] as const) save(`ui/button-${state}.png`, button(state));
  save('ui/field.png', field());
  save('ui/emblem.png', emblem());
  for (const [name, icon] of Object.entries(ICONS)) save(`ui/icon-${name}.png`, icon);
  for (const state of ['pending', 'current', 'success', 'failure'] as const) save(`ui/mission-${state}.png`, missionMedal(state));
  for (const faction of ['resistance', 'infiltrator'] as const) save(`ui/faction-${faction}.png`, crest(faction));
}

/** Cada camada é independente, então as spritesheets são divididas entre threads. */
async function renderCharacters(jobs: string[]): Promise<void> {
  const queue = [...jobs];
  const threads = Math.min(queue.length, Math.max(1, availableParallelism() - 2));
  await Promise.all(
    Array.from({ length: threads }, () => {
      const worker = new Worker(new URL(import.meta.url), { execArgv: process.execArgv });
      return new Promise<void>((resolve, reject) => {
        const next = (): void => {
          const job = queue.shift();
          if (job) worker.postMessage(job);
          else void worker.terminate().then(() => resolve());
        };
        worker.on('message', next);
        worker.on('error', reject);
        next();
      });
    }),
  );
}
