import { MISSION, OPERATION_SPECS, type EnvironmentEvent, type Operation } from '@veil/game-config';
import type { TaskStation } from '@veil/game-rules';
import type { PlayerId } from '@veil/shared';
import { randomInt } from 'node:crypto';
import type { MapRepository } from '../world/map.repository.js';
import { RoomWorld } from '../world/room-world.js';
import type { Player } from './player.js';

interface Expedition {
  readonly operation: Operation;
  readonly team: readonly PlayerId[];
  /** Parte das tarefas da equipe já feita, de 0 a 1. */
  readonly progress: number;
}

/** Os mapas de uma sala: a base, sempre, e a área da operação enquanto houver uma equipe em missão. */
export class Areas {
  readonly base: RoomWorld;
  private field: { readonly world: RoomWorld; pendingEvent: EnvironmentEvent | null } | null = null;
  private readonly travelers = new Set<PlayerId>();

  constructor(
    baseMapId: string,
    private readonly maps: MapRepository,
    private readonly players: () => Iterable<Player>,
  ) {
    this.base = this.open(baseMapId);
  }

  *all(): Iterable<RoomWorld> {
    yield this.base;
    if (this.field) yield this.field.world;
  }

  of({ mapId }: Player): RoomWorld {
    return this.field?.world.map.id === mapId ? this.field.world : this.base;
  }

  in({ map }: RoomWorld): Player[] {
    return this.inMap(map.id);
  }

  /** Leva a equipe à operação quando ela começa e a traz de volta quando termina. */
  follow(expedition: Expedition | null, now: number, withEvents: boolean): void {
    if (!expedition) return this.recall();
    if (!this.field) this.depart(expedition, withEvents);
    const { field } = this;
    if (field?.pendingEvent && expedition.progress >= MISSION.eventAtProgress) {
      field.world.environment.set(field.pendingEvent, now);
      field.pendingEvent = null;
    }
  }

  /** Quem mudou de mapa desde a última consulta. */
  takeTravelers(): PlayerId[] {
    const travelers = [...this.travelers];
    this.travelers.clear();
    return travelers;
  }

  stationsOf(operation: Operation): TaskStation[] {
    const { map } = this.maps.get(OPERATION_SPECS[operation].mapId);
    return map.objects.flatMap(({ id, task }) => (task === null ? [] : [{ id, minigame: task }]));
  }

  /** Ponto de chegada mais distante de quem já está no mapa. */
  pickSpawn(world: RoomWorld): { x: number; y: number } {
    const present = this.in(world).map(({ position }) => position);
    const room = (spawn: { x: number; y: number }): number => Math.min(Infinity, ...present.map((p) => Math.hypot(p.x - spawn.x, p.y - spawn.y)));
    return world.map.spawns.reduce((best, spawn) => (room(spawn) > room(best) ? spawn : best));
  }

  private depart({ operation, team }: Expedition, withEvents: boolean): void {
    const { mapId, event } = OPERATION_SPECS[operation];
    const world = this.open(mapId);
    this.field = { world, pendingEvent: withEvents ? event : null };
    for (const player of this.players()) if (team.includes(player.id)) this.send(player, world);
  }

  private recall(): void {
    if (!this.field) return;
    const returning = this.in(this.field.world);
    this.field = null;
    for (const player of returning) this.send(player, this.base);
  }

  private send(player: Player, world: RoomWorld): void {
    player.travel(world.map.id, this.pickSpawn(world));
    this.travelers.add(player.id);
  }

  private open(mapId: string): RoomWorld {
    return new RoomWorld(this.maps.get(mapId), randomInt, () => this.inMap(mapId));
  }

  private inMap(id: string): Player[] {
    return [...this.players()].filter(({ mapId }) => mapId === id);
  }
}
