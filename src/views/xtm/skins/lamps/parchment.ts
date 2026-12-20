/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The parchment VU (Volume Unit) dial lamp.
 *
 * Why: each lamp colour has its own file, so that a new colour is one new file.
 * Used by: skins/lamps/index.ts.
 */
import type { LampVariant } from './lamp-types';

/** The parchment lamp. Why: dialLamp "parchment". */
export const PARCHMENT_LAMP: LampVariant = {
  id: 'parchment',
  gradientId: 'xparchment',
  bloom: true,
  bloomPos: 'top',
  gradient: `<radialGradient id="xparchment" cx="50%" cy="38%" r="68%">
          <stop offset="0%" stop-color="#fffdf5"/>
          <stop offset="22%" stop-color="#fef3d6"/>
          <stop offset="55%" stop-color="#f5e1ad"/>
          <stop offset="85%" stop-color="#d6b372"/>
          <stop offset="100%" stop-color="#8f692d"/>
        </radialGradient>`
};
