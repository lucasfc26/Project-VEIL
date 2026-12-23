/** Ordem de desenho. Personagens e objetos usam a própria linha de base (0 até a altura do mapa). */
export const DEPTH = {
  ground: -50_000,
  groundShadow: -49_000,
  groundDecoration: -48_000,
  flatProps: -47_000,
  characterShadow: -40_000,
  abovePlayer: 50_000,
  haze: 55_000,
  darkness: 60_000,
  glow: 61_000,
  labels: 70_000,
  /** Somado à linha de base, para o balão de quem está à frente cobrir os demais. */
  bubbles: 75_000,
} as const;
