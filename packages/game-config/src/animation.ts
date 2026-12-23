/** Contrato das spritesheets de personagem: vale para todas as camadas, geradas ou desenhadas à mão. */
export const CHARACTER_FRAME = { width: 32, height: 48, anchorX: 16, anchorY: 42 } as const;

/** Colunas da spritesheet. Cada linha é uma direção, na ordem de `FACINGS`. */
export const CHARACTER_ANIMATIONS = {
  idle: { start: 0, frames: 4, fps: 3 },
  walk: { start: 4, frames: 8, fps: 11 },
  run: { start: 12, frames: 8, fps: 15 },
  sit: { start: 20, frames: 2, fps: 1.2 },
  interact: { start: 22, frames: 4, fps: 8 },
  computer: { start: 26, frames: 4, fps: 7 },
  read: { start: 30, frames: 4, fps: 2 },
  repair: { start: 34, frames: 4, fps: 7 },
  celebrate: { start: 38, frames: 4, fps: 7 },
  defeat: { start: 42, frames: 4, fps: 3 },
  suspect: { start: 46, frames: 4, fps: 3 },
  talk: { start: 50, frames: 4, fps: 6 },
  salute: { start: 54, frames: 4, fps: 4 },
  hush: { start: 58, frames: 4, fps: 3 },
  dance: { start: 62, frames: 4, fps: 6 },
} as const;

export const CHARACTER_SHEET_COLUMNS = 66;

export const FACINGS = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'] as const;

export type CharacterAnimation = keyof typeof CHARACTER_ANIMATIONS;
/** Resultado do movimento. */
export type Motion = 'idle' | 'walk' | 'run';
/** O que o personagem faz parado: usar um objeto ou gesticular. */
export type Activity = Exclude<CharacterAnimation, Motion>;
/** Índice em `FACINGS`. */
export type Facing = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
