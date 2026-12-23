import { TICK_MS } from './movement.js';

export const NETWORK = {
  /** Um snapshot a cada N ticks: 30 Hz / 2 = 15 snapshots por segundo. */
  snapshotEveryTicks: 2,
  /** Atraso de renderização dos jogadores remotos: dois intervalos de snapshot + folga de jitter. */
  interpolationDelayMs: TICK_MS * 4 + 10,
  /** Passos acumuláveis por um jogador após oscilação de rede. Limita rajadas e speedhack. */
  maxStepBurst: 10,
  /** Comandos aguardando processamento por jogador; o excedente mais antigo é descartado. */
  maxQueuedCommands: 20,
  /** Ticks sem comando até o servidor considerar o personagem parado. */
  idleAfterTicks: 6,
  /** Tempo em que a vaga de um jogador desconectado fica reservada. */
  reconnectGraceMs: 30_000,
} as const;
