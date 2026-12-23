import type { Body, MoveIntent, Obstacles } from '@veil/game-rules';
import { stepBody } from '@veil/game-rules';
import type { MoveCommand } from '@veil/shared';

/** Correções maiores que isto aparecem de uma vez; as menores são diluídas em alguns quadros. */
const SNAP_DISTANCE = 48;
const ERROR_HALF_LIFE_MS = 50;

/**
 * Predição do próprio personagem: aplica a entrada na hora e, a cada snapshot, parte da posição
 * confirmada pelo servidor e reaplica os comandos que ele ainda não processou.
 */
export class Predictor {
  private pending: MoveCommand[] = [];
  private previous: { x: number; y: number };
  private error = { x: 0, y: 0 };
  /** Preso a um assento: os passos vão ao servidor, que decide quando o personagem se levanta. */
  private anchored = false;

  constructor(
    private readonly world: Obstacles,
    private current: Body,
    private seq: number,
  ) {
    this.previous = current;
  }

  get body(): Body {
    return this.current;
  }

  /** Tudo que foi enviado já voltou confirmado. */
  get isSettled(): boolean {
    return this.pending.length === 0;
  }

  /** Avança um tick. Devolve o comando a enviar, ou `null` se o personagem continua parado. */
  step(intent: MoveIntent): MoveCommand | null {
    this.previous = this.current;
    if (intent.dx === 0 && intent.dy === 0 && this.current.motion === 'idle') return null;
    const command = { seq: ++this.seq, dx: intent.dx, dy: intent.dy, run: intent.run };
    if (!this.anchored) this.current = stepBody(this.current, command, this.world);
    this.pending.push(command);
    return command;
  }

  reconcile(confirmed: Body, ack: number, anchored = false): void {
    this.anchored = anchored;
    this.pending = this.pending.filter((command) => command.seq > ack);
    let replayed = confirmed;
    if (!anchored) for (const command of this.pending) replayed = stepBody(replayed, command, this.world);

    const dx = replayed.x - this.current.x;
    const dy = replayed.y - this.current.y;
    // Em movimento, direção e animação continuam as previstas: só a posição precisa de correção.
    const turned = anchored || (this.isSettled && this.current.motion === 'idle');
    this.current = { ...this.current, x: replayed.x, y: replayed.y, facing: turned ? confirmed.facing : this.current.facing };
    this.previous = { x: this.previous.x + dx, y: this.previous.y + dy };
    this.error = Math.hypot(dx, dy) > SNAP_DISTANCE ? { x: 0, y: 0 } : { x: this.error.x - dx, y: this.error.y - dy };
  }

  /** Posição na tela, entre o tick anterior (`alpha` 0) e o atual (`alpha` 1). */
  renderPosition(alpha: number, elapsedMs: number): { x: number; y: number } {
    const decay = 0.5 ** (elapsedMs / ERROR_HALF_LIFE_MS);
    this.error = { x: this.error.x * decay, y: this.error.y * decay };
    return {
      x: this.previous.x + (this.current.x - this.previous.x) * alpha + this.error.x,
      y: this.previous.y + (this.current.y - this.previous.y) * alpha + this.error.y,
    };
  }
}
