/**
 * Catálogo cosmético. Cada opção corresponde a uma camada em `assets/characters/`.
 * Nenhuma opção pode ser exclusiva de facção: a aparência nunca revela a identidade secreta.
 */
export const COSMETICS = {
  skin: ['porcelain', 'sand', 'honey', 'umber', 'espresso'],
  hair: ['none', 'short', 'long', 'mohawk', 'bun', 'curly', 'ponytail'],
  hairColor: ['black', 'brown', 'copper', 'blond', 'ash', 'teal'],
  top: ['jacket', 'hoodie', 'coat', 'vest', 'poncho', 'overalls'],
  topColor: ['petrol', 'olive', 'sand', 'slate', 'plum', 'rust'],
  pantsColor: ['charcoal', 'navy', 'khaki', 'moss'],
  shoesColor: ['black', 'brown', 'grey'],
  headgear: ['none', 'beanie', 'cap', 'goggles', 'headset', 'beret', 'fedora'],
  face: ['none', 'bandana', 'respirator', 'visor'],
  backpack: ['none', 'rucksack', 'radio', 'satchel'],
  accessory: ['none', 'scarf', 'armband', 'toolbelt', 'medal'],
} as const;

export type CosmeticSlot = keyof typeof COSMETICS;
export type Appearance = { [Slot in CosmeticSlot]: (typeof COSMETICS)[Slot][number] };

export const COSMETIC_SLOTS = Object.keys(COSMETICS) as CosmeticSlot[];

export const DEFAULT_APPEARANCE: Appearance = {
  skin: 'sand',
  hair: 'short',
  hairColor: 'brown',
  top: 'jacket',
  topColor: 'petrol',
  pantsColor: 'charcoal',
  shoesColor: 'brown',
  headgear: 'none',
  face: 'none',
  backpack: 'rucksack',
  accessory: 'none',
};
