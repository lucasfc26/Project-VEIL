import type { SoundName } from '@veil/game-config';
import { glide, note, pluck, Sound, swell } from './synth.js';

type EffectName = Exclude<SoundName, `music-${string}`>;

/** Sequência de notas curtas, a base dos sinais de interface. */
function motif(wave: 'square' | 'triangle' | 'pulse' | 'sine', notes: readonly (readonly [midi: number, start: number])[], decay: number, seconds: number): Sound {
  const sound = new Sound(seconds);
  for (const [midi, start] of notes) sound.tone(wave, note(midi), pluck(0.5, decay), start);
  return sound;
}

const footstep = (seed: number, body: number): Sound =>
  new Sound(0.16).hiss(seed, { low: 900, high: 90 }, pluck(0.9, 0.022, 0.002)).hiss(seed + 5, { low: 3200, high: 1200 }, pluck(0.25, 0.012, 0.001), 0.02).tone('sine', glide(body, body * 0.6, 0.08), pluck(0.6, 0.03));

const clank = (sound: Sound, start: number, pitch: number, gain: number): Sound =>
  sound.tone('square', pitch, pluck(gain * 0.3, 0.05, 0.001), start, 0.3).tone('sine', pitch * 2.76, pluck(gain * 0.4, 0.09, 0.001), start, 0.4).hiss(Math.round(pitch), { low: 5000, high: 900 }, pluck(gain * 0.5, 0.02, 0.001), start, 0.1);

/** Efeitos sintetizados do zero. O volume relativo entre eles já vem equilibrado pelo pico. */
export const EFFECTS: Record<EffectName, () => Sound> = {
  'loop-machine': () => {
    const sound = new Sound(3.4);
    sound.tone('saw', 47, (t) => 0.16 + 0.05 * Math.sin(t * Math.PI * 12)).tone('triangle', 94, 0.22).hiss(11, { low: 420, high: 60 }, (t) => 0.5 + 0.3 * Math.sin(t * Math.PI * 24));
    return sound.loop(0.4).normalize(0.5);
  },
  'loop-computers': () => {
    const sound = new Sound(6.5).hiss(21, { low: 700, high: 200 }, 0.12).tone('sine', 118, 0.08).tone('sine', 236.5, 0.03);
    for (const [start, midi] of [[0.9, 96], [1.05, 91], [2.7, 98], [3.9, 93], [4.02, 96], [4.14, 100], [5.4, 91]] as const) sound.tone('square', note(midi), pluck(0.018, 0.03), start, 0.2);
    return sound.loop(0.5).normalize(0.35);
  },
  'loop-radio': () => {
    const sound = new Sound(7.5).hiss(31, { low: (t) => 1500 + 900 * Math.sin(t * 1.7), high: 400 }, (t) => 0.3 + 0.12 * Math.sin(t * 3.1));
    // Portadora e pulsos em código, ao fundo do chiado.
    for (const [start, length] of [[0.8, 0.07], [1.0, 0.07], [1.2, 0.2], [1.6, 0.07], [3.4, 0.2], [3.75, 0.07], [3.95, 0.2], [5.5, 0.07], [5.7, 0.07], [5.9, 0.07]] as const) sound.tone('sine', 740, swell(0.12, length, 0.008, 0.008), start, length);
    return sound.tone('sine', (t) => 420 + 60 * Math.sin(t * 0.9), 0.012).loop(0.5).normalize(0.4);
  },
  'loop-fridge': () => new Sound(3.5).tone('triangle', 58, 0.4).tone('sine', 116.4, 0.2).hiss(41, { low: 260 }, 0.35).loop(0.5).normalize(0.35),
  'loop-ventilation': () => new Sound(5).hiss(51, { low: (t) => 620 + 120 * Math.sin(t * 1.9), high: 120 }, 0.5).tone('sine', 73, 0.05).loop(0.8).normalize(0.35),
  'loop-alarm': () => {
    const sound = new Sound(2.4);
    for (const start of [0, 1.2]) sound.tone('triangle', glide(392, 523, 0.5), swell(0.5, 0.6, 0.05, 0.12), start, 0.6).tone('triangle', glide(523, 392, 0.5), swell(0.4, 0.55, 0.05, 0.2), start + 0.6, 0.55);
    return sound.normalize(0.45);
  },
  'step-1': () => footstep(101, 120).normalize(0.5),
  'step-2': () => footstep(102, 105).normalize(0.45),
  'step-3': () => footstep(103, 132).normalize(0.48),
  door: () => clank(new Sound(0.75).tone('saw', glide(90, 210, 0.35), swell(0.14, 0.42, 0.04, 0.08), 0, 0.42).hiss(61, { low: 2400, high: 500 }, swell(0.4, 0.42, 0.03, 0.1), 0, 0.42), 0.42, 160, 1).normalize(0.7),
  locker: () => clank(clank(new Sound(0.6), 0, 420, 0.7), 0.13, 290, 1).tone('sine', (t) => 640 + 200 * Math.sin(t * 40), pluck(0.05, 0.1), 0.03, 0.2).normalize(0.55),
  machine: () => new Sound(1.9).hiss(71, { low: 1800, high: 300 }, swell(0.5, 1.6, 0.1, 0.5)).tone('triangle', 100, swell(0.25, 1.5, 0.08, 0.3)).tone('square', note(88), pluck(0.12, 0.08), 1.62).normalize(0.5),
  computer: () => motif('square', [[79, 0], [84, 0.06], [91, 0.12]], 0.035, 0.32).normalize(0.35),
  paper: () => new Sound(0.45).hiss(81, { low: 6000, high: 1500 }, (t) => 0.5 * Math.abs(Math.sin(t * 21)) * Math.exp(-t * 5)).normalize(0.45),
  sit: () => new Sound(0.35).hiss(91, { low: 800, high: 80 }, pluck(0.7, 0.05)).tone('sine', glide(170, 90, 0.15), pluck(0.3, 0.05)).normalize(0.45),
  repair: () => {
    const sound = new Sound(1.6);
    for (const [start, pitch, gain] of [[0, 510, 0.8], [0.22, 470, 0.6], [0.62, 520, 0.9], [0.84, 480, 0.6], [1.2, 610, 0.5]] as const) clank(sound, start, pitch, gain);
    return sound.normalize(0.5);
  },
  passage: () => clank(new Sound(1.1).hiss(111, { low: glide(300, 1100, 0.7), high: 70 }, swell(0.6, 0.9, 0.2, 0.4)), 0.02, 130, 1.2).normalize(0.65),
  spark: () => new Sound(0.35).hiss(121, { high: 1800 }, (t) => (Math.floor(t * 90) % 3 === 0 ? 0.8 : 0.1) * Math.exp(-t * 11)).normalize(0.5),
  hiss: () => new Sound(1.8).hiss(131, { low: 5200, high: 900 }, swell(0.6, 1.8, 0.05, 1.5)).normalize(0.5),
  'power-down': () => new Sound(1.7).tone('saw', glide(220, 28, 1.3), swell(0.35, 1.5, 0.01, 0.8)).tone('triangle', glide(440, 40, 1.2), swell(0.35, 1.4, 0.01, 0.7)).hiss(141, { low: glide(3000, 120, 1) }, pluck(0.4, 0.35)).normalize(0.7),
  'power-up': () => new Sound(1.5).tone('saw', glide(35, 190, 1), swell(0.3, 1.4, 0.2, 0.5)).tone('triangle', glide(60, 380, 1), swell(0.35, 1.4, 0.2, 0.4)).tone('square', note(84), pluck(0.08, 0.1), 1).normalize(0.6),
  click: () => new Sound(0.07).tone('square', 880, pluck(0.3, 0.012, 0.001)).hiss(151, { low: 5000, high: 1500 }, pluck(0.3, 0.006, 0.001)).normalize(0.3),
  notify: () => motif('triangle', [[76, 0], [71, 0.09]], 0.08, 0.4).normalize(0.45),
  chat: () => motif('triangle', [[83, 0], [88, 0.05]], 0.04, 0.22).normalize(0.3),
  emote: () => motif('pulse', [[79, 0], [86, 0.045]], 0.03, 0.18).normalize(0.28),
  phase: () => motif('triangle', [[62, 0], [69, 0.14], [74, 0.28]], 0.2, 0.95).echo(0.16, 0.4, 2).normalize(0.5),
  vote: () => clank(new Sound(0.3), 0, 240, 1).normalize(0.45),
  reveal: () => new Sound(2.4).tone('triangle', note(38), swell(0.5, 2.3, 0.02, 1.6)).tone('triangle', note(45), swell(0.3, 2.2, 0.3, 1.4)).tone('sine', note(53), swell(0.25, 2, 0.7, 1), 0.3).hiss(161, { low: 400 }, swell(0.3, 1.5, 0.6, 0.6)).normalize(0.6),
  approved: () => motif('triangle', [[67, 0], [71, 0.1], [74, 0.2]], 0.14, 0.65).normalize(0.5),
  rejected: () => motif('triangle', [[67, 0], [63, 0.12], [60, 0.24]], 0.14, 0.7).normalize(0.5),
  success: () => motif('pulse', [[62, 0], [66, 0.12], [69, 0.24], [74, 0.36], [78, 0.5]], 0.26, 1.5).echo(0.18, 0.4, 2).normalize(0.5),
  failure: () => new Sound(1.7).tone('saw', glide(note(50), note(49), 1), swell(0.25, 1.6, 0.02, 1)).tone('triangle', note(43), swell(0.5, 1.6, 0.02, 1.1)).tone('triangle', note(44), swell(0.35, 1.5, 0.1, 1)).hiss(171, { low: 300 }, pluck(0.8, 0.2)).normalize(0.55),
  victory: () => motif('pulse', [[62, 0], [62, 0.16], [69, 0.32], [66, 0.56], [69, 0.72], [74, 0.88], [78, 1.2], [81, 1.36]], 0.35, 2.6).tone('triangle', note(50), swell(0.4, 2.4, 0.05, 1.2)).echo(0.2, 0.4, 3).normalize(0.55),
  defeat: () => motif('triangle', [[62, 0], [60, 0.3], [57, 0.6], [53, 1]], 0.5, 2.6).tone('triangle', note(38), swell(0.4, 2.4, 0.05, 1.4)).echo(0.24, 0.4, 3).normalize(0.55),
};
