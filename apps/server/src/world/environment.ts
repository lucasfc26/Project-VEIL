import { ENVIRONMENT, type EnvironmentEvent } from '@veil/game-config';
import type { RandomInt } from '@veil/game-rules';
import type { EnvironmentState } from '@veil/shared';

/** Agenda dos eventos ambientais de uma sala: no máximo um por vez, iguais para todos. */
export class Environment {
  private current: { readonly event: EnvironmentEvent; readonly endsAt: number } | null = null;
  /** Circulação livre que falta até o próximo evento. */
  private untilNext: number;
  private lastAt: number | null = null;
  private changed = false;

  constructor(private readonly random: RandomInt) {
    this.untilNext = this.pickInterval();
  }

  get event(): EnvironmentEvent | null {
    return this.current?.event ?? null;
  }

  /** `roaming`: só enquanto os jogadores circulam pela base um novo evento pode começar. */
  advance(now: number, roaming: boolean): void {
    const elapsed = now - (this.lastAt ?? now);
    this.lastAt = now;
    if (this.current) {
      if (now >= this.current.endsAt) this.set(null, now);
      return;
    }
    if (!roaming) return;
    this.untilNext -= elapsed;
    const { spontaneous } = ENVIRONMENT;
    if (this.untilNext <= 0) this.set(spontaneous[this.random(spontaneous.length)] ?? spontaneous[0], now);
  }

  /** Começa um evento, ou restabelece a normalidade com `null`. */
  set(event: EnvironmentEvent | null, now: number): void {
    this.current = event && { event, endsAt: now + ENVIRONMENT.durationMs[event] };
    if (!event) this.untilNext = this.pickInterval();
    this.changed = true;
  }

  state(now: number): EnvironmentState {
    return { event: this.event, remainingMs: this.current ? Math.max(0, this.current.endsAt - now) : 0 };
  }

  /** Informa uma única vez cada mudança. */
  takeChange(): boolean {
    const { changed } = this;
    this.changed = false;
    return changed;
  }

  private pickInterval(): number {
    const { min, max } = ENVIRONMENT.intervalMs;
    return min + this.random(max - min + 1);
  }
}
