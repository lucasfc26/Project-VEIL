import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';

/** Superfície RGBA de pixel art. Coordenadas fora dos limites são ignoradas. */
export class Raster {
  readonly data: Uint8ClampedArray;

  constructor(
    readonly width: number,
    readonly height: number,
    data?: Uint8ClampedArray,
  ) {
    this.data = data ?? new Uint8ClampedArray(width * height * 4);
  }

  static load(path: string): Raster {
    const png = PNG.sync.read(readFileSync(path));
    return new Raster(png.width, png.height, new Uint8ClampedArray(png.data));
  }

  save(path: string): void {
    mkdirSync(dirname(path), { recursive: true });
    const png = new PNG({ width: this.width, height: this.height });
    png.data = Buffer.from(this.data);
    writeFileSync(path, PNG.sync.write(png, { deflateLevel: 9 }));
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  alphaAt(x: number, y: number): number {
    return this.inside(x, y) ? (this.data[(y * this.width + x) * 4 + 3] ?? 0) : 0;
  }

  colorAt(x: number, y: number): number {
    const i = (y * this.width + x) * 4;
    return ((this.data[i] ?? 0) << 16) | ((this.data[i + 1] ?? 0) << 8) | (this.data[i + 2] ?? 0);
  }

  /** Escreve um pixel. Com `alpha` < 1 mistura sobre o que já existe. */
  set(x: number, y: number, color: number, alpha = 1): this {
    if (!this.inside(x, y)) return this;
    const i = (y * this.width + x) * 4;
    const below = (this.data[i + 3] ?? 0) / 255;
    const out = alpha + below * (1 - alpha);
    if (out === 0) return this;
    const mix = (channel: number, value: number): number =>
      (value * alpha + (this.data[i + channel] ?? 0) * below * (1 - alpha)) / out;
    this.data[i] = mix(0, color >> 16);
    this.data[i + 1] = mix(1, (color >> 8) & 0xff);
    this.data[i + 2] = mix(2, color & 0xff);
    this.data[i + 3] = out * 255;
    return this;
  }


  rect(x: number, y: number, width: number, height: number, color: number, alpha = 1): this {
    for (let py = y; py < y + height; py++) for (let px = x; px < x + width; px++) this.set(px, py, color, alpha);
    return this;
  }

  hline(x: number, y: number, length: number, color: number, alpha = 1): this {
    return this.rect(x, y, length, 1, color, alpha);
  }

  vline(x: number, y: number, length: number, color: number, alpha = 1): this {
    return this.rect(x, y, 1, length, color, alpha);
  }

  line(x0: number, y0: number, x1: number, y1: number, color: number, alpha = 1): this {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      this.set(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), color, alpha);
    }
    return this;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: number, alpha = 1): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.set(x, y, color, alpha);
      }
    }
    return this;
  }

  /** Copia `source` respeitando a transparência. */
  draw(source: Raster, dx: number, dy: number): this {
    for (let y = 0; y < source.height; y++) {
      for (let x = 0; x < source.width; x++) {
        const alpha = source.alphaAt(x, y);
        if (alpha > 0) this.set(dx + x, dy + y, source.colorAt(x, y), alpha / 255);
      }
    }
    return this;
  }

  crop(x: number, y: number, width: number, height: number): Raster {
    const out = new Raster(width, height);
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const alpha = this.alphaAt(x + px, y + py);
        if (alpha > 0) out.set(px, py, this.colorAt(x + px, y + py), alpha / 255);
      }
    }
    return out;
  }

  scaled(factor: number): Raster {
    const out = new Raster(this.width * factor, this.height * factor);
    for (let y = 0; y < out.height; y++) {
      for (let x = 0; x < out.width; x++) {
        const from = (Math.floor(y / factor) * this.width + Math.floor(x / factor)) * 4;
        out.data.set(this.data.subarray(from, from + 4), (y * out.width + x) * 4);
      }
    }
    return out;
  }

  /** Traço de 1 px por fora da silhueta. */
  outline(color: number): this {
    const solid = Array.from({ length: this.width * this.height }, (_, i) => (this.data[i * 4 + 3] ?? 0) > 200);
    const at = (x: number, y: number): boolean => this.inside(x, y) && (solid[y * this.width + x] ?? false);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.set(x, y, color);
      }
    }
    return this;
  }
}

/** Gerador determinístico: a mesma semente sempre produz a mesma arte. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
