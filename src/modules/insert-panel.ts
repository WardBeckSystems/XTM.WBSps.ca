/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drawing of the insert module faces: the knobs, the vertical VU, the controls and the front panels, with their
 * SVG defs.
 *
 * Why: the look of the faces follows the plugins (Ward-Beck-Plugin-Core panel) and the style guide. One drawing
 * serves all racks: FILTERS, COMPRESSOR, the console inserts, the TURRET and other faces draw with it.
 *
 * Why a separate file: insert-rack.ts drives the racks; this file only draws. insert-rack.ts re-exports the public
 * items, so the faces import them from insert-rack.ts as before. Used by: insert-rack.ts.
 */

import { squareVuSvg, SQVU_DEFS } from './square-vu';
import { WBS_LOGO_PATH } from '../views/xtm/lib/wbs-logo';
import { renderMcCurdyVuBadge } from '../../VU.WBSps.ca/web/skins/mccurdy/vu-badge';
import type { At, Cap, Ctl, InsertFace, KnobCtl, KnobLook, Panel, PanelKnob, PanelVu, PanelWire, Setting } from './insert-face';

/**
 * Gives the size [w, h] in mm of the vertical VU on a panel that is `moduleW` mm wide for one module.
 *
 * Why: the vertical VU has one size everywhere (user, 2026-12-06: "that vertical vu meter may never be any other size
 * than what it is on the modules M466M and M467 … never different scale"). It is 22 × 80 mm on their 55.49 mm panel,
 * and the same share of the module on other panels. Each PanelVu takes its w and h from here.
 */
export const vuSize = (moduleW: number): [number, number] => [(22 * moduleW) / 55.49, (80 * moduleW) / 55.49];

/** The roots that fitVus already watches. */
const vuRoots = new WeakSet<Element>();
/**
 * Sets each VU under `root` to the size of the VU on a module one unit wide (22/55.49 of its panel). It does this
 * again at each resize. Call it after the rack draws.
 *
 * Why: the panel of a wide module loses the padding of the module only one time. So its share for each module is
 * wider than on a module one unit wide, and the VU would be too big.
 */
export function fitVus(root: HTMLElement): void {
  // Read all sizes first, then write all VUs: one layout, not one for each VU (#66, a trace 2026-12-11). Skip a module
  // on a different tab or under its mask (rack-ratio.ts). The ResizeObserver below fits it when it shows.
  const fit = () => {
    const want = Array.from(root.querySelectorAll<HTMLElement>('.ir-vu')).map((vu) => {
      const mod = vu.closest<HTMLElement>('.wbs-mod'), panel = vu.closest<HTMLElement>('.ir-panel');
      if (!mod || !panel || mod.closest('.rack-mask, .rack-spill')) return null;
      const units = Math.max(1, +(mod.getAttribute('data-rack-units') || 0) || parseFloat(getComputedStyle(mod).getPropertyValue('--rack-units')) || 1);
      if (units === 1) return null; // A module one unit wide is the reference itself.
      const mw = mod.getBoundingClientRect().width, pw = panel.getBoundingClientRect().width;
      if (!mw || !pw) return null;
      // As a share of the width of the panel (cqw: the zoom has no effect).
      return { vu, f: (((mw / units - (mw - pw)) * 22) / 55.49) / pw };
    });
    for (const w of want) {
      if (!w) continue;
      const W = `calc(100cqw * ${w.f.toFixed(5)})`;
      if (w.vu.style.width === W) continue;
      w.vu.style.width = W;
      w.vu.style.height = `calc(100cqw * ${((w.f * 80) / 22).toFixed(5)})`;
    }
  };
  fit();
  if (!vuRoots.has(root)) {
    vuRoots.add(root);
    new ResizeObserver(fit).observe(root);
    root.closest('.routing-unit')?.addEventListener('rack-revealed', fit);
  }
}

/** Escapes text for HTML. Why: labels and values go into the markup. insert-rack.ts uses it too. */
export const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Gives a frequency as text: 1k, 12k, 250. */
const hz = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `${Math.round(v)}`);
/** Gives the formatter of a knob value: its own `fmt`, or one from its unit. Why: the value under the knob and its tooltip use it. */
export const fmtOf = (c: KnobCtl) => c.fmt ?? ((v: number) => (c.unit === 'Hz' ? hz(v) : `${+v.toFixed(Math.abs(v) < 10 ? 1 : 0)}${c.unit === 'dB' ? '' : c.unit === 's' ? 's' : c.unit ?? ''}`));

/** Gives the position 0 … 1 along the travel of the knob for value `v`. Why: the knobs, the drag and the deep view use it. */
export const toT = (c: KnobCtl, v: number) => {
  const t = c.log ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min);
  return c.reverse ? 1 - t : t;
};
/** Gives the value for position `t` (0 … 1) along the travel of the knob, rounded to its step. Why: the inverse of toT, for a drag. */
export const fromT = (c: KnobCtl, t: number) => {
  if (c.reverse) t = 1 - t;
  const v = c.log ? c.min * Math.pow(c.max / c.min, t) : c.min + t * (c.max - c.min);
  return c.step ? Math.round(v / c.step) * c.step : v;
};

/** The travel of a group knob, in degrees. */
const TRAVEL = 270;
/**
 * Gives the SVG of a group knob at position `t`, as the plugins draw it (Ward-Beck-Plugin-Core panel `Face::knob`,
 * Size::Small): 270° of travel, the ticks of the scale outside a black fluted skirt (the flutes turn with it), the
 * colour cap lit from the top left (gradients in `KNOB_DEFS`) and its pointer line.
 *
 * Why: the web faces look the same as the plugin faces.
 */
export function knobSvg(t: number, c: KnobLook, positions?: number): string {
  const deg = (n: number) => (-TRAVEL / 2 + TRAVEL * Math.max(0, Math.min(1, n))) * (Math.PI / 180);
  const xy = (a: number, r: number, k: string) => `x${k}="${(20 + r * Math.sin(a)).toFixed(2)}" y${k}="${(20 - r * Math.cos(a)).toFixed(2)}"`;
  // The ticks of the scale are one path, not one <line> for each tick (#65: approx. 100 elements for each module).
  const seg = (a: number, r0: number, r1: number) => `M${(20 + r0 * Math.sin(a)).toFixed(2)} ${(20 - r0 * Math.cos(a)).toFixed(2)}L${(20 + r1 * Math.sin(a)).toFixed(2)} ${(20 - r1 * Math.cos(a)).toFixed(2)}`;
  const n = positions ?? c.ticks ?? 11;
  const ticks = n > 1 ? `<path d="${Array.from({ length: n }, (_, i) => seg(deg(i / (n - 1)), 16.2, 19.6)).join('')}"/>` : '';
  const line = (a: number, r0: number, r1: number) => `<line ${xy(a, r0, '1')} ${xy(a, r1, '2')}/>`;
  const a = deg(t);
  const flutes = `<path d="${Array.from({ length: 8 }, (_, i) => seg(a + (i / 8) * 2 * Math.PI, 12.1, 15.4)).join('')}"/>`;
  const cap = c.cap ?? 'black';
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><g class="ir-ticks">${ticks}</g>`
    + `<circle class="ir-shadow" cx="20.7" cy="21.8" r="16.2"/>`
    + `<circle class="ir-skirt" cx="20" cy="20" r="15.4" fill="url(#ir-skirt)"/><g class="ir-flutes">${flutes}</g>`
    + `<circle class="ir-inner" cx="20" cy="20" r="12.1"/>`
    + `<circle class="ir-cap" cx="20" cy="20" r="10.6" fill="url(#ir-cap-${cap})"/>`
    + `<g class="ir-ptr ir-ptr-${cap}">${line(a, 2.5, 10.6)}</g>`
    + `${ukKnob(cap, positions !== undefined, 16, `transform="translate(20 20) rotate(${((a * 180) / Math.PI).toFixed(1)})"`)}</svg>`;
}

/**
 * The edgewise VU (the movement of the M466M / M467, user 2026-12-03: gemini-code-1796350867895.html): a cream scale
 * card behind a cylindrical lens in a metal bezel. The red vane moves up and down on it. The light is as on the VU
 * dials of the console: an amber lamp at each end of the card, and the light decreases toward the middle. The drawing
 * uses the 180 × 440 units of the movement. It is cropped to its bezel and stretched to the hole in the panel.
 *
 * VU_PTS: the marks of the scale, [VU, y].
 */
const VU_PTS: [number, number][] = [[-20, 375], [-10, 347], [-7, 325], [-5, 301], [-4, 279], [-3, 256], [-2, 231], [-1, 205], [0, 178], [1, 146], [2, 112], [3, 74]];
/** Gives the y of the vane for a VU value, between the marks. */
const vuY = (db: number) => {
  if (db <= -20) return 375;
  if (db >= 3) return 74;
  for (let i = 0; i < VU_PTS.length - 1; i++) {
    const [d1, y1] = VU_PTS[i], [d2, y2] = VU_PTS[i + 1];
    if (db <= d2) return y1 + ((db - d1) / (d2 - d1)) * (y2 - y1);
  }
  return 178;
};
/** The gradients and the clip of the vertical VU. */
const VU_DEFS = `<linearGradient id="ir-vu-metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4e4c47"/><stop offset="0.08" stop-color="#b8b3a6"/><stop offset="0.2" stop-color="#6e6b63"/><stop offset="0.8" stop-color="#6e6b63"/><stop offset="0.92" stop-color="#c9c4b6"/><stop offset="1" stop-color="#3a3834"/></linearGradient>`
  // The card below the lamps: the warm cream of the amber dial, darker at the sides.
  + `<linearGradient id="ir-vu-card" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d98a1c"/><stop offset="0.14" stop-color="#f7bd4a"/><stop offset="0.38" stop-color="#ffdc82"/><stop offset="0.72" stop-color="#ffd06a"/><stop offset="0.92" stop-color="#f0a232"/><stop offset="1" stop-color="#b86a10"/></linearGradient>`
  // A lamp at each end, as the dial lamps glow (xamber): white at the bulb, then amber, then no light at the middle.
  // The MXL face: the blue of the big MXL VU (mxl-square.ts), css/themes/mxl.css.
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
  const b = renderMcCurdyVuBadge(0, -34, 'currentColor');
  const com = 'class="mc-only mc-com-only"', ca = 'class="mc-only mc-ca-only mc-vu-brand-badge"';
  if (!b.includes(com) || !b.includes(ca)) return b;
  // The letters of the crest in the ink of the theme (McCurdy dark: pale, as `.mc-only text`), through --vu-mc-text.
  return b.replace(com, 'style="display: var(--vu-mc-com, none)"').replace(ca, 'class="mc-vu-brand-badge" style="display: var(--vu-mc-ca, none)"')
    .replace(/(<text [^>]*?)fill="currentColor">(C|CURDY)<\/text>/g, '$1style="fill: var(--vu-mc-text, currentColor)">$2</text>');
};
/** The scale and the logos of the vertical VU. */
const VU_SCALE = (() => {
  const t = (x: number, y: number, s: string, size: number, extra = '') => `<text x="${x}" y="${y}" text-anchor="end" font-size="${size}"${extra}>${s}</text>`;
  const l = (x1: number, y: number, w: number, x2 = 128) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke-width="${w}"/>`;
  return `<g class="ir-vu-ink" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700">`
    + `<g class="ir-vu-red" style="fill: var(--vu-red, #b8291c); stroke: var(--vu-red, #b8291c)">${l(94, 74, 2.2)}<line x1="128" y1="74" x2="128" y2="178" stroke-width="2.8"/>${t(89, 79, '+3', 14)}${l(104, 112, 2)}${t(98, 117, '+2', 14)}${l(108, 146, 2)}${t(102, 151, '+1', 14)}${l(112, 178, 2.2)}</g>`
    + `<g style="fill: var(--vu-ink, #262420); stroke: var(--vu-ink, #262420)"><line x1="128" y1="178" x2="128" y2="375" stroke-width="1.8"/>${l(104, 178, 2)}${t(98, 183, '0', 15)}${t(82, 182, 'VU', 10, ' letter-spacing="0.5"')}`
    + `${l(112, 205, 1.5)}${l(112, 231, 1.5)}${l(112, 256, 1.5)}${l(112, 279, 1.5)}${l(104, 301, 1.9)}${t(98, 305, '-5', 13)}${l(113, 325, 1.4)}${l(104, 347, 1.8)}${t(98, 351, '-10', 12)}${l(106, 375, 1.6)}${t(100, 379, '-20', 11)}</g>`
    // The Ward-Beck logo of the dial, the real one (user, 2026-12-04: "this is not the logo … i expect the actual crest
    // and text"): the WBS cartouche and letters of the meter of the M467, as the big VU dials draw it (lib/wbs-logo.ts).
    // Each theme has its own logo (user, 2026-12-06: "this should be the logo accordingly"): the McCurdy badge, the MXL
    // mark. The dial is one symbol, copied into each meter, so a theme makes its changes through custom properties
    // (css/components/insert-rack.css --vu-*). The ink of the logos is their currentColor.
    + `<g class="ir-vu-logo ir-vu-logo-wbs" transform="translate(66 36.4) scale(0.73)" style="display: var(--vu-logo-wbs, inline); color: var(--vu-logo-ink, #3b362e)"><path d="${WBS_LOGO_PATH}" fill="currentColor" fill-rule="evenodd"/></g>`
    + `<g class="ir-vu-logo ir-vu-logo-mc" transform="translate(93 44) scale(0.62)" style="display: var(--vu-logo-mc, none); color: var(--vu-logo-ink, #3b362e)">${mcBadge()}</g>`
    + `<g class="ir-vu-logo ir-vu-logo-mxl" style="display: var(--vu-logo-mxl, none); color: var(--vu-logo-ink, #3b362e)"><rect x="70" y="36" width="46" height="16" rx="1.5" fill="none" style="stroke: var(--vu-logo-box, #3b362e)" stroke-width="1.6"/><text x="93" y="48.6" text-anchor="middle" font-size="12" font-weight="900" letter-spacing="0.5" fill="currentColor" stroke="none">MXL</text></g></g>`;
})();

/**
 * Gives the face of the vertical VU alone (the movement that all modules share). installKnobDefs puts its gradients in
 * the page. moveVane moves its `.ir-vu-needle`.
 *
 * Why: it is the meter of the fader strips in the Ward-Beck.ca and McCurdy.ca themes (Faders.WBSps.ca strip-meter.ts).
 */
export const vuMeterSvg = (): string => vuSvg();
/**
 * The dial of the vertical VU, drawn one time (user, 2026-12-11: "render one, copy it paste it"; #65: 75 elements for
 * each meter, 126 meters on the page). All parts except the needle are two symbols in the defs: the housing, card and
 * scale behind the needle, and the glass in front. Each meter is a copy (<use>) of them around its own needle. The
 * holder of the symbols has the class .ir-vu, so the rules of the themes for the dial (`.theme-apk .ir-vu .ir-vu-glass`
 * …) apply to the one drawing and so to each copy.
 *
 * VU_VIEW: the viewBox of the dial.
 */
const VU_VIEW = 'viewBox="18 10 144 420" preserveAspectRatio="none"';
/** The two symbols of the dial (irVuBack, irVuFront). */
const VU_DIAL_DEFS_0 = `<svg id="irvu-defs" class="ir-vu" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">`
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
 * The reverberation time scale of the plate's remote (the user's photo, 2026-12-17): min at the foot, 1 … 4, Sek, 5, max
 * at the top, closer together as they climb. RT_PTS: seconds → y on the VU's card (the photo's places).
 */
const RT_PTS: [number, number][] = [[0.3, 375], [1, 298], [2, 236], [3, 201], [4, 176], [5, 104], [6, 74]];
export const rtY = (sec: number): number => {
  if (sec <= RT_PTS[0]![0]) return RT_PTS[0]![1];
  for (let i = 0; i < RT_PTS.length - 1; i++) {
    const [s1, y1] = RT_PTS[i]!, [s2, y2] = RT_PTS[i + 1]!;
    if (sec <= s2) return y1 + ((sec - s1) / (s2 - s1)) * (y2 - y1);
  }
  return RT_PTS[RT_PTS.length - 1]![1];
};
const RT_SCALE = (() => {
  const t = (y: number, s: string, size: number) => `<text x="100" y="${(y + size * 0.36).toFixed(1)}" text-anchor="end" font-size="${size}">${s}</text>`;
  const l = (y: number, x1: number, w: number) => `<line x1="${x1}" y1="${y.toFixed(1)}" x2="134" y2="${y.toFixed(1)}" stroke-width="${w}"/>`;
  const big: [number | string, string][] = [[6, 'max'], [5, '5'], [4, '4'], [3, '3'], [2, '2'], [1, '1'], [0.3, 'min']];
  const minor = [3.5, 2.5, 1.5, 0.8, 0.6, 0.45];
  return `<g class="ir-vu-ink" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700" style="fill: var(--vu-ink, #262420); stroke: var(--vu-ink, #262420)">`
    + big.map(([s, n]) => l(rtY(+s), 106, 2.2) + t(rtY(+s), n, n.length > 1 ? 15 : 18)).join('')
    + minor.map((s) => l(rtY(s), 114, 1.6)).join('')
    + l(139, 112, 1.6) + t(139, 'Sek.', 14) + `</g>`;
})();
/** The VU's defs, and its back once more with the reverberation time scale (irRtBack). */
const VU_DIAL_DEFS = (() => {
  const a = VU_DIAL_DEFS_0.indexOf('<symbol id="irVuBack"'), b = VU_DIAL_DEFS_0.indexOf('</symbol>', a) + 9;
  const rt = VU_DIAL_DEFS_0.slice(a, b).replace('id="irVuBack"', 'id="irRtBack"').replace(VU_SCALE, RT_SCALE);
  return VU_DIAL_DEFS_0.slice(0, b) + rt + VU_DIAL_DEFS_0.slice(b);
})();
/** Gives one vertical VU: the two symbols around its own needle. Why: each panel VU and the deep view draw it. */
export function vuSvg(v?: PanelVu): string {
  return `<svg ${VU_VIEW} aria-hidden="true"><use href="#${v?.rt ? 'irRtBack' : 'irVuBack'}" x="18" y="10" width="144" height="420"/>`
    + `<g clip-path="url(#ir-vu-lens)"><g class="ir-vu-needle" transform="translate(0 ${vuY(-20)})"><polygon class="ir-vu-glass" points="30,4 86,4 86,8 30,9" fill="rgba(0,0,0,0.32)"/>`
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
const UK_R = 112;
/** The colours of the British knobs: [wall], [crown], [cap], each [light, body, dark] (gemini-svg 2 and 3, the photos). */
const UK_COLOURS: Record<string, [string, string, string][]> = {
  maroon: [['#752b36', '#4f1a22', '#290a0f'], ['#8c3b47', '#692630', '#42141b'], ['#873844', '#692933', '#471820']],
  black: [['#363942', '#1a1c21', '#090a0d'], ['#474c57', '#292c33', '#14161a'], ['#464c58', '#2e323b', '#1c1e24']],
  blue: [['#3b6491', '#244263', '#112236'], ['#4d79ab', '#325782', '#1e3857'], ['#4772a1', '#335882', '#1f3a59']],
  navy: [['#28305e', '#171c3f', '#0a0d22'], ['#36407a', '#232a58', '#121634'], ['#333d75', '#242b57', '#151a3a']],
  sky: [['#3a8fd6', '#2068b0', '#0f3d6e'], ['#5fb0f2', '#3a8fe0', '#1f62a8'], ['#5aa8ee', '#3d8fdc', '#2470b8']],
  grey: [['#7c828f', '#585d69', '#30333b'], ['#969ca8', '#737885', '#4e525c'], ['#8f94a1', '#727785', '#4f535e']],
};
const UK_DEFS = Object.entries(UK_COLOURS).map(([n, [w, c, k]]) =>
  `<linearGradient id="ir-uk-wall-${n}" x1="0.15" y1="0.1" x2="0.85" y2="0.9"><stop offset="0" stop-color="${w[0]}"/><stop offset="0.45" stop-color="${w[1]}"/><stop offset="1" stop-color="${w[2]}"/></linearGradient>`
  + `<radialGradient id="ir-uk-crown-${n}" cx="0.38" cy="0.34" r="0.68"><stop offset="0" stop-color="${c[0]}"/><stop offset="0.55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>`
  + `<radialGradient id="ir-uk-cap-${n}" cx="0.4" cy="0.35" r="0.65"><stop offset="0" stop-color="${k[0]}"/><stop offset="0.6" stop-color="${k[1]}"/><stop offset="1" stop-color="${k[2]}"/></radialGradient>`).join('')
  + `<radialGradient id="ir-uk-skirt" cx="0.46" cy="0.44" r="0.54"><stop offset="0" stop-color="#fff" stop-opacity="0.3"/><stop offset="0.72" stop-color="#e2e8f0" stop-opacity="0.45"/><stop offset="0.88" stop-color="#cbd5e1" stop-opacity="0.72"/><stop offset="0.96" stop-color="#94a3b8" stop-opacity="0.82"/><stop offset="1" stop-color="#475569" stop-opacity="0.9"/></radialGradient>`
  + `<linearGradient id="ir-uk-bevel" x1="0.15" y1="0.15" x2="0.85" y2="0.85"><stop offset="0" stop-color="#fff" stop-opacity="0.48"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.08"/><stop offset="0.75" stop-color="#000" stop-opacity="0.1"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></linearGradient>`
  + `<linearGradient id="ir-uk-groove" x1="0.15" y1="0.15" x2="0.85" y2="0.85"><stop offset="0" stop-color="#090a0d" stop-opacity="0.72"/><stop offset="0.5" stop-color="#111317" stop-opacity="0.35"/><stop offset="1" stop-color="#6b7280" stop-opacity="0.35"/></linearGradient>`
  + `<radialGradient id="ir-uk-ao" cx="0.5" cy="0.5" r="0.5"><stop offset="0.76" stop-color="#050608" stop-opacity="0.6"/><stop offset="0.88" stop-color="#181a20" stop-opacity="0.15"/><stop offset="0.96" stop-color="#fff" stop-opacity="0.12"/><stop offset="1" stop-color="#0d0f12" stop-opacity="0.5"/></radialGradient>`
  + `<path id="ir-uk-flute" d="${UK_FLUTE}"/>`
  // The clear skirt, and the shadow of the knob on it.
  + `<g id="ir-uk-base"><circle r="${UK_R}" fill="url(#ir-uk-skirt)" stroke="#7c8796" stroke-width="1.6"/><circle r="${UK_R - 4.5}" fill="none" stroke="url(#ir-uk-bevel)" stroke-width="2"/><circle cy="4" r="91" fill="#090d16" fill-opacity="0.36"/></g>`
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
 * (a transform attribute, or a class that turns it) and scales the art to outer radius `r`.
 *
 * Why: knobSvg, elmaKnobSvg and panelKnobSvg each carry it; css/themes/wbs-uk.css shows it and hides the rest.
 */
const ukKnob = (cap: string, wing: boolean | 'gain', r: number, turn: string, cls = '') =>
  `<g class="ir-uk${cls}" ${turn}><use href="#ir-uk-${wing === 'gain' ? 'gain' : wing ? 'wing' : 'taper'}" class="ir-uk-${cap}" transform="scale(${(r / UK_R).toFixed(4)})"/></g>`;

/** Mixes hex colour `c` toward `to` by `k` (0 … 1). Why: `grad` lifts the highlight and sinks the edge in the cap's own hue. */
const mixHex = (c: string, to: number, k: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('')}`;
/**
 * Gives one radial gradient for a knob part, lit from above: its rings are centred near the top of the disc, so the
 * shade falls from a lifted highlight at the top through the body to a sunk edge at the bottom.
 *
 * Why: the user, 2026-12-13 (the big black FREQ knob under the hover lens): its shading "should show more colour as
 * it tapers from top to bottom", a lit three-dimensional cap, not a flat black disc. Each cap keeps its own colours
 * ([highlight, body, edge]); only the fall of the light is stronger, so a yellow cap stays yellow.
 */
const grad = (id: string, [hi, body, edge]: [string, string, string], body_at: number) =>
  `<radialGradient id="${id}" cx="0.42" cy="0.06" r="0.98" fx="0.42" fy="0.06">`
  + `<stop offset="0" stop-color="${mixHex(hi, 255, 0.22)}"/><stop offset="0.2" stop-color="${hi}"/>`
  + `<stop offset="${body_at}" stop-color="${body}"/><stop offset="0.86" stop-color="${edge}"/>`
  + `<stop offset="1" stop-color="${mixHex(edge, 0, 0.55)}"/></radialGradient>`;
/** The gradients of the knobs and the VU. Why: installKnobDefs puts them in the document one time. */
const KNOB_DEFS = `<svg class="ir-defs" width="0" height="0" aria-hidden="true"><defs>`
  // The moulded Bakelite of the style guide (2026-12-07): skirt #3c4047 → #1d1f23 → #0b0c0e, lit from the top left.
  + grad('ir-skirt', ['#3c4047', '#1d1f23', '#0b0c0e'], 0.52)
  + `<linearGradient id="ir-wing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#15171a"/><stop offset="0.35" stop-color="#3a3d43"/><stop offset="1" stop-color="#0e0f12"/></linearGradient>`
  // The light grey Elma knob of the McCurdy themes, as the chrome of their DR knob (css/themes/mccurdy-*.css use these).
  + grad('ir-skirt-grey', ['#f1f5f9', '#b6bec8', '#6b7684'], 0.52)
  + grad('ir-cap-grey', ['#ffffff', '#cbd5e1', '#8b95a3'], 0.52)
  // The caps of the MXL theme (css/themes/mxl.css uses these; user, 2026-12-10: low ice blue as the VU, mid a darker
  // blue, then orange, the high end purple).
  + grad('ir-cap-ice', ['#e6f6ff', '#8fd3ff', '#3f8fc4'], 0.52)
  + grad('ir-cap-blue', ['#7fa6ff', '#2752c9', '#122a72'], 0.52)
  + grad('ir-cap-purple', ['#d6a6ff', '#8a3fd9', '#4a1785'], 0.52)
  + (Object.keys(CAPS) as Cap[]).map((k) => grad(`ir-cap-${k}`, CAPS[k], 0.52)).join('')
  // The barrel, cap rim and flutes of the two-flute knob (wbs-2flute-knob of the user, 2026-12-09).
  + `<linearGradient id="ir-fl-barrel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b3d40"/><stop offset="0.5" stop-color="#1e1f21"/><stop offset="1" stop-color="#0e0f10"/></linearGradient>`
  + `<linearGradient id="ir-fl-rim" x1="0.2" y1="0.15" x2="0.85" y2="0.85"><stop offset="0" stop-color="#4e5155"/><stop offset="0.5" stop-color="#27292c"/><stop offset="1" stop-color="#121315"/></linearGradient>`
  + `<linearGradient id="ir-fl-left" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#474a4e"/><stop offset="1" stop-color="#282a2d"/></linearGradient>`
  + `<linearGradient id="ir-fl-right" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35373a"/><stop offset="1" stop-color="#18191b"/></linearGradient>`
  + VU_DEFS
  + UK_DEFS
  + `</defs></svg>`;

/** Gives the HTML of one group control (knob, steps, key or choice) with its value. Why: the faces without a panel and the deep view draw their controls with it. */
export function ctlHtml(f: InsertFace, c: Ctl, s: Record<string, Setting>): string {
  const v = s[c.key];
  const data = `data-ir-mod="${f.id}" data-ir-key="${c.key}"`;
  switch (c.kind) {
    case 'knob': {
      const n = typeof v === 'number' ? v : c.min;
      return `<div class="ir-knob" ${data} data-ir-kind="knob" tabindex="0" role="slider" aria-label="${esc(c.label)}" aria-valuemin="${c.min}" aria-valuemax="${c.max}" aria-valuenow="${n}" title="${esc(c.label)}">${knobSvg(toT(c, n), c)}<span class="ir-legend">${esc(c.label)}</span><span class="ir-val">${esc(fmtOf(c)(n))}</span></div>`;
    }
    case 'steps': {
      const n = typeof v === 'number' ? v : 0;
      return `<div class="ir-knob" ${data} data-ir-kind="steps" tabindex="0" role="slider" aria-label="${esc(c.label)}" aria-valuemin="0" aria-valuemax="${c.legends.length - 1}" aria-valuenow="${n}" title="${esc(c.label)}">${knobSvg(n / (c.legends.length - 1), c, c.legends.length)}<span class="ir-legend">${esc(c.label)}</span><span class="ir-val">${esc(c.legends[n] ?? '')}</span></div>`;
    }
    case 'key':
      return `<button type="button" class="wbs-key${v ? ' active' : ''}" ${data} data-ir-kind="key" aria-pressed="${!!v}"${c.title ? ` title="${esc(c.title)}"` : ''}>${esc(c.label)}</button>`;
    case 'choice':
      return c.choices.map(([val, lbl]) => `<button type="button" class="wbs-key${v === val ? ' active' : ''}" ${data} data-ir-kind="choice" data-ir-val="${esc(val)}" aria-pressed="${v === val}">${esc(lbl)}</button>`).join('');
  }
}

/** Gives one step of a stepped knob as a fraction of its travel (a switch moves one position for each notch). Why: the wheel and the arrow keys move by one step. */
export const oneStep = (c: Ctl | undefined) => (c?.kind === 'knob' && c.step && !c.log ? c.step / (c.max - c.min) : 0);

/** The travel of a panel knob, in degrees (the M466 / M467 drawings). */
const PANEL_TRAVEL = 300;
/** Gives the angle of a panel knob at position `t`: 300° of travel, or its own `arc`. Why: the drawing and the turn of a panel knob use it. */
export const panelAngle = (t: number, k?: Pick<PanelKnob, 'arc'>) => {
  const [a, b] = k?.arc ?? [-PANEL_TRAVEL / 2, PANEL_TRAVEL / 2];
  return a + (b - a) * Math.max(0, Math.min(1, t));
};
/** Changes a leading hyphen into a true minus sign (the style guide). */
const minus = (s: string) => s.replace(/^-/, '−');
/** Gives the space of a knob on the panel (with its legends), in mm from its centre. */
const knobReach = (k: PanelKnob) => Math.max(k.d / 2 + 5.2, (k.scaleR ?? 0) + 2.6);

/**
 * Gives the path of the ribbed edge of an Elma skirt: `n` small round ribs around a circle of radius r, with grooves
 * `depth` deep between them. The centre is 0 0.
 *
 * Why: the user asked for the ribbed Elma knob (user, 2026-12-08: "should be the ribbed elma", "like this but
 * smaller"). elmaKnobSvg and the panel knobs use it.
 */
/**
 * Gives the two wings of the Elma wing knob on the pointer's axis, for a barrel of radius `r` (the Elma classic collet
 * wing knob: a square tab each side, the white line running out onto the reading wing). The centre is 0 0; they turn
 * with the knob (put them in its turning group).
 *
 * Why: every gain turns on this knob (user, 2026-12-14: "anytime a gain is used in the WBS .... it shall be an elma
 * with a double wing", "they have this very clear wing", "to turn something up and down MUSUT be that style").
 */
export function elmaWings(r: number): string {
  const w = r * 0.5, o = r * 1.34;
  const tab = (dir: 1 | -1) => `<rect class="ir-elma-wing" x="${(-w / 2).toFixed(2)}" y="${(dir < 0 ? -o : r * 0.6).toFixed(2)}" width="${w.toFixed(2)}" height="${(o - r * 0.6).toFixed(2)}" rx="${(w * 0.18).toFixed(2)}" fill="url(#ir-skirt)" stroke="#8a8f96" stroke-width="${(r * 0.05).toFixed(2)}"/>`;
  return `${tab(-1)}${tab(1)}<line class="ir-elma-wing-line" x1="0" y1="${(-o + r * 0.06).toFixed(2)}" x2="0" y2="${(-r * 0.86).toFixed(2)}" stroke="#f4f4ef" stroke-width="${(r * 0.09).toFixed(2)}" stroke-linecap="round"/>`;
}
/** Tells if panel knob `k` turns a gain (a level up and down): dB, or a gain / level / volume key. */
// gains and pans turn on the Elma double wing (user, 2026-12-14: "the wingged knob shall also be used on anything PAN related")
const isGain = (k: PanelKnob) => !!k.elma || k.unit === 'dB' || /gain|level|vol|pan|bal/i.test(k.key);

/** The barrel Elma on every plain, ribbed and fluted knob (false: each knob as its face asks). */
const BARREL_ALL = true;
/** The faces that keep their own knobs (user, 2026-12-14: "excep the M402 406", "and 401"): M401…, M402…, M406…. */
const OWN_KNOBS = /^M40[1246]/;
/** The face panelHtml draws now keeps its own knobs. Why: panelKnobSvg does not know its face. */
let ownKnobs = false;

export function ribbedEdge(r: number, n = 24, depth = 0.06): string {
  const pt = (rr: number, a: number) => `${(rr * Math.sin(a)).toFixed(3)} ${(-rr * Math.cos(a)).toFixed(3)}`;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 0.6) / n) * 2 * Math.PI, a2 = ((i + 1) / n) * 2 * Math.PI;
    d += `${i ? 'L' : 'M'}${pt(r, a0)} A${r} ${r} 0 0 1 ${pt(r, a1)} Q${pt(r * (1 - 2 * depth), (a1 + a2) / 2)} ${pt(r, a2)} `;
  }
  return `${d}Z`;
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
    const u = (n: number) => ((n * 10.4) / 50).toFixed(2);
    const ribs = Array.from({ length: 7 }, (_, i) => `<rect x="${u(-5)}" y="${u(-50)}" width="${u(10)}" height="${u(100)}" rx="${u(4)}" transform="rotate(${(i * 25.7).toFixed(1)})"/>`).join('');
    return `<svg viewBox="${wings ? '-13.2 -13.2 26.4 26.4' : '-12 -12 24 24'}" aria-hidden="true"><circle class="ir-shadow" cx="0.4" cy="0.9" r="10.6"/>`
      + `<g class="ir-turn">${wings ? elmaWings(+u(47)) : ''}<g class="ir-barrel" fill="url(#ir-skirt)" stroke="#0b0c0d" stroke-width="${u(0.8)}"><circle r="${u(47)}"/>${ribs}</g></g>`
      + `<circle class="ir-inner" r="${u(41.5)}"/><circle class="ir-cap" r="${u(39)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${u(38)}"/>`
      + `<g class="ir-turn ir-ptr ir-ptr-${cap}"><line x1="0" y1="-1.6" x2="0" y2="-7.6"/></g>${ukKnob(cap, wings ? 'gain' : false, 10.8, '', ' ir-turn')}</svg>`;
  }
  return `<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle class="ir-shadow" cx="0.4" cy="0.9" r="10.6"/>`
    + `<g class="ir-turn"><path class="ir-skirt" d="${ribbedEdge(10.4)}" fill="url(#ir-skirt)"/></g>`
    + `<circle class="ir-inner" r="8.3"/><circle class="ir-cap" r="7" fill="url(#ir-cap-${cap})"/>`
    + `<g class="ir-turn ir-ptr ir-ptr-${cap}"><line x1="0" y1="-1.6" x2="0" y2="-7"/></g>${ukKnob(cap, false, 10.8, '', ' ir-turn')}</svg>`;
}
/**
 * Gives the SVG of a knob on a panel, in mm, from the 400-series style guide (user, 2026-12-07; the winged and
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
 * Gives the transform of the moving part of panel knob `k` at place `t` (0 … 1): a knob turns on its arc, a fader's cap
 * slides along its travel. Why: insert-rack.ts moves it while it is dragged; one rule for both.
 */
export const knobXf = (t: number, k: PanelKnob) => (k.fader ? `translate(0 ${((0.5 - t) * k.fader).toFixed(2)})` : `rotate(${panelAngle(t, k).toFixed(1)})`);

/** Gives the margin each side of a fader's cap, mm: room for its scale, or a hair. Why: a row of 31 faders is tight. */
export const faderSide = (k: PanelKnob) => (k.scale.length ? 6 : 0.3);

/** Draws a fader: its slot, the scale's ticks and legends on the left, the cap (class ir-rot, moved by knobXf). */
function faderSvg(k: PanelKnob, t: number): string {
  // the margin each side: room for the scale on the left (kept on the right too, so the slot is at the centre)
  const L = k.fader!, w = k.d, h = w * 0.62, half = L / 2 + h / 2 + 0.6, side = faderSide(k);
  const y = (v: number) => ((0.5 - toT(k, v)) * L).toFixed(2);
  const n = k.ticks ?? 11;
  const ticks = n > 1 ? `<path d="${Array.from({ length: n }, (_, i) => { const yy = ((0.5 - i / (n - 1)) * L).toFixed(2); return `M${(-w / 2 - 1.4).toFixed(2)} ${yy}h0.9`; }).join('')}"/>` : '';
  const legends = k.scale.map(([v, s]) => `<text x="${(-w / 2 - 2.6).toFixed(2)}" y="${y(v)}" text-anchor="end">${esc(minus(s))}</text>`).join('');
  const cap = k.cap ?? 'black';
  return `<svg viewBox="${(-w / 2 - side).toFixed(2)} ${(-half).toFixed(2)} ${(w + 2 * side).toFixed(2)} ${(2 * half).toFixed(2)}" aria-hidden="true">`
    + `<g class="ir-ticks">${ticks}</g><g class="ir-scale ir-scale-small">${legends}</g>`
    + `<rect class="ir-fader-slot" x="-0.45" y="${(-L / 2).toFixed(2)}" width="0.9" height="${L.toFixed(2)}" rx="0.45"/>`
    + `<g class="ir-rot" transform="${knobXf(t, k)}"><rect class="ir-fader-cap" x="${(-w / 2).toFixed(2)}" y="${(-h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="0.5" fill="url(#ir-cap-${cap})"/>`
    + `<line class="ir-fader-line" x1="${(-w / 2 + 0.4).toFixed(2)}" y1="0" x2="${(w / 2 - 0.4).toFixed(2)}" y2="0"/></g></svg>`;
}

function panelKnobSvg(k: PanelKnob, t: number): string {
  if (k.fader) return faderSvg(k, t);
  const r = k.d / 2, R = knobReach(k), lr = k.scaleR ?? r + 3.5;
  const at = (a: number, rr: number) => { const b = (a * Math.PI) / 180; return [rr * Math.sin(b), -rr * Math.cos(b)].map((n) => n.toFixed(2)); };
  const n = k.ticks ?? 11;
  const t0 = k.scaleR ? lr - 2.4 : r + 0.6, t1 = k.scaleR ? lr - 1.2 : r + 1.7;
  // One path for the ticks (#65), not one <line> for each tick.
  const ticks = n > 1 ? `<path d="${Array.from({ length: n }, (_, i) => { const a = panelAngle(i / (n - 1), k), [x1, y1] = at(a, t0), [x2, y2] = at(a, t1); return `M${x1} ${y1}L${x2} ${y2}`; }).join('')}"/>` : '';
  const legends = k.scale.map(([v, s]) => { const [x, y] = at(panelAngle(toT(k, v), k), lr); return `<text x="${x}" y="${y}">${esc(minus(s))}</text>`; }).join('');
  const rot = `transform="rotate(${panelAngle(t, k).toFixed(1)})"`;
  const cap = k.cap ?? 'black';
  const f = (n: number) => (n * r).toFixed(2);
  const ptr = (len: number) => `<g class="ir-rot ir-ptr ir-ptr-${cap}" ${rot}><line x1="0" y1="0" x2="0" y2="${f(-len)}"/></g>`;
  let body: string;
  // One knob across all the Ward-Beck faces: the barrel Elma (user, 2026-12-14: "this style of knob across all the
  // Ward-Beck", on the M464V's FREQ; "these have the wrong ribs. elma"). The fluted and plain ribbed knobs became it;
  // the winged switch knobs and the small knobs on a ring stay what they are.
  const all = BARREL_ALL && !ownKnobs;
  if (k.flute && !all) {
    // The knob from the user is drawn at radius 41. Scale it to this radius.
    const u = (n: number) => ((n * r) / 41).toFixed(2);
    const ribs = `<path fill="none" d="${Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, sx = Math.sin(a), cy = -Math.cos(a); return `M${u(40.5 * sx)} ${u(40.5 * cy)}L${u(33 * sx)} ${u(33 * cy)}`; }).join('')}"/>`;
    body = `<ellipse class="ir-fl-shadow" cx="${u(4)}" cy="${u(7)}" rx="${u(42)}" ry="${u(41)}"/>`
      + `<g class="ir-rot" ${rot}><circle r="${u(41)}" fill="url(#ir-fl-barrel)" stroke="#111213" stroke-width="${u(1.2)}"/>`
      + `<g class="ir-fl-ribs" stroke="#404347" stroke-width="${u(2.4)}" stroke-linecap="round">${ribs}</g>`
      + `<circle r="${u(33.5)}" fill="url(#ir-fl-rim)" stroke="#55585c" stroke-width="${u(0.9)}"/>`
      + `<path d="M0 ${u(-32.5)} A${u(32.5)} ${u(32.5)} 0 0 0 0 ${u(32.5)} Z" fill="url(#ir-fl-left)"/><path d="M0 ${u(-32.5)} A${u(32.5)} ${u(32.5)} 0 0 1 0 ${u(32.5)} Z" fill="url(#ir-fl-right)"/>`
      + `<line x1="0" y1="${u(-32.5)}" x2="0" y2="${u(32.5)}" stroke="#5b5e63" stroke-width="${u(1.2)}"/>`
      + `<circle class="ir-fl-dot" cy="${u(-16.5)}" r="${u(5.8)}" fill="#f2f3ef" stroke="#18191b" stroke-width="${u(0.6)}"/></g>`;
  } else if (k.barrel || (all && !k.onRing && !k.wing)) {
    // The DR knob is drawn at radius 50 (ribs 10 wide to 50, barrel 47, cap 41). Scale it to this radius.
    const u = (n: number) => ((n * r) / 50).toFixed(2);
    const ribs = Array.from({ length: 7 }, (_, i) => `<rect x="${u(-5)}" y="${u(-50)}" width="${u(10)}" height="${u(100)}" rx="${u(4)}" transform="rotate(${(i * 25.7).toFixed(1)})"/>`).join('');
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(r + 0.3).toFixed(2)}"/>`
      + `<g class="ir-rot" ${rot}>${all && isGain(k) ? elmaWings(+u(47)) : ''}<g class="ir-barrel" fill="url(#ir-skirt)" stroke="#0b0c0d" stroke-width="${u(0.8)}"><circle r="${u(47)}"/>${ribs}</g></g>`
      + `<circle class="ir-inner" r="${u(41.5)}"/><circle class="ir-cap" r="${u(39)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${u(38)}"/>${ptr(0.78)}`;
  } else if (k.onRing) {
    body = `<circle class="ir-cap ir-grip" r="${f(1)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${f(0.96)}"/>${ptr(0.9)}`;
  } else if (k.wing) {
    // The tabs (the 200-unit knob of the guide: skirt 68, tab ±8 at 84 to ±5 at 56). The white pointer is on the reading tab.
    const tab = (dir: 1 | -1) => `<polygon class="ir-wing" points="${f(-0.118)},${f(-1.235 * dir)} ${f(0.118)},${f(-1.235 * dir)} ${f(0.074)},${f(-0.824 * dir)} ${f(-0.074)},${f(-0.824 * dir)}" fill="url(#ir-wing)"/>`;
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(r + 0.3).toFixed(2)}"/>`
      + `<g class="ir-rot" ${rot}>${tab(1)}${tab(-1)}<line class="ir-wing-ptr" x1="0" y1="${f(-1.206)}" x2="0" y2="${f(-0.868)}"/><line class="ir-wing-rib" x1="0" y1="${f(0.868)}" x2="0" y2="${f(1.206)}"/></g>`
      + `<circle class="ir-skirt" r="${f(1)}" fill="url(#ir-skirt)"/><circle class="ir-hilite" r="${f(0.972)}"/>`
      + `<circle class="ir-inner" r="${f(0.705)}"/>`;
  } else {
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(r + 0.3).toFixed(2)}"/><g class="ir-rot" ${rot}><path class="ir-skirt" d="${ribbedEdge(r, Math.max(18, Math.round(r * 5)))}" fill="url(#ir-skirt)"/></g>`
      + `<circle class="ir-inner" r="${f(0.8)}"/><circle class="ir-cap" r="${f(0.68)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${f(0.66)}"/>${ptr(0.66)}`;
  }
  // British-Ward-Beck: the same rule, a gain or a pan on the winged pointer knob (user, 2026-12-14: "same rules for
  // winged knobs apply for the bwb mode")
  const uk = ukKnob(cap, all && isGain(k) ? 'gain' : !!k.wing, k.onRing ? r * 1.25 : r, rot, ' ir-rot');
  return `<svg viewBox="${-R} ${-R} ${2 * R} ${2 * R}" aria-hidden="true"><g class="ir-ticks">${ticks}</g><g class="ir-scale${k.small ? ' ir-scale-small' : ''}">${legends}</g>${body}${uk}</svg>`;
}

/** The state of each vane: its position and speed (the spring and damping of the movement). */
const vanes = new WeakMap<Element, { y: number; v: number; t: number }>();
/**
 * Moves the vane of a vertical VU by one frame. Returns true while the vane moves.
 *
 * Why: the lamp loop of the rack and the fader strips call it each frame. At rest, it writes nothing to the DOM.
 */
export function moveVane(needle: Element, db: number): boolean {
  const now = performance.now(), st = vanes.get(needle) ?? { y: vuY(-20), v: 0, t: now };
  const dt = Math.min(0.05, (now - st.t) / 1000);
  st.v = (st.v + (vuY(db) - st.y) * 175 * dt) * Math.exp(-22.5 * dt);
  st.y += st.v * dt;
  st.t = now;
  vanes.set(needle, st);
  const t = `translate(0 ${st.y.toFixed(2)}) rotate(${(((st.y - 178) / 197) * 3.2).toFixed(2)} 26 0)`;
  if (needle.getAttribute('transform') !== t) needle.setAttribute('transform', t);
  return Math.abs(vuY(db) - st.y) > 0.01 || Math.abs(st.v) > 0.01;
}

/**
 * Moves the pointer of a reverberation time scale toward `sec` by one frame, as the damper's motor: a steady 3 s from
 * min to max. Returns true while it moves. Why: the M465P's LONG / SHORT turn the motor, not a level.
 */
export function moveRt(needle: Element, sec: number): boolean {
  const now = performance.now(), to = rtY(sec), st = vanes.get(needle) ?? { y: to, v: 0, t: now };
  const step = ((375 - 74) / 3) * Math.min(0.05, (now - st.t) / 1000);
  st.y += Math.max(-step, Math.min(step, to - st.y));
  st.t = now;
  vanes.set(needle, st);
  const t = `translate(0 ${st.y.toFixed(2)})`;
  if (needle.getAttribute('transform') !== t) needle.setAttribute('transform', t);
  return Math.abs(to - st.y) > 0.01;
}

/** 2 pt in mm of the panel. The text of each module face is 2 pt larger than drawn (user, 2026-12-06: "the text should be bumped up 2pt across all module faces"). */
export const FACE_BUMP = (2 * 25.4) / 72;

/**
 * Gives the HTML of the panel of a module, with each part where its repository puts it.
 *
 * Why: the faces with a panel (the 400-series and others) show the real front panel of the module.
 */
export function panelHtml(f: Pick<InsertFace, 'id'>, p: Panel, s: Record<string, Setting>, html?: Record<string, string>): string {
  ownKnobs = OWN_KNOBS.test(f.id);
  const span = p.top - p.bottom;
  const pos = ([x, y]: At) => `left:${((x / p.w) * 100).toFixed(2)}%;top:${(((p.top - y) / span) * 100).toFixed(2)}%`;
  const mm = (n: number) => `calc(var(--u) * ${n})`;
  const data = (key: string) => `data-ir-mod="${f.id}" data-ir-key="${key}"`;
  // A wire goes straight across or down the panel, from the centre of one part to the centre of the other.
  const wire = (w: PanelWire) => {
    const [x0, x1] = [w.from[0], w.to[0]].sort((a, b) => a - b), [y0, y1] = [w.from[1], w.to[1]].sort((a, b) => b - a);
    const across = x1 - x0 > y0 - y1;
    return `<i class="ir-wire" style="${pos([across ? x0 : (x0 + x1) / 2, across ? (y0 + y1) / 2 : y0])};${across ? `width:${(((x1 - x0) / p.w) * 100).toFixed(2)}%` : `height:${(((y0 - y1) / span) * 100).toFixed(2)}%`}"></i>`;
  };
  const parts = [...p.items].sort((a, b) => +(b.kind === 'wire') - +(a.kind === 'wire')).map((i) => {
    switch (i.kind) {
      case 'knob': {
        const v = i.values ? Math.max(0, i.values.indexOf(String(s[i.key]))) : typeof s[i.key] === 'number' ? (s[i.key] as number) : i.min;
        const size = mm(2 * knobReach(i));
        // a fader: as wide as its cap and scale, as tall as its travel and cap
        const wh = i.fader ? `width:${mm(i.d + 2 * faderSide(i))};height:${mm(i.fader + i.d * 0.62 + 1.2)}` : `width:${size};height:${size}`;
        return `<div class="ir-p ir-knob ir-pknob${i.onRing ? ' ir-on-ring' : ''}${i.fader ? ' ir-pfader' : ''}" ${data(i.key)} data-ir-kind="knob" tabindex="0" role="slider" aria-label="${esc(i.label)}" aria-valuemin="${i.min}" aria-valuemax="${i.max}" aria-valuenow="${v}" title="${esc(`${i.label} ${fmtOf(i)(v)}`)}" style="${pos(i.at)};${wh}">${panelKnobSvg(i, toT(i, v))}</div>`;
      }
      case 'push': {
        const on = i.value === undefined ? !!s[i.key] : s[i.key] === i.value;
        const kind = i.value === undefined ? 'data-ir-kind="key"' : `data-ir-kind="radio" data-ir-val="${i.value}"`;
        const lamp = i.lamp !== undefined ? ` data-ir-lamp="${esc(i.lamp)}" data-ir-when=""` : '';
        const legend = i.legend ? `<span class="ir-push-legend" style="font-size:${mm(i.d * 0.24)}">${i.legend.map(esc).join('<br>')}</span>` : '';
        return `<button type="button" class="ir-p ir-push ir-push-${i.colour}${i.square ? ' ir-push-sq' : ''}${i.w ? ' ir-push-wide' : ''}${on ? ' active' : ''}" ${data(i.key)} ${kind}${lamp} aria-pressed="${on}" aria-label="${esc(i.label)}" title="${esc(i.label)}" style="${pos(i.at)};width:${mm(i.w ?? i.d)};height:${mm(i.d)}">${legend}</button>`;
      }
      case 'led':
        return `<span class="ir-p ir-led ir-led-${i.colour}${i.square ? ' ir-led-sq' : ''}" data-ir-lamp="${esc(i.meter ?? '')}" data-ir-when="${esc((i.when ?? []).join(','))}" title="${esc(i.label)}" style="${pos(i.at)};width:${mm(i.size ?? 4.6)};height:${mm(i.size ?? 4.6)}"></span>`;
      case 'text':
        return `<span class="ir-p ir-t${i.down ? ' ir-t-down' : ''}" style="${pos(i.at)};font-size:${mm((i.size ?? 2.5) + FACE_BUMP)}">${esc(i.s)}</span>`;
      case 'wire':
        return wire(i);
      case 'html':
        return `<div class="ir-p ir-html" style="${pos(i.at)};width:${mm(i.w)}">${html?.[i.key] ?? ''}</div>`;
      case 'vu':
        if (i.square) return `<div class="ir-p ir-vusq" data-ir-vu="${esc(i.meter)}" style="${pos(i.at)};width:calc(100cqw * ${(i.w / p.w).toFixed(5)});height:calc(100cqw * ${(i.w / p.w).toFixed(5)})">${squareVuSvg()}</div>`;
        // The size comes from the width of the panel only (never its height): the same VU on each module (vuSize).
        return `<div class="ir-p ir-vu" data-ir-vu="${esc(i.meter)}"${i.rt ? ` data-ir-rt="${esc(i.rt)}"` : ''} style="${pos(i.at)};width:calc(100cqw * ${(i.w / p.w).toFixed(5)});height:calc(100cqw * ${(i.h / p.w).toFixed(5)})">${vuSvg(i)}</div>`;
      default:
        return '';
    }
  }).join('');
  return `<div class="ir-panel" style="--u:min(calc(100cqw / ${p.w}), calc(100cqh / ${span}))">`
    + `${parts}</div>`;
}

/** Puts the gradients of the knobs and of the VUs into the document, one time. Why: the faces of other racks draw with them too. */
export function installKnobDefs(): void {
  if (!document.getElementById('ir-skirt')) document.body.insertAdjacentHTML('beforeend', KNOB_DEFS);
  if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFS);
  if (!document.getElementById('irvu-defs')) document.body.insertAdjacentHTML('beforeend', VU_DIAL_DEFS);
}
