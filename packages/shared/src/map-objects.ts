import { ENVIRONMENT_EVENTS, FACINGS, MINIGAMES, OBJECT_KINDS, type EnvironmentEvent, type Facing, type MinigameKind, type ObjectKind, type ObjectKindName } from '@veil/game-config';
import { z } from 'zod';
import type { MapProp, MapRect } from './game-map.js';

/** Lugar em que o personagem se senta ou, em uma passagem, por onde ele sai. */
export interface MapSeat {
  readonly x: number;
  readonly y: number;
  readonly facing: Facing;
}

/** Exemplar de um objeto interativo. O comportamento vem de `OBJECT_KINDS[kind]`. */
export interface MapObject {
  readonly id: string;
  readonly kind: ObjectKindName;
  readonly label: string;
  /** Área que o personagem precisa alcançar. */
  readonly area: MapRect;
  readonly seat: MapSeat | null;
  /** Índice em `GameMap.props` da imagem que representa o objeto, se houver. */
  readonly prop: number | null;
  /** Sólidos que só valem no estado `blocksIn` do tipo. */
  readonly gates: readonly MapRect[];
  readonly initialState: string | null;
  /** Texto exibido a quem usa, por identificador. */
  readonly document: string | null;
  /** Só pode ser usado durante este evento ambiental. */
  readonly requires: EnvironmentEvent | null;
  /** O que o uso completo provoca: outro evento, ou `NONE` para restabelecer a normalidade. */
  readonly triggers: EnvironmentEvent | 'NONE' | null;
  /** Objeto em que uma passagem desemboca. */
  readonly target: string | null;
  /** Salas mostradas por um monitor de câmeras. */
  readonly views: readonly string[];
  /** Minigame feito aqui durante uma operação, por quem recebeu esta tarefa. */
  readonly task: MinigameKind | null;
}

/** Só pode ser usado se não depender de um evento, ou durante ele. */
export const isUsable = ({ requires }: MapObject, event: EnvironmentEvent | null): boolean => requires === null || requires === event;

/** Duração do uso. Uma tarefa dura enquanto a pessoa trabalha nela, seja qual for o tipo do objeto. */
export const usageDuration = ({ kind, task }: Pick<MapObject, 'kind' | 'task'>): number | null => (task === null ? OBJECT_KINDS[kind].durationMs : null);

/** Bloqueios móveis em vigor: os das portas que estão no estado fechado. */
export function closedGates(objects: Iterable<MapObject>, stateOf: (id: string) => string | undefined): MapRect[] {
  return [...objects].flatMap(({ id, kind, gates }) => {
    const { blocksIn }: ObjectKind = OBJECT_KINDS[kind];
    return blocksIn !== undefined && stateOf(id) === blocksIn ? gates : [];
  });
}

const list = (text: string): string[] => text.split(',').map((item) => item.trim()).filter(Boolean);

const seatsSchema = z
  .string()
  .regex(/^(-?[\d.]+,-?[\d.]+,(s|se|e|ne|n|nw|w|sw))(;-?[\d.]+,-?[\d.]+,(s|se|e|ne|n|nw|w|sw))*$/)
  .transform((text) =>
    text.split(';').map((entry) => {
      const [x, y, facing] = entry.split(',') as [string, string, (typeof FACINGS)[number]];
      return { x: Number(x), y: Number(y), facing: FACINGS.indexOf(facing) as Facing };
    }),
  );

const objectPropsSchema = z.object({
  label: z.string().min(1),
  /** `x,y,direção` separados por `;`, relativos ao canto superior esquerdo da imagem. */
  seats: seatsSchema.optional(),
  state: z.string().optional(),
  document: z.string().min(1).optional(),
  requires: z.enum(ENVIRONMENT_EVENTS).optional(),
  triggers: z.enum([...ENVIRONMENT_EVENTS, 'NONE']).optional(),
  target: z.string().min(1).optional(),
  views: z.string().transform(list).optional(),
  task: z.enum(MINIGAMES).optional(),
});

export const isObjectKind = (name: string): name is ObjectKindName => Object.hasOwn(OBJECT_KINDS, name);

/** Tipos cujo uso é ler alguma coisa. */
const READABLE: ReadonlySet<ObjectKindName> = new Set(['Document', 'ComputerTerminal', 'CommunicationConsole']);

/** Quanto a área de um objeto de parede desce, para ser alcançada por quem está no chão à frente dela. */
const WALL_REACH = 26;

interface Placement {
  readonly id: string;
  readonly kind: ObjectKindName;
  readonly properties: Record<string, unknown>;
  readonly rect: MapRect;
  readonly prop: { readonly index: number; readonly value: MapProp } | null;
  readonly collisions: readonly MapRect[];
}

/** Monta os objetos de um exemplar: um por assento, ou apenas um. Lança `Error` com o motivo se os dados não servem. */
export function readObjects({ id, kind, properties, rect, prop, collisions }: Placement): MapObject[] {
  const parsed = objectPropsSchema.safeParse(properties);
  if (!parsed.success) throw new Error(z.prettifyError(parsed.error));
  const { label, seats, state, document, requires, triggers, target, views, task } = parsed.data;
  const behavior: ObjectKind = OBJECT_KINDS[kind];

  const states: readonly string[] = behavior.states ?? [];
  if (state !== undefined && !states.includes(state)) throw new Error(`estado "${state}" não existe em ${kind}`);
  for (const name of prop && states.length > 0 ? states : []) {
    if (prop?.value.states?.[name] === undefined) throw new Error(`a imagem não tem o estado "${name}"`);
  }
  if ((kind === 'Chair' || kind === 'Passage') && !seats) throw new Error('falta a propriedade "seats"');
  if (READABLE.has(kind) && !document && !task) throw new Error('falta a propriedade "document"');
  if (kind === 'SecurityCamera' && !views?.length) throw new Error('falta a propriedade "views"');
  if (kind === 'Passage' && !target) throw new Error('falta a propriedade "target"');

  const base = {
    kind,
    label,
    prop: prop?.index ?? null,
    gates: behavior.blocksIn ? collisions : [],
    initialState: state ?? states[0] ?? null,
    document: document ?? null,
    requires: requires ?? null,
    triggers: triggers ?? null,
    target: target ?? null,
    views: views ?? [],
    task: task ?? null,
  };
  const whole = reachArea(rect, prop !== null && !prop.value.flat, collisions);
  if (!seats) return [{ ...base, id, area: whole, seat: null }];
  return seats.map((seat, i) => {
    const x = rect.x + seat.x;
    const y = rect.y + seat.y;
    // Em um banco cada lugar tem a própria área; com um só, vale o móvel inteiro.
    const area = seats.length > 1 ? { x: x - 8, y: y - 8, width: 16, height: 8 } : whole;
    return { ...base, id: seats.length > 1 ? `${id}:${i + 1}` : id, area, seat: { x, y, facing: seat.facing } };
  });
}

function reachArea(rect: MapRect, onWall: boolean, collisions: readonly MapRect[]): MapRect {
  if (collisions.length === 0) return onWall ? { ...rect, height: rect.height + WALL_REACH } : rect;
  const x = Math.min(...collisions.map((r) => r.x));
  const y = Math.min(...collisions.map((r) => r.y));
  const right = Math.max(...collisions.map((r) => r.x + r.width));
  const bottom = Math.max(...collisions.map((r) => r.y + r.height));
  return { x, y, width: right - x, height: bottom - y };
}
