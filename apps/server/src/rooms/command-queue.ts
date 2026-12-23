import { NETWORK } from '@veil/game-config';
import type { MoveCommand } from '@veil/shared';

/** Fila acima deste tamanho é drenada mais rápido; abaixo, serve de amortecedor de jitter. */
const JITTER_CUSHION = 2;

/**
 * Comandos de movimento de um jogador. Cada tick do servidor concede um passo de crédito, então
 * um cliente nunca anda mais do que o tempo real permite, não importa quantos comandos envie.
 */
export class CommandQueue {
  private readonly pending: MoveCommand[] = [];
  private credit = 1;
  private newestSeq: number;

  constructor(lastSeq = 0) {
    this.newestSeq = lastSeq;
  }

  /** Comandos repetidos ou fora de ordem são ignorados. */
  push(command: MoveCommand): boolean {
    if (command.seq <= this.newestSeq) return false;
    this.newestSeq = command.seq;
    this.pending.push(command);
    if (this.pending.length > NETWORK.maxQueuedCommands) this.pending.shift();
    return true;
  }

  /** Comandos a aplicar neste tick. */
  take(): MoveCommand[] {
    this.credit = Math.min(this.credit + 1, NETWORK.maxStepBurst);
    const taken: MoveCommand[] = [];
    while (this.credit >= 1 && (taken.length === 0 || this.pending.length > JITTER_CUSHION)) {
      const next = this.pending.shift();
      if (!next) break;
      this.credit -= 1;
      taken.push(next);
    }
    return taken;
  }

  /** Descarta o que falta aplicar e devolve o último número recebido. */
  clear(): number {
    this.pending.length = 0;
    return this.newestSeq;
  }
}
