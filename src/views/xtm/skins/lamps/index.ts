/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The registry of the VU (Volume Unit) dial lamps (dialLamp): amber, amber_bottom, tungsten, golden, parchment, white,
 * warm_white, green_glow, dark_night, unlit.
 *
 * Why: the faces find a lamp by its dialLamp value, and the shell needs all gradients. The shell `<defs>` holds each
 * gradient one time. The faces refer to a gradient by its id.
 * Used by: views/xtm/shell/defs.ts, views/xtm-view.ts, views/xtm/skins/dial-palette.ts, views/xtm/meter/meter-shell.ts,
 * views/xtm/meter/mxl-square.ts.
 */
import type { LampVariant } from './lamp-types';
import { AMBER_LAMP, AMBER_BOTTOM_LAMP } from './amber';
import { WHITE_LAMP, WARM_WHITE_LAMP } from './white';
import { PARCHMENT_LAMP } from './parchment';
import { TUNGSTEN_LAMP, GOLDEN_LAMP } from './tungsten';
import { MXL_BLUE_LAMP, isMxlBlue } from './mxl-blue';
import {
  GREEN_GLOW_LAMP,
  DARK_NIGHT_LAMP,
  UNLIT_LAMP,
  DUAL_BOTTOM_LAMP_GRADIENTS,
  DIAL_BACKGROUND_GRADIENTS
} from './extra-lamps';

export type { LampVariant } from './lamp-types';
export {
  AMBER_LAMP,
  AMBER_BOTTOM_LAMP,
  WHITE_LAMP,
  WARM_WHITE_LAMP,
  PARCHMENT_LAMP,
  TUNGSTEN_LAMP,
  GOLDEN_LAMP,
  MXL_BLUE_LAMP,
  isMxlBlue,
  GREEN_GLOW_LAMP,
  DARK_NIGHT_LAMP,
  UNLIT_LAMP,
  DUAL_BOTTOM_LAMP_GRADIENTS,
  DIAL_BACKGROUND_GRADIENTS as DIAL_BG_GRADIENTS
};

/** The warm halo of a filament lamp behind a VU scale that is not white (top and centre). Why: the bloom ellipse fills with it. */
export const INCAND_BLOOM_GRADIENT = `<radialGradient id="xincand_bloom" cx="50%" cy="35%" r="60%">
          <stop offset="0%" stop-color="#fff8db" stop-opacity="0.55"/>
          <stop offset="35%" stop-color="#fed766" stop-opacity="0.32"/>
          <stop offset="70%" stop-color="#f59e0b" stop-opacity="0.10"/>
          <stop offset="100%" stop-color="#d97706" stop-opacity="0"/>
        </radialGradient>`;

/** The lamps by dialLamp value. */
const ALL_LAMPS: Record<string, LampVariant> = {
  amber: AMBER_LAMP,
  amber_bottom: AMBER_BOTTOM_LAMP,
  tungsten: TUNGSTEN_LAMP,
  golden: GOLDEN_LAMP,
  parchment: PARCHMENT_LAMP,
  white: WHITE_LAMP,
  warm_white: WARM_WHITE_LAMP,
  green_glow: GREEN_GLOW_LAMP,
  dark_night: DARK_NIGHT_LAMP,
  unlit: UNLIT_LAMP,
  mxl_blue: MXL_BLUE_LAMP
};

/** Gives the lamp for a dialLamp value (amber for an unknown value). Why: the configuration can hold an old or wrong value. */
export function lampVariant(dialLamp: string): LampVariant {
  return ALL_LAMPS[dialLamp] ?? AMBER_LAMP;
}

/** Gives the fill of a powered VU face for the lamp colour. Why: the faces fill the dial with the lamp gradient. */
export function lampFill(dialLamp: string): string {
  return `url(#${lampVariant(dialLamp).gradientId})`;
}

/** Tells if the lamp gets the bloom ellipse of a filament lamp. Why: cool lamps (white) have no bloom. */
export function lampHasBloom(dialLamp: string): boolean {
  return lampVariant(dialLamp).bloom;
}

/** Gives the bloom position, 'top' or 'bottom'. Why: a lamp lit from the bottom puts its bloom at the bottom. */
export function lampBloomPosition(dialLamp: string): 'top' | 'bottom' {
  return lampVariant(dialLamp).bloomPos ?? 'top';
}
