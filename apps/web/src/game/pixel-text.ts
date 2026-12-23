import type Phaser from 'phaser';

export const LABEL_FONT = 'Silkscreen';
const SIZE = 8;
const LINE_HEIGHT = 10;
const INK = 0x090e14;

let ruler: CanvasRenderingContext2D | null = null;

function measure(text: string): number {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (!ruler) throw new Error('Canvas 2D indisponível neste navegador');
  ruler.font = `${SIZE}px ${LABEL_FONT}`;
  return Math.ceil(ruler.measureText(text).width);
}

/** Desenha linhas em um canvas próprio e devolve quais pixels pertencem às letras. */
function rasterize(lines: readonly string[], width: number, height: number, left: number, top: number): boolean[] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível neste navegador');
  ctx.font = `${SIZE}px ${LABEL_FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, left, top + SIZE + i * LINE_HEIGHT));
  const { data } = ctx.getImageData(0, 0, width, height);
  return Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] ?? 0) >= 110);
}

function paint(scene: Phaser.Scene, key: string, width: number, height: number, colorAt: (index: number, x: number, y: number) => number | null): void {
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  const image = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i++) {
    const color = colorAt(i, i % width, Math.floor(i / width));
    if (color !== null) image.data.set([color >> 16, (color >> 8) & 0xff, color & 0xff, 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  texture.refresh();
}

/** Texto pequeno sem suavização: a fonte é desenhada, binarizada e contornada em 1 px. */
export function createLabelTexture(scene: Phaser.Scene, key: string, text: string, color: number): void {
  if (scene.textures.exists(key)) return;
  const width = measure(text) + 4;
  const height = SIZE + 6;
  const on = rasterize([text], width, height, 2, 2);
  paint(scene, key, width, height, (i, x) => {
    if (on[i]) return color;
    const outlined = (x > 0 && on[i - 1]) || (x < width - 1 && on[i + 1]) || on[i - width] || on[i + width];
    return outlined ? INK : null;
  });
}

const BUBBLE = { maxWidth: 132, maxLines: 4, padding: 5, tail: 4, paper: 0xddd8c3, edge: 0xa39d88 } as const;

/** Balão de fala: papel claro, letras escuras e uma ponta voltada para quem falou. */
export function createBubbleTexture(scene: Phaser.Scene, key: string, text: string): void {
  const lines = wrap(text, BUBBLE.maxWidth, BUBBLE.maxLines, measure);
  const width = Math.max(16, ...lines.map(measure)) + BUBBLE.padding * 2;
  const box = lines.length * LINE_HEIGHT + BUBBLE.padding * 2 - 1;
  const height = box + BUBBLE.tail;
  const on = rasterize(lines, width, height, BUBBLE.padding, BUBBLE.padding - 1);
  const middle = Math.floor(width / 2);
  paint(scene, key, width, height, (i, x, y) => {
    if (y >= box - 1) {
      const half = box + BUBBLE.tail - 1 - y;
      const offset = Math.abs(x - middle);
      if (offset < half) return BUBBLE.paper;
      return offset === half || y === box - 1 ? cornerless(x, y, width, box, INK) : null;
    }
    if (x === 0 || y === 0 || x === width - 1) return cornerless(x, y, width, box, INK);
    if (on[i]) return INK;
    return y === box - 2 ? BUBBLE.edge : BUBBLE.paper;
  });
}

function cornerless(x: number, y: number, width: number, box: number, color: number): number | null {
  return (x === 0 || x === width - 1) && (y === 0 || y === box - 1) ? null : color;
}

/** Quebra o texto por palavras. O que não couber termina em reticências. */
export function wrap(text: string, maxWidth: number, maxLines: number, widthOf: (text: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ').flatMap((part) => splitLong(part, maxWidth, widthOf))) {
    const joined = line ? `${line} ${word}` : word;
    if (widthOf(joined) <= maxWidth) {
      line = joined;
      continue;
    }
    lines.push(line);
    line = word;
  }
  lines.push(line);
  if (lines.length <= maxLines) return lines;
  let last = lines[maxLines - 1] ?? '';
  while (last && widthOf(`${last}…`) > maxWidth) last = last.slice(0, -1);
  return [...lines.slice(0, maxLines - 1), `${last}…`];
}

function splitLong(word: string, maxWidth: number, widthOf: (text: string) => number): string[] {
  const parts: string[] = [];
  let part = '';
  for (const letter of word) {
    if (part && widthOf(part + letter) > maxWidth) {
      parts.push(part);
      part = '';
    }
    part += letter;
  }
  return [...parts, part];
}
