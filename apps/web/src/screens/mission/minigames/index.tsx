import type { MinigameKind } from '@veil/game-config';
import type { Puzzle } from '@veil/game-rules';
import type { ComponentType } from 'react';
import { CircuitGame } from './CircuitGame';
import { CipherGame, SequenceGame, ShutdownGame } from './CodeGames';
import type { GameProps } from './game';
import { AuditGame, CompareGame, SearchGame } from './RecordGames';
import { SyncGame, TuningGame } from './SignalGames';
import { BreakersGame, PanelGame } from './SwitchGames';

const GAMES: { readonly [K in MinigameKind]: ComponentType<GameProps<K>> } = {
  circuit: CircuitGame,
  breakers: BreakersGame,
  panel: PanelGame,
  cipher: CipherGame,
  sequence: SequenceGame,
  search: SearchGame,
  audit: AuditGame,
  compare: CompareGame,
  shutdown: ShutdownGame,
  tuning: TuningGame,
  sync: SyncGame,
};

/** Desenha o minigame do enigma recebido. O tipo dele escolhe o componente, então os dois sempre combinam. */
export function MinigameView({ puzzle, ...props }: Omit<GameProps<MinigameKind>, 'puzzle'> & { readonly puzzle: Puzzle }) {
  const Game = GAMES[puzzle.kind] as ComponentType<GameProps<MinigameKind>>;
  return <Game puzzle={puzzle} {...props} />;
}
