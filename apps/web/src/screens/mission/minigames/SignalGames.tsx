import { checkAnswer, SYNC_STEPS, TUNING, type Wave } from '@veil/game-rules';
import { useState, type ReactNode } from 'react';
import { missionStrings as text } from '../../../app/strings-mission';
import { replaceAt, type GameProps } from './game';
import { PixelCanvas, TONE, type Paint } from './PixelCanvas';

interface DialProps {
  readonly label: string;
  readonly locked: boolean;
  readonly onTurn: (delta: 1 | -1) => void;
  readonly children: ReactNode;
}

/** Botão giratório: um passo por clique, para os dois lados. */
function Dial({ label, locked, onTurn, children }: DialProps) {
  return (
    <div className="dial" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" className="choice" disabled={locked} aria-label={`${label} −`} onClick={() => onTurn(-1)}>
        ◀
      </button>
      <output>{children}</output>
      <button type="button" className="choice" disabled={locked} aria-label={`${label} +`} onClick={() => onTurn(1)}>
        ▶
      </button>
    </div>
  );
}

const SCOPE = { width: 140, height: 52 } as const;

function drawWave(paint: Paint, { frequency, amplitude }: Wave, tone: Parameters<Paint>[4]): void {
  let previous: number | null = null;
  for (let x = 0; x < SCOPE.width; x++) {
    const y = Math.round(SCOPE.height / 2 - Math.sin((x / SCOPE.width) * Math.PI * frequency) * amplitude * 3.6);
    // Liga um ponto ao anterior, para a onda íngreme não virar pontos soltos.
    const from = previous ?? y;
    paint(x, Math.min(from, y), 1, Math.abs(from - y) + 1, tone);
    previous = y;
  }
}

/** Mantém o valor na faixa do botão. */
const turned = (value: number, delta: number, { min, max }: { readonly min: number; readonly max: number }): number => Math.min(max, Math.max(min, value + delta));

export function TuningGame({ puzzle, locked, submit }: GameProps<'tuning'>) {
  const [wave, setWave] = useState<Wave>(puzzle.start);
  const adjust = (next: Wave): void => {
    setWave(next);
    const answer = [next.frequency, next.amplitude];
    if (checkAnswer(puzzle, answer)) submit(answer);
  };
  return (
    <>
      <PixelCanvas
        {...SCOPE}
        scale={3}
        draw={(paint) => {
          paint(0, 0, SCOPE.width, SCOPE.height, TONE.ink);
          for (let x = 0; x < SCOPE.width; x += 10) paint(x, 0, 1, SCOPE.height, TONE.dark);
          for (let y = 6; y < SCOPE.height; y += 10) paint(0, y, SCOPE.width, 1, TONE.dark);
          drawWave(paint, puzzle.target, TONE.amber);
          drawWave(paint, wave, TONE.green);
        }}
      />
      <Dial label={text.frequency} locked={locked} onTurn={(delta) => adjust({ ...wave, frequency: turned(wave.frequency, delta, TUNING.frequency) })}>
        {wave.frequency}
      </Dial>
      <Dial label={text.amplitude} locked={locked} onTurn={(delta) => adjust({ ...wave, amplitude: turned(wave.amplitude, delta, TUNING.amplitude) })}>
        {wave.amplitude}
      </Dial>
    </>
  );
}

const TRACK = { step: 6, height: 12 } as const;
/** Passo do canal que fica sob a marca central. */
const CENTER = SYNC_STEPS / 2;

export function SyncGame({ puzzle, locked, submit }: GameProps<'sync'>) {
  const [shifts, setShifts] = useState<readonly number[]>(() => puzzle.offsets.map(() => 0));
  const shift = (channel: number, delta: number): void => {
    const next = replaceAt(shifts, channel, (value) => (value + delta + SYNC_STEPS) % SYNC_STEPS);
    setShifts(next);
    if (checkAnswer(puzzle, next)) submit(next);
  };
  return (
    <>
      {puzzle.offsets.map((offset, channel) => {
        const pulse = (offset + (shifts[channel] ?? 0) + CENTER) % SYNC_STEPS;
        return (
          <Dial key={channel} label={text.channel(channel)} locked={locked} onTurn={(delta) => shift(channel, delta)}>
            <PixelCanvas
              width={SYNC_STEPS * TRACK.step}
              height={TRACK.height}
              scale={3}
              draw={(paint) => {
                paint(0, 0, SYNC_STEPS * TRACK.step, TRACK.height, TONE.ink);
                paint(0, 9, SYNC_STEPS * TRACK.step, 1, TONE.petrol);
                paint(CENTER * TRACK.step, 0, TRACK.step, TRACK.height, TONE.petrol);
                paint(pulse * TRACK.step + 1, 2, TRACK.step - 2, 8, pulse === CENTER ? TONE.bright : TONE.amber);
              }}
            />
          </Dial>
        );
      })}
    </>
  );
}
