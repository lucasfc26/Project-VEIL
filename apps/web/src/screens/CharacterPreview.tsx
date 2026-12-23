import { CHARACTER_FRAME, type Appearance, type Facing } from '@veil/game-config';
import { useEffect, useRef } from 'react';
import { composeCharacter } from '../characters/character-composer';
import { animationColumn } from '../characters/frames';

interface Props {
  readonly appearance: Appearance;
  readonly facing: Facing;
}

const { width: W, height: H } = CHARACTER_FRAME;

/** Personagem caminhando no lugar, com a mesma composição usada em jogo. */
export function CharacterPreview({ appearance, facing }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let sheet: HTMLCanvasElement | null = null;
    let frame = 0;
    let cancelled = false;
    composeCharacter(appearance).then(
      (result) => {
        if (!cancelled) sheet = result;
      },
      (error: unknown) => console.error('Falha ao compor o personagem', error),
    );
    const draw = (time: number): void => {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx && sheet) {
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(sheet, animationColumn('walk', time) * W, facing * H, W, H, 0, 0, W, H);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [appearance, facing]);

  return <canvas ref={canvasRef} className="character-preview" width={W} height={H} aria-hidden="true" />;
}
