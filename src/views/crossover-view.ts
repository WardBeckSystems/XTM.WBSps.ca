/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MONITORING ▸ CROSSOVER: three M418 Crossovers (Crossover.WBSps.ca, 3 wide each; DSP (Digital Signal Processing) audit 2026-12-13, issue #127
 * "View crossover in GROUPS MONITORING"). The M404F FIR (Finite Impulse Response) Filter that stood first moved to FILTERS ▸ FILTERS rack 5
 * (user, 2026-12-13: "this should be in the filters"); put it on the flow before a crossover there.
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs).
 *
 * Used by: src/app.ts (crossoverStage).
 */

import { InsertRack, type InsertFace } from '../modules/insert-rack';
import { makeCrossoverFace } from '../../SUB MODULE - Crossover.WBSps.ca/web';

/** The CROSSOVER rack: M418, M418.2, M418.3. */
export const CROSSOVER_FACES: InsertFace[] = [...[1, 2, 3].map((copy) => makeCrossoverFace(copy === 1 ? 'M418' : `M418.${copy}`))];

/** The CROSSOVER view. Why: src/app.ts builds each footer view through one class with `build()`. */
export class CrossoverView {
  constructor(private element: HTMLElement) {}
  build(): this {
    new InsertRack(this.element, CROSSOVER_FACES, 'XOV').build();
    return this;
  }
}
