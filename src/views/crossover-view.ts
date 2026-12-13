/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MONITORING ▸ CROSSOVER: an M404F FIR Filter (FIR-Filter.WBSps.ca, the room's correction) and three M418 Crossovers
 * (Crossover.WBSps.ca, 3 wide each): ten modules wide (DSP audit 2026-12-13, issues #127 "View crossover in GROUPS
 * MONITORING" and #143 "Face in Monitor area"). The signal runs left to right (rack order): correct, then split.
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs).
 *
 * Used by: src/app.ts (crossoverStage).
 */

import { InsertRack, type InsertFace } from '../modules/insert-rack';
import { m404f, wireImport } from '../../FIR-Filter.WBSps.ca/web';
import { m418 } from '../../Crossover.WBSps.ca/web';

/** The CROSSOVER rack: M404F, then M418, M418.2, M418.3. */
export const CROSSOVER_FACES: InsertFace[] = [m404f('M404F'), ...[1, 2, 3].map((k) => m418(k === 1 ? 'M418' : `M418.${k}`))];

/** The CROSSOVER view. Why: src/app.ts builds each footer view through one class with `build()`. */
export class CrossoverView {
  constructor(private el: HTMLElement) {}
  build(): this {
    wireImport();
    new InsertRack(this.el, CROSSOVER_FACES, 'XOV').build();
    return this;
  }
}
