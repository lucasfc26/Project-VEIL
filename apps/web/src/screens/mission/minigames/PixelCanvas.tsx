import { useEffect, useRef } from 'react';

/** Cores dos aparelhos, da mesma paleta do cenário. */
export const TONE = {
  ink: '#090e14',
  dark: '#18222b',
  steel: '#46515a',
  light: '#a6b0b7',
  petrol: '#1f4152',
  green: '#55b88a',
  bright: '#a6ecc4',
  amber: '#d7a65b',
  paper: '#ddd8c3',
} as const;
type Tone = (typeof TONE)[keyof typeof TONE];
export type Paint = (x: number, y: number, width: number, height: number, tone: Tone) => void;

interface Props {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly draw: (paint: Paint) => void;
}

/** Desenho em pixels de arte, ampliado sem suavização. O sentido dele precisa estar também em texto. */
export function PixelCanvas({ width, height, scale, draw }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, width, height);
    draw((x, y, w, h, tone) => {
      context.fillStyle = tone;
      context.fillRect(x, y, w, h);
    });
  });
  return <canvas ref={ref} className="pixels" width={width} height={height} style={{ width: width * scale, height: height * scale }} aria-hidden="true" />;
}
