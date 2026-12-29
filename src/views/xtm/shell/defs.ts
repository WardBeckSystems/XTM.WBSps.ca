/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shared `<defs>` block of the XTM (Ward-Beck XTM console) shell: the dial lamps, the bloom, the PPM (Peak Programme Meter) face, the chamber, the plate and the glows.
 *
 * Why: the SVG (Scalable Vector Graphics) holds each gradient and filter one time; the faces refer to them by id. This file collects them from
 * the skins and the meter files.
 * Used by: views/xtm/shell/build-shell.ts.
 */
import {
  AMBER_LAMP,
  AMBER_BOTTOM_LAMP,
  WHITE_LAMP,
  WARM_WHITE_LAMP,
  PARCHMENT_LAMP,
  TUNGSTEN_LAMP,
  GOLDEN_LAMP,
  MXL_BLUE_LAMP,
  GREEN_GLOW_LAMP,
  DARK_NIGHT_LAMP,
  UNLIT_LAMP,
  INCAND_BLOOM_GRADIENT,
  DUAL_BOTTOM_LAMP_GRADIENTS,
  DIAL_BG_GRADIENTS
} from '../skins/lamps/index';
import { BLACK_PPM_GRADIENT } from '../skins/dial-palette';
import { MC_VUFACE_GRADIENT } from '../../../../SUB MODULE - VU.WBSps.ca/web/skins/mccurdy/vu-face-gradient';
import { CHAMBER_GRADIENTS } from '../meter/chamber';
import { GREEN_PANEL_GRADIENT } from '../skins/wbs/frames';
import { wbs_vintage_definitions } from '../skins/wbs/vintage-defs';

/** The glow filters (xglow, xledglow). Why: the LEDs and the lit parts glow. */
const GLOW_FILTERS = `<filter id="xglow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <filter id="xledglow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>`;

/** The whole `<defs>` block. Why: build-shell.ts puts it at the start of the SVG. */
export const SHELL_DEFINITIONS = `<defs>
        ${AMBER_LAMP.gradient}
        ${AMBER_BOTTOM_LAMP.gradient}
        ${TUNGSTEN_LAMP.gradient}
        ${GOLDEN_LAMP.gradient}
        ${MXL_BLUE_LAMP.gradient}
        ${WHITE_LAMP.gradient}
        ${WARM_WHITE_LAMP.gradient}
        ${PARCHMENT_LAMP.gradient}
        ${GREEN_GLOW_LAMP.gradient}
        ${DARK_NIGHT_LAMP.gradient}
        ${UNLIT_LAMP.gradient}

        ${INCAND_BLOOM_GRADIENT}
        ${DUAL_BOTTOM_LAMP_GRADIENTS}
        ${DIAL_BG_GRADIENTS}

        ${BLACK_PPM_GRADIENT}
        ${MC_VUFACE_GRADIENT}
        ${CHAMBER_GRADIENTS}
        ${GREEN_PANEL_GRADIENT}
        ${wbs_vintage_definitions}
        ${GLOW_FILTERS}
      </defs>`;
