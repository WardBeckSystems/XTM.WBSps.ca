/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drawing of the insert module faces: the knobs, the vertical VU (Volume Unit meter), the controls and the front panels, with their
 * SVG (Scalable Vector Graphics) definitions.
 *
 * Why: the look of the faces follows the plugins (Ward-Beck-Plugin-Core panel) and the style guide. One drawing
 * serves all racks: FILTERS, COMPRESSOR, the console inserts, the TURRET and other faces draw with it.
 *
 * Why a separate file: insert-rack.ts drives the racks; this file only draws. insert-rack.ts re-exports the public
 * items, so the faces import them from insert-rack.ts as before. Used by: insert-rack.ts.
 */

import { squareVuSvg, SQVU_DEFINITIONS } from './square-vu';
import { WBS_LOGO_PATH } from '../views/xtm/lib/wbs-logo';
import { renderMcCurdyVuBadge } from '../../SUB MODULE - VU.WBSps.ca/web/skins/mccurdy/vu-badge';
import type { At, Cap, Control, InsertFace, KnobControl, KnobLook, Panel, PanelKnob, PanelVu, PanelWire, Setting } from './insert-face';
import { escapeMarkup } from '../core/escape-markup';
import { litClass, pressedOf, type Lit } from './partly-lit';

/**
 * Gives the size [width, height] in millimetres of the vertical VU on a panel that is `moduleWidth` millimetres wide for one module.
 *
 * Why: the vertical VU has one size everywhere (user, 2026-12-06: "that vertical vu meter may never be any other size
 * than what it is on the modules M466M and M467 … never different scale"). It is 22 × 80 millimetres on their 55.49 millimetre panel,
 * and the same share of the module on other panels. Each PanelVu takes its width and height from here.
 */
export const vuSize = (moduleWidth: number): [number, number] => [(22 * moduleWidth) / 55.49, (80 * moduleWidth) / 55.49];

/** The roots that fitVuMeters already watches. */
const vuRoots = new WeakSet<Element>();
/**
 * Sets each VU under `root` to the size of the VU on a module one unit wide (22/55.49 of its panel). It does this
 * again at each resize. Call it after the rack draws.
 *
 * Why: the panel of a wide module loses the padding of the module only one time. So its share for each module is
 * wider than on a module one unit wide, and the VU would be too big.
 */
export function fitVuMeters(root: HTMLElement): void {
  // Read all sizes first, then write all VUs: one layout, not one for each VU (#66, a trace 2026-12-11). Skip a module
  // on a different tab or under its mask (rack-ratio.ts). The ResizeObserver below fits it when it shows.
  const fit = () => {
    const want = Array.from(root.querySelectorAll<HTMLElement>('.ir-vu')).map((vu) => {
      const moduleElement = vu.closest<HTMLElement>('.wbs-mod'), panel = vu.closest<HTMLElement>('.ir-panel');
      if (!moduleElement || !panel || moduleElement.closest('.rack-mask, .rack-spill')) return null;
      const units = Math.max(1, +(moduleElement.getAttribute('data-rack-units') || 0) || parseFloat(getComputedStyle(moduleElement).getPropertyValue('--rack-units')) || 1);
      if (units === 1) return null; // A module one unit wide is the reference itself.
      const moduleWidth = moduleElement.getBoundingClientRect().width, panelWidth = panel.getBoundingClientRect().width;
      if (!moduleWidth || !panelWidth) return null;
      // As a share of the width of the panel (cqw: the zoom has no effect).
      return { vu, share: (((moduleWidth / units - (moduleWidth - panelWidth)) * 22) / 55.49) / panelWidth };
    });
    for (const wanted of want) {
      if (!wanted) continue;
      const widthStyle = `calc(100cqw * ${wanted.share.toFixed(5)})`;
      if (wanted.vu.style.width === widthStyle) continue;
      wanted.vu.style.width = widthStyle;
      wanted.vu.style.height = `calc(100cqw * ${((wanted.share * 80) / 22).toFixed(5)})`;
    }
  };
  fit();
  if (!vuRoots.has(root)) {
    vuRoots.add(root);
    new ResizeObserver(fit).observe(root);
    root.closest('.routing-unit')?.addEventListener('rack-revealed', fit);
  }
}


/** Gives a frequency as text: 1k, 12k, 250. */
const frequencyText = (frequency: number) => (frequency >= 1000 ? `${+(frequency / 1000).toFixed(frequency >= 10000 ? 0 : 1)}k` : `${Math.round(frequency)}`);
/** Gives the formatter of a knob value: its own `fmt`, or one from its unit. Why: the value under the knob and its tooltip use it. */
export const formatOf = (control: KnobControl) => control.fmt ?? ((value: number) => (control.unit === 'Hz' ? frequencyText(value) : `${+value.toFixed(Math.abs(value) < 10 ? 1 : 0)}${control.unit === 'dB' ? '' : control.unit === 's' ? 's' : control.unit ?? ''}`));

/** Gives the position 0 … 1 along the travel of the knob for value `value`. Why: the knobs, the drag and the deep view use it. */
export const travelOf = (control: KnobControl, value: number) => {
  const travel = control.log ? Math.log(value / control.minimum) / Math.log(control.maximum / control.minimum) : (value - control.minimum) / (control.maximum - control.minimum);
  return control.reverse ? 1 - travel : travel;
};
/** Gives the value for position `travel` (0 … 1) along the travel of the knob, rounded to its step. Why: the inverse of travelOf, for a drag. */
export const valueAtTravel = (control: KnobControl, travel: number) => {
  if (control.reverse) travel = 1 - travel;
  const value = control.log ? control.minimum * Math.pow(control.maximum / control.minimum, travel) : control.minimum + travel * (control.maximum - control.minimum);
  // Cut to 10 decimals: a multiple of 0.01 else comes out as 0.41000000000000003.
  return control.step ? Number((Math.round(value / control.step) * control.step).toFixed(10)) : value;
};

/** The travel of a group knob, in degrees. */
const TRAVEL = 270;
/**
 * Gives the SVG of a group knob at position `travel`, as the plugins draw it (Ward-Beck-Plugin-Core panel `Face::knob`,
 * Size::Small): 270° of travel, the ticks of the scale outside a black fluted skirt (the flutes turn with it), the
 * colour cap lit from the top left (gradients in `KNOB_DEFS`) and its pointer line.
 *
 * Why: the web faces look the same as the plugin faces.
 */
export function knobSvg(travel: number, look: KnobLook, positions?: number): string {
  const angleOf = (fraction: number) => (-TRAVEL / 2 + TRAVEL * Math.max(0, Math.min(1, fraction))) * (Math.PI / 180);
  const endPointAttributes = (angle: number, radius: number, suffix: string) => `x${suffix}="${(20 + radius * Math.sin(angle)).toFixed(2)}" y${suffix}="${(20 - radius * Math.cos(angle)).toFixed(2)}"`;
  // The ticks of the scale are one path, not one <line> for each tick (#65: approximately 100 elements for each module).
  const segment = (angle: number, innerRadius: number, outerRadius: number) => `M${(20 + innerRadius * Math.sin(angle)).toFixed(2)} ${(20 - innerRadius * Math.cos(angle)).toFixed(2)}L${(20 + outerRadius * Math.sin(angle)).toFixed(2)} ${(20 - outerRadius * Math.cos(angle)).toFixed(2)}`;
  const tickCount = positions ?? look.ticks ?? 11;
  const ticks = tickCount > 1 ? `<path d="${Array.from({ length: tickCount }, (_, tickIndex) => segment(angleOf(tickIndex / (tickCount - 1)), 16.2, 19.6)).join('')}"/>` : '';
  const line = (angle: number, innerRadius: number, outerRadius: number) => `<line ${endPointAttributes(angle, innerRadius, '1')} ${endPointAttributes(angle, outerRadius, '2')}/>`;
  const angle = angleOf(travel);
  const flutes = `<path d="${Array.from({ length: 8 }, (_, fluteIndex) => segment(angle + (fluteIndex / 8) * 2 * Math.PI, 12.1, 15.4)).join('')}"/>`;
  const cap = look.cap ?? 'black';
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><g class="ir-ticks">${ticks}</g>`
    + `<circle class="ir-shadow" cx="20.7" cy="21.8" r="16.2"/>`
    + `<circle class="ir-skirt" cx="20" cy="20" r="15.4" fill="url(#ir-skirt)"/><g class="ir-flutes">${flutes}</g>`
    + `<circle class="ir-inner" cx="20" cy="20" r="12.1"/>`
    + `<circle class="ir-cap" cx="20" cy="20" r="10.6" fill="url(#ir-cap-${cap})"/>`
    + `<g class="ir-ptr ir-ptr-${cap}">${line(angle, 2.5, 10.6)}</g>`
    + `${ukKnob(cap, positions !== undefined, 16, `transform="translate(20 20) rotate(${((angle * 180) / Math.PI).toFixed(1)})"`)}</svg>`;
}

/**
 * The edgewise VU (the movement of the M466M / M467, user 2026-12-03: gemini-code-1796350867895.html): a cream scale
 * card behind a cylindrical lens in a metal bezel. The red vane moves up and down on it. The light is as on the VU
 * dials of the console: an amber lamp at each end of the card, and the light decreases toward the middle. The drawing
 * uses the 180 × 440 units of the movement. It is cropped to its bezel and stretched to the hole in the panel.
 *
 * VU_PTS: the marks of the scale, [VU, y].
 */
const VU_MARKS: [number, number][] = [[-20, 375], [-10, 347], [-7, 325], [-5, 301], [-4, 279], [-3, 256], [-2, 231], [-1, 205], [0, 178], [1, 146], [2, 112], [3, 74]];
/** Gives the y of the vane for a VU value, between the marks. */
const vanePosition = (decibels: number) => {
  if (decibels <= -20) return 375;
  if (decibels >= 3) return 74;
  for (let markIndex = 0; markIndex < VU_MARKS.length - 1; markIndex++) {
    const [lowerDecibels, lowerPosition] = VU_MARKS[markIndex], [upperDecibels, upperPosition] = VU_MARKS[markIndex + 1];
    if (decibels <= upperDecibels) return lowerPosition + ((decibels - lowerDecibels) / (upperDecibels - lowerDecibels)) * (upperPosition - lowerPosition);
  }
  return 178;
};
/** The gradients and the clip of the vertical VU. */
const VU_DEFINITIONS = `<linearGradient id="ir-vu-metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4e4c47"/><stop offset="0.08" stop-color="#b8b3a6"/><stop offset="0.2" stop-color="#6e6b63"/><stop offset="0.8" stop-color="#6e6b63"/><stop offset="0.92" stop-color="#c9c4b6"/><stop offset="1" stop-color="#3a3834"/></linearGradient>`
  // The card below the lamps: the warm cream of the amber dial, darker at the sides.
  + `<linearGradient id="ir-vu-card" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d98a1c"/><stop offset="0.14" stop-color="#f7bd4a"/><stop offset="0.38" stop-color="#ffdc82"/><stop offset="0.72" stop-color="#ffd06a"/><stop offset="0.92" stop-color="#f0a232"/><stop offset="1" stop-color="#b86a10"/></linearGradient>`
  // A lamp at each end, as the dial lamps glow (xamber): white at the bulb, then amber, then no light at the middle.
  // The MXL (Media eXchange Layer) face: the blue of the big MXL VU (mxl-square.ts), css/themes/mxl.css.
  + `<linearGradient id="ir-vu-card-mxl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2654b4"/><stop offset="0.5" stop-color="#1b3f95"/><stop offset="1" stop-color="#142f72"/></linearGradient>`
  + `<radialGradient id="ir-vu-lamp-top" cx="0.5" cy="0" r="0.75" gradientTransform="translate(0.5 0) scale(1 0.55) translate(-0.5 0)"><stop offset="0" stop-color="#fffbe6" stop-opacity="1"/><stop offset="0.22" stop-color="#fff0b8" stop-opacity="0.9"/><stop offset="0.5" stop-color="#ffd36a" stop-opacity="0.45"/><stop offset="0.8" stop-color="#f5a623" stop-opacity="0.12"/><stop offset="1" stop-color="#f5a623" stop-opacity="0"/></radialGradient>`
  + `<radialGradient id="ir-vu-lamp-bot" cx="0.5" cy="1" r="0.75" gradientTransform="translate(0.5 1) scale(1 0.55) translate(-0.5 -1)"><stop offset="0" stop-color="#fffbe6" stop-opacity="1"/><stop offset="0.22" stop-color="#fff0b8" stop-opacity="0.9"/><stop offset="0.5" stop-color="#ffd36a" stop-opacity="0.45"/><stop offset="0.8" stop-color="#f5a623" stop-opacity="0.12"/><stop offset="1" stop-color="#f5a623" stop-opacity="0"/></radialGradient>`
  + `<linearGradient id="ir-vu-slot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#171512"/><stop offset="0.35" stop-color="#2c2822"/><stop offset="0.75" stop-color="#5a4a32"/><stop offset="1" stop-color="#9a7c4a"/></linearGradient>`
  + `<linearGradient id="ir-vu-dome-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="0.06" stop-color="#fff9e6" stop-opacity="0.45"/><stop offset="0.13" stop-color="#fff" stop-opacity="0.1"/><stop offset="0.24" stop-color="#fff" stop-opacity="0.3"/><stop offset="0.34" stop-color="#fff" stop-opacity="0.05"/><stop offset="0.68" stop-color="#000" stop-opacity="0.03"/><stop offset="0.86" stop-color="#fff6d6" stop-opacity="0.25"/><stop offset="0.94" stop-color="#fff" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></linearGradient>`
  + `<linearGradient id="ir-vu-dome-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.04" stop-color="#1a1712" stop-opacity="0.3"/><stop offset="0.1" stop-color="#fff" stop-opacity="0.12"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.9" stop-color="#fff" stop-opacity="0.12"/><stop offset="0.96" stop-color="#1a1712" stop-opacity="0.3"/><stop offset="1" stop-color="#fff" stop-opacity="0.55"/></linearGradient>`
  + `<linearGradient id="ir-vu-vane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a36"/><stop offset="0.45" stop-color="#d92b14"/><stop offset="1" stop-color="#8c1507"/></linearGradient>`
  + `<clipPath id="ir-vu-lens"><path d="M 32,24 Q 90,18 148,24 L 148,416 Q 90,422 32,416 Z"/></clipPath>`;

/**
 * Gives the McCurdy dial badge for the VU symbol. Custom properties (--vu-mc-com / --vu-mc-ca, set in the McCurdy theme
 * files) select the cream (.com) or crest (.ca) form.
 *
 * Why: the theme classes do not go into a <use> copy, but custom properties do.
 */
const mcBadge = (): string => {
  const badge = renderMcCurdyVuBadge(0, -34, 'currentColor');
  const com = 'class="mc-only mc-com-only"', ca = 'class="mc-only mc-ca-only mc-vu-brand-badge"';
  if (!badge.includes(com) || !badge.includes(ca)) return badge;
  // The letters of the crest in the ink of the theme (McCurdy dark: pale, as `.mc-only text`), through --vu-mc-text.
  return badge.replace(com, 'style="display: var(--vu-mc-com, none)"').replace(ca, 'class="mc-vu-brand-badge" style="display: var(--vu-mc-ca, none)"')
    .replace(/(<text [^>]*?)fill="currentColor">(C|CURDY)<\/text>/g, '$1style="fill: var(--vu-mc-text, currentColor)">$2</text>');
};
/** The scale and the logos of the vertical VU. */
const VU_SCALE = (() => {
  const label = (horizontal: number, vertical: number, content: string, size: number, extra = '') => `<text x="${horizontal}" y="${vertical}" text-anchor="end" font-size="${size}"${extra}>${content}</text>`;
  const rule = (fromHorizontal: number, vertical: number, strokeWidth: number, toHorizontal = 128) => `<line x1="${fromHorizontal}" y1="${vertical}" x2="${toHorizontal}" y2="${vertical}" stroke-width="${strokeWidth}"/>`;
  return `<g class="ir-vu-ink" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700">`
    + `<g class="ir-vu-red" style="fill: var(--vu-red, #b8291c); stroke: var(--vu-red, #b8291c)">${rule(94, 74, 2.2)}<line x1="128" y1="74" x2="128" y2="178" stroke-width="2.8"/>${label(89, 79, '+3', 14)}${rule(104, 112, 2)}${label(98, 117, '+2', 14)}${rule(108, 146, 2)}${label(102, 151, '+1', 14)}${rule(112, 178, 2.2)}</g>`
    + `<g style="fill: var(--vu-ink, #262420); stroke: var(--vu-ink, #262420)"><line x1="128" y1="178" x2="128" y2="375" stroke-width="1.8"/>${rule(104, 178, 2)}${label(98, 183, '0', 15)}${label(82, 182, 'VU', 10, ' letter-spacing="0.5"')}`
    + `${rule(112, 205, 1.5)}${rule(112, 231, 1.5)}${rule(112, 256, 1.5)}${rule(112, 279, 1.5)}${rule(104, 301, 1.9)}${label(98, 305, '-5', 13)}${rule(113, 325, 1.4)}${rule(104, 347, 1.8)}${label(98, 351, '-10', 12)}${rule(106, 375, 1.6)}${label(100, 379, '-20', 11)}</g>`
    // The Ward-Beck logo of the dial, the real one (user, 2026-12-04: "this is not the logo … i expect the actual crest
    // and text"): the WBS (Ward-Beck Systems) cartouche and letters of the meter of the M467, as the big VU dials draw it (lib/wbs-logo.ts).
    // Each theme has its own logo (user, 2026-12-06: "this should be the logo accordingly"): the McCurdy badge, the MXL
    // mark. The dial is one symbol, copied into each meter, so a theme makes its changes through custom properties
    // (css/components/insert-rack.css --vu-*). The ink of the logos is their currentColor.
    + `<g class="ir-vu-logo ir-vu-logo-wbs" transform="translate(66 36.4) scale(0.73)" style="display: var(--vu-logo-wbs, inline); color: var(--vu-logo-ink, #3b362e)"><path d="${WBS_LOGO_PATH}" fill="currentColor" fill-rule="evenodd"/></g>`
    + `<g class="ir-vu-logo ir-vu-logo-mc" transform="translate(93 44) scale(0.62)" style="display: var(--vu-logo-mc, none); color: var(--vu-logo-ink, #3b362e)">${mcBadge()}</g>`
    + `<g class="ir-vu-logo ir-vu-logo-mxl" style="display: var(--vu-logo-mxl, none); color: var(--vu-logo-ink, #3b362e)"><rect x="70" y="36" width="46" height="16" rx="1.5" fill="none" style="stroke: var(--vu-logo-box, #3b362e)" stroke-width="1.6"/><text x="93" y="48.6" text-anchor="middle" font-size="12" font-weight="900" letter-spacing="0.5" fill="currentColor" stroke="none">MXL</text></g></g>`;
})();

/**
 * Gives the face of the vertical VU alone (the movement that all modules share). installKnobDefinitions puts its gradients in
 * the page. moveVane moves its `.ir-vu-needle`.
 *
 * Why: it is the meter of the fader strips in the Ward-Beck.ca and McCurdy.ca themes (Faders.WBSps.ca strip-meter.ts).
 */
export const vuMeterSvg = (): string => vuSvg();
/**
 * The dial of the vertical VU, drawn one time (user, 2026-12-11: "render one, copy it paste it"; #65: 75 elements for
 * each meter, 126 meters on the page). All parts except the needle are two symbols in the definitions: the housing, card and
 * scale behind the needle, and the glass in front. Each meter is a copy (<use>) of them around its own needle. The
 * holder of the symbols has the class .ir-vu, so the rules of the themes for the dial (`.theme-apk .ir-vu .ir-vu-glass`
 * …) apply to the one drawing and so to each copy.
 *
 * VU_VIEW: the viewBox of the dial.
 */
const VU_VIEW = 'viewBox="18 10 144 420" preserveAspectRatio="none"';
/** The two symbols of the dial (irVuBack, irVuFront). */
const VU_DIAL_SYMBOLS = `<svg id="irvu-defs" class="ir-vu" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">`
  + `<symbol id="irVuBack" ${VU_VIEW}>`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect x="18" y="10" width="144" height="420" rx="4" fill="#0b0b0c"/></g>`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect x="22" y="14" width="136" height="412" rx="3" fill="url(#ir-vu-metal)" stroke="#222" stroke-width="1.5"/></g>`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect x="28" y="20" width="124" height="400" rx="2" fill="#2b2823"/></g>`
  + `<g clip-path="url(#ir-vu-lens)">`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect class="ir-vu-card" x="28" y="20" width="124" height="400" style="fill: var(--vu-card, var(--ir-vu-face, url(#ir-vu-card)))"/></g>`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect class="ir-vu-lamp" x="28" y="20" width="124" height="400" fill="url(#ir-vu-lamp-top)" style="opacity: var(--vu-lamp, var(--ir-vu-lamp, 1))"/></g>`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect class="ir-vu-lamp" x="28" y="20" width="124" height="400" fill="url(#ir-vu-lamp-bot)" style="opacity: var(--vu-lamp, var(--ir-vu-lamp, 1))"/></g>`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect x="28" y="20" width="23" height="400" fill="url(#ir-vu-slot)"/><line x1="51" y1="20" x2="51" y2="420" stroke="#5c5446" stroke-width="1"/></g>`
  + VU_SCALE + `</g></symbol>`
  + `<symbol id="irVuFront" ${VU_VIEW}><g clip-path="url(#ir-vu-lens)">`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect x="28" y="20" width="124" height="400" fill="url(#ir-vu-dome-h)" pointer-events="none"/></g>`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect x="28" y="20" width="124" height="400" fill="url(#ir-vu-dome-v)" pointer-events="none"/></g>`
  + `<g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><path d="M 32,25 Q 90,19 148,25" fill="none" stroke="#fff" stroke-width="2" opacity="0.65"/><path d="M 32,415 Q 90,421 148,415" fill="none" stroke="#fff" stroke-width="2" opacity="0.65"/></g>`
  + `</g><g class="ir-vu-glass" style="display: var(--vu-glass, inline)"><rect x="22" y="14" width="136" height="412" rx="3" fill="none" stroke="#111" stroke-width="1.5"/></g></symbol></svg>`;
/**
 * The reverberation time scale of the plate's remote (the user's photo, 2026-12-17): `min` at the foot, 1 … 4, Sek, 5, `max`
 * at the top, closer together as they climb. RT_PTS: seconds → y on the VU's card (the photo's places).
 */
const REVERBERATION_MARKS: [number, number][] = [[0.3, 375], [1, 298], [2, 236], [3, 201], [4, 176], [5, 104], [6, 74]];
export const reverberationPosition = (seconds: number): number => {
  if (seconds <= REVERBERATION_MARKS[0]![0]) return REVERBERATION_MARKS[0]![1];
  for (let markIndex = 0; markIndex < REVERBERATION_MARKS.length - 1; markIndex++) {
    const [lowerSeconds, lowerPosition] = REVERBERATION_MARKS[markIndex]!, [upperSeconds, upperPosition] = REVERBERATION_MARKS[markIndex + 1]!;
    if (seconds <= upperSeconds) return lowerPosition + ((seconds - lowerSeconds) / (upperSeconds - lowerSeconds)) * (upperPosition - lowerPosition);
  }
  return REVERBERATION_MARKS[REVERBERATION_MARKS.length - 1]![1];
};
const REVERBERATION_SCALE = (() => {
  const label = (vertical: number, content: string, size: number) => `<text x="100" y="${(vertical + size * 0.36).toFixed(1)}" text-anchor="end" font-size="${size}">${content}</text>`;
  const rule = (vertical: number, fromHorizontal: number, strokeWidth: number) => `<line x1="${fromHorizontal}" y1="${vertical.toFixed(1)}" x2="134" y2="${vertical.toFixed(1)}" stroke-width="${strokeWidth}"/>`;
  const big: [number | string, string][] = [[6, 'max'], [5, '5'], [4, '4'], [3, '3'], [2, '2'], [1, '1'], [0.3, 'min']];
  const minor = [3.5, 2.5, 1.5, 0.8, 0.6, 0.45];
  return `<g class="ir-vu-ink" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700" style="fill: var(--vu-ink, #262420); stroke: var(--vu-ink, #262420)">`
    + big.map(([seconds, legend]) => rule(reverberationPosition(+seconds), 106, 2.2) + label(reverberationPosition(+seconds), legend, legend.length > 1 ? 15 : 18)).join('')
    + minor.map((seconds) => rule(reverberationPosition(seconds), 114, 1.6)).join('')
    + rule(139, 112, 1.6) + label(139, 'Sek.', 14) + `</g>`;
})();
/** The VU's definitions, and its back once more with the reverberation time scale (irRtBack). */
const VU_DIAL_DEFINITIONS = (() => {
  const backStart = VU_DIAL_SYMBOLS.indexOf('<symbol id="irVuBack"'), backEnd = VU_DIAL_SYMBOLS.indexOf('</symbol>', backStart) + 9;
  const reverberationBack = VU_DIAL_SYMBOLS.slice(backStart, backEnd).replace('id="irVuBack"', 'id="irRtBack"').replace(VU_SCALE, REVERBERATION_SCALE);
  return VU_DIAL_SYMBOLS.slice(0, backEnd) + reverberationBack + VU_DIAL_SYMBOLS.slice(backEnd);
})();
/** Gives one vertical VU: the two symbols around its own needle. Why: each panel VU and the deep view draw it. */
export function vuSvg(vu?: PanelVu): string {
  return `<svg ${VU_VIEW} aria-hidden="true"><use href="#${vu?.reverberationTime ? 'irRtBack' : 'irVuBack'}" x="18" y="10" width="144" height="420"/>`
    + `<g clip-path="url(#ir-vu-lens)"><g class="ir-vu-needle" transform="translate(0 ${vanePosition(-20)})"><polygon class="ir-vu-glass" points="30,4 86,4 86,8 30,9" fill="rgba(0,0,0,0.32)"/>`
    + `<polygon class="ir-vu-vane" points="26,-3.5 85,-1.8 85,1.8 26,3.5" fill="url(#ir-vu-vane)"/><line x1="28" y1="-1.5" x2="84" y2="-0.8" stroke="#ff9c85" stroke-width="0.8" opacity="0.8"/>`
    + `<rect x="26" y="-7" width="14" height="14" rx="1.5" fill="#7a1509"/></g></g>`
    + `<use href="#irVuFront" x="18" y="10" width="144" height="420"/></svg>`;
}

/**
 * The colours of each cap: [highlight, body, edge] (`Cap::colours` of the plugin). The gradients of the skirt and the
 * caps are in the document one time, because the copy of a rack goes dark while its tab is hidden.
 */
const CAPS: Record<Cap, [string, string, string]> = {
  green: ['#34d07d', '#169853', '#0b5c31'],
  yellow: ['#ffea4d', '#e5b800', '#9c7a00'],
  amber: ['#ffbf5a', '#e88a00', '#9c5a00'],
  orange: ['#ff9a52', '#f26a12', '#a33d00'],
  red: ['#ff664d', '#d93218', '#871908'],
  black: ['#4d525a', '#22252a', '#101215'],
  white: ['#ffffff', '#dce0e4', '#9da3a9'],
  blue: ['#7fa6ff', '#2752c9', '#122a72'], // web only: the MXL look's cap and the CCU's (Camera Control Unit) blue channel
};
/**
 * The British-Ward-Beck knobs (css/themes/wbs-uk.css; user, 2026-12-13: the Neve/Marconi fluted knob "with the taper"
 * on a clear skirt, and the winged pointer knob on a clear skirt for the switches). Drawn at a fluted radius of 80
 * (the user's gemini-svg 4: tapered, no inner rim); the clear skirt reaches 112. Every knob carries one of them in a `.ir-uk` group,
 * hidden in the other themes (css/components/insert-rack.css). Its colours are custom properties (--uk-wall,
 * --uk-crown, --uk-cap) the theme file sets per cap, because a theme class does not reach into a <use> copy.
 */
const UK_FLUTE = 'M0-80Q7.4-80 14.2-71.2Q22.9-77.6 30.6-73.9Q37.4-70.7 40.5-59.8Q50.9-62.4 56.6-56.6Q61.9-51.3 59.8-40.5Q70.7-38.5 73.9-30.6Q76.8-23.7 70.4-14.2Q80-8.4 80 0Q80 7.4 71.2 14.2Q77.6 22.9 73.9 30.6Q70.7 37.4 59.8 40.5Q62.4 50.9 56.6 56.6Q51.3 61.9 40.5 59.8Q38.5 70.7 30.6 73.9Q23.7 76.8 14.2 70.4Q8.4 80 0 80Q-7.4 80-14.2 71.2Q-22.9 77.6-30.6 73.9Q-37.4 70.7-40.5 59.8Q-50.9 62.4-56.6 56.6Q-61.9 51.3-59.8 40.5Q-70.7 38.5-73.9 30.6Q-76.8 23.7-70.4 14.2Q-80 8.4-80 0Q-80-7.4-71.2-14.2Q-77.6-22.9-73.9-30.6Q-70.7-37.4-59.8-40.5Q-62.4-50.9-56.6-56.6Q-51.3-61.9-40.5-59.8Q-38.5-70.7-30.6-73.9Q-23.7-76.8-14.2-70.4Q-8.4-80 0-80Z';
/** The outer radius of the British knob art (its clear skirt). Why: each knob scales it to its own size. */
const UK_RADIUS = 112;
/** The colours of the British knobs: [wall], [crown], [cap], each [light, body, dark] (gemini-svg 2 and 3, the photos). */
const UK_COLOURS: Record<string, [string, string, string][]> = {
  maroon: [['#752b36', '#4f1a22', '#290a0f'], ['#8c3b47', '#692630', '#42141b'], ['#873844', '#692933', '#471820']],
  black: [['#363942', '#1a1c21', '#090a0d'], ['#474c57', '#292c33', '#14161a'], ['#464c58', '#2e323b', '#1c1e24']],
  blue: [['#3b6491', '#244263', '#112236'], ['#4d79ab', '#325782', '#1e3857'], ['#4772a1', '#335882', '#1f3a59']],
  navy: [['#28305e', '#171c3f', '#0a0d22'], ['#36407a', '#232a58', '#121634'], ['#333d75', '#242b57', '#151a3a']],
  sky: [['#3a8fd6', '#2068b0', '#0f3d6e'], ['#5fb0f2', '#3a8fe0', '#1f62a8'], ['#5aa8ee', '#3d8fdc', '#2470b8']],
  grey: [['#7c828f', '#585d69', '#30333b'], ['#969ca8', '#737885', '#4e525c'], ['#8f94a1', '#727785', '#4f535e']],
};
const UK_DEFINITIONS = Object.entries(UK_COLOURS).map(([colourName, [wall, crown, capColours]]) =>
  `<linearGradient id="ir-uk-wall-${colourName}" x1="0.15" y1="0.1" x2="0.85" y2="0.9"><stop offset="0" stop-color="${wall[0]}"/><stop offset="0.45" stop-color="${wall[1]}"/><stop offset="1" stop-color="${wall[2]}"/></linearGradient>`
  + `<radialGradient id="ir-uk-crown-${colourName}" cx="0.38" cy="0.34" r="0.68"><stop offset="0" stop-color="${crown[0]}"/><stop offset="0.55" stop-color="${crown[1]}"/><stop offset="1" stop-color="${crown[2]}"/></radialGradient>`
  + `<radialGradient id="ir-uk-cap-${colourName}" cx="0.4" cy="0.35" r="0.65"><stop offset="0" stop-color="${capColours[0]}"/><stop offset="0.6" stop-color="${capColours[1]}"/><stop offset="1" stop-color="${capColours[2]}"/></radialGradient>`).join('')
  + `<radialGradient id="ir-uk-skirt" cx="0.46" cy="0.44" r="0.54"><stop offset="0" stop-color="#fff" stop-opacity="0.3"/><stop offset="0.72" stop-color="#e2e8f0" stop-opacity="0.45"/><stop offset="0.88" stop-color="#cbd5e1" stop-opacity="0.72"/><stop offset="0.96" stop-color="#94a3b8" stop-opacity="0.82"/><stop offset="1" stop-color="#475569" stop-opacity="0.9"/></radialGradient>`
  + `<linearGradient id="ir-uk-bevel" x1="0.15" y1="0.15" x2="0.85" y2="0.85"><stop offset="0" stop-color="#fff" stop-opacity="0.48"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.08"/><stop offset="0.75" stop-color="#000" stop-opacity="0.1"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></linearGradient>`
  + `<linearGradient id="ir-uk-groove" x1="0.15" y1="0.15" x2="0.85" y2="0.85"><stop offset="0" stop-color="#090a0d" stop-opacity="0.72"/><stop offset="0.5" stop-color="#111317" stop-opacity="0.35"/><stop offset="1" stop-color="#6b7280" stop-opacity="0.35"/></linearGradient>`
  + `<radialGradient id="ir-uk-ao" cx="0.5" cy="0.5" r="0.5"><stop offset="0.76" stop-color="#050608" stop-opacity="0.6"/><stop offset="0.88" stop-color="#181a20" stop-opacity="0.15"/><stop offset="0.96" stop-color="#fff" stop-opacity="0.12"/><stop offset="1" stop-color="#0d0f12" stop-opacity="0.5"/></radialGradient>`
  + `<path id="ir-uk-flute" d="${UK_FLUTE}"/>`
  // The clear skirt, and the shadow of the knob on it.
  + `<g id="ir-uk-base"><circle r="${UK_RADIUS}" fill="url(#ir-uk-skirt)" stroke="#7c8796" stroke-width="1.6"/><circle r="${UK_RADIUS - 4.5}" fill="none" stroke="url(#ir-uk-bevel)" stroke-width="2"/><circle cy="4" r="91" fill="#090d16" fill-opacity="0.36"/></g>`
  // The tapered fluted knob (gemini-svg 4): the flank wider than the crown, no inner rim, the white line down a flute.
  + `<g id="ir-uk-taper"><use href="#ir-uk-base"/>`
  + `<use href="#ir-uk-flute" transform="scale(1.15)" style="fill: var(--uk-wall, url(#ir-uk-wall-black))" stroke="#090a0d" stroke-width="1.3" stroke-linejoin="round"/>`
  + `<use href="#ir-uk-flute" transform="scale(0.96)" style="fill: var(--uk-crown, url(#ir-uk-crown-black))" stroke="#0d0f12" stroke-width="1.4" stroke-linejoin="round"/>`
  + `<use href="#ir-uk-flute" transform="scale(1.15)" fill="url(#ir-uk-ao)"/>`
  + `<use href="#ir-uk-flute" transform="scale(1.075)" fill="none" stroke="url(#ir-uk-bevel)" stroke-width="1" stroke-opacity="0.4"/>`
  + `<use href="#ir-uk-flute" transform="scale(0.945)" fill="none" stroke="url(#ir-uk-bevel)" stroke-width="1.8"/>`
  + `<path d="M-42-36A56 56 0 0 1 36-42" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.24"/>`
  + `<path d="M-2.3-91.5L2.3-91.5L2.1-44L-2.1-44Z" fill="#f8fafc" stroke="#0f172a" stroke-width="0.35" stroke-opacity="0.4"/></g>`
  // The winged pointer knob (the photos of 2026-12-13): a round body with a tab each side, the white line on the reading tab.
  + `<g id="ir-uk-wing"><use href="#ir-uk-base"/>`
  + `<g style="fill: var(--uk-wall, url(#ir-uk-wall-black))" stroke="#090a0d" stroke-width="1.3"><rect x="-15" y="-96" width="30" height="192" rx="5"/><circle r="66"/></g>`
  + `<g style="fill: var(--uk-crown, url(#ir-uk-crown-black))" stroke="#0d0f12" stroke-width="1"><rect x="-12" y="-93" width="24" height="186" rx="4"/><circle r="62"/></g>`
  + `<rect x="-12" y="-93" width="24" height="186" rx="4" fill="none" stroke="url(#ir-uk-bevel)" stroke-width="1.4"/>`
  + `<circle r="54.5" fill="none" stroke="url(#ir-uk-groove)" stroke-width="2.8"/><circle r="53" style="fill: var(--uk-cap, url(#ir-uk-cap-black))" stroke="#14161b" stroke-width="1.2"/>`
  + `<circle r="51.5" fill="none" stroke="#fff" stroke-width="0.9" stroke-opacity="0.18"/>`
  + `<path d="M-2.4-92L2.4-92L2.2-60L-2.2-60Z" fill="#f8fafc" stroke="#0f172a" stroke-width="0.4" stroke-opacity="0.4"/></g>`
  // The double-wing gain / pan knob (user, 2026-12-14: "same rules for winged knobs apply for the bwb mode"): broad
  // square wings out to the clear skirt's edge, lit edges so they read on the navy, the white line onto the top wing.
  + `<g id="ir-uk-gain"><use href="#ir-uk-base"/>`
  + `<g style="fill: var(--uk-wall, url(#ir-uk-wall-black))" stroke="#aab4c0" stroke-width="3"><rect x="-27" y="-110" width="54" height="220" rx="7"/><circle r="66"/></g>`
  + `<g style="fill: var(--uk-crown, url(#ir-uk-crown-black))" stroke="#0d0f12" stroke-width="1"><rect x="-22" y="-105" width="44" height="210" rx="5"/><circle r="62"/></g>`
  + `<circle r="54.5" fill="none" stroke="url(#ir-uk-groove)" stroke-width="2.8"/><circle r="53" style="fill: var(--uk-cap, url(#ir-uk-cap-black))" stroke="#14161b" stroke-width="1.2"/>`
  + `<path d="M-3.5-104L3.5-104L3-58L-3-58Z" fill="#f8fafc"/></g>`;
/**
 * Gives the British knob of cap colour `cap` (`wing`: the winged pointer) in a `.ir-uk` group that turns with `turn`
 * (a transform attribute, or a class that turns it) and scales the art to outer radius `radius`.
 *
 * Why: knobSvg, elmaKnobSvg and panelKnobSvg each carry it; css/themes/wbs-uk.css shows it and hides the rest.
 */
const ukKnob = (cap: string, wing: boolean | 'gain', radius: number, turn: string, extraClass = '', slot = false) => {
  const scale = radius / UK_RADIUS;
  const marks = slot ? `<g class="ir-screw-slot ir-ptr ir-ptr-${cap}" transform="scale(${scale.toFixed(4)})">${slotMarks(wing ? UK_SLOT_RADIUS.wing : UK_SLOT_RADIUS.taper, 17)}</g>` : '';
  return `<g class="ir-uk${extraClass}" ${turn}><use href="#ir-uk-${wing === 'gain' ? 'gain' : wing ? 'wing' : 'taper'}" class="ir-uk-${cap}" transform="scale(${scale.toFixed(4)})"/>${marks}</g>`;
};

/**
 * Gives the screw slot of a multi-turn pot: a line across the whole diameter of a cap of radius `radius` about 0 0, on a
 * dark groove `groove` wide. CSS (Cascading Style Sheets) shows it in place of the pointer only where the knob's range
 * input is multi-turn (data-turns): the face
 * gives that knob's .wr-pan the class wr-multiturn (css/components/insert-rack.css).
 *
 * Why: a multi-turn pot reads as a slotted screw (user, 2026-12-25: "the line indicator on it to be the diameter end to
 * end", "but keep the outside... just add the screw slot").
 */
const slotMarks = (radius: number, groove: number): string =>
  `<path class="ir-screw-groove" d="M0 ${(-radius).toFixed(2)}V${radius.toFixed(2)}" stroke-width="${groove}"/><line x1="0" y1="${(-radius).toFixed(2)}" x2="0" y2="${radius.toFixed(2)}"/>`;
/** The radius of the screw slot on the British knob art, in its own units: the wing knob's cap, and the fluted crown. */
const UK_SLOT_RADIUS = { wing: 53, taper: 74 };

/** Mixes hexadecimal colour `colour` toward `to` by `amount` (0 … 1). Why: `radialGradient` lifts the highlight and sinks the edge in the cap's own hue. */
const mixColour = (colour: string, to: number, amount: number) =>
  `#${[1, 3, 5].map((channelStart) => Math.round(parseInt(colour.slice(channelStart, channelStart + 2), 16) * (1 - amount) + to * amount).toString(16).padStart(2, '0')).join('')}`;
/**
 * Gives one radial gradient for a knob part, lit from above: its rings are centred near the top of the round face, so the
 * shade falls from a lifted highlight at the top through the body to a sunk edge at the bottom.
 *
 * Why: the user, 2026-12-13 (the big black `FREQ` knob under the hover lens): its shading "should show more colour as
 * it tapers from top to bottom", a lit three-dimensional cap, not a flat black circle. Each cap keeps its own colours
 * ([highlight, body, edge]); only the fall of the light is stronger, so a yellow cap stays yellow.
 */
const radialGradient = (id: string, [highlight, body, edge]: [string, string, string], bodyAt: number) =>
  `<radialGradient id="${id}" cx="0.42" cy="0.06" r="0.98" fx="0.42" fy="0.06">`
  + `<stop offset="0" stop-color="${mixColour(highlight, 255, 0.22)}"/><stop offset="0.2" stop-color="${highlight}"/>`
  + `<stop offset="${bodyAt}" stop-color="${body}"/><stop offset="0.86" stop-color="${edge}"/>`
  + `<stop offset="1" stop-color="${mixColour(edge, 0, 0.55)}"/></radialGradient>`;
/** The gradients of the knobs and the VU. Why: installKnobDefinitions puts them in the document one time. */
const KNOB_DEFINITIONS = `<svg class="ir-defs" width="0" height="0" aria-hidden="true"><defs>`
  // The moulded Bakelite of the style guide (2026-12-07): skirt #3c4047 → #1d1f23 → #0b0c0e, lit from the top left.
  + radialGradient('ir-skirt', ['#3c4047', '#1d1f23', '#0b0c0e'], 0.52)
  + `<linearGradient id="ir-wing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#15171a"/><stop offset="0.35" stop-color="#3a3d43"/><stop offset="1" stop-color="#0e0f12"/></linearGradient>`
  // The light grey Elma knob of the McCurdy themes, as the chrome of their DR knob (css/themes/mccurdy-*.css use these).
  + radialGradient('ir-skirt-grey', ['#f1f5f9', '#b6bec8', '#6b7684'], 0.52)
  + radialGradient('ir-cap-grey', ['#ffffff', '#cbd5e1', '#8b95a3'], 0.52)
  // The caps of the MXL theme (css/themes/mxl.css uses these; user, 2026-12-10: low ice blue as the VU, mid a darker
  // blue, then orange, the high end purple).
  + radialGradient('ir-cap-ice', ['#e6f6ff', '#8fd3ff', '#3f8fc4'], 0.52)
  + radialGradient('ir-cap-purple', ['#d6a6ff', '#8a3fd9', '#4a1785'], 0.52)
  + (Object.keys(CAPS) as Cap[]).map((capName) => radialGradient(`ir-cap-${capName}`, CAPS[capName], 0.52)).join('')
  // The barrel, cap rim and flutes of the two-flute knob (wbs-2flute-knob of the user, 2026-12-09).
  + `<linearGradient id="ir-fl-barrel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b3d40"/><stop offset="0.5" stop-color="#1e1f21"/><stop offset="1" stop-color="#0e0f10"/></linearGradient>`
  + `<linearGradient id="ir-fl-rim" x1="0.2" y1="0.15" x2="0.85" y2="0.85"><stop offset="0" stop-color="#4e5155"/><stop offset="0.5" stop-color="#27292c"/><stop offset="1" stop-color="#121315"/></linearGradient>`
  + `<linearGradient id="ir-fl-left" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#474a4e"/><stop offset="1" stop-color="#282a2d"/></linearGradient>`
  + `<linearGradient id="ir-fl-right" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35373a"/><stop offset="1" stop-color="#18191b"/></linearGradient>`
  + VU_DEFINITIONS
  + UK_DEFINITIONS
  + `</defs></svg>`;

/** The radius the McCurdy knobs are drawn at (controls/mccurdy-filter-knobs.ts). */
const MCCURDY_KNOB_RADIUS = 50;
/**
 * Gives the McCurdy knob group of one panel knob of outer radius `radius`: both styles (`data-mc-style` picks one:
 * knurled for a black cap, else fluted), turning with `rotation` (class ir-rot), the knurled cap's light unturned on
 * top; `cap` the fluted cap's default colour. Its drawings are definitions that load on first use (mcCurdyKnobsWanted).
 * Why: build plan 3: every knob can wear the McCurdy knob; CSS (Cascading Style Sheets) chooses whether and which shows.
 */
function mcCurdyKnob(cap: string, radius: number, rotation: string, style: 'knurled' | 'fluted' = cap === 'black' ? 'knurled' : 'fluted'): string {
  const scale = `transform="scale(${(radius / MCCURDY_KNOB_RADIUS).toFixed(4)})"`;
  return `<g class="ir-mc" data-mc-style="${style}" style="--mc-cap: url(#ir-cap-${cap})">`
    + `<circle class="ir-mc-shadow" cx="${(radius * 0.06).toFixed(2)}" cy="${(radius * 0.12).toFixed(2)}" r="${radius.toFixed(2)}"/>`
    + `<g class="ir-rot" ${rotation}><use href="#ir-mc-knurled" class="ir-mc-knurled" ${scale}/><use href="#ir-mc-fluted" class="ir-mc-fluted" ${scale}/></g>`
    + `<use href="#ir-mc-knurled-light" class="ir-mc-knurled" ${scale}/></g>`;
}
/** The McCurdy filters' rack ids (M462N, M462D, M462S, M462T and their copies). */
const MCCURDY_FACE = /^M462[NDST](\.|$)/;
/**
 * Loads the McCurdy knobs' definitions the first time a McCurdy look or a McCurdy filter face draws a panel. Why: the
 * launch script's size gate (docs/perf-baseline.json); the other looks never fetch them.
 */
function mcCurdyKnobsWanted(faceId: string): void {
  if (document.getElementById('ir-mc-knurled')) return;
  if (!MCCURDY_FACE.test(faceId) && !/\btheme-mccurdy/.test(document.body.className)) return;
  void import('../views/xtm/controls/mccurdy-filter-knobs').then((knobs) => knobs.installMcCurdyKnobDefinitions());
}

/** Gives the HTML (HyperText Markup Language) of one group control (knob, steps, key or choice) with its value. Why: the faces without a panel and the deep view draw their controls with it. */
export function controlHtml(face: InsertFace, control: Control, settings: Record<string, Setting>): string {
  const setting = settings[control.key];
  const data = `data-ir-mod="${face.id}" data-ir-key="${control.key}"`;
  switch (control.kind) {
    case 'knob': {
      const knobValue = typeof setting === 'number' ? setting : control.minimum;
      return `<div class="ir-knob" ${data} data-ir-kind="knob" tabindex="0" role="slider" aria-label="${escapeMarkup(control.label)}" aria-valuemin="${control.minimum}" aria-valuemax="${control.maximum}" aria-valuenow="${knobValue}" title="${escapeMarkup(control.label)}">${knobSvg(travelOf(control, knobValue), control)}<span class="ir-legend">${escapeMarkup(control.label)}</span><span class="ir-val">${escapeMarkup(formatOf(control)(knobValue))}</span></div>`;
    }
    case 'steps': {
      const stepIndex = typeof setting === 'number' ? setting : 0;
      return `<div class="ir-knob" ${data} data-ir-kind="steps" tabindex="0" role="slider" aria-label="${escapeMarkup(control.label)}" aria-valuemin="0" aria-valuemax="${control.legends.length - 1}" aria-valuenow="${stepIndex}" title="${escapeMarkup(control.label)}">${knobSvg(stepIndex / (control.legends.length - 1), control, control.legends.length)}<span class="ir-legend">${escapeMarkup(control.label)}</span><span class="ir-val">${escapeMarkup(control.legends[stepIndex] ?? '')}</span></div>`;
    }
    case 'key':
      return `<button type="button" class="wbs-key${setting ? ' active' : ''}" ${data} data-ir-kind="key" aria-pressed="${!!setting}"${control.title ? ` title="${escapeMarkup(control.title)}"` : ''}>${escapeMarkup(control.label)}</button>`;
    case 'choice':
      return control.choices.map(([choiceValue, choiceLabel]) => `<button type="button" class="wbs-key${setting === choiceValue ? ' active' : ''}" ${data} data-ir-kind="choice" data-ir-val="${escapeMarkup(choiceValue)}" aria-pressed="${setting === choiceValue}">${escapeMarkup(choiceLabel)}</button>`).join('');
  }
}

/** Gives one step of a stepped knob as a fraction of its travel (a switch moves one position for each notch). Why: the wheel and the arrow keys move by one step. */
export const oneStep = (control: Control | undefined) => (control?.kind === 'knob' && control.step && !control.log ? control.step / (control.maximum - control.minimum) : 0);

/** The travel of a panel knob, in degrees (the M466 / M467 drawings). */
const PANEL_TRAVEL = 300;
/** Gives the angle of a panel knob at position `travel`: 300° of travel, or its own `arc`. Why: the drawing and the turn of a panel knob use it. */
export const panelAngle = (travel: number, knob?: Pick<PanelKnob, 'arc'>) => {
  const [arcStart, arcEnd] = knob?.arc ?? [-PANEL_TRAVEL / 2, PANEL_TRAVEL / 2];
  return arcStart + (arcEnd - arcStart) * Math.max(0, Math.min(1, travel));
};
/** Changes a leading hyphen into a true minus sign (the style guide). */
const minus = (text: string) => text.replace(/^-/, '−');
/** Gives the space of a knob on the panel (with its legends), in millimetres from its centre. */
const knobReach = (knob: PanelKnob) => knob.trimmer ? knob.diameter / 2 + 0.8 : Math.max(knob.diameter / 2 + 5.2, (knob.scaleRadius ?? 0) + 2.6);

/**
 * Gives the path of the ribbed edge of an Elma skirt: `ribCount` small round ribs around a circle of radius `radius`, with grooves
 * `depth` deep between them. The centre is 0 0.
 *
 * Why: the user asked for the ribbed Elma knob (user, 2026-12-08: "should be the ribbed elma", "like this but
 * smaller"). elmaKnobSvg and the panel knobs use it.
 */
/**
 * Gives the two wings of the Elma wing knob on the pointer's axis, for a barrel of radius `radius` (the Elma classic collet
 * wing knob: a square tab each side, the white line running out onto the reading wing). The centre is 0 0; they turn
 * with the knob (put them in its turning group).
 *
 * Why: every gain turns on this knob (user, 2026-12-14: "anytime a gain is used in the WBS .... it shall be an elma
 * with a double wing", "they have this very clear wing", "to turn something up and down MUSUT be that style").
 */
export function elmaWings(radius: number): string {
  const wingWidth = radius * 0.5, outerReach = radius * 1.34;
  const tab = (direction: 1 | -1) => `<rect class="ir-elma-wing" x="${(-wingWidth / 2).toFixed(2)}" y="${(direction < 0 ? -outerReach : radius * 0.6).toFixed(2)}" width="${wingWidth.toFixed(2)}" height="${(outerReach - radius * 0.6).toFixed(2)}" rx="${(wingWidth * 0.18).toFixed(2)}" fill="url(#ir-skirt)" stroke="#8a8f96" stroke-width="${(radius * 0.05).toFixed(2)}"/>`;
  return `${tab(-1)}${tab(1)}<line class="ir-elma-wing-line" x1="0" y1="${(-outerReach + radius * 0.06).toFixed(2)}" x2="0" y2="${(-radius * 0.86).toFixed(2)}" stroke="#f4f4ef" stroke-width="${(radius * 0.09).toFixed(2)}" stroke-linecap="round"/>`;
}
/** Tells if panel knob `knob` turns a gain (a level up and down): decibels, or a gain / level / volume key. */
// gains and pans turn on the Elma double wing (user, 2026-12-14: "the wingged knob shall also be used on anything PAN related")
const isGain = (knob: PanelKnob) => !!knob.elma || knob.unit === 'dB' || /gain|level|vol|pan|bal/i.test(knob.key);

/** The barrel Elma on every plain, ribbed and fluted knob (false: each knob as its face asks). */
const BARREL_ALL = true;
/** The faces that keep their own knobs (user, 2026-12-14: "excep the M402 406", "and 401"): M401…, M402…, M406…. */
const OWN_KNOBS = /^M40[1246]/;
/** The face panelHtml draws now keeps its own knobs. Why: panelKnobSvg does not know its face. */
let ownKnobs = false;

export function ribbedEdge(radius: number, ribCount = 24, depth = 0.06): string {
  const pointAt = (ringRadius: number, angle: number) => `${(ringRadius * Math.sin(angle)).toFixed(3)} ${(-ringRadius * Math.cos(angle)).toFixed(3)}`;
  let path = '';
  for (let ribIndex = 0; ribIndex < ribCount; ribIndex++) {
    const ribStart = (ribIndex / ribCount) * 2 * Math.PI, ribEnd = ((ribIndex + 0.6) / ribCount) * 2 * Math.PI, grooveEnd = ((ribIndex + 1) / ribCount) * 2 * Math.PI;
    path += `${ribIndex ? 'L' : 'M'}${pointAt(radius, ribStart)} A${radius} ${radius} 0 0 1 ${pointAt(radius, ribEnd)} Q${pointAt(radius * (1 - 2 * depth), (ribEnd + grooveEnd) / 2)} ${pointAt(radius, grooveEnd)} `;
  }
  return `${path}Z`;
}
/**
 * Gives the small black ribbed Elma knob for strips (pans, auxes, SENS). The viewBox centre is 0 0. Its `.ir-turn` parts
 * turn by --rot on the host (web-router.css .wr-pan). The McCurdy themes paint it as their grey knob (.ir-knob rules).
 *
 * Why: the strips of other faces (WebRouter and others) show the same knob as the insert racks.
 */
export function elmaKnobSvg(cap: Cap = 'black', wings = false): string {
  if (BARREL_ALL) {
    // the barrel Elma at radius 10.4 (drawn at 50: ribs to 50, barrel 47, cap 39)
    const scaled = (units: number) => ((units * 10.4) / 50).toFixed(2);
    const ribs = Array.from({ length: 7 }, (_, ribIndex) => `<rect x="${scaled(-5)}" y="${scaled(-50)}" width="${scaled(10)}" height="${scaled(100)}" rx="${scaled(4)}" transform="rotate(${(ribIndex * 25.7).toFixed(1)})"/>`).join('');
    return `<svg viewBox="${wings ? '-13.2 -13.2 26.4 26.4' : '-12 -12 24 24'}" aria-hidden="true"><circle class="ir-shadow" cx="0.4" cy="0.9" r="10.6"/>`
      + `<g class="ir-turn">${wings ? elmaWings(+scaled(47)) : ''}<g class="ir-barrel" fill="url(#ir-skirt)" stroke="#0b0c0d" stroke-width="${scaled(0.8)}"><circle r="${scaled(47)}"/>${ribs}</g></g>`
      + `<circle class="ir-inner" r="${scaled(41.5)}"/><circle class="ir-cap" r="${scaled(39)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${scaled(38)}"/>`
      + `<g class="ir-turn ir-ptr ir-ptr-${cap}"><line x1="0" y1="-1.6" x2="0" y2="-7.6"/></g><g class="ir-turn ir-ptr ir-screw-slot ir-ptr-${cap}">${slotMarks(+scaled(39), 2.5)}</g>${ukKnob(cap, wings ? 'gain' : false, 10.8, '', ' ir-turn', true)}</svg>`;
  }
  return `<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle class="ir-shadow" cx="0.4" cy="0.9" r="10.6"/>`
    + `<g class="ir-turn"><path class="ir-skirt" d="${ribbedEdge(10.4)}" fill="url(#ir-skirt)"/></g>`
    + `<circle class="ir-inner" r="8.3"/><circle class="ir-cap" r="7" fill="url(#ir-cap-${cap})"/>`
    + `<g class="ir-turn ir-ptr ir-ptr-${cap}"><line x1="0" y1="-1.6" x2="0" y2="-7"/></g><g class="ir-turn ir-ptr ir-screw-slot ir-ptr-${cap}">${slotMarks(7, 2.5)}</g>${ukKnob(cap, false, 10.8, '', ' ir-turn', true)}</svg>`;
}
/**
 * Gives the SVG of a knob on a panel, in millimetres, from the 400-series style guide (user, 2026-12-07; the winged and
 * non-winged concentric knobs of the M402B). Moulded black Bakelite, lit from the top left, no flutes.
 * - Non-winged: a base with a flange, a stepped bevel (0.8), the raised cap (0.68) and a white index line from the
 *   centre to the edge of the cap.
 * - Winged (`wing`): the skirt with a tapered tab on each side, the white pointer on the reading tab, a moulded rib on
 *   the other tab, and its recessed collar (0.7) for the small knob on it (`onRing`: only the cap of that knob).
 * - `flute` and `barrel`: see PanelKnob.
 * Line ticks and the legends are around it, in the silkscreen ink of the panel.
 *
 * Why: panelHtml draws each panel knob with it.
 */
/**
 * Gives the transform of the moving part of panel knob `knob` at place `travel` (0 … 1): a knob turns on its arc, a fader's cap
 * slides along its travel. Why: insert-rack.ts moves it while it is dragged; one rule for both.
 */
export const knobTransform = (travel: number, knob: PanelKnob) => (knob.fader ? `translate(0 ${((0.5 - travel) * knob.fader).toFixed(2)})`
  : knob.trimmer ? `rotate(${trimmerAngle(travel, knob.trimmer.turns).toFixed(1)})` : `rotate(${panelAngle(travel, knob).toFixed(1)})`);

/** Gives the angle of the screw slot of a trimmer at position `travel`: upright at the centre, `turns` turns from end to end. */
export const trimmerAngle = (travel: number, turns: number) => (Math.max(0, Math.min(1, travel)) - 0.5) * turns * 360;

/** Draws a trimmer: the bush, the brass screw head and its slot (class ir-rot, turned by knobTransform). */
function trimmerSvg(knob: PanelKnob, travel: number): string {
  const radius = knob.diameter / 2, reach = knobReach(knob);
  const scaled = (factor: number) => (radius * factor).toFixed(2);
  return `<svg viewBox="${-reach} ${-reach} ${2 * reach} ${2 * reach}" aria-hidden="true"><circle class="ir-trim-bush" r="${scaled(1)}"/><circle class="ir-trim-head" r="${scaled(0.74)}"/>`
    + `<g class="ir-rot" transform="${knobTransform(travel, knob)}"><rect class="ir-trim-slot" x="${scaled(-0.13)}" y="${scaled(-0.74)}" width="${scaled(0.26)}" height="${scaled(1.48)}"/></g></svg>`;
}

/** Gives the margin each side of a fader's cap, in millimetres: room for its scale, or a hair. Why: a row of 31 faders is tight. */
export const faderSide = (knob: PanelKnob) => (knob.scale.length ? 6 : 0.3);

/** Draws a fader: its slot, the scale's ticks and legends on the left, the cap (class ir-rot, moved by knobTransform). */
function faderSvg(knob: PanelKnob, travel: number): string {
  // the margin each side: room for the scale on the left (kept on the right too, so the slot is at the centre)
  const travelLength = knob.fader!, capWidth = knob.diameter, capHeight = capWidth * 0.62, half = travelLength / 2 + capHeight / 2 + 0.6, side = faderSide(knob);
  const positionOf = (value: number) => ((0.5 - travelOf(knob, value)) * travelLength).toFixed(2);
  const tickCount = knob.ticks ?? 11;
  const ticks = tickCount > 1 ? `<path d="${Array.from({ length: tickCount }, (_, tickIndex) => { const tickPosition = ((0.5 - tickIndex / (tickCount - 1)) * travelLength).toFixed(2); return `M${(-capWidth / 2 - 1.4).toFixed(2)} ${tickPosition}h0.9`; }).join('')}"/>` : '';
  const legends = knob.scale.map(([value, legend]) => `<text x="${(-capWidth / 2 - 2.6).toFixed(2)}" y="${positionOf(value)}" text-anchor="end">${escapeMarkup(minus(legend))}</text>`).join('');
  const cap = knob.cap ?? 'black';
  return `<svg viewBox="${(-capWidth / 2 - side).toFixed(2)} ${(-half).toFixed(2)} ${(capWidth + 2 * side).toFixed(2)} ${(2 * half).toFixed(2)}" aria-hidden="true">`
    + `<g class="ir-ticks">${ticks}</g><g class="ir-scale ir-scale-small">${legends}</g>`
    + `<rect class="ir-fader-slot" x="-0.45" y="${(-travelLength / 2).toFixed(2)}" width="0.9" height="${travelLength.toFixed(2)}" rx="0.45"/>`
    + `<g class="ir-rot" transform="${knobTransform(travel, knob)}"><rect class="ir-fader-cap" x="${(-capWidth / 2).toFixed(2)}" y="${(-capHeight / 2).toFixed(2)}" width="${capWidth.toFixed(2)}" height="${capHeight.toFixed(2)}" rx="0.5" fill="url(#ir-cap-${cap})"/>`
    + `<line class="ir-fader-line" x1="${(-capWidth / 2 + 0.4).toFixed(2)}" y1="0" x2="${(capWidth / 2 - 0.4).toFixed(2)}" y2="0"/></g></svg>`;
}

function panelKnobSvg(knob: PanelKnob, travel: number): string {
  if (knob.fader) return faderSvg(knob, travel);
  if (knob.trimmer) return trimmerSvg(knob, travel);
  const radius = knob.diameter / 2, reach = knobReach(knob), legendRadius = knob.scaleRadius ?? radius + 3.5;
  const at = (angle: number, ringRadius: number) => { const radians = (angle * Math.PI) / 180; return [ringRadius * Math.sin(radians), -ringRadius * Math.cos(radians)].map((coordinate) => coordinate.toFixed(2)); };
  const tickCount = knob.ticks ?? 11;
  const tickInner = knob.scaleRadius ? legendRadius - 2.4 : radius + 0.6, tickOuter = knob.scaleRadius ? legendRadius - 1.2 : radius + 1.7;
  // One path for the ticks (#65), not one <line> for each tick.
  const ticks = tickCount > 1 ? `<path d="${Array.from({ length: tickCount }, (_, tickIndex) => { const angle = panelAngle(tickIndex / (tickCount - 1), knob), [innerHorizontal, innerVertical] = at(angle, tickInner), [outerHorizontal, outerVertical] = at(angle, tickOuter); return `M${innerHorizontal} ${innerVertical}L${outerHorizontal} ${outerVertical}`; }).join('')}"/>` : '';
  const legends = knob.scale.map(([value, legend]) => { const [horizontal, vertical] = at(panelAngle(travelOf(knob, value), knob), legendRadius); return `<text x="${horizontal}" y="${vertical}">${escapeMarkup(minus(legend))}</text>`; }).join('');
  const rotation = `transform="rotate(${panelAngle(travel, knob).toFixed(1)})"`;
  const cap = knob.cap ?? 'black';
  const scaled = (fraction: number) => (fraction * radius).toFixed(2);
  const pointer = (length: number) => `<g class="ir-rot ir-ptr ir-ptr-${cap}" ${rotation}><line x1="0" y1="0" x2="0" y2="${scaled(-length)}"/></g>`;
  let body: string;
  // One knob across all the Ward-Beck faces: the barrel Elma (user, 2026-12-14: "this style of knob across all the
  // Ward-Beck", on the M464V's `FREQ`; "these have the wrong ribs. elma"). The fluted and plain ribbed knobs became it;
  // the winged switch knobs and the small knobs on a ring stay what they are.
  const all = BARREL_ALL && !ownKnobs;
  // a face that draws its own knob (a homage face): its body only, no British overlay
  if (knob.body) return `<svg viewBox="${-reach} ${-reach} ${2 * reach} ${2 * reach}" aria-hidden="true"><g class="ir-ticks">${ticks}</g><g class="ir-scale${knob.small ? ' ir-scale-small' : ''}">${legends}</g>${knob.body(radius, rotation)}</svg>`;
  if (knob.flute && !all) {
    // The knob from the user is drawn at radius 41. Scale it to this radius.
    const scaled = (units: number) => ((units * radius) / 41).toFixed(2);
    const ribs = `<path fill="none" d="${Array.from({ length: 24 }, (_, ribIndex) => { const angle = (ribIndex * Math.PI) / 12, sine = Math.sin(angle), negativeCosine = -Math.cos(angle); return `M${scaled(40.5 * sine)} ${scaled(40.5 * negativeCosine)}L${scaled(33 * sine)} ${scaled(33 * negativeCosine)}`; }).join('')}"/>`;
    body = `<ellipse class="ir-fl-shadow" cx="${scaled(4)}" cy="${scaled(7)}" rx="${scaled(42)}" ry="${scaled(41)}"/>`
      + `<g class="ir-rot" ${rotation}><circle r="${scaled(41)}" fill="url(#ir-fl-barrel)" stroke="#111213" stroke-width="${scaled(1.2)}"/>`
      + `<g class="ir-fl-ribs" stroke="#404347" stroke-width="${scaled(2.4)}" stroke-linecap="round">${ribs}</g>`
      + `<circle r="${scaled(33.5)}" fill="url(#ir-fl-rim)" stroke="#55585c" stroke-width="${scaled(0.9)}"/>`
      + `<path d="M0 ${scaled(-32.5)} A${scaled(32.5)} ${scaled(32.5)} 0 0 0 0 ${scaled(32.5)} Z" fill="url(#ir-fl-left)"/><path d="M0 ${scaled(-32.5)} A${scaled(32.5)} ${scaled(32.5)} 0 0 1 0 ${scaled(32.5)} Z" fill="url(#ir-fl-right)"/>`
      + `<line x1="0" y1="${scaled(-32.5)}" x2="0" y2="${scaled(32.5)}" stroke="#5b5e63" stroke-width="${scaled(1.2)}"/>`
      + `<circle class="ir-fl-dot" cy="${scaled(-16.5)}" r="${scaled(5.8)}" fill="#f2f3ef" stroke="#18191b" stroke-width="${scaled(0.6)}"/></g>`;
  } else if (knob.barrel || (all && !knob.onRing && !knob.wing)) {
    // The DR knob is drawn at radius 50 (ribs 10 wide to 50, barrel 47, cap 41). Scale it to this radius.
    const scaled = (units: number) => ((units * radius) / 50).toFixed(2);
    const ribs = Array.from({ length: 7 }, (_, ribIndex) => `<rect x="${scaled(-5)}" y="${scaled(-50)}" width="${scaled(10)}" height="${scaled(100)}" rx="${scaled(4)}" transform="rotate(${(ribIndex * 25.7).toFixed(1)})"/>`).join('');
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(radius + 0.3).toFixed(2)}"/>`
      + `<g class="ir-rot" ${rotation}>${all && isGain(knob) ? elmaWings(+scaled(47)) : ''}<g class="ir-barrel" fill="url(#ir-skirt)" stroke="#0b0c0d" stroke-width="${scaled(0.8)}"><circle r="${scaled(47)}"/>${ribs}</g></g>`
      + `<circle class="ir-inner" r="${scaled(41.5)}"/><circle class="ir-cap" r="${scaled(39)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${scaled(38)}"/>${pointer(0.78)}`;
  } else if (knob.onRing) {
    body = `<circle class="ir-cap ir-grip" r="${scaled(1)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${scaled(0.96)}"/>${pointer(0.9)}`;
  } else if (knob.wing) {
    // The tabs (the 200-unit knob of the guide: skirt 68, tab ±8 at 84 to ±5 at 56). The white pointer is on the reading tab.
    const tab = (direction: 1 | -1) => `<polygon class="ir-wing" points="${scaled(-0.118)},${scaled(-1.235 * direction)} ${scaled(0.118)},${scaled(-1.235 * direction)} ${scaled(0.074)},${scaled(-0.824 * direction)} ${scaled(-0.074)},${scaled(-0.824 * direction)}" fill="url(#ir-wing)"/>`;
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(radius + 0.3).toFixed(2)}"/>`
      + `<g class="ir-rot" ${rotation}>${tab(1)}${tab(-1)}<line class="ir-wing-ptr" x1="0" y1="${scaled(-1.206)}" x2="0" y2="${scaled(-0.868)}"/><line class="ir-wing-rib" x1="0" y1="${scaled(0.868)}" x2="0" y2="${scaled(1.206)}"/></g>`
      + `<circle class="ir-skirt" r="${scaled(1)}" fill="url(#ir-skirt)"/><circle class="ir-hilite" r="${scaled(0.972)}"/>`
      + `<circle class="ir-inner" r="${scaled(0.705)}"/>`;
  } else {
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(radius + 0.3).toFixed(2)}"/><g class="ir-rot" ${rotation}><path class="ir-skirt" d="${ribbedEdge(radius, Math.max(18, Math.round(radius * 5)))}" fill="url(#ir-skirt)"/></g>`
      + `<circle class="ir-inner" r="${scaled(0.8)}"/><circle class="ir-cap" r="${scaled(0.68)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${scaled(0.66)}"/>${pointer(0.66)}`;
  }
  // British-Ward-Beck: the same rule, a gain or a pan on the winged pointer knob (user, 2026-12-14: "same rules for
  // winged knobs apply for the bwb mode")
  const uk = ukKnob(cap, all && isGain(knob) ? 'gain' : !!knob.wing, knob.onRing ? radius * 1.25 : radius, rotation, ' ir-rot');
  // McCurdy: the knurled silver knob for a black cap, the fluted grey one with its coloured cap otherwise (build plan 3;
  // shown by the McCurdy looks and on the McCurdy filters' faces, hidden elsewhere)
  const mcCurdy = mcCurdyKnob(cap, knob.onRing ? radius * 1.25 : radius, rotation, knob.mcCurdyStyle);
  return `<svg viewBox="${-reach} ${-reach} ${2 * reach} ${2 * reach}" aria-hidden="true"><g class="ir-ticks">${ticks}</g><g class="ir-scale${knob.small ? ' ir-scale-small' : ''}">${legends}</g>${body}${uk}${mcCurdy}</svg>`;
}

/** The state of each vane: its position and speed (the spring and damping of the movement). */
const vanes = new WeakMap<Element, { position: number; speed: number; time: number }>();
/**
 * Moves the vane of a vertical VU by one frame. Returns true while the vane moves.
 *
 * Why: the lamp loop of the rack and the fader strips call it each frame. At rest, it writes nothing to the DOM (Document Object Model).
 */
export function moveVane(needle: Element, decibels: number): boolean {
  const now = performance.now(), state = vanes.get(needle) ?? { position: vanePosition(-20), speed: 0, time: now };
  const elapsedSeconds = Math.min(0.05, (now - state.time) / 1000);
  state.speed = (state.speed + (vanePosition(decibels) - state.position) * 175 * elapsedSeconds) * Math.exp(-22.5 * elapsedSeconds);
  state.position += state.speed * elapsedSeconds;
  state.time = now;
  vanes.set(needle, state);
  const transform = `translate(0 ${state.position.toFixed(2)}) rotate(${(((state.position - 178) / 197) * 3.2).toFixed(2)} 26 0)`;
  if (needle.getAttribute('transform') !== transform) needle.setAttribute('transform', transform);
  return Math.abs(vanePosition(decibels) - state.position) > 0.01 || Math.abs(state.speed) > 0.01;
}

/**
 * Moves the pointer of a reverberation time scale toward `seconds` by one frame, as the damper's motor: a steady 3 seconds from
 * minimum to maximum. Returns true while it moves. Why: the M465P's LONG / SHORT turn the motor, not a level.
 */
export function moveReverberationTime(needle: Element, seconds: number): boolean {
  const now = performance.now(), to = reverberationPosition(seconds), state = vanes.get(needle) ?? { position: to, speed: 0, time: now };
  const step = ((375 - 74) / 3) * Math.min(0.05, (now - state.time) / 1000);
  state.position += Math.max(-step, Math.min(step, to - state.position));
  state.time = now;
  vanes.set(needle, state);
  const transform = `translate(0 ${state.position.toFixed(2)})`;
  if (needle.getAttribute('transform') !== transform) needle.setAttribute('transform', transform);
  return Math.abs(to - state.position) > 0.01;
}

/** 2 points in millimetres of the panel. The text of each module face is 2 points larger than drawn (user, 2026-12-06: "the text should be bumped up 2pt across all module faces"). */
export const FACE_BUMP = (2 * 25.4) / 72;

/**
 * Gives the HTML of the panel of a module, with each part where its repository puts it.
 *
 * Why: the faces with a panel (the 400-series and others) show the real front panel of the module.
 * `extra`: markup that the rack itself puts on the panel (the A / B key of an equaliser, insert-pair.ts).
 */
export function panelHtml(face: Pick<InsertFace, 'id'>, panel: Panel, settings: Record<string, Setting>, html?: Record<string, string>, extra = ''): string {
  ownKnobs = OWN_KNOBS.test(face.id);
  mcCurdyKnobsWanted(face.id);
  const span = panel.top - panel.bottom;
  const placeAt = ([horizontal, vertical]: At) => `left:${((horizontal / panel.width) * 100).toFixed(2)}%;top:${(((panel.top - vertical) / span) * 100).toFixed(2)}%`;
  const millimetres = (size: number) => `calc(var(--u) * ${size})`;
  const data = (key: string) => `data-ir-mod="${face.id}" data-ir-key="${key}"`;
  // A wire goes straight across or down the panel, from the centre of one part to the centre of the other.
  const wire = (panelWire: PanelWire) => {
    const [leftEdge, rightEdge] = [panelWire.from[0], panelWire.to[0]].sort((first, second) => first - second), [topEdge, bottomEdge] = [panelWire.from[1], panelWire.to[1]].sort((first, second) => second - first);
    const across = rightEdge - leftEdge > topEdge - bottomEdge;
    return `<i class="ir-wire" style="${placeAt([across ? leftEdge : (leftEdge + rightEdge) / 2, across ? (topEdge + bottomEdge) / 2 : topEdge])};${across ? `width:${(((rightEdge - leftEdge) / panel.width) * 100).toFixed(2)}%` : `height:${(((topEdge - bottomEdge) / span) * 100).toFixed(2)}%`}"></i>`;
  };
  const parts = [...panel.items].sort((first, second) => +(second.kind === 'wire') - +(first.kind === 'wire')).map((item) => {
    switch (item.kind) {
      case 'knob': {
        const knobValue = item.values ? Math.max(0, item.values.indexOf(String(settings[item.key]))) : typeof settings[item.key] === 'number' ? (settings[item.key] as number) : item.minimum;
        const size = millimetres(2 * knobReach(item));
        // a fader: as wide as its cap and scale, as tall as its travel and cap
        const sizeStyle = item.fader ? `width:${millimetres(item.diameter + 2 * faderSide(item))};height:${millimetres(item.fader + item.diameter * 0.62 + 1.2)}` : `width:${size};height:${size}`;
        return `<div class="ir-p ir-knob ir-pknob${item.trimmer ? ' ir-trimmer' : ''}${item.onRing ? ' ir-on-ring' : ''}${item.fader ? ' ir-pfader' : ''}" ${data(item.key)} data-ir-kind="knob" tabindex="0" role="slider" aria-label="${escapeMarkup(item.label)}" aria-valuemin="${item.minimum}" aria-valuemax="${item.maximum}" aria-valuenow="${knobValue}" title="${escapeMarkup(`${item.label} ${formatOf(item)(knobValue)}`)}" style="${placeAt(item.at)};${sizeStyle}">${panelKnobSvg(item, travelOf(item, knobValue))}</div>`;
      }
      case 'push': {
        // 'partly': the key speaks for several things and only some are on (partly-lit.ts, XTM (Ward-Beck XTM console) #409)
        const on: Lit = item.value === undefined ? (settings[item.key] === 'partly' ? 'partly' : !!settings[item.key]) : settings[item.key] === item.value;
        const lit = (word: 'active' | 'lit') => { const name = litClass(on, word); return name ? ` ${name}` : ''; };
        const kind = item.value === undefined ? 'data-ir-kind="key"' : `data-ir-kind="radio" data-ir-val="${item.value}"`;
        const lamp = item.lamp !== undefined ? ` data-ir-lamp="${escapeMarkup(item.lamp)}" data-ir-when=""` : '';
        if (item.wink) return `<button type="button" class="ir-p mf-wink mf-wink-${item.colour}${lit('lit')}" ${data(item.key)} ${kind} aria-pressed="${pressedOf(on)}" aria-label="${escapeMarkup(item.label)}" title="${escapeMarkup(item.label)}" style="${placeAt(item.at)};width:${millimetres(item.width ?? item.diameter)};height:${millimetres(item.diameter)}"><span class="mf-lens"></span></button>`;
        const legend = item.legend ? `<span class="ir-push-legend" style="font-size:${millimetres(item.diameter * 0.24)}">${item.legend.map(escapeMarkup).join('<br>')}</span>` : '';
        return `<button type="button" class="ir-p ir-push ir-push-${item.colour}${item.square ? ' ir-push-sq' : ''}${item.width ? ' ir-push-wide' : ''}${lit('active')}" ${data(item.key)} ${kind}${lamp} aria-pressed="${pressedOf(on)}" aria-label="${escapeMarkup(item.label)}" title="${escapeMarkup(item.label)}" style="${placeAt(item.at)};width:${millimetres(item.width ?? item.diameter)};height:${millimetres(item.diameter)}">${legend}</button>`;
      }
      case 'led':
        return `<span class="ir-p ir-led ir-led-${item.colour}${item.square ? ' ir-led-sq' : ''}" data-ir-lamp="${escapeMarkup(item.meter ?? '')}" data-ir-when="${escapeMarkup((item.when ?? []).join(','))}" title="${escapeMarkup(item.label)}" style="${placeAt(item.at)};width:${millimetres(item.size ?? 4.6)};height:${millimetres(item.size ?? 4.6)}"></span>`;
      case 'text':
        return `<span class="ir-p ir-t${item.down ? ' ir-t-down' : ''}" style="${placeAt(item.at)};font-size:${millimetres((item.size ?? 2.5) + FACE_BUMP)}">${escapeMarkup(item.text)}</span>`;
      case 'wire':
        return wire(item);
      case 'html':
        return `<div class="ir-p ir-html" data-ir-slot="${escapeMarkup(item.key)}" style="${placeAt(item.at)};width:${millimetres(item.width)}">${html?.[item.key] ?? ''}</div>`;
      case 'vu':
        if (item.square) return `<div class="ir-p ir-vusq" data-ir-vu="${escapeMarkup(item.meter)}" style="${placeAt(item.at)};width:calc(100cqw * ${(item.width / panel.width).toFixed(5)});height:calc(100cqw * ${(item.width / panel.width).toFixed(5)})">${squareVuSvg()}</div>`;
        // The size comes from the width of the panel only (never its height): the same VU on each module (vuSize).
        return `<div class="ir-p ir-vu" data-ir-vu="${escapeMarkup(item.meter)}"${item.reverberationTime ? ` data-ir-rt="${escapeMarkup(item.reverberationTime)}"` : ''} style="${placeAt(item.at)};width:calc(100cqw * ${(item.width / panel.width).toFixed(5)});height:calc(100cqw * ${(item.height / panel.width).toFixed(5)})">${vuSvg(item)}</div>`;
      default:
        return '';
    }
  }).join('');
  return `<div class="ir-panel" style="--u:min(calc(100cqw / ${panel.width}), calc(100cqh / ${span}))">`
    + `${parts}${extra}</div>`;
}

/** Puts the gradients of the knobs and of the VUs into the document, one time. Why: the faces of other racks draw with them too. */
export function installKnobDefinitions(): void {
  if (!document.getElementById('ir-skirt')) document.body.insertAdjacentHTML('beforeend', KNOB_DEFINITIONS);
  if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFINITIONS);
  if (!document.getElementById('irvu-defs')) document.body.insertAdjacentHTML('beforeend', VU_DIAL_DEFINITIONS);
}
