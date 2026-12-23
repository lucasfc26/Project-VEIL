export interface PointerTarget {
  /** Verdadeiro se há algo clicável neste ponto da tela lógica. */
  hover(x: number, y: number): boolean;
  click(x: number, y: number): void;
}

/** Mouse sobre o canvas, em pixels de arte. A interface por cima do canvas fica com os próprios cliques. */
export class Pointer {
  private readonly listeners = new AbortController();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    target: PointerTarget,
  ) {
    const { signal } = this.listeners;
    canvas.addEventListener('pointermove', (event) => (canvas.style.cursor = target.hover(...this.locate(event)) ? 'pointer' : ''), { signal });
    canvas.addEventListener('pointerdown', (event) => event.button === 0 && target.click(...this.locate(event)), { signal });
  }

  destroy(): void {
    this.listeners.abort();
    this.canvas.style.cursor = '';
  }

  private locate(event: PointerEvent): [number, number] {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    return [((event.clientX - left) / width) * this.canvas.width, ((event.clientY - top) / height) * this.canvas.height];
  }
}
