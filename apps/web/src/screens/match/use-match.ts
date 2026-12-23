import type { PlayerId, PrivatePlayerState, PublicMatchState, RosterEntry } from '@veil/shared';
import { useEffect, useState } from 'react';
import { useSession } from '../../state/session.store';

export interface MatchView {
  readonly state: PublicMatchState;
  readonly self: PrivatePlayerState;
  readonly me: PlayerId;
  readonly nameOf: (id: PlayerId) => string;
}

export const nameIn = (roster: readonly RosterEntry[], id: PlayerId): string => roster.find((entry) => entry.id === id)?.name ?? '?';

/** Partida em andamento, ou `null` na sala de espera. */
export function useMatch(): MatchView | null {
  const { game, session, roster } = useSession();
  if (!game?.self || !session || game.state.phase === 'WAITING') return null;
  return { state: game.state, self: game.self, me: session.self.id, nameOf: (id) => nameIn(roster, id) };
}

/** Segundos até a fase acabar. */
export function useCountdown(): number {
  const endsAt = useSession((state) => state.phaseEndsAt);
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 200);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.round((endsAt - now) / 1000));
}
