import { LOBBY } from '@veil/game-config';

export interface LobbyTable {
  /** Sala aberta, com gente suficiente e regras válidas. */
  readonly eligible: boolean;
  readonly players: number;
  readonly allReady: boolean;
}

/** Contagem que começa a partida de uma sala aberta sem depender de ninguém. */
export class LobbyClock {
  /** Prazo normal e, com todos prontos, o encurtado. */
  private fullAt: number | null = null;
  private readyAt: number | null = null;
  private players = 0;

  get startsAt(): number | null {
    return this.fullAt === null ? null : Math.min(this.fullAt, this.readyAt ?? Infinity);
  }

  /** Verdadeiro quando chegou a hora de começar. */
  advance(now: number, { eligible, players, allReady }: LobbyTable): boolean {
    if (!eligible) {
      this.reset();
      return false;
    }
    this.fullAt ??= now + LOBBY.autoStartMs;
    if (players > this.players) this.fullAt = Math.max(this.fullAt, now + LOBBY.autoStartAfterJoinMs);
    this.players = players;
    this.readyAt = allReady ? (this.readyAt ?? now + LOBBY.autoStartReadyMs) : null;
    return now >= this.startsAt!;
  }

  reset(): void {
    this.fullAt = null;
    this.readyAt = null;
    this.players = 0;
  }
}
