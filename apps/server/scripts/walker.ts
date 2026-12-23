import { bodyHitbox, CollisionWorld, GatedWorld, isWithinReach, overlaps, stepBody, type Axis, type Body, type MoveIntent } from '@veil/game-rules';
import { closedGates, type GameMap, type MapObject, type MoveCommand, type ObjectsState } from '@veil/shared';

interface Point {
  readonly x: number;
  readonly y: number;
}

const CELL = 8;
/** Folga ao redor do corpo no planejamento, para não raspar em quinas. */
const CLEARANCE = 3;
/** Distância em que um ponto do caminho conta como alcançado: pouco mais que meio passo de corrida. */
const ARRIVED = 3;

/**
 * Anda pelo mapa por conta própria, com a mesma simulação do cliente do jogo.
 * Usado pelos bots e pelos testes de rede; não faz parte do servidor.
 */
export class Walker {
  body: Body;
  private readonly solid: CollisionWorld;
  private readonly world: GatedWorld;
  private states: Readonly<Record<string, string>> = {};
  private path: Point[] = [];

  constructor(
    readonly map: GameMap,
    body: Body,
    public seq: number,
    objects: ObjectsState,
  ) {
    this.body = { x: body.x, y: body.y, facing: body.facing, motion: 'idle' };
    this.solid = new CollisionWorld(map.width, map.height, map.solids);
    this.world = new GatedWorld(this.solid);
    this.setObjects(objects);
  }

  get isWalking(): boolean {
    return this.path.length > 0;
  }

  setObjects({ states }: ObjectsState): void {
    this.states = states;
    this.world.setGates(closedGates(this.map.objects, (id) => states[id]));
  }

  /** Assume a posição do servidor quando ele já processou tudo que foi enviado. */
  confirm(body: Body, ack: number): void {
    if (ack === this.seq) this.body = { x: body.x, y: body.y, facing: body.facing, motion: body.motion };
  }

  /** Planeja um caminho. As portas não contam como obstáculo: serão abertas ao chegar nelas. */
  goTo(isGoal: (point: Point) => boolean): boolean {
    const start = { x: Math.round(this.body.x / CELL) * CELL, y: Math.round(this.body.y / CELL) * CELL };
    const key = ({ x, y }: Point): number => (y / CELL) * 4096 + x / CELL;
    const cameFrom = new Map<number, Point | null>([[key(start), null]]);
    const queue = [start];
    for (const point of queue) {
      if (isGoal(point)) {
        const path: Point[] = [];
        for (let at: Point | null = point; at; at = cameFrom.get(key(at)) ?? null) path.unshift(at);
        this.path = path;
        return true;
      }
      for (const [dx, dy] of [[CELL, 0], [-CELL, 0], [0, CELL], [0, -CELL]] as const) {
        const next = { x: point.x + dx, y: point.y + dy };
        if (cameFrom.has(key(next)) || !this.isRoomy(next)) continue;
        cameFrom.set(key(next), point);
        queue.push(next);
      }
    }
    return false;
  }

  goToObject(object: MapObject): boolean {
    return this.goTo((point) => isWithinReach(point, object.area, -4));
  }

  stop(): void {
    this.path = [];
  }

  /** Próximo passo do caminho, ou a porta fechada que o impede. `null` quando já está parado. */
  next(run = false): MoveCommand | { readonly door: string } | null {
    while (this.path[0] && Math.abs(this.path[0].x - this.body.x) <= ARRIVED && Math.abs(this.path[0].y - this.body.y) <= ARRIVED) this.path.shift();
    const target = this.path[0];
    if (!target) return this.body.motion === 'idle' ? null : this.move({ dx: 0, dy: 0, run: false });
    const door = this.doorAt(target);
    if (door) return { door };
    const axis = (delta: number): Axis => (Math.abs(delta) <= ARRIVED ? 0 : (Math.sign(delta) as Axis));
    return this.move({ dx: axis(target.x - this.body.x), dy: axis(target.y - this.body.y), run });
  }

  move(intent: MoveIntent): MoveCommand {
    this.body = stepBody(this.body, intent, this.world);
    return { seq: ++this.seq, dx: intent.dx, dy: intent.dy, run: intent.run };
  }

  private doorAt({ x, y }: Point): string | undefined {
    const box = bodyHitbox(x, y);
    const closed = this.map.objects.filter(({ kind, id }) => kind === 'Door' && this.states[id] === 'closed');
    return closed.find(({ gates }) => gates.some((gate) => overlaps(gate, box)))?.id;
  }

  private isRoomy({ x, y }: Point): boolean {
    const { x: left, y: top, width, height } = bodyHitbox(x, y);
    return this.solid.isFree({ x: left - CLEARANCE, y: top - CLEARANCE, width: width + CLEARANCE * 2, height: height + CLEARANCE * 2 });
  }
}
