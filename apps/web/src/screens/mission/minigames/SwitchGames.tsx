import { checkAnswer, pressLights, sumLoads } from '@veil/game-rules';
import { useState } from 'react';
import { missionStrings as text } from '../../../app/strings-mission';
import { replaceAt, type GameProps } from './game';
import { PixelCanvas, TONE } from './PixelCanvas';

const GAUGE = { width: 104, height: 10 } as const;

/** Chaves que começam desligadas. Entrega sozinho assim que a combinação serve. */
function useSwitches({ puzzle, submit }: GameProps<'breakers'> | GameProps<'panel'>, count: number) {
  const [switches, setSwitches] = useState<readonly number[]>(() => Array.from({ length: count }, () => 0));
  const flip = (index: number): void => {
    const next = replaceAt(switches, index, (value) => 1 - value);
    setSwitches(next);
    if (checkAnswer(puzzle, next)) submit(next);
  };
  return [switches, flip] as const;
}

export function BreakersGame(props: GameProps<'breakers'>) {
  const { loads, target } = props.puzzle;
  const [switches, flip] = useSwitches(props, loads.length);
  const sum = sumLoads(loads, switches);
  const total = loads.reduce((all, load) => all + load, 0);
  const at = (value: number): number => Math.round((value / total) * (GAUGE.width - 2));
  return (
    <>
      <div className="breakers">
        {loads.map((load, i) => (
          <button key={load} type="button" className="breaker" disabled={props.locked} aria-pressed={switches[i] === 1} onClick={() => flip(i)}>
            <PixelCanvas
              width={14}
              height={24}
              scale={3}
              draw={(paint) => {
                const on = switches[i] === 1;
                paint(0, 0, 14, 24, TONE.ink);
                paint(1, 1, 12, 22, TONE.dark);
                paint(5, 4, 4, 16, TONE.ink);
                paint(3, on ? 3 : 14, 8, 7, on ? TONE.green : TONE.steel);
                paint(3, on ? 3 : 14, 8, 1, on ? TONE.bright : TONE.light);
              }}
            />
            {text.load(load)}
          </button>
        ))}
      </div>
      <div className="gauge">
        <PixelCanvas
          {...GAUGE}
          scale={4}
          draw={(paint) => {
            paint(0, 0, GAUGE.width, GAUGE.height, TONE.ink);
            paint(1, 2, GAUGE.width - 2, GAUGE.height - 4, TONE.dark);
            paint(1, 2, at(sum), GAUGE.height - 4, sum > target ? TONE.amber : TONE.green);
            paint(at(target), 0, 2, GAUGE.height, TONE.paper);
          }}
        />
        <output className={sum > target ? 'warning' : ''}>{text.target(sum, target)}</output>
      </div>
    </>
  );
}

export function PanelGame(props: GameProps<'panel'>) {
  const { size, lit } = props.puzzle;
  const [presses, press] = useSwitches(props, lit.length);
  const lights = pressLights(props.puzzle, presses);
  return (
    <div className="lights" style={{ gridTemplateColumns: `repeat(${size}, auto)` }}>
      {lights.map((on, i) => (
        <button key={i} type="button" disabled={props.locked} aria-label={text.light(i)} aria-pressed={on} onClick={() => press(i)}>
          <PixelCanvas
            width={18}
            height={18}
            scale={4}
            draw={(paint) => {
              paint(0, 0, 18, 18, TONE.ink);
              paint(1, 1, 16, 16, TONE.steel);
              paint(3, 3, 12, 12, TONE.ink);
              paint(4, 4, 10, 10, on ? TONE.green : TONE.dark);
              if (on) paint(5, 5, 4, 2, TONE.bright);
            }}
          />
        </button>
      ))}
    </div>
  );
}
