/** Controles de volume. `master` age sobre os demais. */
export const VOLUME_CHANNELS = ['master', 'music', 'sfx', 'ui'] as const;
export type VolumeChannel = (typeof VOLUME_CHANNELS)[number];
export type SoundBus = Exclude<VolumeChannel, 'master'>;

/** Catálogo de sons, cada um em `assets/audio/<nome>.wav`, com o controle de volume a que obedece. */
export const SOUNDS = {
  'music-base': 'music',
  'music-tension': 'music',
  'loop-machine': 'sfx',
  'loop-computers': 'sfx',
  'loop-radio': 'sfx',
  'loop-fridge': 'sfx',
  'loop-ventilation': 'sfx',
  'loop-alarm': 'sfx',
  'step-1': 'sfx',
  'step-2': 'sfx',
  'step-3': 'sfx',
  door: 'sfx',
  locker: 'sfx',
  machine: 'sfx',
  computer: 'sfx',
  paper: 'sfx',
  sit: 'sfx',
  repair: 'sfx',
  passage: 'sfx',
  spark: 'sfx',
  hiss: 'sfx',
  'power-down': 'sfx',
  'power-up': 'sfx',
  click: 'ui',
  notify: 'ui',
  chat: 'ui',
  emote: 'ui',
  phase: 'ui',
  vote: 'ui',
  reveal: 'ui',
  approved: 'ui',
  rejected: 'ui',
  success: 'ui',
  failure: 'ui',
  victory: 'ui',
  defeat: 'ui',
} as const satisfies Record<string, SoundBus>;
export type SoundName = keyof typeof SOUNDS;
