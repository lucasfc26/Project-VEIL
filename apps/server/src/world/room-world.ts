import { INTERACTION, OBJECT_KINDS, type ObjectKind } from '@veil/game-config';
import { bodyHitbox, facingTowards, GatedWorld, isWithinReach, overlaps, type RandomInt } from '@veil/game-rules';
import { closedGates, isUsable, usageDuration, type GameMap, type MapObject, type ObjectsState, type WorldError } from '@veil/shared';
import type { Player } from '../rooms/player.js';
import { Environment } from './environment.js';
import type { LoadedMap } from './map.repository.js';

/** O que muda no cenário de uma sala: portas, objetos em uso e eventos ambientais. */
export class RoomWorld {
  readonly collision: GatedWorld;
  readonly environment: Environment;
  readonly map: GameMap;

  private readonly objects: ReadonlyMap<string, MapObject>;
  private readonly states = new Map<string, string>();
  private published: string;

  constructor(
    { map, collision }: LoadedMap,
    random: RandomInt,
    /** Quem está neste mapa. */
    private readonly players: () => Iterable<Player>,
  ) {
    this.map = map;
    this.collision = new GatedWorld(collision);
    this.environment = new Environment(random);
    this.objects = new Map(map.objects.map((object) => [object.id, object]));
    for (const { id, initialState } of map.objects) if (initialState !== null) this.states.set(id, initialState);
    this.updateGates();
    this.published = this.fingerprint();
  }

  object(id: string): MapObject | undefined {
    return this.objects.get(id);
  }

  /** Usa um objeto, ou larga o que está em uso (`null`, ou o próprio objeto outra vez). */
  interact(player: Player, objectId: string | null, now: number): WorldError | null {
    if (objectId === null || player.using === objectId) {
      player.release();
      return null;
    }
    const object = this.objects.get(objectId);
    if (!object || !isUsable(object, this.environment.event)) return 'UNAVAILABLE';
    if (!isWithinReach(player.position, object.area, INTERACTION.serverTolerance)) return 'OUT_OF_REACH';
    const kind: ObjectKind = OBJECT_KINDS[object.kind];
    if (this.busy().includes(objectId)) return 'BUSY';

    if (kind.states && !this.toggle(object, kind)) return 'BLOCKED';
    const { area } = object;
    const durationMs = usageDuration(object);
    player.engage({
      objectId,
      activity: kind.activity,
      until: durationMs === null ? null : now + durationMs,
      facing: facingTowards(player.position, { x: area.x + area.width / 2, y: area.y + area.height / 2 }),
      seat: kind.activity === 'sit' ? object.seat : null,
    });
    return null;
  }

  advance(now: number, roaming: boolean): void {
    for (const player of this.players()) if (player.hasFinishedUse(now)) this.complete(player, now);
    this.environment.advance(now, roaming);
  }

  state(): ObjectsState {
    return { states: Object.fromEntries(this.states), busy: this.busy() };
  }

  /** Informa uma única vez cada mudança nos objetos. */
  takeChange(): boolean {
    const current = this.fingerprint();
    if (current === this.published) return false;
    this.published = current;
    return true;
  }

  private complete(player: Player, now: number): void {
    const object = player.using === null ? undefined : this.objects.get(player.using);
    player.release();
    if (!object) return;
    // O evento pode ter acabado sozinho durante o conserto.
    if (object.triggers !== null && isUsable(object, this.environment.event)) this.environment.set(object.triggers === 'NONE' ? null : object.triggers, now);
    const exit = object.target === null ? null : this.objects.get(object.target)?.seat;
    if (exit) player.moveTo(exit);
  }

  /** Alterna o estado. Uma porta não fecha com alguém no vão. */
  private toggle(object: MapObject, { states, blocksIn }: ObjectKind): boolean {
    if (!states) return false;
    const next = this.states.get(object.id) === states[0] ? states[1] : states[0];
    if (next === blocksIn) {
      for (const { position } of this.players()) {
        const body = bodyHitbox(position.x, position.y);
        if (object.gates.some((gate) => overlaps(gate, body))) return false;
      }
    }
    this.states.set(object.id, next);
    if (blocksIn) this.updateGates();
    return true;
  }

  private updateGates(): void {
    this.collision.setGates(closedGates(this.objects.values(), (id) => this.states.get(id)));
  }

  /** Objetos em uso exclusivo de alguém. */
  private busy(): string[] {
    return [...this.players()].flatMap(({ using }) => {
      const object = using === null ? undefined : this.objects.get(using);
      return object && !(OBJECT_KINDS[object.kind] as ObjectKind).shared ? [object.id] : [];
    });
  }

  private fingerprint(): string {
    return `${[...this.states.values()].join()}|${this.busy().join()}`;
  }
}
