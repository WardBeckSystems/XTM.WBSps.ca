/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MXL (Media eXchange Layer) blue face: a lamp and a dial of its own on any movement (user, 2026-12-13: "the MXL blue should be a vu and
 * PPM (Peak Programme Meter) and Bar graph setting"). The MXL theme starts with it (lamp-mode.ts); the MXL square movement draws its own
 * blue for it (mxl-square.ts faceStops), the round movements this gradient.
 *
 * Why: each lamp colour family has its own file. Used by: skins/lamps/index.ts, skins/dial-palette.ts.
 */
import type { LampVariant } from './lamp-types';

/** The MXL blue lamp (no bloom, white ink). Why: dialLamp and dialBackground "mxl_blue". */
export const MXL_BLUE_LAMP: LampVariant = {
  id: 'mxl_blue',
  gradientId: 'xmxl_blue',
  bloom: false,
  gradient: `<radialGradient id="xmxl_blue" cx="50%" cy="48%" r="60%">
          <stop offset="0%" stop-color="#2654b4"/>
          <stop offset="75%" stop-color="#1b3f95"/>
          <stop offset="100%" stop-color="#142f72"/>
        </radialGradient>`
};

/** True for the MXL blue face. Why: it takes white ink, and the MXL square movement keeps its own blue for it. */
export const isMxlBlue = (lampName: string | undefined): boolean => lampName === 'mxl_blue';
