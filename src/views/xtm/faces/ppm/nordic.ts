/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/** PPM face, ppmStandard 'nordic' - Nordic N9: -12 .. TEST .. +12, red above +9 (PML). */
import type { AltPpmFace } from './alt-face';

export const NORDIC_FACE: AltPpmFace = {
  offset: 0, majors: [-12, -6, 0, 6, 9, 12], minors: [-9, -3, 3], redFrom: 9,
  caption: 'NORDIC', fmt: (L) => (L === 0 ? 'TEST' : L > 0 ? '+' + L : String(L))
};
