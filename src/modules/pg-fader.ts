/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * The P&G fader every fader module shares (css/components/pg-fader.css): the long black slot, the black cap ribbed across,
 * bright where it rounds over at each end, its white line across the middle (user, 2026-12-07: "the fader needs to really be
 * redone … the fader cap is wrong sized"; "these faders should be the same": the M470F's and the POD16's). The cap is 0.64
 * as wide as it is tall; its line sits on the mark. Markup:
 *   <div class="pgf" style="--pos:0…1">[scale] <i class="pgf-slot"></i> ${PG_CAP} <input type="range" class="pgf-range" …></div>
 * with installPgDefs() called once (the cap's gradients in the document: a gradient in a hidden svg paints nothing).
 */

export const PG_CAP = (() => {
  // grooves: light ridge then its shadow, from the drawing; the middle one is the white line
  const ribs = [15, 21, 33, 46, 77, 90, 102, 108].map((y) => `<rect y="${y}" width="80.5" height="2" fill="#dedbd3" opacity=".72"/><rect y="${y + 2}" width="80.5" height="1.5" fill="#0f0f0f" opacity=".65"/>`).join('');
  const end = (d: string) => `<path d="${d}" fill="url(#pgfCapEnd)" opacity=".85"/>`;
  return `<svg class="pgf-cap" viewBox="0 0 80.5 126" aria-hidden="true">`
    + `<rect width="80.5" height="126" rx="2.5" fill="url(#pgfCapBody)"/>`
    + end('M5 1Q40.25 14 75.5 1L73 6Q40.25 17 7.5 6Z') + end('M5 125Q40.25 112 75.5 125L73 120Q40.25 109 7.5 120Z')
    + ribs
    + `<rect y="61" width="80.5" height="3.2" fill="#e8e5de" opacity=".92"/><rect y="64.2" width="80.5" height="1.8" fill="#0f0f0f" opacity=".65"/>`
    + `<rect x=".5" y=".5" width="79.5" height="125" rx="2.5" fill="none" stroke="#121212"/></svg>`;
})();
/** The cap's gradients, once on the page (the caps are many: no ids in each) */
const PG_CAP_DEFS = `<svg id="pgf-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>`
  + `<linearGradient id="pgfCapBody"><stop offset="0" stop-color="#1c1c1c"/><stop offset=".18" stop-color="#262626"/><stop offset=".5" stop-color="#222"/><stop offset=".82" stop-color="#262626"/><stop offset="1" stop-color="#191919"/></linearGradient>`
  + `<linearGradient id="pgfCapEnd"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".3" stop-color="#9e9e9e"/><stop offset=".5" stop-color="#c8c8c8"/><stop offset=".7" stop-color="#9e9e9e"/><stop offset="1" stop-color="#3a3a3a"/></linearGradient>`
  + `</defs></svg>`;
/** The caps' gradients, once in the document */
export function installPgDefs(): void {
  if (!document.getElementById('pgf-defs')) document.body.insertAdjacentHTML('beforeend', PG_CAP_DEFS);
}
