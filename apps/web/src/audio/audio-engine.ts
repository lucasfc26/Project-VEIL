import { SOUNDS, type SoundBus, type SoundName, type VolumeChannel } from '@veil/game-config';
import { loudness } from './spatial';

const FADE_SECONDS = 0.12;

/** Som contínuo em execução. */
export class Loop {
  private stopped = false;

  constructor(
    private readonly context: AudioContext,
    private readonly source: AudioBufferSourceNode,
    private readonly gain: GainNode,
    private readonly panner: StereoPannerNode,
  ) {}

  set(gain: number, pan = 0, fadeSeconds = FADE_SECONDS): void {
    if (this.stopped) return;
    this.gain.gain.setTargetAtTime(gain, this.context.currentTime, fadeSeconds);
    this.panner.pan.setTargetAtTime(pan, this.context.currentTime, FADE_SECONDS);
  }

  stop(fadeSeconds = FADE_SECONDS): void {
    if (this.stopped) return;
    this.set(0, 0, fadeSeconds);
    this.stopped = true;
    this.source.stop(this.context.currentTime + fadeSeconds * 6);
  }
}

/** Mixagem com Web Audio: cada som passa pelo controle do seu grupo e pelo volume geral. */
export class AudioEngine {
  private readonly context = new AudioContext();
  private readonly buses: Record<VolumeChannel, GainNode>;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly loading = new Map<SoundName, Promise<AudioBuffer | null>>();

  constructor(volumes: Readonly<Record<VolumeChannel, number>>) {
    const master = this.context.createGain();
    master.connect(this.context.destination);
    const bus = (): GainNode => {
      const node = this.context.createGain();
      node.connect(master);
      return node;
    };
    this.buses = { master, music: bus(), sfx: bus(), ui: bus() };
    this.setVolumes(volumes);
  }

  /** Os navegadores só liberam áudio depois de um gesto do usuário. */
  resume(): void {
    if (this.context.state === 'suspended') void this.context.resume();
  }

  setVolumes(volumes: Readonly<Record<VolumeChannel, number>>): void {
    for (const channel of Object.keys(this.buses) as VolumeChannel[]) this.buses[channel].gain.setTargetAtTime(loudness(volumes[channel]), this.context.currentTime, 0.03);
  }

  /** Toca uma vez. Se o arquivo ainda não chegou, o som é perdido: atrasado ele não faria sentido. */
  play(name: SoundName, gain = 1, pan = 0, rate = 1): void {
    if (gain <= 0 || this.context.state !== 'running') return;
    const buffer = this.buffers.get(name);
    if (!buffer) return void this.load(name);
    const { source } = this.connect(name, buffer, gain, pan);
    source.playbackRate.value = rate;
    source.start();
  }

  /** Começa um laço em silêncio; o volume vem de `Loop.set`. */
  async loop(name: SoundName): Promise<Loop | null> {
    const buffer = await this.load(name);
    if (!buffer) return null;
    const { source, gain, panner } = this.connect(name, buffer, 0, 0);
    source.loop = true;
    // Pontos de partida diferentes evitam que dois exemplares do mesmo som se somem em fase.
    source.start(0, Math.random() * buffer.duration);
    return new Loop(this.context, source, gain, panner);
  }

  preload(names: readonly SoundName[]): void {
    for (const name of names) void this.load(name);
  }

  close(): void {
    void this.context.close();
  }

  private connect(name: SoundName, buffer: AudioBuffer, volume: number, pan: number): { source: AudioBufferSourceNode; gain: GainNode; panner: StereoPannerNode } {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    const panner = this.context.createStereoPanner();
    panner.pan.value = pan;
    const bus: SoundBus = SOUNDS[name];
    source.connect(gain).connect(panner).connect(this.buses[bus]);
    return { source, gain, panner };
  }

  private load(name: SoundName): Promise<AudioBuffer | null> {
    const pending = this.loading.get(name);
    if (pending) return pending;
    const request = this.fetchBuffer(name);
    this.loading.set(name, request);
    return request;
  }

  private async fetchBuffer(name: SoundName): Promise<AudioBuffer | null> {
    try {
      const response = await fetch(`/audio/${name}.wav`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      this.buffers.set(name, buffer);
      return buffer;
    } catch (error) {
      console.error(`Som indisponível: ${name}`, error);
      return null;
    }
  }
}
