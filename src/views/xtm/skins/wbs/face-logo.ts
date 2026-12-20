/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WBS (Ward-Beck Systems) skin's trademark logo on the lower half of each dial face (class wbs-only).
 *
 * Why: the logo is part of the WBS skin only. The class wbs-only hides it in the other skins. This file keeps the
 * skin detail out of the meter shell.
 * Used by: views/xtm/meter/meter-shell.ts.
 */
import { WBS_LOGO_PATH } from '../../lib/wbs-logo';

/**
 * The LEITCH (Leitch Technology) wordmark's heavy square letters (the footer key's and the module tops', css/themes/leitch.css), drawn
 * 438 × 60 from (54, 28). Why: in the LEITCH look the dial faces say LEITCH CLOCKS, not WBS (user, 2026-12-19: "the
 * WBS logo should not be there", "it should be LEITCH", "LEITCH CLOCKS"); shown only in that look (leitch.css).
 */
const LEITCH_PATHS = `<g transform="translate(8 0)"><path d="M46,28H65V74H106V88H46Z"/><path d="M122,28H188V42H141V51H182V64H141V74H189V88H122Z"/><path d="M207,28H226V88H207Z"/><path d="M243,28H312V42H287V88H268V42H243Z"/><path d="M351,28H374C387,28 395,35 395,47V49H376V47C376,43 374,41 369,41H356C350,41 347,44 347,50V66C347,72 350,75 356,75H369C374,75 376,73 376,69V67H395V69C395,81 387,88 374,88H351C336,88 327,80 327,65V51C327,36 336,28 351,28Z"/><path d="M412,28H431V51H465V28H484V88H465V65H431V88H412Z"/></g>`;

/**
 * Gives the SVG (Scalable Vector Graphics) group of the WBS logo below the pivot of a dial.
 *
 * Why: each dial face shows the logo at the same place. `centreLeft`, `centreTop` is the centre of the dial; `ink` is the fill colour.
 */
export function renderWbsFaceLogo(centreLeft: number, centreTop: number, ink: string): string {
  return `<g class="wbs-only wbs-face-logo" transform="translate(${(centreLeft - 44.5).toFixed(1)}, ${(centreTop + 22).toFixed(1)}) scale(1.2)">
              <path d="${WBS_LOGO_PATH}" fill="${ink}" fill-rule="evenodd"/>
            </g>
            <g class="leitch-face-logo" fill="${ink}" aria-label="LEITCH CLOCKS" style="display: var(--face-leitch, none)">
              <g transform="translate(${(centreLeft - 37.2).toFixed(1)}, ${(centreTop + 21).toFixed(1)}) scale(0.17) translate(-54 -28)">${LEITCH_PATHS}</g>
              <text x="${centreLeft.toFixed(1)}" y="${(centreTop + 49).toFixed(1)}" text-anchor="middle" font-size="15" font-weight="900" letter-spacing="4" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif">CLOCKS</text>
            </g>`;
}
