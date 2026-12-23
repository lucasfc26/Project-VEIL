import { VOLUME_CHANNELS, type VolumeChannel } from '@veil/game-config';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type Volumes = Readonly<Record<VolumeChannel, number>>;

interface SettingsState {
  /** De 0 a 1. */
  readonly volumes: Volumes;
  /** Sem lâmpadas falhando nem faíscas. Começa conforme a preferência do sistema. */
  readonly reduceFlashing: boolean;
  setVolume(channel: VolumeChannel, value: number): void;
}

const DEFAULT_VOLUMES: Volumes = { master: 0.8, music: 0.5, sfx: 0.8, ui: 0.7 };

const isVolume = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1;

/** Preferências deste navegador. */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      volumes: DEFAULT_VOLUMES,
      reduceFlashing: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
      setVolume: (channel, value) => set((state) => ({ volumes: { ...state.volumes, [channel]: value } })),
    }),
    {
      name: 'veil.settings',
      partialize: ({ volumes, reduceFlashing }) => ({ volumes, reduceFlashing }),
      merge: (saved, current) => {
        const { volumes: savedVolumes, reduceFlashing } = (saved ?? {}) as Partial<SettingsState>;
        const stored: Partial<Record<VolumeChannel, unknown>> = savedVolumes ?? {};
        const volumes = Object.fromEntries(VOLUME_CHANNELS.map((channel) => [channel, isVolume(stored[channel]) ? stored[channel] : DEFAULT_VOLUMES[channel]]));
        return { ...current, volumes: volumes as Volumes, reduceFlashing: typeof reduceFlashing === 'boolean' ? reduceFlashing : current.reduceFlashing };
      },
    },
  ),
);
