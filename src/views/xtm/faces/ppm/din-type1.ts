/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/** PPM face, ppmStandard 'type1' - DIN 45406: dB scale, alignment -9, permitted max 0, red 0 .. +3. */
import type { AltPpmFace } from './alt-face';

export const DIN_TYPE1_FACE: AltPpmFace = {
  offset: -9, majors: [-20, -15, -10, -5, 0, 3], minors: [-17.5, -12.5, -7.5, -2.5, 1, 2], redFrom: 0,
  caption: 'DIN', fmt: (L) => (L > 0 ? '+' + L : String(L))
};
