import type { EnvironmentEvent, LightCircuit } from '@veil/game-config';

/** Aparência da base em cada situação. Nenhuma pode esconder o caminho: a penumbra tem um piso. */
export interface Mood {
  readonly ambient: number;
  /** Força de cada circuito de luzes, de 0 a 1. */
  readonly circuits: Readonly<Record<LightCircuit, number>>;
  /** Intervalo entre baforadas de fumaça, em ms. */
  readonly hazeMs: number;
  readonly hazeAlpha: number;
  readonly sparks: boolean;
  /** Ventoinhas e telas param. */
  readonly frozen: boolean;
}

const NORMAL: Mood = {
  ambient: 0x7b8aa6,
  circuits: { main: 1, emergency: 0, auxiliary: 0 },
  hazeMs: 700,
  hazeAlpha: 0.12,
  sparks: false,
  frozen: false,
};

const MOODS: Record<EnvironmentEvent, Mood> = {
  POWER_OUTAGE: { ...NORMAL, ambient: 0x465070, circuits: { main: 0, emergency: 0.85, auxiliary: 0 }, sparks: true, frozen: true },
  SECURITY_ALERT: { ...NORMAL, ambient: 0x757594, circuits: { main: 0.7, emergency: 1, auxiliary: 0 } },
  VENTILATION_FAILURE: { ...NORMAL, ambient: 0x78828e, circuits: { main: 0.75, emergency: 0, auxiliary: 0 }, hazeMs: 45, hazeAlpha: 0.5 },
  BACKUP_GENERATOR: { ...NORMAL, ambient: 0x757078, circuits: { main: 0.15, emergency: 0, auxiliary: 1 } },
};

export const moodOf = (event: EnvironmentEvent | null): Mood => (event ? MOODS[event] : NORMAL);
