/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The FILTERS rack (FILTERS ▸ FILTERS): racks 1 … 3 are Filters.WBSps.ca's (the catalogue's M464, M462, M404,
 * M462A, M462B, M402B and the M466S); rack 4 holds the DSP (Digital Signal Processing) audit's variable filters and parametric equalisers
 * (2026-12-13, issues #124 and #125: "PROCESSING > FILTERS rack 4"): three pairs of an M464V (Variable-Filter.WBSps.ca)
 * and a two-wide M462P (Parametric-EQ.WBSps.ca), then a fourth M464V: ten modules wide. Filter then equaliser, as rack 1's
 * M464 + M462 pairs (the signal runs left to right, rack order). Rack 5 is the M404F FIR (Finite Impulse Response) Filter (FIR-Filter.WBSps.ca,
 * issue #143), moved here from MONITORING ▸ CROSSOVER (user, 2026-12-13: "this should be in the filters"). Rack 6 is the McCurdy
 * filters (Filters.WBSps.ca web/McCurdy.ts; user, 2026-12-19: "call them filters"): EQ155D, EQ155A, EQ150 and the
 * EQ8991 three-band, Ward-Beck numbers M462D, M462N, M462S, M462T with the McCurdy models on their faces.
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs), and the
 * FILTERS rack holds several modules' faces.
 *
 * Used by: src/app.ts (filtersStage).
 */

import { InsertRack, type InsertFace } from '../modules/insert-rack';
import { FILTER_FACES } from '../../SUB MODULE - Filters.WBSps.ca/web';
import { m464v } from '../../SUB MODULE - Variable-Filter.WBSps.ca/web';
import { m462p } from '../../SUB MODULE - Parametric-EQ.WBSps.ca/web';
import { makeFirFilterFace, wireImport } from '../../SUB MODULE - FIR-Filter.WBSps.ca/web';
import { MCCURDY_FACES } from '../../SUB MODULE - Filters.WBSps.ca/web/McCurdy';

/** Gives the id of copy `k` of model `m` (M464V, M464V.2 …). */
const nth = (model: string, copy: number) => (copy === 1 ? model : `${model}.${copy}`);

/** Rack 4: M464V + M462P three times, then an M464V. */
const RACK4: InsertFace[] = [
  ...[1, 2, 3].flatMap((copy) => [{ ...m464v(nth('M464V', copy)), rackBreak: copy === 1 }, m462p(nth('M462P', copy))]),
  m464v(nth('M464V', 4)),
];

/** Rack 5: the M404F FIR Filter (its id kept, so the Tap's saved settings stay with it). */
const RACK5: InsertFace[] = [{ ...makeFirFilterFace('M404F'), rackBreak: true }];

/** All the faces of the FILTERS view, in rack order. */
export const FILTERS_VIEW_FACES: InsertFace[] = [...FILTER_FACES, ...RACK4, ...RACK5, ...MCCURDY_FACES];

/** The FILTERS view. Why: src/app.ts builds each footer view through one class with `build()`. */
export class FiltersView {
  constructor(private element: HTMLElement) {}
  build(): this {
    wireImport();
    new InsertRack(this.element, FILTERS_VIEW_FACES, 'EQ').build();
    return this;
  }
}
