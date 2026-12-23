import { NETWORK, TICK_MS } from '@veil/game-config';
import type { PlayerId, PlayerSnapshot, WorldSnapshot } from '@veil/shared';

const KEEP_MS = 1000;
/** Saltos maiores que isto são reposicionamentos, não caminhada: não interpola. */
const TELEPORT_DISTANCE = 64;
/** Quanto a estimativa de relógio cede por snapshot quando a latência aumenta. */
const DRIFT = 0.02;

interface Entry {
  readonly time: number;
  readonly players: ReadonlyMap<PlayerId, PlayerSnapshot>;
}

/** Exibe os outros jogadores um pouco no passado, interpolando entre snapshots reais do servidor. */
export class SnapshotBuffer {
  private readonly entries: Entry[] = [];
  private clockOffset: number | null = null;

  push(snapshot: WorldSnapshot, now: number): void {
    const time = snapshot.tick * TICK_MS;
    const newest = this.entries.at(-1);
    if (newest && time <= newest.time) return;
    this.entries.push({ time, players: new Map(snapshot.players.map((player) => [player.id, player])) });
    while (this.entries[0] && this.entries[0].time < time - KEEP_MS) this.entries.shift();

    const offset = now - time;
    if (this.clockOffset === null || offset < this.clockOffset) this.clockOffset = offset;
    else this.clockOffset += (offset - this.clockOffset) * DRIFT;
  }

  sample(id: PlayerId, now: number): PlayerSnapshot | undefined {
    if (this.clockOffset === null) return undefined;
    const renderTime = now - this.clockOffset - NETWORK.interpolationDelayMs;
    const after = this.entries.findIndex((entry) => entry.time > renderTime);
    if (after === -1) return this.entries.at(-1)?.players.get(id);

    const next = this.entries[after];
    const previous = this.entries[after - 1];
    const b = next?.players.get(id);
    const a = previous?.players.get(id);
    if (!a || !b || !previous || !next) return b ?? a;
    if (Math.hypot(b.x - a.x, b.y - a.y) > TELEPORT_DISTANCE) return b;
    const t = (renderTime - previous.time) / (next.time - previous.time);
    return { ...b, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  clear(): void {
    this.entries.length = 0;
    this.clockOffset = null;
  }
}
