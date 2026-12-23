import { COSMETICS, PLAYER_NAME, type Activity, type Appearance, type Facing, type Motion, type TitleKey } from '@veil/game-config';
import { z } from 'zod';

export const appearanceSchema = z.strictObject({
  skin: z.enum(COSMETICS.skin),
  hair: z.enum(COSMETICS.hair),
  hairColor: z.enum(COSMETICS.hairColor),
  top: z.enum(COSMETICS.top),
  topColor: z.enum(COSMETICS.topColor),
  pantsColor: z.enum(COSMETICS.pantsColor),
  shoesColor: z.enum(COSMETICS.shoesColor),
  headgear: z.enum(COSMETICS.headgear),
  face: z.enum(COSMETICS.face),
  backpack: z.enum(COSMETICS.backpack),
  accessory: z.enum(COSMETICS.accessory),
}) satisfies z.ZodType<Appearance>;

/** Letras de qualquer idioma, números, espaço, ponto, hífen e sublinhado. Sem controle nem invisíveis. */
const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u;

export const playerNameSchema = z
  .string()
  .max(64)
  .transform((name) => name.normalize('NFC').trim().replace(/\s+/g, ' '))
  .pipe(z.string().min(PLAYER_NAME.minLength).max(PLAYER_NAME.maxLength).regex(NAME_PATTERN));

/** Identificador público, válido apenas dentro da sala. */
export type PlayerId = number;

/** Dados públicos que mudam raramente. Enviados fora do snapshot. */
export interface RosterEntry {
  readonly id: PlayerId;
  readonly name: string;
  readonly appearance: Appearance;
  readonly connected: boolean;
  /** Nível e título da conta; nulos para visitantes. */
  readonly level: number | null;
  readonly title: TitleKey | null;
}

/** Estado público de movimento de um jogador em um instante do servidor. */
export interface PlayerSnapshot {
  readonly id: PlayerId;
  readonly x: number;
  readonly y: number;
  readonly facing: Facing;
  readonly motion: Motion;
  /** Presente enquanto o jogador usa um objeto ou gesticula. Com `sit`, está preso ao assento. */
  readonly activity?: Activity;
}
