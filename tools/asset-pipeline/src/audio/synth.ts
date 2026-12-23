import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const SAMPLE_RATE = 22_050;

type Wave = 'sine' | 'triangle' | 'square' | 'pulse' | 'saw';
/** Valor fixo ou função do tempo, em segundos. */
type Curve = number | ((t: number) => number);

const at = (curve: Curve, t: number): number => (typeof curve === 'number' ? curve : curve(t));

/** Ruído determinístico: gerar de novo produz exatamente o mesmo arquivo. */
function noise(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) / 0xffffffff) * 2 - 1;
  };
}

function shape(wave: Wave, phase: number): number {
  const p = phase - Math.floor(phase);
  if (wave === 'sine') return Math.sin(p * Math.PI * 2);
  if (wave === 'triangle') return 1 - 4 * Math.abs(p - 0.5);
  if (wave === 'saw') return p * 2 - 1;
  return p < (wave === 'pulse' ? 0.25 : 0.5) ? 1 : -1;
}

/** Trecho de áudio mono. As operações alteram o próprio trecho e o devolvem. */
export class Sound {
  readonly samples: Float32Array;

  constructor(readonly seconds: number) {
    this.samples = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  }

  tone(wave: Wave, frequency: Curve, gain: Curve, start = 0, seconds = this.seconds - start): this {
    let phase = 0;
    return this.fill(start, seconds, (t) => {
      phase += at(frequency, t) / SAMPLE_RATE;
      return shape(wave, phase) * at(gain, t);
    });
  }

  /** Ruído filtrado: `low` corta os agudos acima e `high` os graves abaixo da frequência dada. */
  hiss(seed: number, filter: { readonly low?: Curve; readonly high?: Curve }, gain: Curve, start = 0, seconds = this.seconds - start): this {
    const next = noise(seed);
    let low = 0;
    let floor = 0;
    return this.fill(start, seconds, (t) => {
      const cut = 1 - Math.exp((-2 * Math.PI * at(filter.low ?? SAMPLE_RATE, t)) / SAMPLE_RATE);
      low += (next() - low) * cut;
      floor += (low - floor) * (1 - Math.exp((-2 * Math.PI * at(filter.high ?? 0, t)) / SAMPLE_RATE));
      return (low - floor) * at(gain, t);
    });
  }

  mix(other: Sound, start = 0, gain = 1): this {
    const offset = Math.round(start * SAMPLE_RATE);
    // O que passa do fim volta ao começo: laços ficam sem emenda.
    for (let i = 0; i < other.samples.length; i++) {
      const target = (offset + i) % this.samples.length;
      this.samples[target]! += other.samples[i]! * gain;
    }
    return this;
  }

  /** Eco curto e escuro, como em uma galeria de concreto. Dá a volta, para servir a laços. */
  echo(delay: number, feedback: number, repeats: number): this {
    const dry = Float32Array.from(this.samples);
    const size = dry.length;
    let wet = dry;
    for (let n = 1; n <= repeats; n++) {
      const shift = Math.round(delay * n * SAMPLE_RATE) % size;
      const next = new Float32Array(size);
      let smooth = 0;
      for (let i = 0; i < size; i++) {
        smooth += (wet[i]! - smooth) * 0.45;
        next[i] = smooth * feedback;
      }
      for (let i = 0; i < size; i++) this.samples[(i + shift) % size]! += next[i]!;
      wet = next;
    }
    return this;
  }

  /** Une o fim ao começo com uma transição, para repetir sem estalo. Encurta o trecho. */
  loop(fade: number): Sound {
    const overlap = Math.round(fade * SAMPLE_RATE);
    const out = new Sound((this.samples.length - overlap) / SAMPLE_RATE);
    out.samples.set(this.samples.subarray(0, out.samples.length));
    for (let i = 0; i < overlap; i++) {
      const t = i / overlap;
      out.samples[i] = this.samples[i]! * Math.sqrt(t) + this.samples[out.samples.length + i]! * Math.sqrt(1 - t);
    }
    return out;
  }

  normalize(peak: number): this {
    const highest = this.samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    if (highest > 0) for (let i = 0; i < this.samples.length; i++) this.samples[i]! *= peak / highest;
    return this;
  }

  save(path: string): void {
    const data = Buffer.alloc(44 + this.samples.length * 2);
    data.write('RIFF', 0);
    data.writeUInt32LE(data.length - 8, 4);
    data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16);
    data.writeUInt16LE(1, 20);
    data.writeUInt16LE(1, 22);
    data.writeUInt32LE(SAMPLE_RATE, 24);
    data.writeUInt32LE(SAMPLE_RATE * 2, 28);
    data.writeUInt16LE(2, 32);
    data.writeUInt16LE(16, 34);
    data.write('data', 36);
    data.writeUInt32LE(this.samples.length * 2, 40);
    this.samples.forEach((value, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32_767), 44 + i * 2));
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }

  private fill(start: number, seconds: number, sample: (t: number) => number): this {
    const from = Math.round(start * SAMPLE_RATE);
    const count = Math.min(this.samples.length - from, Math.round(seconds * SAMPLE_RATE));
    for (let i = 0; i < count; i++) this.samples[from + i]! += sample(i / SAMPLE_RATE);
    return this;
  }
}

/** Ataque rápido e queda exponencial. */
export const pluck = (gain: number, decay: number, attack = 0.004): ((t: number) => number) => (t) => gain * Math.min(1, t / attack) * Math.exp(-t / decay);

/** Sobe, sustenta e desce suavemente ao longo de `seconds`. */
export const swell = (gain: number, seconds: number, attack: number, release: number): ((t: number) => number) => (t) =>
  gain * Math.min(1, t / attack) * Math.min(1, Math.max(0, seconds - t) / release);

/** Frequência de uma nota MIDI (69 = lá 440 Hz). */
export const note = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export const glide = (from: number, to: number, seconds: number): ((t: number) => number) => (t) => from * (to / from) ** Math.min(1, t / seconds);
