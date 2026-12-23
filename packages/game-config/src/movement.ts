/** Passo fixo da simulação. Cliente (predição) e servidor (autoridade) usam o mesmo valor. */
export const TICK_RATE = 30;
export const TICK_MS = 1000 / TICK_RATE;

export const MOVEMENT = {
  /** Velocidades em pixels lógicos por segundo (1 tile = 32 px). */
  walkSpeed: 75,
  runSpeed: 135,
  /** Caixa de colisão dos pés. A origem do personagem é o centro da borda inferior. */
  hitbox: { width: 14, height: 8 },
  /** Posições são quantizadas em 1/32 px para cliente e servidor convergirem exatamente. */
  subpixels: 32,
} as const;
