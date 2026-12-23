export interface Viewport {
  /** Tamanho lógico, em pixels de arte. */
  readonly width: number;
  readonly height: number;
  /** Escala CSS do canvas. Em pixels físicos é sempre um número inteiro. */
  readonly cssZoom: number;
}

/** Faixa de campo de visão: próxima de 640x360, para ninguém enxergar muito mais que os outros. */
const MIN_VIEW = { width: 540, height: 300 };
const MAX_VIEW = { width: 760, height: 428 };

export function computeViewport(cssWidth: number, cssHeight: number, pixelRatio: number): Viewport {
  const deviceWidth = Math.floor(cssWidth * pixelRatio);
  const deviceHeight = Math.floor(cssHeight * pixelRatio);
  const scale = Math.max(1, Math.floor(Math.min(deviceWidth / MIN_VIEW.width, deviceHeight / MIN_VIEW.height)));
  const fit = (device: number, max: number): number => Math.max(2, Math.min(max, Math.floor(device / scale / 2) * 2));
  return { width: fit(deviceWidth, MAX_VIEW.width), height: fit(deviceHeight, MAX_VIEW.height), cssZoom: scale / pixelRatio };
}
