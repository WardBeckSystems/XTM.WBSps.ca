/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MXL theme's seven panel-meter housings, stepped by a click on any MXL logo (user, 2026-12-04, from a
 * contact sheet of COS φ panel meters): three round-bezel meters, two DIN squares with the pivot in the middle,
 * two quadrants with the pivot in a corner. Each carries its sweep: the ±45 deg law of every scale and needle
 * is widened by sweep / 90 (round and DIN about 240 deg, quadrants 90 deg turned onto the corner).
 *
 * All the MXL meters (the four VU / PPM meters and the COS φ phase meter in the centre unit) wear the same one.
 *
 * More of them (user, 2026-12-04: "many square alternates … round with left bend right bend … some scale
 * options"): the quadrants mirrored (pivot bottom left, the sweep bending right), round dials with a quadrant
 * sweep bending left or right, and more sizes. The scales step on their own (a click on a meter's caption):
 * the sweep of the centred meters, the PPM standard, and the COS φ range.
 */

/** bend: a round dial with a quadrant's corner pivot and 90 deg sweep */
export type MxlHousing = 'round' | 'din' | 'quad' | 'bend';

export interface MxlVariant {
  /** the type on the contact sheet */
  name: string;
  housing: MxlHousing;
  /** of the full housing (396 console units, MXL_FULL, for the VU / PPM meters) */
  size: number;
  /** total sweep, degrees */
  sweep: number;
  /** quadrants: a raised cover plate over the pivot (else a flush zero screw) */
  cover?: boolean;
  /** quadrant and bend: the pivot bottom left, the sweep bending right (else bottom right, bending left) */
  right?: boolean;
}

export const MXL_VARIANTS: readonly MxlVariant[] = [
  { name: 'L120', housing: 'round', size: 1.0, sweep: 240 },
  { name: 'L96', housing: 'round', size: 0.9, sweep: 240 },
  { name: 'L80', housing: 'round', size: 0.8, sweep: 240 },
  { name: 'L96-L', housing: 'bend', size: 1.0, sweep: 90 },
  { name: 'L96-R', housing: 'bend', size: 1.0, sweep: 90, right: true },
  { name: 'L80-L', housing: 'bend', size: 0.85, sweep: 90 },
  { name: 'L80-R', housing: 'bend', size: 0.85, sweep: 90, right: true },
  { name: 'F96', housing: 'din', size: 1.0, sweep: 232 },
  { name: 'F72', housing: 'din', size: 0.85, sweep: 232 },
  { name: 'F48', housing: 'din', size: 0.7, sweep: 232 },
  { name: 'F96A', housing: 'quad', size: 1.0, sweep: 90 },
  { name: 'F96A-R', housing: 'quad', size: 1.0, sweep: 90, right: true },
  { name: 'F72A', housing: 'quad', size: 0.85, sweep: 90 },
  { name: 'F72A-R', housing: 'quad', size: 0.85, sweep: 90, right: true },
  { name: 'F72B', housing: 'quad', size: 1.0, sweep: 90, cover: true },
  { name: 'F72B-R', housing: 'quad', size: 1.0, sweep: 90, cover: true, right: true }
];

const KEY = 'xtm.mxl.meter.v2';
/** F72B, the covered quadrant: the MXL meter until the first click */
const DEFAULT = MXL_VARIANTS.findIndex((v) => v.name === 'F72B');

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

/** Needle and engraving angles: the ±45 deg law times this (a centred meter's sweep as its scale option sets) */
export function mxlGain(v: MxlVariant): number {
  const s = mxlSweep();
  return (v.housing === 'round' || v.housing === 'din') && s ? s / 90 : v.sweep / 90;
}

/* ---- the scale options, stepped by a click on a meter's caption ---- */
const ls = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

/** The centred meters' sweep (round and DIN): 0 = the housing's own (240 / 232 deg) */
export const MXL_SWEEPS = [0, 90, 120, 270] as const;
const SWEEP_KEY = 'xtm.mxl.sweep.v1';
export function mxlSweep(): number {
  const n = Number(ls(SWEEP_KEY));
  return (MXL_SWEEPS as readonly number[]).includes(n) ? n : 0;
}
export function nextMxlSweep(): number {
  const i = (MXL_SWEEPS as readonly number[]).indexOf(mxlSweep());
  const n = MXL_SWEEPS[(i + 1) % MXL_SWEEPS.length]!;
  lsSet(SWEEP_KEY, String(n));
  return n;
}

/** The COS φ range: full (−1 … 1 … −1, the stereo correlation) or the sheet's power factor (.5 LEAD … 1 … .5 LAG) */
export type MxlCosScale = 'full' | 'pf';
const COS_KEY = 'xtm.mxl.cos.v1';
export function mxlCosScale(): MxlCosScale { return ls(COS_KEY) === 'pf' ? 'pf' : 'full'; }
export function nextMxlCosScale(): MxlCosScale {
  const n: MxlCosScale = mxlCosScale() === 'pf' ? 'full' : 'pf';
  lsSet(COS_KEY, n);
  return n;
}
