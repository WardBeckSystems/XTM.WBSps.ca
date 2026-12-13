/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Calculates the row pitch that makes the modules of a bay fit, from measured heights. It reads and writes nothing.
 *
 * Why a separate file: bay-fit.ts reads and writes the page; this file holds only the arithmetic, so that
 * tools/check-bay-fit.mjs can test it without a page (#85). Used by: src/modules/bay-fit.ts.
 */

/** The smallest row pitch in px. */
export const MIN_ROW = 15;

/** The heights of one module: the height that its content needs (scrollHeight) and the height that it has (clientHeight). */
export interface Need { need: number; have: number }

/** Returns true when the content of the module goes past its height. Why: 1 px of rounding is not a spill. */
export const spillsBy = (n: Need): boolean => n.need > n.have + 1;

/**
 * Gives the first pitch for a bay that spills at the full pitch: the full pitch times the smallest have / need.
 *
 * Why: the rows are most of the height of a module, so the height goes down almost in proportion with the pitch.
 * One calculation replaces the old loop of one write and one forced layout for each pixel (#85).
 */
export function firstPitch(full: number, at: Need[]): number {
  let k = 1;
  for (const n of at) if (spillsBy(n) && n.need > 0) k = Math.min(k, n.have / n.need);
  return Math.max(MIN_ROW, Math.min(full - 1, Math.floor(full * k)));
}

/**
 * Gives the second pitch from two measurements: at the full pitch and at the first pitch.
 *
 * Why: a module has parts that do not follow the pitch (its head, screws, a meter). The two measurements give the
 * height for each px of pitch, so the second pitch takes these fixed parts into account.
 * Returns the first pitch when no module spills there.
 */
export function secondPitch(full: number, atFull: Need[], row: number, atRow: Need[]): number {
  let best = row;
  atRow.forEach((n, i) => {
    if (!spillsBy(n)) return;
    const perPx = full > row ? (atFull[i].need - n.need) / (full - row) : 0;
    // The content does not get smaller with the pitch: only the smallest pitch can help.
    const r = perPx > 0 ? Math.floor(row - (n.need - n.have - 1) / perPx) : MIN_ROW;
    best = Math.min(best, r, row - 1);
  });
  return Math.max(MIN_ROW, best);
}
