/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The masking tape on the black of the main meters (user, 2026-12-08: "If the user clicks here they can Add a piece
 * of Masking tape to the meter"). The tape area is the skirt of the Ward-Beck.ca bezel, at the left of the zero screw.
 *
 * Why: the tape is a separate job from the dial movement in meter-shell.ts. The tapes use the shared masking-tape
 * module.
 * Used by: views/xtm/meter/meter-shell.ts.
 */
import { chinClick, chinHtml, tapeStore } from '../../../modules/masking-tape';

/** The tapes of the meters, kept in the browser under 'xtm.meters'. */
const meterTapes = tapeStore('xtm.meters');
/** True after the first call added the click listener. */
let chinsWired = false;
/**
 * Gives the SVG (Scalable Vector Graphics) of the tape area (the chin) of meter `id`, centred on `centreLeft`. The first call adds one click listener
 * on the document for all meter chins.
 * Why: a click on the bare black puts a piece of tape on it.
 */
export function meterChin(id: number, centreLeft: number): string {
  if (!chinsWired && typeof document !== 'undefined') {
    chinsWired = true;
    document.addEventListener('click', (clickEvent) => {
      if ((clickEvent.target as Element).closest?.('[data-chin]')?.getAttribute('data-chin')?.startsWith('meter')) chinClick(clickEvent, meterTapes);
    }, true);
  }
  // The skirt: seam at y 292, foot at y 386, the screw at (`centreLeft`, 339) with radius 14 (chamber.ts bezel-wbs).
  return `<g class="xt-chin"><foreignObject x="${centreLeft - 292}" y="300" width="262" height="78">${chinHtml(meterTapes, `meter${id}`, '', 'xt-chinbox')}</foreignObject></g>`;
}
