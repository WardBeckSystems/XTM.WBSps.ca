/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The FILTERS rack (PROCESSING ▸ FILTERS): racks 1 … 3 are Filters.WBSps.ca's (the catalogue's M464, M462, M404,
 * M462A, M462B, M402B and the M466S); rack 4 holds the DSP audit's variable filters and parametric equalisers
 * (2026-12-13, issues #124 and #125: "PROCESSING > FILTERS rack 4"): three pairs of an M464V (Variable-Filter.WBSps.ca)
 * and a two-wide M462P (Parametric-EQ.WBSps.ca), then a fourth M464V: ten modules wide. Filter then EQ, as rack 1's
 * M464 + M462 pairs (the signal runs left to right, rack order).
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs), and the
 * FILTERS rack holds several modules' faces.
 *
 * Used by: src/app.ts (filtersStage).
 */

import { InsertRack, type InsertFace } from '../modules/insert-rack';
import { FILTER_FACES } from '../../Filters.WBSps.ca/web';
import { m464v } from '../../Variable-Filter.WBSps.ca/web';
import { m462p } from '../../Parametric-EQ.WBSps.ca/web';

/** Gives the id of copy `k` of model `m` (M464V, M464V.2 …). */
const nth = (m: string, k: number) => (k === 1 ? m : `${m}.${k}`);

/** Rack 4: M464V + M462P three times, then an M464V. */
const RACK4: InsertFace[] = [
  ...[1, 2, 3].flatMap((k) => [{ ...m464v(nth('M464V', k)), rackBreak: k === 1 }, m462p(nth('M462P', k))]),
  m464v(nth('M464V', 4)),
];

/** All the faces of the FILTERS view, in rack order. */
export const FILTERS_VIEW_FACES: InsertFace[] = [...FILTER_FACES, ...RACK4];

/** The FILTERS view. Why: src/app.ts builds each footer view through one class with `build()`. */
export class FiltersView {
  constructor(private el: HTMLElement) {}
  build(): this {
    new InsertRack(this.el, FILTERS_VIEW_FACES, 'EQ').build();
    return this;
  }
}
