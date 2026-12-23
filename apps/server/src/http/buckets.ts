export interface Allowance {
  readonly burst: number;
  readonly perSecond: number;
}

interface Bucket {
  tokens: number;
  at: number;
  /** Quando volta a estar cheio, e portanto pode ser esquecido. */
  fullAt: number;
}

/** Baldes de fichas por chave. */
export class Buckets {
  private readonly buckets = new Map<string, Bucket>();

  /** `capacity`: quantas chaves guardar antes de descartar as que já se recuperaram. */
  constructor(private readonly capacity = 10_000) {}

  take(key: string, { burst, perSecond }: Allowance, now = Date.now()): boolean {
    const bucket = this.buckets.get(key) ?? { tokens: burst, at: now, fullAt: now };
    bucket.tokens = Math.min(burst, bucket.tokens + (Math.max(0, now - bucket.at) / 1000) * perSecond);
    bucket.at = now;
    const allowed = bucket.tokens >= 1;
    if (allowed) bucket.tokens -= 1;
    bucket.fullAt = now + ((burst - bucket.tokens) / perSecond) * 1000;
    this.buckets.set(key, bucket);
    if (this.buckets.size > this.capacity) this.prune(now);
    return allowed;
  }

  private prune(now: number): void {
    for (const [key, { fullAt }] of this.buckets) if (fullAt <= now) this.buckets.delete(key);
    // Todas ainda em débito: descarta as mais antigas para a memória não crescer sem limite.
    for (const key of this.buckets.keys()) {
      if (this.buckets.size <= this.capacity) break;
      this.buckets.delete(key);
    }
  }
}
