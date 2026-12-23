import { checkAnswer, poweredCells, SIDES, turnPiece } from '@veil/game-rules';
import { useState } from 'react';
import { missionStrings as text } from '../../../app/strings-mission';
import { replaceAt, type GameProps } from './game';
import { PixelCanvas, TONE, type Paint } from './PixelCanvas';

const PIECE = 16;
const ARMS = [
  { side: SIDES.north, x: 6, y: 0, width: 4, height: 8 },
  { side: SIDES.east, x: 8, y: 6, width: 8, height: 4 },
  { side: SIDES.south, x: 6, y: 8, width: 4, height: 8 },
  { side: SIDES.west, x: 0, y: 6, width: 8, height: 4 },
] as const;

function drawPiece(paint: Paint, sides: number, powered: boolean): void {
  paint(0, 0, PIECE, PIECE, TONE.ink);
  paint(1, 1, PIECE - 2, PIECE - 2, TONE.dark);
  const arms = ARMS.filter(({ side }) => sides & side);
  for (const { x, y, width, height } of arms) paint(x, y, width, height, powered ? TONE.green : TONE.steel);
  paint(5, 5, 6, 6, powered ? TONE.green : TONE.steel);
  paint(7, 7, 2, 2, powered ? TONE.bright : TONE.light);
}

/** Terminal por onde a energia entra ou sai, na altura da linha dele. */
function Port({ row, rows, label, powered }: { readonly row: number; readonly rows: number; readonly label: string; readonly powered: boolean }) {
  return (
    <div className="circuit__port" style={{ gridTemplateRows: `repeat(${rows}, 1fr)` }}>
      <span className={powered ? 'is-good' : ''} style={{ gridRow: row + 1 }}>
        {label}
      </span>
    </div>
  );
}

export function CircuitGame({ puzzle, locked, submit }: GameProps<'circuit'>) {
  const [turns, setTurns] = useState<readonly number[]>(() => puzzle.cells.map(() => 0));
  const powered = poweredCells(puzzle, turns);
  const turn = (cell: number): void => {
    const next = replaceAt(turns, cell, (value) => (value + 1) % 4);
    setTurns(next);
    if (checkAnswer(puzzle, next)) submit(next);
  };
  return (
    <div className="circuit">
      <Port row={puzzle.entry} rows={puzzle.height} label={text.input} powered />
      <div className="circuit__board" style={{ gridTemplateColumns: `repeat(${puzzle.width}, auto)` }}>
        {puzzle.cells.map((cell, i) => (
          <button key={i} type="button" disabled={locked} aria-label={text.piece(i)} onClick={() => turn(i)}>
            <PixelCanvas width={PIECE} height={PIECE} scale={4} draw={(paint) => drawPiece(paint, turnPiece(cell, turns[i] ?? 0), powered.has(i))} />
          </button>
        ))}
      </div>
      <Port row={puzzle.exit} rows={puzzle.height} label={text.output} powered={checkAnswer(puzzle, turns)} />
    </div>
  );
}
