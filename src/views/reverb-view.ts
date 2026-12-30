/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The REVERB rack (EFFECTS ▸ REVERB): rack 1 is Reverb.WBSps.ca's (two M465S springs, two M465P plates, two M423K
 * delays, two M400F, two M459S SONIC); rack 2 holds ten M426 Pitch Shifters (Pitch-Shifter.WBSps.ca, DSP (Digital Signal Processing) audit
 * 2026-12-13 item 2.12, XTM (Ward-Beck XTM console)#135: "EFFECTS, REVERB rack 2"). Every module of both racks has its masking tape (user,
 * 2026-12-10: "masking tape on each of these"), in the one store of the REVERB rack. Rack 3 (DSP audit items
 * 3.3 - 3.5): two M465E Multi-tap Echoes (Multi-Tap-Echo.WBSps.ca, two units each, XTM#140), three M427 Flangers
 * (Flanger.WBSps.ca, XTM#142) and three M428 Frequency Shifters (Frequency-Shifter.WBSps.ca, XTM#141): ten units. Rack 4:
 * five M465M mono plates, two units each (Reverb.WBSps.ca M465M.ts; user, 2026-12-17: "a new PLATE module that is 2
 * module wide. it is a mono plate"): their handwheels turn by wheelDrag.
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs), and the
 * REVERB view holds several modules' faces. Why ten: a rack is ten modules wide (racks of ten).
 *
 * Used by: src/app.ts (reverbStage).
 */

import { InsertRack, type InsertFace } from '../modules/insert-rack';
import { editTape } from '../modules/masking-tape';
import { REVERB_FACES, REVERB_TAPES, taped, m465m, m465t, wheelDrag } from '../../SUB MODULE - Reverb.WBSps.ca/web';
import { m426 } from '../../SUB MODULE - Pitch-Shifter.WBSps.ca/web/M426';
import { m465e } from '../../SUB MODULE - Multi-Tap-Echo.WBSps.ca/web/M465E';
import { m427 } from '../../SUB MODULE - Flanger.WBSps.ca/web/M427';
import { m428 } from '../../SUB MODULE - Frequency-Shifter.WBSps.ca/web/M428';

/** Gives the id of copy `k` of model `m` (M426, M426.2 …). */
const nth = (model: string, copy: number) => (copy === 1 ? model : `${model}.${copy}`);

/** Rack 2: ten M426 Pitch Shifters. */
const RACK2: InsertFace[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((copy) => taped(m426(nth('M426', copy), copy === 1)));

/** Rack 3: two M465E (two units each), three M427, three M428: ten units. */
const RACK3: InsertFace[] = [
  ...[1, 2].map((copy) => taped(m465e(nth('M465E', copy), copy === 1))),
  // the flangers start their own tab, apart from the delays before them
  ...[1, 2, 3].map((copy) => taped(m427(nth('M427', copy), copy === 1))),
  ...[1, 2, 3].map((copy) => taped(m428(nth('M428', copy)))),
];

/** Rack 4: three M465M mono plates, then two M465T stereo plates (user, 2026-12-17: "the last 2 are stereo plates"), two units each: ten units. */
const RACK4: InsertFace[] = [...[1, 2, 3].map((copy) => taped(m465m(nth('M465M', copy), copy === 1))), ...[1, 2].map((copy) => taped(m465t(nth('M465T', copy))))];

/** All the faces of the REVERB view, in rack order. */
export const REVERB_VIEW_FACES: InsertFace[] = [...REVERB_FACES, ...RACK2, ...RACK3, ...RACK4];

/** The REVERB view. Why: src/app.ts builds each footer view through one class with `build()`. */
export class ReverbRackView {
  constructor(private element: HTMLElement) {}
  /** Draws the racks and opens the tape editor on a click on a tape. Why: the tapes are not controls of InsertRack. */
  build(): this {
    // the tabs' names (user, 2026-12-29: "reverb 2 should be called pitch shifters. then delays", "flangers", "then PLATES")
    this.element.dataset.rackPageNames = 'REVERB|PITCH SHIFTERS|DELAYS|FLANGERS|PLATES';
    new InsertRack(this.element, REVERB_VIEW_FACES, 'FX').build();
    // the M465M's handwheels go round under the pointer (the rack's knobs drag up / down)
    this.element.addEventListener('pointerdown', (pointerEvent) => { wheelDrag(pointerEvent); }, true);
    this.element.addEventListener('click', (clickEvent) => {
      const tape = (clickEvent.target as HTMLElement).closest<HTMLElement>('.fx-tape[data-mtape]');
      if (tape) { clickEvent.stopPropagation(); editTape(tape, REVERB_TAPES, () => {}, tape.classList.contains('pm-tape') ? 60 : 12); } // the plates' tape: five lines
    }, true);
    return this;
  }
}
