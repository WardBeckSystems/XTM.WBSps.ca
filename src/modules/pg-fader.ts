/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The P&G fader every fader module shares (css/components/pg-fader.css): the long black slot, the black cap ribbed across,
 * bright where it rounds over at each end, its white line across the middle (user, 2026-12-07: "the fader needs to really be
 * redone … the fader cap is wrong sized"; "these faders should be the same": the M470F's and the POD16's). The cap is 0.64
 * as wide as it is tall; its line sits on the mark. Markup:
 *   <div class="pgf" style="--pos:0…1">[scale] <i class="pgf-slot"></i> ${PG_CAP} <input type="range" class="pgf-range" …></div>
 * with installPgDefs() called once (the cap's gradients in the document: a gradient in a hidden svg paints nothing).
 */

import { TAPE_COLOURS } from './masking-tape';

/** The cap drawn once, as a symbol in the defs (installPgDefs); every fader shows a copy (<use>) of it (user,
 *  2026-12-11: "render one, copy it paste it"; #65: ~95 elements a cap, every fader on the page). What differs from cap
 *  to cap comes in through custom properties: --cap-fill (the body), --cap-grime (the worn cream cap's specks). */
const PG_CAP_ART = (() => {
  // grooves: light ridge then its shadow, from the drawing; the middle one is the white line
  const ribs = [15, 21, 33, 46, 77, 90, 102, 108].map((y) => `<rect y="${y}" width="80.5" height="2" fill="#dedbd3" opacity=".72"/><rect y="${y + 2}" width="80.5" height="1.5" fill="#0f0f0f" opacity=".65"/>`).join('');
  const end = (d: string) => `<path d="${d}" fill="url(#pgfCapEnd)" opacity=".85"/>`;
  // the ends dip a little into the cap (user, 2026-12-08: "this need to curve slightly inward into the fader")
  const body = 'M0 0Q40.25 8 80.5 0V126Q40.25 118 0 126Z';
  // a worn cream cap's grime: specks and smudges, more in the grooves' ends (user, 2026-12-08)
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grime = Array.from({ length: 34 }, () => {
    const x = 3 + rnd() * 74.5, y = 6 + rnd() * 114, r = 0.35 + rnd() * rnd() * 1.6;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" opacity="${(0.25 + rnd() * 0.5).toFixed(2)}"/>`;
  }).join('') + `<ellipse cx="14" cy="96" rx="9" ry="5" opacity=".12"/><ellipse cx="62" cy="30" rx="11" ry="4" opacity=".1"/>`;
  return `<symbol id="pgfCap" viewBox="0 0 80.5 126">`
    + `<path class="pgf-body" d="${body}" style="fill: var(--cap-fill, url(#pgfCapBody))"/>`
    + end('M5 4Q40.25 16 75.5 4L73 8.5Q40.25 19 7.5 8.5Z') + end('M5 122Q40.25 110 75.5 122L73 117.5Q40.25 107 7.5 117.5Z')
    + ribs
    + `<rect y="61" width="80.5" height="3.2" fill="#e8e5de" opacity=".92"/><rect y="64.2" width="80.5" height="1.8" fill="#0f0f0f" opacity=".65"/>`
    + `<g class="pgf-grime" fill="#4a3f2c" style="display: var(--cap-grime, none)">${grime}</g>`
    + `<path class="pgf-shade" d="${body}" fill="url(#pgfCapShade)"/>`
    + `<path d="${body}" fill="none" stroke="#121212" stroke-width="1"/></symbol>`;
})();
export const PG_CAP = `<svg class="pgf-cap" viewBox="0 0 80.5 126" aria-hidden="true"><use href="#pgfCap"/></svg>`;
/**
 * The cap takes its channel's tape colour (user, 2026-12-08: "the fader cap should adopt the colour of the masking tape";
 * "if it is creme … a white that is a little creamy and dirty … if white it's new and white"; the cream one has specks of
 * grime): `data-cap` on the .pgf, from the tape's colour (none = masking tape = the worn cream cap).
 */
export function pgCapAttr(tapeHex?: string): string {
  const name = TAPE_COLOURS.find(([, hex]) => hex === tapeHex)?.[0] ?? 'MASKING';
  return ` data-cap="${name.toLowerCase()}"`;
}
/** The cap's gradients, once on the page (the caps are many: no ids in each) */
const PG_CAP_DEFS = `<svg id="pgf-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>`
  + `<linearGradient id="pgfCapBody"><stop offset="0" stop-color="#1c1c1c"/><stop offset=".18" stop-color="#262626"/><stop offset=".5" stop-color="#222"/><stop offset=".82" stop-color="#262626"/><stop offset="1" stop-color="#191919"/></linearGradient>`
  + `<linearGradient id="pgfCapEnd"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".3" stop-color="#9e9e9e"/><stop offset=".5" stop-color="#c8c8c8"/><stop offset=".7" stop-color="#9e9e9e"/><stop offset="1" stop-color="#3a3a3a"/></linearGradient>`
  + `<linearGradient id="pgfCapShade"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".2" stop-color="#000" stop-opacity=".08"/><stop offset=".45" stop-color="#fff" stop-opacity=".1"/><stop offset=".8" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>`
  + PG_CAP_ART
  + `</defs></svg>`;
/** The caps' gradients, once in the document */
export function installPgDefs(): void {
  if (!document.getElementById('pgf-defs')) document.body.insertAdjacentHTML('beforeend', PG_CAP_DEFS);
}
