import { SOUNDS, type EnvironmentEvent, type MatchPhase, type ObjectKindName, type SoundName } from '@veil/game-config';
import type { GameMap, GameView, MapObject } from '@veil/shared';
import { useSession } from '../state/session.store';
import { useSettings } from '../state/settings.store';
import { AudioEngine, type Loop } from './audio-engine';
import { spatial, type Point } from './spatial';

const HEARING = { step: 170, object: 260 } as const;
const STEP_GAIN = 0.5;
const STEPS = ['step-1', 'step-2', 'step-3'] as const;

/** Som de quem usa cada tipo de objeto. */
const USE_SOUNDS: Partial<Record<ObjectKindName, SoundName>> = {
  Chair: 'sit',
  Document: 'paper',
  ComputerTerminal: 'computer',
  CommunicationConsole: 'computer',
  SecurityCamera: 'computer',
  ElectricalPanel: 'repair',
  Generator: 'repair',
  Machine: 'machine',
  Passage: 'passage',
};
const doneTasks = (game: GameView | null): number => game?.self?.mission?.tasks.filter(({ done }) => done).length ?? 0;
const STATE_SOUNDS: Partial<Record<ObjectKindName, SoundName>> = { Door: 'door', Locker: 'locker' };

const EVENT_SOUNDS: Record<EnvironmentEvent, SoundName> = {
  POWER_OUTAGE: 'power-down',
  SECURITY_ALERT: 'notify',
  VENTILATION_FAILURE: 'hiss',
  BACKUP_GENERATOR: 'power-up',
};

const TENSE: ReadonlySet<MatchPhase> = new Set(['TEAM_SELECTION', 'DISCUSSION', 'VOTING', 'MISSION', 'RESULTS']);

/** Som que acompanha a passagem de um estado da partida para outro. */
export function transitionSound(previous: GameView, next: GameView): SoundName | null {
  const [before, after] = [previous.state, next.state];
  if (before.phase === after.phase) {
    if (before.phase === 'VOTING' && after.phase === 'VOTING' && after.voted.length > before.voted.length) return 'vote';
    return null;
  }
  if (after.phase === 'PREPARATION') return 'reveal';
  if (after.phase === 'FINISHED') return after.outcome?.winner === next.self?.faction ? 'victory' : 'defeat';
  if (after.phase === 'RESULTS') return after.missions[after.missionIndex]?.result?.success ? 'success' : 'failure';
  if (before.phase === 'VOTING') return after.phase === 'MISSION' ? 'approved' : 'rejected';
  return after.phase === 'WAITING' ? null : 'phase';
}

/** Traduz o que acontece no jogo em som. Nenhum som depende de informação que a tela não mostre. */
export class GameAudio {
  private engine: AudioEngine | null = null;
  private listener: Point = { x: 0, y: 0 };
  private map: GameMap | null = null;
  private ambience: { readonly source: Point; readonly radius: number; readonly loop: Loop }[] = [];
  private alarm: Loop | null = null;
  private music: { readonly name: SoundName; readonly loop: Promise<Loop | null> } | null = null;
  private readonly teardown = new AbortController();

  constructor() {
    const { signal } = this.teardown;
    const wake = (): void => this.wake();
    window.addEventListener('pointerdown', wake, { signal });
    window.addEventListener('keydown', wake, { signal });
    document.addEventListener('click', (event) => event.target instanceof Element && event.target.closest('button') && this.engine?.play('click'), { signal });
    const unsubscribe = [useSettings.subscribe(({ volumes }) => this.engine?.setVolumes(volumes)), useSession.subscribe((state, previous) => this.follow(state, previous))];
    signal.addEventListener('abort', () => unsubscribe.forEach((stop) => stop()));
  }

  destroy(): void {
    this.teardown.abort();
    this.engine?.close();
    this.engine = null;
  }

  /** Entra em um mapa: liga os sons contínuos dele. */
  enter(map: GameMap): void {
    this.leave();
    this.map = map;
    void this.startAmbience(map);
    this.followEvent(useSession.getState().event);
  }

  leave(): void {
    this.map = null;
    for (const { loop } of this.ambience) loop.stop();
    this.ambience = [];
    this.alarm?.stop();
    this.alarm = null;
  }

  hearFrom(listener: Point): void {
    this.listener = listener;
    for (const { source, radius, loop } of this.ambience) {
      const { gain, pan } = spatial(source, listener, radius);
      loop.set(gain, pan);
    }
  }

  step(position: Point, running: boolean): void {
    const name = STEPS[Math.floor(Math.random() * STEPS.length)] ?? 'step-1';
    this.playAt(name, position, HEARING.step, running ? STEP_GAIN : STEP_GAIN * 0.6, 0.92 + Math.random() * 0.16);
  }

  emote(position: Point): void {
    this.playAt('emote', position, HEARING.object);
  }

  spark(position: Point): void {
    this.playAt('spark', position, HEARING.object);
  }

  private wake(): void {
    if (!this.engine) {
      this.engine = new AudioEngine(useSettings.getState().volumes);
      this.engine.preload(Object.keys(SOUNDS) as SoundName[]);
      if (this.map) this.enter(this.map);
      this.followMusic(useSession.getState().game?.state.phase);
    }
    this.engine.resume();
  }

  private follow(state: ReturnType<typeof useSession.getState>, previous: ReturnType<typeof useSession.getState>): void {
    if (state.game && previous.game && state.game !== previous.game) {
      const sound = transitionSound(previous.game, state.game);
      if (sound) this.engine?.play(sound);
      else if (doneTasks(state.game) > doneTasks(previous.game)) this.engine?.play('approved');
    }
    if (state.game?.state.phase !== previous.game?.state.phase) this.followMusic(state.game?.state.phase);
    if (state.notice && state.notice !== previous.notice) this.engine?.play('notify');
    if (state.session && state.session === previous.session) {
      if (state.chat !== previous.chat) this.engine?.play('chat');
      if (state.event !== previous.event) this.followEvent(state.event, previous.event);
      if (state.objects !== previous.objects) this.followObjects(previous.objects, state.objects);
    }
  }

  private followEvent(event: EnvironmentEvent | null, previous?: EnvironmentEvent | null): void {
    if (previous !== undefined) this.engine?.play(event ? EVENT_SOUNDS[event] : previous === 'POWER_OUTAGE' ? 'power-up' : 'notify');
    if (event !== 'SECURITY_ALERT') {
      this.alarm?.stop(0.3);
      this.alarm = null;
    } else if (!this.alarm) {
      void this.engine?.loop('loop-alarm').then((loop) => {
        // O alerta pode ter acabado durante o carregamento.
        if (useSession.getState().event !== 'SECURITY_ALERT' || !this.map) return loop?.stop();
        this.alarm = loop;
        loop?.set(0.35);
      });
    }
  }

  private followObjects(before: { readonly states: Readonly<Record<string, string>>; readonly busy: readonly string[] }, after: typeof before): void {
    for (const object of this.map?.objects ?? []) {
      if (before.states[object.id] !== after.states[object.id]) this.playObject(STATE_SOUNDS[object.kind], object);
      if (after.busy.includes(object.id) && !before.busy.includes(object.id)) this.playObject(USE_SOUNDS[object.kind], object);
    }
  }

  private playObject(name: SoundName | undefined, { area }: MapObject): void {
    if (name) this.playAt(name, { x: area.x + area.width / 2, y: area.y + area.height / 2 }, HEARING.object);
  }

  private playAt(name: SoundName, position: Point, radius: number, volume = 1, rate = 1): void {
    const { gain, pan } = spatial(position, this.listener, radius);
    this.engine?.play(name, gain * volume, pan, rate);
  }

  private followMusic(phase: MatchPhase | undefined): void {
    const name = phase && TENSE.has(phase) ? 'music-tension' : 'music-base';
    if (!this.engine || this.music?.name === name) return;
    void this.music?.loop.then((loop) => loop?.stop(0.8));
    const loop = this.engine.loop(name);
    this.music = { name, loop };
    void loop.then((started) => started?.set(1, 0, 1.2));
  }

  private async startAmbience(map: GameMap): Promise<void> {
    const { engine } = this;
    if (!engine) return;
    const loops = await Promise.all(map.sounds.map(async ({ x, y, radius, sound }) => ({ source: { x, y }, radius, loop: await engine.loop(`loop-${sound}`) })));
    // Outro mapa pode ter sido aberto enquanto os arquivos chegavam.
    for (const { source, radius, loop } of loops) {
      if (!loop) continue;
      if (this.map === map && engine === this.engine) this.ambience.push({ source, radius, loop });
      else loop.stop();
    }
  }
}
