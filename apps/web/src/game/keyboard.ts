import type { Axis, MoveIntent } from '@veil/game-rules';

const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const UP = ['KeyW', 'ArrowUp'];
const DOWN = ['KeyS', 'ArrowDown'];
const RUN = ['ShiftLeft', 'ShiftRight'];
const MOVEMENT = new Set([...LEFT, ...RIGHT, ...UP, ...DOWN]);

/** O foco está em um campo de texto: as teclas pertencem a ele. */
export const isTyping = ({ target }: KeyboardEvent): boolean => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

/** Teclado de movimento e de uso (E), por posição física da tecla. Não captura nada enquanto se digita em um campo. */
export class Keyboard {
  private readonly held = new Set<string>();
  private readonly listeners = new AbortController();

  constructor(private readonly onInteract: () => void) {
    const { signal } = this.listeners;
    window.addEventListener('keydown', (event) => this.press(event), { signal });
    window.addEventListener('keyup', (event) => this.held.delete(event.code), { signal });
    // Ao trocar de janela o keyup não chega; sem isto o personagem andaria sozinho.
    window.addEventListener('blur', () => this.held.clear(), { signal });
  }

  intent(): MoveIntent {
    return { dx: this.axis(LEFT, RIGHT), dy: this.axis(UP, DOWN), run: this.any(RUN) };
  }

  /** Esquece as teclas pressionadas: é preciso soltá-las e apertá-las de novo para voltar a andar. */
  release(): void {
    this.held.clear();
  }

  destroy(): void {
    this.listeners.abort();
  }

  private press(event: KeyboardEvent): void {
    if (isTyping(event) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (MOVEMENT.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'KeyE') this.onInteract();
    this.held.add(event.code);
  }

  private axis(negative: string[], positive: string[]): Axis {
    return (Number(this.any(positive)) - Number(this.any(negative))) as Axis;
  }

  private any(codes: string[]): boolean {
    return codes.some((code) => this.held.has(code));
  }
}
