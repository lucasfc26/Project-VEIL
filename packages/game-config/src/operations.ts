import type { Operation } from './match.js';
import type { EnvironmentEvent } from './world.js';

export const MINIGAMES = [
  'circuit',
  'breakers',
  'panel',
  'cipher',
  'sequence',
  'search',
  'audit',
  'compare',
  'shutdown',
  'tuning',
  'sync',
] as const;
export type MinigameKind = (typeof MINIGAMES)[number];

interface OperationSpec {
  readonly mapId: string;
  readonly minigames: readonly MinigameKind[];
  /** Muda a ambientação quando a equipe chega à metade das tarefas. */
  readonly event: EnvironmentEvent;
}

export const OPERATION_SPECS: Readonly<Record<Operation, OperationSpec>> = {
  BLACKOUT: { mapId: 'power-plant', minigames: ['circuit', 'breakers', 'panel'], event: 'POWER_OUTAGE' },
  GHOST_NETWORK: { mapId: 'data-center', minigames: ['cipher', 'circuit', 'sequence'], event: 'SECURITY_ALERT' },
  ECLIPSE: { mapId: 'research-lab', minigames: ['search', 'audit', 'compare'], event: 'VENTILATION_FAILURE' },
  IRON_VEIL: { mapId: 'military-facility', minigames: ['shutdown', 'panel', 'breakers'], event: 'SECURITY_ALERT' },
  LAST_SIGNAL: { mapId: 'transmission-station', minigames: ['tuning', 'sync', 'sequence'], event: 'BACKUP_GENERATOR' },
};

/** Formas de sabotar uma operação. Todas têm o mesmo peso; a escolhida aparece no resultado, sem o autor. */
export const SABOTAGE_METHODS = 3;

export const MISSION = {
  tasksPerMember: 2,
  /** Parte das tarefas da equipe que dispara o evento da operação. */
  eventAtProgress: 0.5,
  /** Trecho final em que a ação secreta pode ser registrada de qualquer lugar: ninguém a perde por estar longe. */
  remoteActionMs: 20_000,
} as const;
