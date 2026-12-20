/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The white VU (Volume Unit) dial lamps: cool white (no bloom) and warm studio white.
 *
 * Why: each lamp colour family has its own file, so that a new colour is one new file.
 * Used by: skins/lamps/index.ts.
 */
import type { LampVariant } from './lamp-types';

/** The cool white lamp (no bloom). Why: dialLamp "white". */
export const WHITE_LAMP: LampVariant = {
  id: 'white',
  gradientId: 'xwhite',
  bloom: false,
  gradient: `<radialGradient id="xwhite" cx="50%" cy="38%" r="68%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="25%" stop-color="#f8fafc"/>
          <stop offset="65%" stop-color="#e2e8f0"/>
          <stop offset="90%" stop-color="#cbd5e1"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </radialGradient>`
};

/** The warm studio white halogen lamp (3200 K). Why: dialLamp "warm_white". */
export const WARM_WHITE_LAMP: LampVariant = {
  id: 'warm_white',
  gradientId: 'xwarm_white',
  bloom: true,
  bloomPos: 'top',
  gradient: `<radialGradient id="xwarm_white" cx="50%" cy="38%" r="68%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="25%" stop-color="#fffdf7"/>
          <stop offset="55%" stop-color="#f8f4e6"/>
          <stop offset="80%" stop-color="#e2dac5"/>
          <stop offset="100%" stop-color="#b0a48a"/>
        </radialGradient>`
};
