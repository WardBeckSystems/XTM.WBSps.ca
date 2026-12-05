/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The MXL theme's seven panel-meter housings, stepped by a click on any MXL logo (user, 2026-12-04, from a
 * contact sheet of COS φ panel meters): three round-bezel meters, two DIN squares with the pivot in the middle,
 * two quadrants with the pivot in a corner. Each carries its sweep: the ±45 deg law of every scale and needle
 * is widened by sweep / 90 (round and DIN about 240 deg, quadrants 90 deg turned onto the corner).
 *
 * All the MXL meters (the four VU / PPM meters and the COS φ phase meter in the centre unit) wear the same one.
 */

export type MxlHousing = 'round' | 'din' | 'quad';

export interface MxlVariant {
  /** the type on the contact sheet */
  name: string;
  housing: MxlHousing;
  /** of the full housing (368 console units for the VU / PPM meters) */
  size: number;
  /** total sweep, degrees */
  sweep: number;
  /** quadrants: a raised cover plate over the pivot (else a flush zero screw) */
  cover?: boolean;
}

export const MXL_VARIANTS: readonly MxlVariant[] = [
  { name: 'L120', housing: 'round', size: 1.0, sweep: 240 },
  { name: 'L96', housing: 'round', size: 0.9, sweep: 240 },
  { name: 'L80', housing: 'round', size: 0.8, sweep: 240 },
  { name: 'F96', housing: 'din', size: 1.0, sweep: 232 },
  { name: 'F72', housing: 'din', size: 0.85, sweep: 232 },
  { name: 'F96A', housing: 'quad', size: 1.0, sweep: 90 },
  { name: 'F72B', housing: 'quad', size: 1.0, sweep: 90, cover: true }
];

const KEY = 'xtm.mxl.meter.v1';
/** F72B, the covered quadrant: the MXL meter until the first click */
const DEFAULT = 6;

export function mxlVariantIndex(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    return localStorage.getItem(KEY) !== null && Number.isInteger(n) && n >= 0 && n < MXL_VARIANTS.length ? n : DEFAULT;
  } catch { return DEFAULT; }
}

export function mxlVariant(): MxlVariant {
  return MXL_VARIANTS[mxlVariantIndex()]!;
}

/** The next housing (wraps); kept per browser */
export function nextMxlVariant(): MxlVariant {
  const n = (mxlVariantIndex() + 1) % MXL_VARIANTS.length;
  try { localStorage.setItem(KEY, String(n)); } catch { /* storage blocked */ }
  return MXL_VARIANTS[n]!;
}

/** Needle and engraving angles: the ±45 deg law times this */
export function mxlGain(v: MxlVariant): number {
  return v.sweep / 90;
}
