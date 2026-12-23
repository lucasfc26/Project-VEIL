import { OBJECT_KINDS, TICK_MS, type Activity } from '@veil/game-config';
import { CollisionWorld, GatedWorld, type MoveIntent } from '@veil/game-rules';
import { closedGates, roomAt, type ChatMessage, type GameView, type MapObject, type ObjectsState, type PlayerId, type RoomSession, type RosterEntry, type WorldSnapshot } from '@veil/shared';
import Phaser from 'phaser';
import type { GameAudio } from '../../audio/game-audio';
import type { GameClient } from '../../net/game-client';
import { Predictor } from '../../net/predictor';
import { SnapshotBuffer } from '../../net/snapshot-buffer';
import { useSession } from '../../state/session.store';
import { useUi } from '../../state/ui.store';
import { CharacterView } from '../character-view';
import { Interaction } from '../interaction';
import { Keyboard } from '../keyboard';
import { Objectives } from '../objectives';
import { Pointer } from '../pointer';
import { PromptView } from '../prompt-view';
import { queueMap, readMap, WorldView } from '../world-view';

const STANDING: MoveIntent = { dx: 0, dy: 0, run: false };
/** Depois de uma pausa longa (aba oculta), não tenta simular o tempo perdido. */
const MAX_FRAME_MS = TICK_MS * 5;
/** A câmera mira o tronco, não os pés. */
const CAMERA_LIFT = 18;
/** Escurecimento ao atravessar um túnel. */
const FADE_MS = { out: 450, in: 320, arrival: 700 } as const;
const FADE_COLOR = [9, 14, 20] as const;

interface Self {
  readonly id: PlayerId;
  readonly predictor: Predictor;
}

export class WorldScene extends Phaser.Scene {
  private view!: WorldView;
  private collision!: GatedWorld;
  private keyboard!: Keyboard;
  private pointer!: Pointer;
  private interaction!: Interaction;
  private objectives!: Objectives;
  private self: Self | null = null;
  private readonly characters = new Map<PlayerId, CharacterView>();
  private readonly remote = new SnapshotBuffer();
  private accumulator = 0;
  /** O que o servidor diz que o próprio personagem está fazendo. */
  private activity: Activity | null = null;
  private lastMessage = 0;

  constructor(
    private readonly client: GameClient,
    private readonly audio: GameAudio,
  ) {
    super('world');
  }

  preload(): void {
    const { session } = useSession.getState();
    if (session) queueMap(this, session.room.mapId);
    if (this.load.list.size > 0) useUi.setState({ scenery: 'loading' });
  }

  create(): void {
    // A sessão pode ter sido renovada enquanto o mapa carregava.
    const { session } = useSession.getState();
    if (!session) return;
    try {
      this.open(session);
      useUi.setState({ scenery: 'ready' });
    } catch (error) {
      console.error('Mapa indisponível', error);
      useUi.setState({ scenery: 'failed' });
    }
  }

  private open(session: RoomSession): void {
    const map = readMap(this, session.room.mapId);
    this.view = new WorldView(this, map);
    this.cameras.main.fadeIn(FADE_MS.arrival, ...FADE_COLOR);
    useUi.setState({ map });
    this.objectives = new Objectives(this, map);
    this.audio.enter(map);
    this.view.onSpark = (point) => this.audio.spark(point);
    this.collision = new GatedWorld(new CollisionWorld(map.width, map.height, map.solids));
    this.interaction = new Interaction(map, this.client, new PromptView(this), (object) => this.used(object));
    this.keyboard = new Keyboard(() => {
      this.keyboard.release();
      this.interaction.trigger();
    });
    this.pointer = new Pointer(this.game.canvas, {
      hover: (x, y) => this.interaction.objectAt(this.toWorld(x, y)) !== null,
      click: (x, y) => {
        this.keyboard.release();
        this.interaction.click(this.toWorld(x, y));
      },
    });
    this.startSession(session);
    this.syncRoster(useSession.getState().roster);
    this.syncMarks(useSession.getState().game);
    this.syncObjects(useSession.getState().objects);
    this.view.setEvent(useSession.getState().event);
    this.lastMessage = useSession.getState().chat.at(-1)?.id ?? 0;

    this.client.onSnapshot = (snapshot) => this.receive(snapshot);
    this.client.onEmote = ({ playerId, emote }) => {
      const character = this.characters.get(playerId);
      character?.emote(emote);
      if (character) this.audio.emote(character.position);
    };
    const unsubscribe = useSession.subscribe((state, previous) => {
      // De partida para outro mapa: a cena vai ser refeita, e nada do que chega diz respeito a este.
      if (state.session?.room.mapId !== map.id) return;
      if (state.session && state.session !== previous.session) this.startSession(state.session);
      if (state.roster !== previous.roster) this.syncRoster(state.roster);
      if (previous.using && !state.using) this.released();
      if (state.objects !== previous.objects) this.syncObjects(state.objects);
      if (state.event !== previous.event) this.view.setEvent(state.event);
      if (state.chat !== previous.chat) this.speak(state.chat);
      if (state.roster !== previous.roster || state.game !== previous.game) this.syncMarks(state.game);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe();
      this.client.onSnapshot = null;
      this.client.onEmote = null;
      this.keyboard.destroy();
      this.pointer.destroy();
      this.audio.leave();
      useUi.setState({ watching: null });
      this.characters.clear();
      this.self = null;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.self) return;
    const elapsed = Math.min(delta, MAX_FRAME_MS);
    this.simulate(this.self, elapsed);

    const now = performance.now();
    for (const [id, character] of this.characters) {
      if (id === this.self.id) continue;
      const state = this.remote.sample(id, now);
      character.setPresent(state !== undefined);
      if (state && character.update(state.x, state.y, state.facing, state.activity ?? state.motion, time)) this.audio.step(state, state.motion === 'run');
    }

    const { body } = this.self.predictor;
    const { x, y } = this.self.predictor.renderPosition(this.accumulator / TICK_MS, elapsed);
    const animation = body.motion === 'idle' && this.activity ? this.activity : body.motion;
    this.audio.hearFrom({ x, y });
    if (this.characters.get(this.self.id)?.update(x, y, body.facing, animation, time)) this.audio.step({ x, y }, body.motion === 'run');
    this.interaction.update({ x, y });
    this.aim(x, y);
    this.objectives.update(useSession.getState().game?.self ?? null, useSession.getState().using !== null, { x, y });
    this.view.update(time);
    this.reportLocation(x, y);
  }

  private simulate({ predictor }: Self, elapsed: number): void {
    const intent = useSession.getState().phase === 'playing' ? this.keyboard.intent() : STANDING;
    if (intent.dx !== 0 || intent.dy !== 0) this.stopUsing();
    this.accumulator += elapsed;
    while (this.accumulator >= TICK_MS) {
      this.accumulator -= TICK_MS;
      const command = predictor.step(intent);
      if (command) this.client.send(command);
    }
  }

  /** Início ou retomada: a posição e a numeração passam a ser as do servidor. */
  private startSession({ self, lastSeq }: RoomSession): void {
    this.remote.clear();
    this.accumulator = 0;
    this.activity = self.activity ?? null;
    this.self = { id: self.id, predictor: new Predictor(this.collision, { ...self, motion: 'idle' }, lastSeq) };
  }

  private receive(snapshot: WorldSnapshot): void {
    this.remote.push(snapshot, performance.now());
    const confirmed = snapshot.players.find((player) => player.id === this.self?.id);
    if (!confirmed || !this.self) return;
    const { predictor } = this.self;
    const seated = confirmed.activity === 'sit';
    predictor.reconcile(confirmed, confirmed.seq, seated);
    // Com passos ainda sem resposta, a atividade informada já ficou para trás.
    this.activity = seated || predictor.isSettled ? (confirmed.activity ?? null) : null;
    const used = this.interaction.used;
    if (used && confirmed.activity !== OBJECT_KINDS[used.kind].activity) this.stopUsing();
  }

  private stopUsing(): void {
    if (useSession.getState().using) useSession.setState({ using: null });
  }

  /** O uso acabou, por qualquer motivo: a câmera volta ao personagem e a tela clareia. */
  private released(): void {
    useUi.setState({ watching: null });
    const { fadeEffect } = this.cameras.main;
    if (fadeEffect.direction && (fadeEffect.isRunning || fadeEffect.isComplete)) this.cameras.main.fadeIn(FADE_MS.in, ...FADE_COLOR);
  }

  private used(object: MapObject): void {
    if (object.kind === 'Passage') this.cameras.main.fadeOut(FADE_MS.out, ...FADE_COLOR);
    if (object.kind === 'SecurityCamera') useUi.setState({ watching: object.views[0] ?? null });
  }

  /** Pela central de câmeras se vê outra sala; fora dela, a câmera acompanha o personagem. */
  private aim(x: number, y: number): void {
    const { watching } = useUi.getState();
    const room = watching === null ? undefined : this.view.map.rooms.find(({ id }) => id === watching);
    if (room) this.view.lookAt(room.x + room.width / 2, room.y + room.height / 2 - CAMERA_LIFT);
    else this.view.lookAt(x, y - CAMERA_LIFT);
  }

  private toWorld(x: number, y: number): { x: number; y: number } {
    const { scrollX, scrollY } = this.cameras.main;
    return { x: x + scrollX, y: y + scrollY };
  }

  private syncObjects({ states }: ObjectsState): void {
    this.collision.setGates(closedGates(this.view.map.objects, (id) => states[id]));
    this.view.setStates(states);
  }

  /** Mensagens faladas viram balões. As do canal secreto nunca aparecem em cena. */
  private speak(chat: readonly ChatMessage[]): void {
    for (const { id, channel, from, text } of chat) {
      if (id <= this.lastMessage) continue;
      this.lastMessage = id;
      if (channel !== 'secret') this.characters.get(from)?.say(text);
    }
  }

  private syncRoster(roster: readonly RosterEntry[]): void {
    const present = new Set(roster.map((entry) => entry.id));
    for (const [id, character] of this.characters) {
      if (present.has(id)) continue;
      character.destroy();
      this.characters.delete(id);
    }
    for (const entry of roster) {
      const existing = this.characters.get(entry.id);
      if (existing) existing.setConnected(entry.connected);
      else this.characters.set(entry.id, new CharacterView(this, entry, entry.id === this.self?.id));
    }
  }

  private syncMarks(game: GameView | null): void {
    const state = game?.state;
    const match = state && state.phase !== 'WAITING' && state.phase !== 'FINISHED' ? state : null;
    for (const [id, character] of this.characters) {
      if (match?.leaderId === id) character.setMark('leader');
      else character.setMark(match?.team.includes(id) ? 'team' : null);
    }
  }

  private reportLocation(x: number, y: number): void {
    const label = roomAt(this.view.map, x, y - 1)?.label;
    if (label && label !== useSession.getState().location) useSession.setState({ location: label });
  }
}
