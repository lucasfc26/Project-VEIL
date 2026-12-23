import {
  HAIR_RAMPS,
  PANTS_RAMPS,
  SHOES_RAMPS,
  SKIN_RAMPS,
  TOP_RAMPS,
  type Appearance,
  type ColorRamp,
} from '@veil/game-config';

/**
 * Cores-chave das spritesheets de personagem. Pixels com estas cores são trocados pela rampa
 * escolhida pelo jogador; qualquer outra cor é mantida como está. Ver docs/ART_GUIDELINES.md.
 */
export const KEY_LEVELS = [55, 105, 155, 205, 255] as const;

/** Contorno aplicado na composição, em volta da silhueta final. */
export const OUTLINE_COLOR = 0x0b0f18;

export interface CharacterLayer {
  /** Caminho relativo a `assets/characters/`, sem extensão. */
  readonly sheet: string;
  readonly ramp: ColorRamp | null;
}

/** Camadas em ordem de desenho, de baixo para cima. */
export function characterLayers(appearance: Appearance): CharacterLayer[] {
  const layers: CharacterLayer[] = [
    { sheet: 'body/base', ramp: SKIN_RAMPS[appearance.skin] },
    { sheet: 'shoes/boots', ramp: SHOES_RAMPS[appearance.shoesColor] },
    { sheet: 'pants/cargo', ramp: PANTS_RAMPS[appearance.pantsColor] },
    { sheet: `top/${appearance.top}`, ramp: TOP_RAMPS[appearance.topColor] },
  ];
  if (appearance.accessory !== 'none') layers.push({ sheet: `accessory/${appearance.accessory}`, ramp: null });
  if (appearance.face !== 'none') layers.push({ sheet: `face/${appearance.face}`, ramp: null });
  if (appearance.hair !== 'none') layers.push({ sheet: `hair/${appearance.hair}`, ramp: HAIR_RAMPS[appearance.hairColor] });
  if (appearance.headgear !== 'none') layers.push({ sheet: `headgear/${appearance.headgear}`, ramp: null });
  if (appearance.backpack !== 'none') layers.push({ sheet: `backpack/${appearance.backpack}`, ramp: null });
  return layers;
}

/** Sobrepõe `source` em `target` (RGBA, mesmo tamanho), trocando as cores-chave pela rampa. */
export function blendLayer(target: Uint8ClampedArray, source: ArrayLike<number>, ramp: ColorRamp | null): void {
  for (let i = 0; i < target.length; i += 4) {
    if (source[i + 3] === 0) continue;
    const r = source[i] ?? 0;
    const g = source[i + 1] ?? 0;
    const b = source[i + 2] ?? 0;
    const level = ramp && g === 0 && r === b ? KEY_LEVELS.indexOf(r as (typeof KEY_LEVELS)[number]) : -1;
    const color = level >= 0 ? (ramp?.[level] ?? 0) : (r << 16) | (g << 8) | b;
    target[i] = color >> 16;
    target[i + 1] = (color >> 8) & 0xff;
    target[i + 2] = color & 0xff;
    target[i + 3] = 255;
  }
}

/** Contorna a silhueta em 1 px. Os quadros têm margem livre, então o traço não vaza entre eles. */
export function outlineSheet(pixels: Uint8ClampedArray, width: number, height: number): void {
  const solid = new Uint8Array(width * height);
  for (let i = 0; i < solid.length; i++) solid[i] = pixels[i * 4 + 3] ? 1 : 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (solid[i]) continue;
      const touches =
        (x > 0 && solid[i - 1]) ||
        (x < width - 1 && solid[i + 1]) ||
        (y > 0 && solid[i - width]) ||
        (y < height - 1 && solid[i + width]);
      if (!touches) continue;
      pixels[i * 4] = OUTLINE_COLOR >> 16;
      pixels[i * 4 + 1] = (OUTLINE_COLOR >> 8) & 0xff;
      pixels[i * 4 + 2] = OUTLINE_COLOR & 0xff;
      pixels[i * 4 + 3] = 255;
    }
  }
}
