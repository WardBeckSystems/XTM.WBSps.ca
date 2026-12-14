/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LEVEL rack (PROCESSING ▸ LEVEL): the modules that hold a programme's level, each an insert on any flow (a ROUTER
 * output, a venue's PA zone flow, a transmitter's source), each from its own repository (DSP Modules Audit
 * 2026-12-13, 2026|59; user, 2026-12-13: "each deserves its own repo"; the LEVEL rack is only where they stand):
 *
 *   rack 1   ten M466P Peak Limiter Modules (Peak-Limiter.WBSps.ca, XTM#118): look-ahead, on the true peak
 *   rack 2   ten M406L Levelers (Leveler.WBSps.ca, XTM#119): slow AGC to a loudness target, held in pauses
 *   rack 3   five M467E Expanders (Expander.WBSps.ca, XTM#138): room noise down between words, RATIO 1:1.5 … 1:4,
 *            and five M466R RMS Limiters (RMS-Limiter.WBSps.ca, XTM#139): the slow, thermal limit for loudspeakers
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
import { m466p } from '../../Peak-Limiter.WBSps.ca/web/M466P';
import { m406l } from '../../Leveler.WBSps.ca/web/M406L';
import { m467e } from '../../Expander.WBSps.ca/web/M467E';
import { m466r } from '../../RMS-Limiter.WBSps.ca/web/M466R';

/** The yellow labels of the LEVEL rack. Why: one store, the same in every window (the statebase). */
const LABELS = tapeStore('xtm.level');

/** Gives the id of copy `n` of `model` (M466P, M466P.2 …). Why: the rack's ids are the model, then .2, .3 … */
const at = (model: string, n: number) => (n === 1 ? model : `${model}.${n}`);
/** The ten copies of a rack. */
const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Five copies: half a rack. */
const FIVE = [1, 2, 3, 4, 5];

/** All the faces of the LEVEL rack, in rack order. Why: exported for any view that shows them elsewhere. */
export const LEVEL_FACES: InsertFace[] = [
  ...TEN.map((n) => m466p(at('M466P', n), LABELS)),
  ...TEN.map((n) => m406l(at('M406L', n), LABELS, n === 1)),
  ...FIVE.map((n) => m467e(at('M467E', n), LABELS, n === 1)),
  ...FIVE.map((n) => m466r(at('M466R', n), LABELS)),
];

/** The LEVEL view. Why: src/app.ts builds each footer view through one class with `build()`. */
export class LevelView {
  constructor(private el: HTMLElement) {}
  build(): this {
    new InsertRack(this.el, LEVEL_FACES, 'LVL').build();
    // The yellow labels: a click opens the dot keyboard. Captured first: the rack's own click handler does not know them.
    this.el.addEventListener('click', (e) => {
      const lab = (e.target as HTMLElement).closest<HTMLElement>('[data-level-label]');
      if (!lab) return;
      e.stopPropagation();
      const id = lab.dataset.levelLabel!;
      openDotKeyboard({
        title: id, value: LABELS.text[id] ?? '', max: 8,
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
