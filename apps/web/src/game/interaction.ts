import type { EnvironmentEvent } from '@veil/game-config';
import { distanceToObject, isWithinReach } from '@veil/game-rules';
import { isUsable, usageDuration, type GameMap, type MapObject, type MapRect, type PrivatePlayerState } from '@veil/shared';
import { objectAction, releaseAction } from '../app/strings-world';
import type { GameClient } from '../net/game-client';
import { useSession } from '../state/session.store';
import type { PromptView } from './prompt-view';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Usos mais curtos que isto não ganham barra de andamento. */
const PROGRESS_FROM_MS = 1000;
/** Distância da dica abaixo dos pés, onde não encobre nomes nem objetos. */
const BELOW_FEET = 5;

/** Tarefas e o ponto de decisão só aparecem para quem ainda tem o que fazer neles. */
export function isOffered({ id, kind, task }: MapObject, self: PrivatePlayerState | null): boolean {
  if (task !== null) return self?.mission?.tasks.some((own) => own.id === id && !own.done) ?? false;
  return kind !== 'DecisionPoint' || (self !== null && self.mission !== null && self.action === null);
}

/** Objeto livre mais próximo, entre os que dá para usar agora. */
export function nearestObject(objects: readonly MapObject[], body: Point, busy: readonly string[], event: EnvironmentEvent | null): MapObject | null {
  const usable = objects.filter((object) => isUsable(object, event) && !busy.includes(object.id) && isWithinReach(body, object.area));
  return usable.reduce<MapObject | null>((best, object) => (best && distanceToObject(body, best.area) <= distanceToObject(body, object.area) ? best : object), null);
}

const contains = ({ x, y, width, height }: MapRect, point: Point): boolean => point.x >= x && point.y >= y && point.x < x + width && point.y < y + height;

/** Escolhe o objeto em foco, mostra a dica e traduz tecla e clique em pedidos ao servidor. */
export class Interaction {
  private readonly byId: ReadonlyMap<string, MapObject>;
  private offered: { readonly self: PrivatePlayerState | null; readonly objects: readonly MapObject[] } | null = null;
  private focus: MapObject | null = null;
  private body: Point = { x: 0, y: 0 };

  constructor(
    private readonly map: GameMap,
    private readonly client: GameClient,
    private readonly prompt: PromptView,
    /** Chamado quando um uso é aceito pelo servidor. */
    private readonly onUse: (object: MapObject) => void,
  ) {
    this.byId = new Map(map.objects.map((object) => [object.id, object]));
  }

  get used(): MapObject | null {
    const { using } = useSession.getState();
    return (using && this.byId.get(using.objectId)) ?? null;
  }

  update(body: Point): void {
    this.body = body;
    const { using, objects, event } = useSession.getState();
    const used = this.used;
    if (using && used) {
      const durationMs = usageDuration(used);
      this.prompt.pointAt(null);
      if (durationMs === null) this.prompt.showAction(releaseAction(used), body.x, body.y + BELOW_FEET);
      else if (durationMs >= PROGRESS_FROM_MS) this.prompt.showProgress((performance.now() - using.since) / durationMs, body.x, body.y + BELOW_FEET);
      else this.prompt.hide();
      return;
    }
    this.focus = nearestObject(this.available(), body, objects.busy, event);
    if (!this.focus) return this.prompt.hide();
    // Em um banco comprido, a seta aponta o lugar; nos demais, o meio do objeto.
    const { x: left, y: top, width } = this.pictureOf(this.focus);
    this.prompt.pointAt({ x: this.focus.seat?.x ?? left + width / 2, y: top });
    this.prompt.showAction(objectAction(this.focus, objects.states[this.focus.id]), body.x, body.y + BELOW_FEET);
  }

  /** Tecla E: larga o que está em uso ou usa o objeto em foco. */
  trigger(): void {
    const used = this.used;
    if (used) {
      if (usageDuration(used) === null) void this.client.interact(null);
    } else if (this.focus) void this.use(this.focus);
  }

  /** Objeto sob o cursor, inclusive fora de alcance. */
  objectAt(point: Point): MapObject | null {
    const { event } = useSession.getState();
    const hits = this.available().filter((object) => isUsable(object, event) && (contains(object.area, point) || contains(this.pictureOf(object), point)));
    return hits.reduce<MapObject | null>((best, object) => (best && distanceToObject(this.body, best.area) <= distanceToObject(this.body, object.area) ? best : object), null);
  }

  click(point: Point): void {
    const object = this.objectAt(point);
    if (!object) return;
    if (this.used?.id === object.id) this.trigger();
    else if (isWithinReach(this.body, object.area)) void this.use(object);
    else this.client.notify('OUT_OF_REACH');
  }

  private async use(object: MapObject): Promise<void> {
    if (await this.client.interact(object.id)) this.onUse(object);
  }

  /** Objetos que este jogador pode usar agora, refeitos só quando o estado dele muda. */
  private available(): readonly MapObject[] {
    const self = useSession.getState().game?.self ?? null;
    if (this.offered?.self !== self || !this.offered) this.offered = { self, objects: this.map.objects.filter((object) => isOffered(object, self)) };
    return this.offered.objects;
  }

  private pictureOf({ prop, area }: MapObject): MapRect {
    return (prop === null ? undefined : this.map.props[prop]) ?? area;
  }
}
