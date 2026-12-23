import type { Activity } from './animation.js';

/** Comportamento de um tipo de objeto. Os exemplares, com posição e conteúdo, vêm do mapa. */
export interface ObjectKind {
  /** Interagir alterna entre os dois estados. O primeiro é o inicial, salvo indicação do mapa. */
  readonly states?: readonly [string, string];
  /** Estado em que o objeto impede a passagem. */
  readonly blocksIn?: string;
  /** Animação de quem usa. */
  readonly activity: Activity;
  /** Tempo de uso. `null` dura até o jogador se mexer. */
  readonly durationMs: number | null;
  /** Várias pessoas podem usar ao mesmo tempo. */
  readonly shared?: boolean;
}

export const OBJECT_KINDS = {
  Door: { states: ['closed', 'open'], blocksIn: 'closed', activity: 'interact', durationMs: 350 },
  Locker: { states: ['closed', 'open'], activity: 'interact', durationMs: 450 },
  Chair: { activity: 'sit', durationMs: null },
  Document: { activity: 'read', durationMs: null },
  ComputerTerminal: { activity: 'computer', durationMs: null },
  CommunicationConsole: { activity: 'computer', durationMs: null },
  SecurityCamera: { activity: 'computer', durationMs: null },
  ElectricalPanel: { activity: 'repair', durationMs: 5000 },
  Generator: { activity: 'repair', durationMs: 4000 },
  Machine: { activity: 'interact', durationMs: 2000 },
  Passage: { activity: 'interact', durationMs: 700 },
  /** Onde cada integrante da equipe registra a ação secreta. Ninguém pode bloqueá-lo para os outros. */
  DecisionPoint: { activity: 'computer', durationMs: null, shared: true },
} as const satisfies Record<string, ObjectKind>;
export type ObjectKindName = keyof typeof OBJECT_KINDS;

export const INTERACTION = {
  /** Distância máxima, em pixels, entre os pés do personagem e a área do objeto. */
  reach: 28,
  /** Folga do servidor para os passos que o cliente já previu e ainda não foram processados. */
  serverTolerance: 14,
} as const;

/** Eventos ambientais. Mudam só a ambientação: nenhum altera uma regra da partida. */
export const ENVIRONMENT_EVENTS = ['POWER_OUTAGE', 'SECURITY_ALERT', 'VENTILATION_FAILURE', 'BACKUP_GENERATOR'] as const;
export type EnvironmentEvent = (typeof ENVIRONMENT_EVENTS)[number];

export const ENVIRONMENT = {
  /** Os que acontecem sozinhos. O gerador reserva só entra se alguém o ligar. */
  spontaneous: ['POWER_OUTAGE', 'SECURITY_ALERT', 'VENTILATION_FAILURE'],
  durationMs: { POWER_OUTAGE: 45_000, SECURITY_ALERT: 25_000, VENTILATION_FAILURE: 40_000, BACKUP_GENERATOR: 30_000 },
  /** Tempo de circulação livre entre dois eventos, sorteado neste intervalo. */
  intervalMs: { min: 35_000, max: 80_000 },
} as const satisfies {
  spontaneous: readonly EnvironmentEvent[];
  durationMs: Record<EnvironmentEvent, number>;
  intervalMs: { min: number; max: number };
};

/** Circuito que alimenta uma luz do mapa. */
export const LIGHT_CIRCUITS = ['main', 'emergency', 'auxiliary'] as const;
export type LightCircuit = (typeof LIGHT_CIRCUITS)[number];

/** Sons contínuos que um ponto do mapa pode emitir. */
export const AMBIENT_SOUNDS = ['machine', 'computers', 'radio', 'fridge', 'ventilation'] as const;
export type AmbientSound = (typeof AMBIENT_SOUNDS)[number];

/** Cada emote é um balão sobre o personagem, acompanhado de um gesto. */
export const EMOTES = {
  agree: 'talk',
  disagree: 'talk',
  question: 'talk',
  alert: 'talk',
  laugh: 'talk',
  suspect: 'suspect',
  celebrate: 'celebrate',
  defeat: 'defeat',
  salute: 'salute',
  hush: 'hush',
  dance: 'dance',
} as const satisfies Record<string, Activity>;
export type Emote = keyof typeof EMOTES;
export const EMOTE_DURATION_MS = 2600;
