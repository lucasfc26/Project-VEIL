import { CHARACTER_ANIMATIONS, type CharacterAnimation } from '@veil/game-config';

/** Coluna da spritesheet para uma animação após `elapsedMs`. */
export function animationColumn(animation: CharacterAnimation, elapsedMs: number): number {
  const { start, frames, fps } = CHARACTER_ANIMATIONS[animation];
  return start + (Math.floor((elapsedMs / 1000) * fps) % frames);
}

/** Nos ciclos de andar e correr, cada pé toca o chão uma vez: no início e na metade. */
export function isFootfall(animation: CharacterAnimation, column: number): boolean {
  if (animation !== 'walk' && animation !== 'run') return false;
  const { start, frames } = CHARACTER_ANIMATIONS[animation];
  return (column - start) % (frames / 2) === 0;
}
