import { DEFAULT_APPEARANCE, type Appearance } from '@veil/game-config';
import { canWear } from '@veil/game-rules';
import { appearanceSchema } from '@veil/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface GuestProfile {
  readonly name: string;
  readonly appearance: Appearance;
}

const FREE: ReadonlySet<string> = new Set();

/** Nome e aparência de quem joga sem conta, guardados neste navegador. */
export const useGuest = create<GuestProfile>()(
  persist((): GuestProfile => ({ name: '', appearance: DEFAULT_APPEARANCE }), {
    name: 'veil.profile',
    // O catálogo muda entre versões: slots novos ganham o padrão, e uma aparência inválida volta a ele por inteiro.
    merge: (saved, current) => {
      const { name, appearance } = (saved ?? {}) as Partial<GuestProfile>;
      const parsed = appearanceSchema.safeParse({ ...DEFAULT_APPEARANCE, ...appearance });
      return { name: typeof name === 'string' ? name : '', appearance: parsed.success && canWear(parsed.data, FREE) ? parsed.data : current.appearance };
    },
  }),
);
