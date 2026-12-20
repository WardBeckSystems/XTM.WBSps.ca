/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The two McCurdy Radio knobs of the McCurdy filters (build plan section 3; the user's photos of the EQ150, EQ155A and
 * EQ155D modules):
 * - KNURLED (the EQ150): a black knurled skirt, a brushed silver cap, a straight black pointer line across the cap.
 * - FLUTED (the EQ155A / EQ155D and the compressor): a light grey fluted skirt, a coloured cap (yellow, black, blue,
 *   green, red), a white pointer line on the cap.
 *
 * Each knob is drawn once, at radius 50, into the knob gradients (insert-panel.ts installs MCCURDY_KNOB_DEFINITIONS), and
 * every panel knob carries a `.ir-mc` group that uses both: knurled for a black cap, fluted for any other (data-mc-style),
 * the cap's colour from the `--mc-cap` property (the knob's own cap by default; a McCurdy face sets its own per knob).
 * css/components/insert-rack.css hides the group; the McCurdy looks (css/themes/mccurdy-ca.css, mccurdy-com.css) show it
 * in place of the Ward-Beck knobs, and the McCurdy filter faces show it in every look.
 *
 * Why: the user, 2026-12-19: "make these knobs for McCurdy filters"; they replace the knob drawing only in the McCurdy
 * looks, every other look keeps its knobs. The silver cap's light stays still while the knob turns (a separate, unturned
 * layer), as a brushed cap's reflection does.
 *
 * Used by: src/modules/insert-panel.ts (panelKnobSvg, KNOB_DEFINITIONS).
 */

/** The radius the two knobs are drawn at. */
export const MCCURDY_KNOB_RADIUS = 50;

/** Gives a point at `angleDegrees` from 12 o'clock, `radius` out, as "x y". */
const pointAt = (angleDegrees: number, radius: number) => {
  const radians = (angleDegrees * Math.PI) / 180;
  return `${(radius * Math.sin(radians)).toFixed(2)} ${(-radius * Math.cos(radians)).toFixed(2)}`;
};

/** The knurl: 72 fine ridges round the black skirt's edge. */
const KNURL = Array.from({ length: 72 }, (_, ridge) => `M${pointAt(ridge * 5, 49.2)}L${pointAt(ridge * 5, 41.5)}`).join('');

/**
 * The flutes: 18 rounded grooves cut into the grey skirt's rim (a scalloped outline), drawn as one path from 0° round.
 * Why: the EQ155's skirts are fluted all round, the coloured cap sitting in their middle.
 */
const FLUTED_OUTLINE = (() => {
  const flutes = 18, step = 360 / flutes;
  let path = `M${pointAt(0, 49)}`;
  for (let flute = 0; flute < flutes; flute++) {
    const start = flute * step;
    // the ridge's crown, then the groove's hollow between two ridges
    path += `A49 49 0 0 1 ${pointAt(start + step * 0.55, 49)}`;
    path += `Q${pointAt(start + step * 0.775, 43.5)} ${pointAt(start + step, 49)}`;
  }
  return `${path}Z`;
})();

/** The fluted skirt's groove shading: a short dark line down the middle of each groove. */
const FLUTE_SHADES = Array.from({ length: 18 }, (_, flute) => `M${pointAt(flute * 20 + 15.5, 46.5)}L${pointAt(flute * 20 + 15.5, 38)}`).join('');

/**
 * The definitions: the gradients and the two knobs (ids ir-mc-knurled, ir-mc-knurled-light, ir-mc-fluted). Why:
 * insert-panel.ts puts them into the document once with the other knob gradients.
 */
export const MCCURDY_KNOB_DEFINITIONS =
  // the black knurled skirt: Bakelite lit from the top left
  `<radialGradient id="ir-mc-skirt-black" cx="0.4" cy="0.3" r="0.8"><stop offset="0" stop-color="#4a4d52"/><stop offset="0.55" stop-color="#1a1b1e"/><stop offset="1" stop-color="#060607"/></radialGradient>`
  // the brushed silver cap: fine concentric rings of light and shade
  + `<radialGradient id="ir-mc-brushed" cx="0.5" cy="0.5" r="0.5">${Array.from({ length: 15 }, (_, ring) => `<stop offset="${(ring / 14).toFixed(3)}" stop-color="${ring % 2 ? '#c9ccd0' : '#e4e6e8'}"/>`).join('')}</radialGradient>`
  + `<linearGradient id="ir-mc-cap-edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f7f8"/><stop offset="0.5" stop-color="#9ea3a9"/><stop offset="1" stop-color="#4a4f55"/></linearGradient>`
  // the light grey fluted skirt (the EQ155's), lit from the top left
  + `<radialGradient id="ir-mc-skirt-grey" cx="0.38" cy="0.28" r="0.85"><stop offset="0" stop-color="#eef0ea"/><stop offset="0.5" stop-color="#c5c8bf"/><stop offset="1" stop-color="#7d8178"/></radialGradient>`
  // the knurled knob: skirt, ridges, the silver cap in its bevel, the black line across the cap
  + `<g id="ir-mc-knurled"><circle r="50" fill="url(#ir-mc-skirt-black)" stroke="#000" stroke-width="1.2"/>`
  + `<path d="${KNURL}" stroke="#3b3e43" stroke-width="1.5" fill="none"/>`
  + `<circle r="38.5" fill="url(#ir-mc-cap-edge)"/><circle r="36.5" fill="url(#ir-mc-brushed)"/>`
  + `<line x1="0" y1="0" x2="0" y2="-36" stroke="#0b0b0c" stroke-width="3.2" stroke-linecap="round"/></g>`
  // the cap's still light: two bright sectors and two dull ones, as a turned aluminium cap shows under a lamp
  + `<g id="ir-mc-knurled-light"><path d="M0 0L${pointAt(-60, 36.5)}A36.5 36.5 0 0 1 ${pointAt(-20, 36.5)}ZM0 0L${pointAt(120, 36.5)}A36.5 36.5 0 0 1 ${pointAt(160, 36.5)}Z" fill="#fff" opacity="0.45"/>`
  + `<path d="M0 0L${pointAt(30, 36.5)}A36.5 36.5 0 0 1 ${pointAt(75, 36.5)}ZM0 0L${pointAt(210, 36.5)}A36.5 36.5 0 0 1 ${pointAt(255, 36.5)}Z" fill="#30343a" opacity="0.28"/></g>`
  // the fluted knob: grey scalloped skirt, groove shades, the coloured cap (from --mc-cap) and its white line
  + `<g id="ir-mc-fluted"><path d="${FLUTED_OUTLINE}" fill="url(#ir-mc-skirt-grey)" stroke="#5f635b" stroke-width="1"/>`
  + `<path d="${FLUTE_SHADES}" stroke="#8d9188" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.8"/>`
  + `<circle r="33" fill="#9a9d95"/><circle r="31" style="fill: var(--mc-cap, url(#ir-cap-black))" stroke="#1c1d1f" stroke-width="0.8" stroke-opacity="0.5"/>`
  + `<ellipse cx="-9" cy="-13" rx="14" ry="8" fill="#fff" opacity="0.18" transform="rotate(-30 -9 -13)"/>`
  + `<line x1="0" y1="-6" x2="0" y2="-29" stroke="#f8f8f4" stroke-width="2.6" stroke-linecap="round"/></g>`;

/**
 * Gives the McCurdy knob group of one panel knob of outer radius `radius`: both styles (the style shown is
 * `data-mc-style`, knurled for a black cap, else fluted), turning with `rotation` (class ir-rot, so the rack turns them
 * with the knob), the knurled cap's light unturned on top. `cap`: the knob's cap colour, the fluted cap's default.
 * Why: panelKnobSvg gives every knob one; CSS (Cascading Style Sheets) chooses whether and which shows.
 */
export function mcCurdyKnob(cap: string, radius: number, rotation: string): string {
  const scale = `transform="scale(${(radius / MCCURDY_KNOB_RADIUS).toFixed(4)})"`;
  return `<g class="ir-mc" data-mc-style="${cap === 'black' ? 'knurled' : 'fluted'}" style="--mc-cap: url(#ir-cap-${cap})">`
    + `<circle class="ir-mc-shadow" cx="${(radius * 0.06).toFixed(2)}" cy="${(radius * 0.12).toFixed(2)}" r="${radius.toFixed(2)}"/>`
    + `<g class="ir-rot" ${rotation}><use href="#ir-mc-knurled" class="ir-mc-knurled" ${scale}/><use href="#ir-mc-fluted" class="ir-mc-fluted" ${scale}/></g>`
    + `<use href="#ir-mc-knurled-light" class="ir-mc-knurled" ${scale}/></g>`;
}
