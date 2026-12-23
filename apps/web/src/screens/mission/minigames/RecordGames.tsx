import type { Folder } from '@veil/game-rules';
import { Button } from '@veil/ui';
import { useState } from 'react';
import { missionStrings as text } from '../../../app/strings-mission';
import type { GameProps } from './game';

const SEAL_TONES = ['#d94c4c', '#d7a65b', '#55b88a', '#68b3c4'] as const;

function FolderLabel({ folder: { sector, year, seal } }: { readonly folder: Folder }) {
  return (
    <>
      <span>{text.sector(sector)}</span>
      <span>{text.year(year)}</span>
      <span className="folder__seal">
        <i style={{ background: SEAL_TONES[seal] }} aria-hidden="true" />
        {text.seal(seal)}
      </span>
    </>
  );
}

export function SearchGame({ puzzle, locked, submit }: GameProps<'search'>) {
  return (
    <>
      <p className="folder__wanted">
        {text.wanted}: <FolderLabel folder={puzzle.wanted} />
      </p>
      <div className="folders">
        {puzzle.folders.map((folder, i) => (
          <button key={i} type="button" className="folder" disabled={locked} onClick={() => submit([i])}>
            <FolderLabel folder={folder} />
          </button>
        ))}
      </div>
    </>
  );
}

export function AuditGame({ puzzle, locked, submit }: GameProps<'audit'>) {
  return (
    <div className="ledger">
      <div className="ledger__head" aria-hidden="true">
        <span />
        <span>{text.received}</span>
        <span>{text.used}</span>
        <span>{text.balance}</span>
      </div>
      {puzzle.rows.map(({ received, used, balance }, i) => (
        <button key={i} type="button" disabled={locked} onClick={() => submit([i])}>
          <span>{text.row(i)}</span>
          <span>{received}</span>
          <span>− {used}</span>
          <span>= {balance}</span>
        </button>
      ))}
    </div>
  );
}

export function CompareGame({ puzzle, locked, submit }: GameProps<'compare'>) {
  const [marked, setMarked] = useState<readonly number[]>([]);
  const toggle = (line: number): void => setMarked(marked.includes(line) ? marked.filter((other) => other !== line) : [...marked, line]);
  return (
    <>
      <div className="ledger ledger--pair">
        <div className="ledger__head" aria-hidden="true">
          <span>{text.original}</span>
          <span>{text.copy}</span>
        </div>
        {puzzle.left.map((original, i) => (
          <button key={original} type="button" disabled={locked} aria-pressed={marked.includes(i)} onClick={() => toggle(i)}>
            <span>{original}</span>
            <span>{puzzle.right[i]}</span>
          </button>
        ))}
      </div>
      <Button className="device__extra" disabled={locked || marked.length === 0} onClick={() => submit(marked)}>
        {text.confirm}
      </Button>
    </>
  );
}
