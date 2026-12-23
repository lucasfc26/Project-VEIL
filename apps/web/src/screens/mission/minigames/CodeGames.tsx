import { Button } from '@veil/ui';
import { useEffect, useState } from 'react';
import { missionStrings as text } from '../../../app/strings-mission';
import type { GameProps } from './game';
import { PixelCanvas, TONE } from './PixelCanvas';

/** Símbolos do código, em bitmaps de 7×7. */
const SYMBOLS = [
  ['...#...', '..###..', '.##.##.', '##...##', '.##.##.', '..###..', '...#...'],
  ['#######', '.....##', '...##..', '.##....', '...##..', '.....##', '#######'],
  ['##...##', '##...##', '#######', '...#...', '...#...', '..###..', '..###..'],
  ['.#####.', '##...##', '#..#..#', '#.###.#', '#..#..#', '##...##', '.#####.'],
  ['###.###', '#.#.#.#', '###.###', '...#...', '###.###', '#.#.#.#', '###.###'],
  ['...#...', '..##...', '.######', '#######', '.######', '..##...', '...#...'],
  ['#.....#', '.#...#.', '..#.#..', '#######', '..#.#..', '.#...#.', '#.....#'],
  ['#######', '#.....#', '#.###.#', '#.#.#.#', '#.###..', '#......', '#######'],
] as const;

/** Lista preenchida um valor por vez. Entrega sozinha ao completar. */
function useSteps(length: number, submit: (answer: readonly number[]) => void) {
  const [steps, setSteps] = useState<readonly number[]>([]);
  const push = (value: number): void => {
    if (steps.length >= length) return;
    const next = [...steps, value];
    setSteps(next);
    if (next.length === length) submit(next);
  };
  return { steps, push, clear: () => setSteps([]) };
}

function Glyph({ symbol }: { readonly symbol: number }) {
  return (
    <PixelCanvas
      width={9}
      height={9}
      scale={4}
      draw={(paint) => SYMBOLS[symbol]?.forEach((row, y) => [...row].forEach((pixel, x) => pixel === '#' && paint(x + 1, y + 1, 1, 1, TONE.amber)))}
    />
  );
}

export function CipherGame({ puzzle, locked, submit }: GameProps<'cipher'>) {
  const { steps, push, clear } = useSteps(puzzle.message.length, submit);
  return (
    <>
      <ul className="cipher__key">
        {puzzle.key.map((digit, symbol) => (
          <li key={symbol}>
            <Glyph symbol={symbol} />
            {digit}
          </li>
        ))}
      </ul>
      <p className="cipher__shift">{text.key(puzzle.shift)}</p>
      <ol className="cipher__message" aria-label={text.message}>
        {puzzle.message.map((symbol, i) => (
          <li key={i} className={i === steps.length ? 'is-next' : ''}>
            <Glyph symbol={symbol} />
            <strong>{steps[i] ?? '_'}</strong>
          </li>
        ))}
      </ol>
      <div className="keypad">
        {Array.from({ length: 10 }, (_, digit) => (
          <button key={digit} type="button" className="choice" disabled={locked} onClick={() => push(digit)}>
            {digit}
          </button>
        ))}
      </div>
      <Button className="device__extra" disabled={locked || steps.length === 0} onClick={clear}>
        {text.clear}
      </Button>
    </>
  );
}

export function SequenceGame({ puzzle, locked, submit }: GameProps<'sequence'>) {
  const { steps, push, clear } = useSteps(puzzle.items.length, submit);
  return (
    <>
      <div className="packets">
        {puzzle.items.map((value, i) => {
          const order = steps.indexOf(i);
          return (
            <button key={value} type="button" className="packet" disabled={locked || order >= 0} aria-label={text.packet(value)} onClick={() => push(i)}>
              <strong>{value}</strong>
              <small>{order >= 0 ? `${order + 1}º` : ' '}</small>
            </button>
          );
        })}
      </div>
      <Button className="device__extra" disabled={locked || steps.length === 0} onClick={clear}>
        {text.clear}
      </Button>
    </>
  );
}

/** Cada luz da demonstração: tempo acesa e o ciclo completo, com a pausa. */
const FLASH_MS = { on: 480, cycle: 700, before: 600 } as const;

export function ShutdownGame({ puzzle, locked, submit }: GameProps<'shutdown'>) {
  const { steps, push, clear } = useSteps(puzzle.order.length, submit);
  const [showing, setShowing] = useState(0);
  const [flash, setFlash] = useState<number | null>(null);
  const [isWatching, setWatching] = useState(true);

  useEffect(() => {
    const timers = puzzle.order.flatMap((button, i) => {
      const start = FLASH_MS.before + i * FLASH_MS.cycle;
      return [setTimeout(() => setFlash(button), start), setTimeout(() => setFlash(null), start + FLASH_MS.on)];
    });
    timers.push(setTimeout(() => setWatching(false), FLASH_MS.before + puzzle.order.length * FLASH_MS.cycle));
    return () => timers.forEach(clearTimeout);
  }, [puzzle, showing]);

  const replay = (): void => {
    clear();
    setFlash(null);
    setWatching(true);
    setShowing(showing + 1);
  };
  return (
    <>
      <div className="lights lights--shutdown">
        {Array.from({ length: puzzle.buttons }, (_, i) => (
          <button key={i} type="button" disabled={locked || isWatching} aria-label={text.button(i)} aria-pressed={flash === i} onClick={() => push(i)}>
            <PixelCanvas
              width={22}
              height={18}
              scale={4}
              draw={(paint) => {
                const on = flash === i;
                paint(0, 0, 22, 18, TONE.ink);
                paint(1, 1, 20, 16, TONE.steel);
                paint(3, 3, 16, 12, on ? TONE.amber : TONE.dark);
                if (on) paint(4, 4, 6, 2, TONE.paper);
              }}
            />
          </button>
        ))}
      </div>
      <p className="lights__status" role="status">
        {isWatching ? text.watch : `${text.yourTurn} ${steps.length}/${puzzle.order.length}`}
      </p>
      <Button className="device__extra" disabled={locked || isWatching} onClick={replay}>
        {text.replay}
      </Button>
    </>
  );
}
