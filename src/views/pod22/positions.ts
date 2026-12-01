/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/** POD-22 geometry: SVG canvas size, segment pitch and row placement. */

export const POD22_PW = 3200;
export const POD22_PH = 124;

/** Vertical bargraph slot size (32w x 54h, tight 46px pitch). */
export const SEG_W = 32;
export const SEG_H = 54;
export const SEG_PITCH = 46;

/** Centre y of the single LED row (L/R folded to the louder; only the AMS-81 micro meters show two bars). */
export const ROW_Y = 38;

/** Centre x of segment position p (p = 25 is 0 VU at the canvas centre). */
export function segX(p: number): number {
  return 1600 + (p - 25) * SEG_PITCH;
}
