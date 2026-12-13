/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WBS skin's trademark logo on the lower half of each dial face (class wbs-only).
 *
 * Why: the logo is part of the WBS skin only. The class wbs-only hides it in the other skins. This file keeps the
 * skin detail out of the meter shell.
 * Used by: views/xtm/meter/meter-shell.ts.
 */
import { WBS_LOGO_PATH } from '../../lib/wbs-logo';

/**
 * Gives the SVG group of the WBS logo below the pivot of a dial.
 *
 * Why: each dial face shows the logo at the same place. cx, cy is the centre of the dial; ink is the fill colour.
 */
export function renderWbsFaceLogo(cx: number, cy: number, ink: string): string {
  return `<g class="wbs-only" transform="translate(${(cx - 44.5).toFixed(1)}, ${(cy + 22).toFixed(1)}) scale(1.2)">
              <path d="${WBS_LOGO_PATH}" fill="${ink}" fill-rule="evenodd"/>
            </g>`;
}
