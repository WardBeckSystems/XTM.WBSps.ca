/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The P&G (Penny & Giles) fader that all fader modules share (css/components/pg-fader.css).
 *
 * The fader has a long black slot and a black cap with ribs across it. The cap has a flat top and
 * bottom that fall sharply to the panel, and its sides are cupped. A white line goes across its middle, and this line sits on the mark. The cap is 0.64 as wide as it is tall.
 *
 * Why: the user asked for one correct fader (user, 2026-12-07: "the fader needs to really be redone … the fader cap is
 * wrong sized"; "these faders should be the same": the faders of the M470F and the POD16).
 * Why a separate file: each fader module uses the same cap and the same SVG (Scalable Vector Graphics) definitions.
 * Used by: src/styleguide/controls.ts and the faces of Faders (index.ts, M470F.ts, summing.ts) and P160 (index.ts, FADER.ts).
 *
 * Markup:
 *   `<div class="pgf" style="--pos:0…1">[scale] <i class="pgf-slot"></i> ${PG_CAP} <input type="range" class="pgf-range" …></div>`
 * Call installPgDefinitions() one time. It puts the gradients of the cap into the document, because a gradient in a hidden
 * svg paints nothing.
 */

import { TAPE_COLOURS } from './masking-tape';

/**
 * The SVG symbol of the cap. The code draws it one time into the definitions (installPgDefinitions). Each fader shows a copy (<use>).
 *
 * Why: the user asked for one drawing (user, 2026-12-11: "render one, copy it paste it"). A cap has approximately 95
 * elements, and the page has many faders (#65). Custom properties set what is different on each cap:
 * --cap-fill (the body), --cap-line and --cap-line-edge (the middle line: black on the white cap) and --cap-grime (the specks of the worn cream cap).
 */
const PENNY_AND_GILES_CAP_ART = (() => {
  // Three grooves each side of the middle line, then the fall (user, 2026-12-16: "middle, three grooves, then the sharp fall off").
  // The grooves: a light ridge, then its shadow, from the drawing. The middle groove is the white line,
  // always 3 times as thick as the others (6 to 2; user, 2026-12-16: "the middle line is always 3x the other ones"), centred on the mark.
  const ribs = [21, 33, 46, 77, 90, 102].map((top) => `<rect y="${top}" width="80.5" height="2" style="fill: var(--cap-rib, #dedbd3)" opacity=".72"/><rect y="${top + 2}" width="80.5" height="1.5" style="fill: var(--cap-rib-shadow, #0f0f0f)" opacity=".65"/>`).join('');
  // The end faces fall sharply to the panel (user, 2026-12-16: "the top and bottom need to fall downward sharply"; "not a
  // finger nail"): a hard edge from side to side (no line on it: it would read as a fourth groove), then a steep face that goes
  // dark toward the panel.
  const bevel = `<rect width="80.5" height="9" fill="url(#pgfCapFall)"/>`
    + `<rect y="117" width="80.5" height="9" fill="url(#pgfCapFallB)"/>`;
  // The top and the bottom are flat (user, 2026-12-16: "the top and bottom should be flat").
  // The sides are cupped a little, )( , for the fingers (user, 2026-12-16: "on the sides of the faders they need to be
  // cupped a little )("): 4.5 of 80.5 at the middle. The grooves and the white line stop at the cupped edge (pgfCapClip).
  const body = 'M0 0H80.5Q71.5 63 80.5 126H0Q9 63 0 0Z';
  // The dirt of a worn cream cap: specks and smudges, more at the ends of the grooves (user, 2026-12-08).
  // A fixed seed gives the same specks at each load.
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grime = Array.from({ length: 34 }, () => {
    const left = 3 + random() * 74.5, top = 6 + random() * 114, radius = 0.35 + random() * random() * 1.6;
    return `<circle cx="${left.toFixed(1)}" cy="${top.toFixed(1)}" r="${radius.toFixed(2)}" opacity="${(0.25 + random() * 0.5).toFixed(2)}"/>`;
  }).join('') + `<ellipse cx="14" cy="96" rx="9" ry="5" opacity=".12"/><ellipse cx="62" cy="30" rx="11" ry="4" opacity=".1"/>`;
  return `<clipPath id="pgfCapClip"><path d="${body}"/></clipPath><symbol id="pgfCap" viewBox="0 0 80.5 126">`
    + `<path class="pgf-body" d="${body}" style="fill: var(--cap-fill, url(#pgfCapBody))"/>`
    + `<g clip-path="url(#pgfCapClip)"><g style="display: var(--cap-shade, inline)">${bevel}</g>${ribs}`
    + `<rect y="60" width="80.5" height="6" style="fill: var(--cap-line, #e8e5de); opacity: var(--cap-middle, .92)"/><rect y="66" width="80.5" height="1.5" style="fill: var(--cap-line-edge, #0f0f0f)" opacity=".65"/>`
    // the highlight moved up onto the upper ridge: the cap is held by its top half, the detent let go (.pgf-free)
    + `<rect y="31" width="80.5" height="6" style="fill: var(--cap-line, #e8e5de); display: var(--cap-grab, none)"/></g>`
    + `<g class="pgf-grime" fill="#4a3f2c" style="display: var(--cap-grime, none)">${grime}</g>`
    + `<path class="pgf-shade" d="${body}" fill="url(#pgfCapShade)" style="display: var(--cap-shade, inline)"/>`
    + `<path d="${body}" fill="none" style="stroke: var(--cap-edge, #121212)" stroke-width="1"/></symbol>`;
})();
/**
 * Where unity is on the travel of the P&G fader (0 bottom … 1 top): its −15 mark, with 0 at the top.
 *
 * Why: user, 2026-12-16: "across all things 0 is the top and -15 is unity and the starting point". The same place as in
 * the taper of the console (SUB MODULE - Faders.WBSps.ca/web/faders.ts FADER_TAPER) and of the MIDI (Musical Instrument Digital Interface) layer (map.rs TAPER).
 */
export const PG_UNITY = 0.6315;
/** The cap of one fader: a copy (<use>) of the symbol. Why: each fader puts this into its markup. */
export const PG_CAP = `<svg class="pgf-cap" viewBox="0 0 80.5 126" aria-hidden="true"><use href="#pgfCap"/></svg>`;
/**
 * Gives the `data-cap` attribute for a .pgf, from the tape colour of the channel. No colour = masking tape = the worn
 * cream cap with specks of dirt.
 *
 * Why: the cap takes the tape colour of its channel (user, 2026-12-08: "the fader cap should adopt the colour of the
 * masking tape"; "if it is creme … a white that is a little creamy and dirty … if white it's new and white").
 */
export function pgCapAttribute(tapeColour?: string): string {
  const name = TAPE_COLOURS.find(([, colour]) => colour === tapeColour)?.[0] ?? 'MASKING';
  return ` data-cap="${name.toLowerCase()}"`;
}
/** The SVG definitions of the cap: gradients and the symbol. Why: the page has many caps, so the ids are in the page one time only. */
const PENNY_AND_GILES_CAP_DEFINITIONS = `<svg id="pgf-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>`
  + `<linearGradient id="pgfCapBody"><stop offset="0" stop-color="#1c1c1c"/><stop offset=".18" stop-color="#262626"/><stop offset=".5" stop-color="#222"/><stop offset=".82" stop-color="#262626"/><stop offset="1" stop-color="#191919"/></linearGradient>`
  + `<linearGradient id="pgfCapFall" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".8"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>`
  + `<linearGradient id="pgfCapFallB" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity=".88"/></linearGradient>`
  + `<linearGradient id="pgfCapShade"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".2" stop-color="#000" stop-opacity=".08"/><stop offset=".45" stop-color="#fff" stop-opacity=".1"/><stop offset=".8" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>`
  + PENNY_AND_GILES_CAP_ART
  + `</defs></svg>`;
/** Puts the definitions of the cap into the document, one time. Why: each fader face calls it before it draws a cap. */
export function installPgDefinitions(): void {
  if (!document.getElementById('pgf-defs')) document.body.insertAdjacentHTML('beforeend', PENNY_AND_GILES_CAP_DEFINITIONS);
}
