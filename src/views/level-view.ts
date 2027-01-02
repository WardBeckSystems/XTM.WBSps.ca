/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LEVEL rack (DYNAMICS ▸ LEVEL): the modules that hold a programme's level, each an insert on any flow (a ROUTER
 * output, a venue's PA (Public Address) zone flow, a transmitter's source), each from its own repository (DSP (Digital Signal Processing) Modules Audit
 * 2026-12-13, 2026|59; user, 2026-12-13: "each deserves its own `repo`"; the LEVEL rack is only where they stand):
 *
 *   rack 1   ten M466L Limiters (Compressor.WBSps.ca) in TRUE PEAK, M466L.11 … M466L.20: look-ahead, on the true peak
 *            (XTM (Ward-Beck XTM console)#118; the M466P Peak Limiter that stood here was retired into the M466L, user, 2026-12-13: "this
 *            limiter should be retired and consolidated with the M466L")
 *   rack 2   ten M406L Levelers (Leveler.WBSps.ca, XTM#119): slow AGC (Automatic Gain Control) to a loudness target, held in pauses
 *   rack 3   five M467E Expanders (Expander.WBSps.ca, XTM#138): room noise down between words, RATIO 1:1.5 … 1:4,
 *            and five M466R RMS (Root Mean Square) Limiters (RMS-Limiter.WBSps.ca, XTM#139): the slow, thermal limit for loudspeakers
 *   rack 4   three M466X Multiband Limiters (Multiband-Limiter, XTM#265), three modules wide each
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs), and the
 * LEVEL rack holds several modules' faces. Why ten: a rack is ten modules wide (racks of ten).
 *
 * The yellow labels of the faces are kept in one tape store (`xtm.level`, in the statebase). A face marks its label
 * with data-level-label="<id>" (the rack's contract); a click on one opens the dot keyboard (8 letters).
 *
 * Used by: src/app.ts (levelStage).
 */

import { InsertRack, type InsertFace } from '../modules/insert-rack';
import { tapeStore } from '../modules/masking-tape';
import { setDotName } from './xtm/lib/dot-name';
import { openDotKeyboard } from './xtm/lib/dot-keyboard';
import { M466L } from '../../SUB MODULE - Compressor.WBSps.ca/web/M466parts';
import { makeLevelerFace } from '../../SUB MODULE - Leveler.WBSps.ca/web/M406L';
import { makeExpanderFace } from '../../SUB MODULE - Expander.WBSps.ca/web/M467E';
import { m466r } from '../../SUB MODULE - RMS-Limiter.WBSps.ca/web/M466R';
import { m466x } from '../../SUB MODULE - Multiband-Limiter.WBSps.ca/web/M466X';

/** The yellow labels of the LEVEL rack. Why: one store, the same in every window (the statebase). */
const LABELS = tapeStore('xtm.level');

/** Gives the id of copy `n` of `model` (M406L, M406L.2 …). Why: the rack's ids are the model, then .2, .3 … */
const at = (model: string, copy: number) => (copy === 1 ? model : `${model}.${copy}`);
/** The ten copies of a rack. */
const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Five copies: half a rack. */
const FIVE = [1, 2, 3, 4, 5];

/** All the faces of the LEVEL rack, in rack order. Why: exported for any view that shows them elsewhere. */
export const LEVEL_FACES: InsertFace[] = [
  // M466L.11 … .20 (the COMPRESSOR rack's are M466L … M466L.3), starting in TRUE PEAK (InsertFace.init); no KEY
  // picker: TRUE PEAK hears its own programme
  ...TEN.map((copy): InsertFace => ({ ...M466L, id: `M466L.${10 + copy}`, initial: { tp: true }, keyed: false })),
  ...TEN.map((copy) => makeLevelerFace(at('M406L', copy), LABELS, copy === 1)),
  ...FIVE.map((copy) => makeExpanderFace(at('M467E', copy), LABELS, copy === 1)),
  ...FIVE.map((copy) => m466r(at('M466R', copy), LABELS)),
  ...[1, 2, 3].map((copy) => m466x(at('M466X', copy), LABELS)),
];

/** The LEVEL view. Why: src/app.ts builds each footer view through one class with `build()`. */
export class LevelView {
  constructor(private element: HTMLElement) {}
  build(): this {
    new InsertRack(this.element, LEVEL_FACES, 'LVL').build();
    // The yellow labels: a click opens the dot keyboard. Captured first: the rack's own click handler does not know them.
    this.element.addEventListener('click', (clickEvent) => {
      const lab = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-level-label]');
      if (!lab) return;
      clickEvent.stopPropagation();
      const id = lab.dataset.levelLabel!;
      openDotKeyboard({
        title: id, value: LABELS.text[id] ?? '', maximum: 8,
        done: (name) => {
          if (name) LABELS.text[id] = name; else delete LABELS.text[id];
          LABELS.save();
          setDotName(lab.querySelector('.dm-name') ?? lab.firstElementChild, name || id, 8, 'yellow');
        },
      });
    }, true);
    return this;
  }
}
