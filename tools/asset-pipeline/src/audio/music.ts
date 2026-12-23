import { note, pluck, Sound, swell } from './synth.js';

interface Track {
  /** Um acorde por compasso, em notas MIDI, do mais grave ao mais agudo. */
  readonly chords: readonly (readonly number[])[];
  readonly barSeconds: number;
  /** Grau do acorde tocado em cada tempo do compasso; `null` é pausa. */
  readonly arpeggio: readonly (number | null)[];
  /** Linha aguda e esparsa: compasso, tempo dentro dele (0 a 1) e nota. */
  readonly lead: readonly (readonly [bar: number, beat: number, midi: number])[];
  readonly pulse: boolean;
}

/** Tema da base: ré menor lento, com espaço para o som do ambiente. */
const BASE: Track = {
  chords: [[38, 57, 60, 65], [34, 58, 62, 65], [41, 57, 60, 64], [36, 55, 59, 64], [38, 57, 62, 65], [31, 58, 62, 67], [33, 57, 61, 64], [33, 55, 61, 64]],
  barSeconds: 4.8,
  arpeggio: [1, null, 2, null, 3, null, 2, null],
  lead: [[0, 0.5, 77], [1, 0.25, 74], [2, 0.5, 72], [3, 0.5, 71], [4, 0.5, 77], [4, 0.75, 81], [5, 0.5, 79], [6, 0.5, 76], [7, 0.25, 73]],
  pulse: false,
};

/** Tema das reuniões e votações: mesmo tom, com pulso grave e intervalos apertados. */
const TENSION: Track = {
  chords: [[38, 57, 62, 65], [38, 58, 62, 64], [39, 58, 63, 67], [37, 57, 61, 64], [38, 57, 62, 65], [34, 58, 62, 65], [39, 55, 63, 67], [33, 57, 61, 67]],
  barSeconds: 2.9,
  arpeggio: [1, 2, null, 3, null, 2, 1, null],
  lead: [[1, 0.5, 76], [3, 0.5, 73], [5, 0.25, 77], [5, 0.75, 74], [7, 0.5, 70]],
  pulse: true,
};

function render({ chords, barSeconds, arpeggio, lead, pulse }: Track): Sound {
  const track = new Sound(chords.length * barSeconds);
  const beat = barSeconds / arpeggio.length;
  chords.forEach((chord, bar) => {
    const start = bar * barSeconds;
    const length = barSeconds * 1.25;
    // Cama harmônica: cada voz levemente desafinada em duas, para respirar.
    const pad = new Sound(length);
    chord.slice(1).forEach((midi, voice) => {
      for (const detune of [-0.06, 0.05]) pad.tone('triangle', note(midi + detune), swell(0.055, length, barSeconds * 0.35, barSeconds * 0.4 + voice * 0.05));
    });
    track.mix(pad, start);
    const bass = new Sound(barSeconds);
    if (pulse) for (let i = 0; i < 4; i++) bass.tone('triangle', note(chord[0]!), pluck(i === 3 ? 0.12 : 0.2, 0.16, 0.01), (i * barSeconds) / 4, barSeconds / 4);
    else bass.tone('triangle', note(chord[0]!), swell(0.17, barSeconds, 0.08, barSeconds * 0.6));
    track.mix(bass, start);
    arpeggio.forEach((degree, i) => {
      if (degree === null) return;
      track.mix(new Sound(0.9).tone('pulse', note(chord[degree]! + 12), pluck(0.032, 0.2, 0.008)), start + i * beat);
    });
  });
  for (const [bar, position, midi] of lead) track.mix(new Sound(2.4).tone('sine', (t) => note(midi) * (1 + 0.004 * Math.sin(t * 30)), pluck(0.09, 0.7, 0.03)), (bar + position) * barSeconds);
  return track.echo(0.38, 0.45, 4).normalize(0.6);
}

export const MUSIC = {
  'music-base': () => render(BASE),
  'music-tension': () => render(TENSION),
};
