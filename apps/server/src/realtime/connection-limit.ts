/** Conexões abertas por endereço. */
export class ConnectionLimit {
  private readonly open = new Map<string, number>();

  constructor(private readonly max: number) {}

  accepts(ip: string): boolean {
    return (this.open.get(ip) ?? 0) < this.max;
  }

  /** Conta uma conexão e devolve como descontá-la. */
  track(ip: string): () => void {
    this.open.set(ip, (this.open.get(ip) ?? 0) + 1);
    let counted = true;
    return () => {
      if (!counted) return;
      counted = false;
      const left = (this.open.get(ip) ?? 1) - 1;
      if (left > 0) this.open.set(ip, left);
      else this.open.delete(ip);
    };
  }
}
