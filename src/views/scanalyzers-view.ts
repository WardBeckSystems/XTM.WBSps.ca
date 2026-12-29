/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * ANALYZERS ▸ SCANALYZERS: racks 1 and 2 are Scanalyzers.WBSps.ca's (CM-1 … CM-7, on what the XTM (Ward-Beck XTM console) meters); rack 3 holds
 * the measuring analysers of the DSP (Digital Signal Processing) audit (2026-12-13, issues #136 and #137: "ANALYZERS > SCANALYZERS"), run by the
 * Audio Tap on any flow: two CM-14 Real-time Analysers (RTA.WBSps.ca, 3 wide each: one feed against another) and a
 * CM-15 Transfer Function Analyser (Transfer-Function.WBSps.ca, 4 wide): ten modules wide.
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs), and the
 * view holds several modules' faces. Rack 3 is an InsertRack in the Scanalyzers' bay (its host, as the turret chains
 * in the INTERCOM's): a display: contents holder after CM-7, so The Rack lays its faces out with the CM modules; the
 * stage is what it watches (the holder has no box).
 *
 * Used by: src/app.ts (scanalyzersStage).
 */

import { InsertRack, type InsertFace } from '../modules/insert-rack';
import { ScanalyzersView } from '../../SUB MODULE - Scanalyzers.WBSps.ca/web';
import { cm14 } from '../../SUB MODULE - RTA.WBSps.ca/web/CM-14';
import { cm15 } from '../../SUB MODULE - Transfer-Function.WBSps.ca/web/CM-15';

/** Rack 3: CM-14, CM-14.2, CM-15. */
export const MEASURE_FACES: InsertFace[] = [cm14('CM-14', true), cm14('CM-14.2'), cm15('CM-15')];

/** The SCANALYZERS view. Why: src/app.ts builds each footer view through one class with `build()`. */
export class ScanalyzersRackView {
  constructor(private element: HTMLElement) {}
  build(): this {
    new ScanalyzersView(this.element).build();
    const bay = this.element.querySelector<HTMLElement>('.wbs-bay') ?? this.element;
    const holder = document.createElement('div');
    holder.className = 'ir-host';
    bay.append(holder);
    new InsertRack(holder, MEASURE_FACES, 'SZ', { seen: this.element, rack: 3 }).build();
    return this;
  }
}
