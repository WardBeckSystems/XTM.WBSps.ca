/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The panel-meter housings of the MXL (Media eXchange Layer) theme. A click on an MXL logo selects the next one (user, 2026-12-04, from a
 * contact sheet of COS φ panel meters): round-bezel meters, DIN squares with the pivot in the middle, and quadrants
 * with the pivot in a corner. Each housing has its sweep: the ±45° law of each scale and needle is made wider by
 * sweep / 90 (round and DIN about 240°, quadrants 90° turned onto the corner).
 *
 * All MXL meters (the four VU (Volume Unit) / PPM (Peak Programme Meter) meters and the COS φ phase meter in the centre unit) use the same housing.
 *
 * More housings (user, 2026-12-04: "many square alternates … round with left bend right bend … some scale
 * options"): mirrored quadrants (pivot at the bottom left, the sweep bends right), round dials with a quadrant
 * sweep that bends left or right, and more sizes. The scales change separately (a click on the caption of a meter):
 * the sweep of the centred meters, the PPM standard, and the COS φ range.
 *
 * Why: the housing and the scale options are settings of the browser. The MXL meters, the Phase faces and the model
 * bindings read them from one file.
 * Used by: views/xtm/meter/mxl-square.ts, app/model-bindings.ts, and the faces of Phase (mxl-phase.ts, mxl-lissajous.ts).
 */

/** The kind of housing. 'bend' is a round dial with the corner pivot and the 90° sweep of a quadrant. */
export type MxlHousing = 'round' | 'din' | 'quad' | 'bend';

/** One housing on the contact sheet. */
export interface MxlVariant {
  /** The type on the contact sheet. */
  name: string;
  housing: MxlHousing;
  /** The size as a part of the full housing (396 console units, MXL_FULL, for the VU / PPM meters). */
  size: number;
  /** The total sweep, in degrees. */
  sweep: number;
  /** Quadrants: a raised cover plate over the pivot (else a flush zero screw). */
  cover?: boolean;
  /** Quadrant and bend: the pivot at the bottom left, the sweep bends right (else bottom right, bends left). */
  right?: boolean;
}

/** All housings, in the order of the clicks. */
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

/** The localStorage key of the housing. */
const KEY = 'xtm.mxl.meter.v2';
/** F72B, the covered quadrant: the MXL meter until the first click. */
const DEFAULT = MXL_VARIANTS.findIndex((variant) => variant.name === 'F72B');

/** Gives the index of the housing that the browser keeps (the default when none or invalid). */
export function mxlVariantIndex(): number {
  try {
    const storedIndex = Number(localStorage.getItem(KEY));
    return localStorage.getItem(KEY) !== null && Number.isInteger(storedIndex) && storedIndex >= 0 && storedIndex < MXL_VARIANTS.length ? storedIndex : DEFAULT;
  } catch { return DEFAULT; }
}

/** Gives the current housing. Why: the MXL meters draw with it. */
export function mxlVariant(): MxlVariant {
  return MXL_VARIANTS[mxlVariantIndex()]!;
}

/** Selects and gives the next housing (after the last comes the first). The browser keeps it. Why: a click on an MXL logo. */
export function nextMxlVariant(): MxlVariant {
  const nextIndex = (mxlVariantIndex() + 1) % MXL_VARIANTS.length;
  try { localStorage.setItem(KEY, String(nextIndex)); } catch { /* storage blocked */ }
  return MXL_VARIANTS[nextIndex]!;
}

/**
 * Gives the gain of the needle and engraving angles: the ±45° law times this value. For a centred meter (round,
 * DIN), the sweep option sets it when not 0. Why: the needles and the scales use the same gain.
 */
export function mxlGain(variant: MxlVariant): number {
  const sweep = mxlSweep();
  return (variant.housing === 'round' || variant.housing === 'din') && sweep ? sweep / 90 : variant.sweep / 90;
}

/* ---- The scale options. A click on the caption of a meter selects the next option. ---- */
/** Reads a localStorage key (null when the storage is blocked). */
const ls = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
/** Writes a localStorage key (nothing when the storage is blocked). */
const lsSet = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } };

/** The sweep options of the centred meters (round and DIN). 0 = the sweep of the housing (240° / 232°). */
export const MXL_SWEEPS = [0, 90, 120, 270] as const;
/** The localStorage key of the sweep. */
const SWEEP_KEY = 'xtm.mxl.sweep.v1';
/** Gives the sweep option that the browser keeps (0 when none). */
export function mxlSweep(): number {
  const storedSweep = Number(ls(SWEEP_KEY));
  return (MXL_SWEEPS as readonly number[]).includes(storedSweep) ? storedSweep : 0;
}
/** Selects and gives the next sweep option. Why: a click on the caption of a centred meter. */
export function nextMxlSweep(): number {
  const sweepIndex = (MXL_SWEEPS as readonly number[]).indexOf(mxlSweep());
  const nextSweep = MXL_SWEEPS[(sweepIndex + 1) % MXL_SWEEPS.length]!;
  lsSet(SWEEP_KEY, String(nextSweep));
  return nextSweep;
}

/** The COS φ range: full (−1 … 1 … −1, the stereo correlation) or the power factor of the sheet (.5 LEAD … 1 … .5 LAG). */
export type MxlCosineScale = 'full' | 'pf';
/** The localStorage key of the COS φ range. */
const COSINE_KEY = 'xtm.mxl.cos.v1';
/** Gives the COS φ range that the browser keeps. Why: the COS φ meter draws its scale with it. */
export function mxlCosineScale(): MxlCosineScale { return ls(COSINE_KEY) === 'pf' ? 'pf' : 'full'; }
/** Selects and gives the other COS φ range. Why: a click on the caption of the COS φ meter. */
export function nextMxlCosineScale(): MxlCosineScale {
  const nextScale: MxlCosineScale = mxlCosineScale() === 'pf' ? 'full' : 'pf';
  lsSet(COSINE_KEY, nextScale);
  return nextScale;
}
