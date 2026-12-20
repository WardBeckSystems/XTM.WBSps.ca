/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Calculates the row pitch that makes the modules of a bay fit, from measured heights. It reads and writes nothing.
 *
 * Why a separate file: bay-fit.ts reads and writes the page; this file holds only the arithmetic, so that
 * tools/check-bay-fit.mjs can test it without a page (#85). Used by: src/modules/bay-fit.ts.
 */

/** The smallest row pitch in pixels. */
export const MINIMUM_ROW = 15;

/** The heights of one module: the height that its content needs (scrollHeight) and the height that it has (clientHeight). */
export interface Need { need: number; have: number }

/** Returns true when the content of the module goes past its height. Why: 1 pixel of rounding is not a spill. */
export const spillsBy = (moduleNeed: Need): boolean => moduleNeed.need > moduleNeed.have + 1;

/**
 * Gives the first pitch for a bay that spills at the full pitch: the full pitch times the smallest have / need.
 *
 * Why: the rows are most of the height of a module, so the height goes down almost in proportion with the pitch.
 * One calculation replaces the old loop of one write and one forced layout for each pixel (#85).
 */
export function firstPitch(full: number, at: Need[]): number {
  let scale = 1;
  for (const moduleNeed of at) if (spillsBy(moduleNeed) && moduleNeed.need > 0) scale = Math.min(scale, moduleNeed.have / moduleNeed.need);
  return Math.max(MINIMUM_ROW, Math.min(full - 1, Math.floor(full * scale)));
}

/**
 * Gives the second pitch from two measurements: at the full pitch and at the first pitch.
 *
 * Why: a module has parts that do not follow the pitch (its head, screws, a meter). The two measurements give the
 * height for each pixel of pitch, so the second pitch takes these fixed parts into account.
 * Returns the first pitch when no module spills there.
 */
export function secondPitch(full: number, atFull: Need[], row: number, atRow: Need[]): number {
  let best = row;
  atRow.forEach((moduleNeed, moduleIndex) => {
    if (!spillsBy(moduleNeed)) return;
    const needPerPixel = full > row ? (atFull[moduleIndex].need - moduleNeed.need) / (full - row) : 0;
    // The content does not get smaller with the pitch: only the smallest pitch can help.
    const fittingPitch = needPerPixel > 0 ? Math.floor(row - (moduleNeed.need - moduleNeed.have - 1) / needPerPixel) : MINIMUM_ROW;
    best = Math.min(best, fittingPitch, row - 1);
  });
  return Math.max(MINIMUM_ROW, best);
}
