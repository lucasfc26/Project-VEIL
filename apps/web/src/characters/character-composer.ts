import { CHARACTER_FRAME, CHARACTER_SHEET_COLUMNS, FACINGS, type Appearance } from '@veil/game-config';
import { blendLayer, characterLayers, outlineSheet } from '@veil/shared';

const WIDTH = CHARACTER_FRAME.width * CHARACTER_SHEET_COLUMNS;
const HEIGHT = CHARACTER_FRAME.height * FACINGS.length;
const MAX_CACHED = 24;

const layers = new Map<string, Promise<ImageData>>();
const composed = new Map<string, Promise<HTMLCanvasElement>>();

export const appearanceKey = (appearance: Appearance): string => characterLayers(appearance).map(({ sheet, ramp }) => `${sheet}:${ramp?.[2] ?? ''}`).join('|');

/** Combina as camadas escolhidas em uma única spritesheet. Resultados recentes ficam em cache. */
export function composeCharacter(appearance: Appearance): Promise<HTMLCanvasElement> {
  const key = appearanceKey(appearance);
  const cached = composed.get(key);
  if (cached) {
    composed.delete(key);
    composed.set(key, cached);
    return cached;
  }
  const result = compose(appearance);
  composed.set(key, result);
  result.catch(() => composed.delete(key));
  const oldest = composed.keys().next().value;
  if (composed.size > MAX_CACHED && oldest !== undefined) composed.delete(oldest);
  return result;
}

async function compose(appearance: Appearance): Promise<HTMLCanvasElement> {
  const stack = characterLayers(appearance);
  const sheets = await Promise.all(stack.map(({ sheet }) => loadLayer(sheet)));
  const output = new ImageData(WIDTH, HEIGHT);
  stack.forEach(({ ramp }, i) => blendLayer(output.data, sheets[i]!.data, ramp));
  outlineSheet(output.data, WIDTH, HEIGHT);

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  context(canvas).putImageData(output, 0, 0);
  return canvas;
}

function loadLayer(sheet: string): Promise<ImageData> {
  let layer = layers.get(sheet);
  if (!layer) {
    layer = readPixels(`/characters/${sheet}.png`);
    layers.set(sheet, layer);
    layer.catch(() => layers.delete(sheet));
  }
  return layer;
}

async function readPixels(url: string): Promise<ImageData> {
  const image = new Image();
  image.src = url;
  await image.decode();
  if (image.width !== WIDTH || image.height !== HEIGHT) throw new Error(`${url}: esperado ${WIDTH}x${HEIGHT}, veio ${image.width}x${image.height}`);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = context(canvas);
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, WIDTH, HEIGHT);
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D indisponível neste navegador');
  return ctx;
}
