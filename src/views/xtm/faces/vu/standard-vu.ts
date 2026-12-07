/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * Standard VU movement (meterStyle 'standard_vu'): the classic ASA C16.5 face.
 * Engraving, span and pointers are the same as the Pimson movement; kept as its
 * own variant so it can diverge without touching the Pimson face.
 */
import type { VuFaceStyle } from '../face-types';
import { PIMSON_STYLE } from './pimson';

export const STANDARD_VU_STYLE: VuFaceStyle = {
  isFisam: false,
  isSifam: false,
  legend: PIMSON_STYLE.legend,
  vuNeedle: PIMSON_STYLE.vuNeedle,
  ppmNeedle: PIMSON_STYLE.ppmNeedle
};
