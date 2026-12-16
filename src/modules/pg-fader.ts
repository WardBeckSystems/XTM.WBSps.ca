/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The P&G fader that all fader modules share (css/components/pg-fader.css).
 *
 * The fader has a long black slot and a black cap with ribs across it. The cap is bright where it curves over at
 * each end. A white line goes across its middle, and this line sits on the mark. The cap is 0.64 as wide as it is tall.
 *
 * Why: the user asked for one correct fader (user, 2026-12-07: "the fader needs to really be redone … the fader cap is
 * wrong sized"; "these faders should be the same": the faders of the M470F and the POD16).
 * Why a separate file: each fader module uses the same cap and the same SVG defs.
 * Used by: src/styleguide/controls.ts and the faces of Faders (index.ts, M470F.ts, summing.ts) and P160 (index.ts, FADER.ts).
 *
 * Markup:
 *   <div class="pgf" style="--pos:0…1">[scale] <i class="pgf-slot"></i> ${PG_CAP} <input type="range" class="pgf-range" …></div>
 * Call installPgDefs() one time. It puts the gradients of the cap into the document, because a gradient in a hidden
 * svg paints nothing.
 */

import { TAPE_COLOURS } from './masking-tape';

/**
 * The SVG symbol of the cap. The code draws it one time into the defs (installPgDefs). Each fader shows a copy (<use>).
 *
 * Why: the user asked for one drawing (user, 2026-12-11: "render one, copy it paste it"). A cap has approx. 95
 * elements, and the page has many faders (#65). Custom properties set what is different on each cap:
 * --cap-fill (the body) and --cap-grime (the specks of the worn cream cap).
 */
const PG_CAP_ART = (() => {
  // The grooves: a light ridge, then its shadow, from the drawing. The middle groove is the white line.
  const ribs = [15, 21, 33, 46, 77, 90, 102, 108].map((y) => `<rect y="${y}" width="80.5" height="2" fill="#dedbd3" opacity=".72"/><rect y="${y + 2}" width="80.5" height="1.5" fill="#0f0f0f" opacity=".65"/>`).join('');
  const end = (d: string) => `<path d="${d}" fill="url(#pgfCapEnd)" opacity=".85"/>`;
  // The ends curve a little into the cap (user, 2026-12-08: "this need to curve slightly inward into the fader").
  // The sides are cupped a little, )( , for the fingers (user, 2026-12-16: "on the sides of the faders they need to be
  // cupped a little )("): 4.5 of 80.5 at the middle. The grooves and the white line stop at the cupped edge (pgfCapClip).
  const body = 'M0 0Q40.25 8 80.5 0Q71.5 63 80.5 126Q40.25 118 0 126Q9 63 0 0Z';
  // The dirt of a worn cream cap: specks and smudges, more at the ends of the grooves (user, 2026-12-08).
  // A fixed seed gives the same specks at each load.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grime = Array.from({ length: 34 }, () => {
    const x = 3 + rnd() * 74.5, y = 6 + rnd() * 114, r = 0.35 + rnd() * rnd() * 1.6;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" opacity="${(0.25 + rnd() * 0.5).toFixed(2)}"/>`;
  }).join('') + `<ellipse cx="14" cy="96" rx="9" ry="5" opacity=".12"/><ellipse cx="62" cy="30" rx="11" ry="4" opacity=".1"/>`;
  return `<clipPath id="pgfCapClip"><path d="${body}"/></clipPath><symbol id="pgfCap" viewBox="0 0 80.5 126">`
    + `<path class="pgf-body" d="${body}" style="fill: var(--cap-fill, url(#pgfCapBody))"/>`
    + end('M5 4Q40.25 16 75.5 4L73 8.5Q40.25 19 7.5 8.5Z') + end('M5 122Q40.25 110 75.5 122L73 117.5Q40.25 107 7.5 117.5Z')
    + `<g clip-path="url(#pgfCapClip)">${ribs}`
    + `<rect y="61" width="80.5" height="3.2" fill="#e8e5de" opacity=".92"/><rect y="64.2" width="80.5" height="1.8" fill="#0f0f0f" opacity=".65"/></g>`
    + `<g class="pgf-grime" fill="#4a3f2c" style="display: var(--cap-grime, none)">${grime}</g>`
    + `<path class="pgf-shade" d="${body}" fill="url(#pgfCapShade)"/>`
    + `<path d="${body}" fill="none" stroke="#121212" stroke-width="1"/></symbol>`;
})();
/** The cap of one fader: a copy (<use>) of the symbol. Why: each fader puts this into its markup. */
export const PG_CAP = `<svg class="pgf-cap" viewBox="0 0 80.5 126" aria-hidden="true"><use href="#pgfCap"/></svg>`;
/**
 * Gives the `data-cap` attribute for a .pgf, from the tape colour of the channel. No colour = masking tape = the worn
 * cream cap with specks of dirt.
 *
 * Why: the cap takes the tape colour of its channel (user, 2026-12-08: "the fader cap should adopt the colour of the
 * masking tape"; "if it is creme … a white that is a little creamy and dirty … if white it's new and white").
 */
export function pgCapAttr(tapeHex?: string): string {
  const name = TAPE_COLOURS.find(([, hex]) => hex === tapeHex)?.[0] ?? 'MASKING';
  return ` data-cap="${name.toLowerCase()}"`;
}
/** The SVG defs of the cap: gradients and the symbol. Why: the page has many caps, so the ids are in the page one time only. */
const PG_CAP_DEFS = `<svg id="pgf-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>`
  + `<linearGradient id="pgfCapBody"><stop offset="0" stop-color="#1c1c1c"/><stop offset=".18" stop-color="#262626"/><stop offset=".5" stop-color="#222"/><stop offset=".82" stop-color="#262626"/><stop offset="1" stop-color="#191919"/></linearGradient>`
  + `<linearGradient id="pgfCapEnd"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".3" stop-color="#9e9e9e"/><stop offset=".5" stop-color="#c8c8c8"/><stop offset=".7" stop-color="#9e9e9e"/><stop offset="1" stop-color="#3a3a3a"/></linearGradient>`
  + `<linearGradient id="pgfCapShade"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".2" stop-color="#000" stop-opacity=".08"/><stop offset=".45" stop-color="#fff" stop-opacity=".1"/><stop offset=".8" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>`
  + PG_CAP_ART
  + `</defs></svg>`;
/** Puts the defs of the cap into the document, one time. Why: each fader face calls it before it draws a cap. */
export function installPgDefs(): void {
  if (!document.getElementById('pgf-defs')) document.body.insertAdjacentHTML('beforeend', PG_CAP_DEFS);
}
