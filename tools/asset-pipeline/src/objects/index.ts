import { ARMORY } from './armory.js';
import { CONTROLS } from './controls.js';
import { DECORATION } from './decoration.js';
import { DOORS } from './doors.js';
import { FURNITURE } from './furniture.js';
import { INDUSTRIAL } from './industrial.js';
import type { PropSpec } from './kit.js';
import { LABORATORY } from './laboratory.js';
import { OPERATIONS } from './operations.js';
import { QUARTERS } from './quarters.js';
import { STATIONS } from './stations.js';
import { TECH } from './tech.js';

export const PROPS: Readonly<Record<string, PropSpec>> = {
  ...TECH,
  ...FURNITURE,
  ...INDUSTRIAL,
  ...DECORATION,
  ...DOORS,
  ...QUARTERS,
  ...LABORATORY,
  ...ARMORY,
  ...CONTROLS,
  ...STATIONS,
  ...OPERATIONS,
};

export function propFrameName(name: string, frame: number): string {
  return (PROPS[name]?.frames.length ?? 1) > 1 ? `${name}_${frame}` : name;
}
