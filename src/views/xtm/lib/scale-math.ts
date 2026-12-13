/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The calibration and scale math of the meters:
 * - The logarithmic and linear scale maps of the analog VU and the quasi-peak PPM.
 * - The alignment constants of the references (EBU, ANSI, SMPTE).
 * - The scale calibration of the Ward-Beck Systems M433/M434 Peak Program Meter (DA91001/SCALE2-3, p. 3-2).
 *
 * Why: the needles, the dial faces and the meter repositories must put a level at the same angle. One file holds
 * the math, so that all meters agree.
 * Used by: app.ts, views/xtm-view.ts, views/xtm/meter/*, views/xtm/runtime/needles.ts, and the faces of VU, PPM and
 * Loudness.
 */

/* ============================================================================
 * 1. The broadcast reference and alignment constants
 * ============================================================================ */

/** The North American analog studio reference: 0 VU = +4 dBu. Why: the analog scales use it. */
export const REF_0VU_DBU = 4.0;

/** The EBU / ANSI digital alignment: 0 VU = -18 dBFS. Why: the default digital reference. */
export const REF_0VU_DBFS = -18.0;

/** The SMPTE RP155 digital alignment: 0 VU = -20 dBFS. Why: the SMPTE reference option. */
export const REF_SMPTE_DBFS = -20.0;

/** The offset of the PPM reference alignment: 0 dB PPM = -18 dBFS. Why: the PPM faces convert dBFS with it. */
export const PPM_REF_OFFSET_DB = 18.465;

/* ============================================================================
 * 2. The calibration of the Ward-Beck Systems M433 / M434
 * ============================================================================ */

/** The centre reference of the dial: -8 dB is the reference 'R' (0°, vertical). */
export const WBS_M433_REF_DB = -8.0;

/** The lowest calibrated scale mark (-20 dB). */
export const WBS_M433_MIN_DB = -20.0;

/** The highest primary scale mark (+4 dB). */
export const WBS_M433_MAX_SCALE_DB = 4.0;

/** The start of the yellow overload marker (0 dB). */
export const WBS_M433_WARN_START_DB = 0.0;

/** The end of the yellow overload marker (+6 dB). */
export const WBS_M433_WARN_END_DB = 6.0;

/** The calibrated linear span from -20 dB to +4 dB. */
export const WBS_M433_DB_SPAN = 24.0;

/** The major ticks of the M433/M434 dial (-20 to +4 dB in 4 dB steps). Why: the WBS PPM face draws them. */
export const WBS_M433_MAJOR_TICKS: readonly number[] = [-20, -16, -12, -8, -4, 0, 4];

/** The minor ticks of the M433/M434 dial (between the major ticks, 2 dB steps). Why: the WBS PPM face draws them. */
export const WBS_M433_MINOR_TICKS: readonly number[] = [-18, -14, -10, -6, -2, 2];

/**
 * Converts a dial reading of the Ward-Beck M433/M434 (-20 to +6 dB) into a scale fraction q
 * (0 at -20 dB, 0.5 at the -8 dB reference, 1.0 at +4 dB, 1.0833 at +6 dB).
 * Why: ppmAngle takes a fraction.
 */
export function wbsPpmDialDbToFrac(dialDb: number): number {
  return (dialDb - WBS_M433_MIN_DB) / WBS_M433_DB_SPAN;
}

/** Converts a scale fraction q into the dial reading of the Ward-Beck M433/M434. Why: the inverse of wbsPpmDialDbToFrac. */
export function wbsPpmFracToDialDb(q: number): number {
  return WBS_M433_MIN_DB + q * WBS_M433_DB_SPAN;
}

/**
 * Converts a relative level of the audio engine (0 dB_rel = the reference tone) into the dial reading of the
 * Ward-Beck M433/M434. Example: 0 dB relative = -8 dB on the dial.
 * Why: the engine gives relative levels; the dial shows its own numbers.
 */
export function wbsPpmRelativeDbToDialDb(relDb: number): number {
  return relDb + WBS_M433_REF_DB;
}

/**
 * Converts a dial reading of the Ward-Beck M433/M434 into the relative level of the audio engine.
 * Example: -8 dB on the dial = 0 dB relative. Why: the inverse of wbsPpmRelativeDbToDialDb.
 */
export function wbsPpmDialDbToRelativeDb(dialDb: number): number {
  return dialDb - WBS_M433_REF_DB;
}

/**
 * Gives the needle angle (degrees from vertical) for a dial reading of the Ward-Beck M433/M434.
 * Why: the WBS PPM face puts its marks at the angles of its dial numbers.
 */
export function wbsPpmDialAngle(dialDb: number, isFisam = false): number {
  return ppmAngle(wbsPpmDialDbToFrac(dialDb), isFisam);
}

/* ============================================================================
 * 3. The scale math of the analog VU meter
 * ============================================================================ */

/**
 * Converts a VU level in dB into the fraction p of the movement.
 * ANSI C16.5: 0 VU = 10^(-3/20) ≈ 0.707 of the full movement.
 * Why: the VU needles and the VU scales use this law.
 */
export function vuFrac(db: number): number {
  return Math.pow(10, (db - 3) / 20);
}

/**
 * Converts the fraction p into the needle angle (degrees from vertical).
 * The span is -45° to +45° (-50° to +50° for the Sifam/Fisam Director 14).
 * Why: the needles and the scale marks use the same angle.
 */
export function vuAngle(p: number, isFisam = false): number {
  if (isFisam) {
    return -50 + 100 * Math.max(-0.03, Math.min(1.08, p));
  }
  return -45 + 90 * Math.max(-0.03, Math.min(1.08, p));
}

/* ============================================================================
 * 4. The scale math of the quasi-peak PPM
 * ============================================================================ */

/**
 * Converts a relative PPM level in dB into the scale fraction q.
 * The linear span -12 dB to +12 dB gives q from 0 to 1.
 * Values below -12 dB go smoothly to the left rest stop. No level (null or not finite) gives the rest stop.
 * Why: the PPM needles and the PPM scales use this law.
 */
export function ppmFrac(db: number | null): number {
  if (db === null || !Number.isFinite(db)) return -0.12;
  return db >= -12 ? (db + 12) / 24 : -0.12 * (1 - Math.pow(10, (db + 12) / 20));
}

/**
 * Converts the PPM fraction q into the needle angle (degrees from vertical). q = 0.5 (centre) is 0°, vertical.
 * Why: the needles and the scale marks use the same angle.
 */
export function ppmAngle(q: number, isFisam = false): number {
  if (isFisam) {
    return -50 + 100 * Math.max(-0.13, Math.min(1.08, q));
  }
  return -45 + 90 * Math.max(-0.13, Math.min(1.08, q));
}

/** Gives the rest angle of the needle (fully left) for the movement of the face. Why: the needle groups start at rest. */
export function restAngle(isFisam: boolean): number {
  return isFisam ? -50 : -45;
}

/** Gives the cubic Hermite smoothstep of x between e0 and e1 (0 to 1). Why: the dBFS pyramid of the Loudness face blends its smoothing with it. */
export function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
