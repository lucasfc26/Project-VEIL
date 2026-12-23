import type { MapObject } from '@veil/shared';
import { useSession } from '../../state/session.store';
import { useUi } from '../../state/ui.store';

/** Objeto do mapa em uso pelo próprio jogador. */
export function useUsedObject(): MapObject | null {
  const using = useSession((state) => state.using);
  const map = useUi((state) => state.map);
  return (using && map?.objects.find(({ id }) => id === using.objectId)) ?? null;
}
