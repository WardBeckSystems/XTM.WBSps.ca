/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A rack of insert modules (the FILTERS and COMPRESSOR racks): each module a WBS module face (the module
 * contract, docs/MODULE-CONTRACT.md) driving its Rust DSP in the Audio Tap (src/audio/engine/racks.ts → /api/racks).
 *
 *   RECEIVER  the MXL flow the module takes (any domain, 1 … 64 channels; another module's output chains them);
 *           under it what it transmits: <source>.Filtered / .Equalized / .Compressed / .Gated. The TAP runs it
 *           (src/audio/engine/racks.ts → /api/racks); without the TAP the module is still drawn in colour, idle
 *           (nothing lit), with a note that it needs the TAP (user, 2026-12-04).
 *   IN / OUT  a small monitor: a bar per channel in and out (5.1, 7.1.4, 22.2 … as many as the flow has).
 *   IN      the module's own in / out switch (its EQ IN, INSERT, GATE …): a latching key.
 *   knobs   drag up / down (or the wheel) to turn, double-click for the panel's default; the value under it.
 *   lamps   the module's own lamps (the M466's COMP / LIM / -6 / -12, the M467's gate) lit from its meters.
 *   model   held (0.6 s): the module to the rack's first place, its deep settings over the rest (deep-panel.ts).
 *
 * Faces are data (`InsertFace`): the racks' own folders (Filters.WBSps.ca, Compressor.WBSps.ca) describe
 * their modules; this draws and drives them.
 */

import { patchRack } from './rack-patch';
import { squareVuSvg, moveDial, SQVU_DEFS } from './square-vu';
import { WBS_LOGO_PATH } from '../views/xtm/lib/wbs-logo';
import { renderMcCurdyVuBadge } from '../../VU.WBSps.ca/web/skins/mccurdy/vu-badge';
import { inserts, modelOf } from '../audio/engine/inserts';
import { racks, type RackModule, type RackFlow } from '../audio/engine/racks';
import { flowOptions } from './flow-options';
import { isShown, onShown, shownFrames } from './visible-loop';
import { registerApiHover, type ApiTarget } from '../app/api-hover';
import { deepHtml, deepValue, paintCurve, PRE_CTLS } from './deep-panel';
import { editTape, type TapeStore } from './masking-tape';

export type Setting = number | boolean | string;

/** The knob caps, as the VST3 / CLAP faces colour them (Ward-Beck-Plugin-Core panel `Cap`): LF green, MF / LMF
 *  yellow, HMF amber, HF red, Q and the cut switches black, DRIVE / SENS white. */
export type Cap = 'green' | 'yellow' | 'amber' | 'red' | 'black' | 'white';
/** `cap` the knob's cap (default black), `ticks` the scale's tick count as on the plugin's face (default 11; 0 none) */
interface KnobLook { cap?: Cap; ticks?: number }
/** `reverse`: the scale runs high → low clockwise (the M467's ATTEN, the M466's SLOPE) */
export interface KnobCtl extends KnobLook { kind: 'knob'; key: string; label: string; min: number; max: number; log?: boolean; step?: number; unit?: string; reverse?: boolean; fmt?: (v: number) => string }
/** a switch with positions 0 … n-1, each with its legend (the M464 / M404 cut selectors); a tick per position */
export interface StepsCtl extends KnobLook { kind: 'steps'; key: string; label: string; legends: string[] }
export interface KeyCtl { kind: 'key'; key: string; label: string; title?: string }
/** interlocked keys over one setting (the M404's HI / BOTH / LO) */
export interface ChoiceCtl { kind: 'choice'; key: string; label: string; choices: [string, string][] }
export type Ctl = KnobCtl | StepsCtl | KeyCtl | ChoiceCtl;

export interface InsertFace {
  id: string;
  /** the model number on its face when it is not the DSP's id (the M466S's DSP on the M401 face) */
  model?: string;
  /** the designation strip */
  label: string;
  /** the module's own IN switch (a flag in its settings) */
  inKey?: string;
  /** groups of controls, each under its engraved legend */
  groups: { title: string; ctls: Ctl[] }[];
  /** lamps lit from the meters: [meter key, legend, colour] */
  lamps?: [string, string, 'green' | 'amber' | 'red'][];
  /** it starts a rack of its own (rack-ratio.ts data-rack-break="rack") */
  rackBreak?: boolean;
  /** it has a KEY input (the M467): a second receiver, the flow that opens it (default: itself) */
  keyed?: boolean;
  /** the module's own panel (its repo's front panel), drawn instead of `groups` / `lamps` / `inKey` */
  panel?: Panel;
  /** a meter module beside another (the M466M beside its M466, the M406M beside its M406B; user, 2026-12-06): no DSP
   *  and no receiver of its own, it shows the module `follows` names; its keys are its own (`local`, their defaults,
   *  kept in this browser) and `meters` makes what its lamps and VU read from that module and those keys */
  follows?: string;
  local?: Record<string, Setting>;
  meters?: (live: RackModule | null, local: Record<string, Setting>) => Record<string, number | boolean>;
  /** the panel's `html` parts (kind 'html', by key) from its settings: the DLY-1K's digits. Buttons in them with
   *  data-ir-kind "step" (data-ir-step, -min, -max: the setting moved by a step) or "tap" (the setting the time
   *  between two presses, ms) are handled by the rack */
  html?: (s: Record<string, Setting>) => Record<string, string>;
  /** the store its masking tapes (html parts drawn with maskingTape) are written in: a click on one writes on it
   *  (user, 2026-12-10: tapes on the console's EQs, the sub-groups' and every M466M); `tapeMax` the letters it takes */
  tapes?: TapeStore;
  tapeMax?: number;
  /** a module of another kind standing after this one in the rack, its own markup (the CONSOLE EQ's CHANNELS module
   *  after each bank's eighth EQ, Faders.WBSps.ca console-inserts.ts); its clicks are the rack's host's to handle */
  after?: () => string;
}

/** A meter module's own keys, kept in this browser (localStorage xtm.ir.local.<id>). */
const LOCAL = 'xtm.ir.local.';
export function localOf(f: InsertFace): Record<string, Setting> {
  let saved: Record<string, Setting> = {};
  try { saved = JSON.parse(localStorage.getItem(LOCAL + f.id) || '{}'); } catch { /* none kept */ }
  return { ...f.local, ...saved };
}
function setLocal(f: InsertFace, key: string, v: Setting): void {
  const all = { ...localOf(f), [key]: v };
  try { localStorage.setItem(LOCAL + f.id, JSON.stringify(all)); } catch { /* session only */ }
}

/** A point on a panel in mm, as the module repo's MECHANICAL/<Mxxx>.model.json gives its holes: x across from the
 *  panel's left edge, y up from its bottom. */
export type At = [number, number];
/** a knob: `d` its skirt's diameter, `scale` the engraved legends at their values; `values` makes it a switch over a
 *  setting that is a word (position i = values[i], the M404's HI / BOTH / LO) */
export interface PanelKnob extends KnobCtl {
  at: At; d: number; scale: [number, string][]; values?: string[];
  /** the travel, degrees from 12 o'clock at the scale's two ends (default −150 … +150): the M402B's gain runs from −30
   *  down the left through 0 at the bottom to +30 (−330), its frequency ring over the bottom arc */
  arc?: [number, number];
  /** the winged outer ring of a concentric pair (the 400-series style guide, 2026-12-07): a tab each side, the white
   *  pointer on the one at `arc`'s reading */
  wing?: boolean;
  /** the two-flute knob (user, 2026-12-09, the M401's: "wbs-2flute-knob"): a ribbed black barrel, its cap split by a
   *  ridge into two flutes, a white dot the pointer */
  flute?: boolean;
  /** the big rotating knob after the XTM's DR knob (user, 2026-12-11: "just the rotating knob elma that is bigger for
   *  the reverb based on the dr knob"): its black fluted barrel (14 moulded ribs) turning round the colour cap, without
   *  the DR knob's saucer and arrow head */
  barrel?: boolean;
  /** the small knob on a winged ring, at the same `at`: its cap alone, the ring's collar round it */
  onRing?: boolean;
  /** the legends' radius in mm (default skirt + 3.5): an `onRing` knob's scale sits outside its ring */
  scaleR?: number;
  /** the legends a size smaller (the frequency sub-legends) */
  small?: boolean;
}
/** a push key: a latching flag, or with `value` one of an interlocked set over a number (the M467's COMP TIE) */
export interface PanelPush {
  kind: 'push'; key: string; label: string; at: At; d: number; colour: 'red' | 'white' | 'black' | 'yellow'; value?: number;
  /** a square lamp key, its `legend` lines printed on the cap and lit while meter `lamp` is (the M406M's CP ON) */
  square?: boolean; legend?: string[]; lamp?: string;
}
/** a lamp: lit while meter `meter` is (`!meter`: is not) and every setting in `when` is on */
/** `size` mm (4.6 by default); `square`: a big lit key with rounded corners, like the M490's CH ON */
export interface PanelLed { kind: 'led'; label: string; at: At; colour: 'red' | 'green' | 'amber'; meter?: string; when?: string[]; size?: number; square?: boolean }
/** the line printed between a lamp and its key */
export interface PanelWire { kind: 'wire'; from: At; to: At }
/** engraving: `size` the letter height in mm, `down` set letter over letter */
export interface PanelText { kind: 'text'; at: At; s: string; size?: number; down?: boolean }
/** an edgewise VU (−20 … +3) on meter `meter`, `at` its centre, `w` × `h` mm */
/** `square`: the small square VU (square-vu.ts), `w` wide and as tall, not the vertical one */
export interface PanelVu { kind: 'vu'; at: At; w: number; h: number; meter: string; square?: boolean }
/** The vertical VU is one size everywhere (user, 2026-12-06: "that vertical vu meter may never be any other size than
 *  what it is on the modules M466M and M467 … never different scale"): 22 × 80 mm on their 55.49 mm wide panel, so on
 *  a panel `moduleW` mm a module wide, the same share of the module. Every PanelVu takes its w and h from here. */
export const vuSize = (moduleW: number): [number, number] => [(22 * moduleW) / 55.49, (80 * moduleW) / 55.49];

/** A wide module's panel loses the module's padding only once, so its per-module share is wider than a one-wide
 *  module's: set every VU under `root` to the one-wide size in pixels (22/55.49 of a one-wide module's panel), again on
 *  every resize. Call after drawing. */
const vuRoots = new WeakSet<Element>();
export function fitVus(root: HTMLElement): void {
  // every size read first, then every VU written: one layout, not one a VU (#66, a trace 2026-12-11); a module on
  // another tab or under its mask (rack-ratio.ts) is left for when it shows (the ResizeObserver below)
  const fit = () => {
    const want = Array.from(root.querySelectorAll<HTMLElement>('.ir-vu')).map((vu) => {
      const mod = vu.closest<HTMLElement>('.wbs-mod'), panel = vu.closest<HTMLElement>('.ir-panel');
      if (!mod || !panel || mod.closest('.rack-mask, .rack-spill')) return null;
      const units = Math.max(1, +(mod.getAttribute('data-rack-units') || 0) || parseFloat(getComputedStyle(mod).getPropertyValue('--rack-units')) || 1);
      if (units === 1) return null; // a one-wide module is the measure itself
      const mw = mod.getBoundingClientRect().width, pw = panel.getBoundingClientRect().width;
      if (!mw || !pw) return null;
      // as a share of the panel's width (cqw: no zoom in the way)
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
/** a place on the panel the module fills with its own markup (`html[key]` given to panelHtml): the POD16's INPUT 1 / 2
 *  receiver pickers, red selectors where the legends were (user, 2026-12-06: "actually they should be red selectors") */
export interface PanelSlotIn { kind: 'html'; key: string; at: At; w: number }
export type PanelItem = PanelKnob | PanelPush | PanelLed | PanelWire | PanelText | PanelVu | PanelSlotIn;
/** `w` the panel's width (mm), `top` … `bottom` the band of it drawn under the INPUT keys */
export interface Panel { w: number; top: number; bottom: number; items: PanelItem[] }


const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const hz = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `${Math.round(v)}`);
const fmtOf = (c: KnobCtl) => c.fmt ?? ((v: number) => (c.unit === 'Hz' ? hz(v) : `${+v.toFixed(Math.abs(v) < 10 ? 1 : 0)}${c.unit === 'dB' ? '' : c.unit === 's' ? 's' : c.unit ?? ''}`));

/** 0 … 1 along the knob's travel. */
export const toT = (c: KnobCtl, v: number) => {
  const t = c.log ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min);
  return c.reverse ? 1 - t : t;
};
export const fromT = (c: KnobCtl, t: number) => {
  if (c.reverse) t = 1 - t;
  const v = c.log ? c.min * Math.pow(c.max / c.min, t) : c.min + t * (c.max - c.min);
  return c.step ? Math.round(v / c.step) * c.step : v;
};

/** The knob as the plugins draw it (Ward-Beck-Plugin-Core panel `Face::knob`, Size::Small): 270° of travel, the
 *  scale's ticks outside a black fluted skirt (the flutes turn with it), the coloured cap lit from the top left
 *  (gradients in `KNOB_DEFS`) and its pointer line. */
const TRAVEL = 270;
function knobSvg(t: number, c: KnobLook, positions?: number): string {
  const deg = (n: number) => (-TRAVEL / 2 + TRAVEL * Math.max(0, Math.min(1, n))) * (Math.PI / 180);
  const xy = (a: number, r: number, k: string) => `x${k}="${(20 + r * Math.sin(a)).toFixed(2)}" y${k}="${(20 - r * Math.cos(a)).toFixed(2)}"`;
  // the scale's ticks one path, not a <line> each (#65: ~100 elements a module): drawn once, the same for every knob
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
    + `<g class="ir-ptr ir-ptr-${cap}">${line(a, 2.5, 10.6)}</g></svg>`;
}

/**
 * The edgewise VU (the M466M / M467 movement, user 2026-12-03: gemini-code-1796350867895.html): a cream scale card
 * behind a cylindrical lens in a metal bezel, the red vane riding up and down it, lit like the console's VU dials
 * (an amber lamp at each end of the card, their light falling off toward the middle). Drawn in the movement's own
 * 180 × 440 units, cropped to its bezel and stretched to the panel's hole.
 */
const VU_PTS: [number, number][] = [[-20, 375], [-10, 347], [-7, 325], [-5, 301], [-4, 279], [-3, 256], [-2, 231], [-1, 205], [0, 178], [1, 146], [2, 112], [3, 74]];
const vuY = (db: number) => {
  if (db <= -20) return 375;
  if (db >= 3) return 74;
  for (let i = 0; i < VU_PTS.length - 1; i++) {
    const [d1, y1] = VU_PTS[i], [d2, y2] = VU_PTS[i + 1];
    if (db <= d2) return y1 + ((db - d1) / (d2 - d1)) * (y2 - y1);
  }
  return 178;
};
const VU_DEFS = `<linearGradient id="ir-vu-metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4e4c47"/><stop offset="0.08" stop-color="#b8b3a6"/><stop offset="0.2" stop-color="#6e6b63"/><stop offset="0.8" stop-color="#6e6b63"/><stop offset="0.92" stop-color="#c9c4b6"/><stop offset="1" stop-color="#3a3834"/></linearGradient>`
  // the card under the lamps: the amber dial's warm cream, deeper at the sides
  + `<linearGradient id="ir-vu-card" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d98a1c"/><stop offset="0.14" stop-color="#f7bd4a"/><stop offset="0.38" stop-color="#ffdc82"/><stop offset="0.72" stop-color="#ffd06a"/><stop offset="0.92" stop-color="#f0a232"/><stop offset="1" stop-color="#b86a10"/></linearGradient>`
  // a lamp at each end, as the dial lamps bloom (xamber): white-hot at the bulb, amber, gone by mid-card
  // MXL's face: the big MXL VU's blue (mxl-square.ts), css/themes/mxl.css
  + `<linearGradient id="ir-vu-card-mxl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2654b4"/><stop offset="0.5" stop-color="#1b3f95"/><stop offset="1" stop-color="#142f72"/></linearGradient>`
  + `<radialGradient id="ir-vu-lamp-top" cx="0.5" cy="0" r="0.75" gradientTransform="translate(0.5 0) scale(1 0.55) translate(-0.5 0)"><stop offset="0" stop-color="#fffbe6" stop-opacity="1"/><stop offset="0.22" stop-color="#fff0b8" stop-opacity="0.9"/><stop offset="0.5" stop-color="#ffd36a" stop-opacity="0.45"/><stop offset="0.8" stop-color="#f5a623" stop-opacity="0.12"/><stop offset="1" stop-color="#f5a623" stop-opacity="0"/></radialGradient>`
  + `<radialGradient id="ir-vu-lamp-bot" cx="0.5" cy="1" r="0.75" gradientTransform="translate(0.5 1) scale(1 0.55) translate(-0.5 -1)"><stop offset="0" stop-color="#fffbe6" stop-opacity="1"/><stop offset="0.22" stop-color="#fff0b8" stop-opacity="0.9"/><stop offset="0.5" stop-color="#ffd36a" stop-opacity="0.45"/><stop offset="0.8" stop-color="#f5a623" stop-opacity="0.12"/><stop offset="1" stop-color="#f5a623" stop-opacity="0"/></radialGradient>`
  + `<linearGradient id="ir-vu-slot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#171512"/><stop offset="0.35" stop-color="#2c2822"/><stop offset="0.75" stop-color="#5a4a32"/><stop offset="1" stop-color="#9a7c4a"/></linearGradient>`
  + `<linearGradient id="ir-vu-dome-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="0.06" stop-color="#fff9e6" stop-opacity="0.45"/><stop offset="0.13" stop-color="#fff" stop-opacity="0.1"/><stop offset="0.24" stop-color="#fff" stop-opacity="0.3"/><stop offset="0.34" stop-color="#fff" stop-opacity="0.05"/><stop offset="0.68" stop-color="#000" stop-opacity="0.03"/><stop offset="0.86" stop-color="#fff6d6" stop-opacity="0.25"/><stop offset="0.94" stop-color="#fff" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></linearGradient>`
  + `<linearGradient id="ir-vu-dome-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.04" stop-color="#1a1712" stop-opacity="0.3"/><stop offset="0.1" stop-color="#fff" stop-opacity="0.12"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.9" stop-color="#fff" stop-opacity="0.12"/><stop offset="0.96" stop-color="#1a1712" stop-opacity="0.3"/><stop offset="1" stop-color="#fff" stop-opacity="0.55"/></linearGradient>`
  + `<linearGradient id="ir-vu-vane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a36"/><stop offset="0.45" stop-color="#d92b14"/><stop offset="1" stop-color="#8c1507"/></linearGradient>`
  + `<clipPath id="ir-vu-lens"><path d="M 32,24 Q 90,18 148,24 L 148,416 Q 90,422 32,416 Z"/></clipPath>`;

/** McCurdy's dial badge for the VU symbol: its cream (.com) and crest (.ca) forms switched by custom properties
 *  (--vu-mc-com / --vu-mc-ca, set in the McCurdy theme files), not by the theme classes, which do not reach a copy */
const mcBadge = (): string => {
  const b = renderMcCurdyVuBadge(0, -34, 'currentColor');
  const com = 'class="mc-only mc-com-only"', ca = 'class="mc-only mc-ca-only mc-vu-brand-badge"';
  if (!b.includes(com) || !b.includes(ca)) return b;
  // the crest's lettering as the theme inks it (McCurdy dark: pale, as `.mc-only text`), through --vu-mc-text
  return b.replace(com, 'style="display: var(--vu-mc-com, none)"').replace(ca, 'class="mc-vu-brand-badge" style="display: var(--vu-mc-ca, none)"')
    .replace(/(<text [^>]*?)fill="currentColor">(C|CURDY)<\/text>/g, '$1style="fill: var(--vu-mc-text, currentColor)">$2</text>');
};
const VU_SCALE = (() => {
  const t = (x: number, y: number, s: string, size: number, extra = '') => `<text x="${x}" y="${y}" text-anchor="end" font-size="${size}"${extra}>${s}</text>`;
  const l = (x1: number, y: number, w: number, x2 = 128) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke-width="${w}"/>`;
  return `<g class="ir-vu-ink" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700">`
    + `<g class="ir-vu-red" style="fill: var(--vu-red, #b8291c); stroke: var(--vu-red, #b8291c)">${l(94, 74, 2.2)}<line x1="128" y1="74" x2="128" y2="178" stroke-width="2.8"/>${t(89, 79, '+3', 14)}${l(104, 112, 2)}${t(98, 117, '+2', 14)}${l(108, 146, 2)}${t(102, 151, '+1', 14)}${l(112, 178, 2.2)}</g>`
    + `<g style="fill: var(--vu-ink, #262420); stroke: var(--vu-ink, #262420)"><line x1="128" y1="178" x2="128" y2="375" stroke-width="1.8"/>${l(104, 178, 2)}${t(98, 183, '0', 15)}${t(82, 182, 'VU', 10, ' letter-spacing="0.5"')}`
    + `${l(112, 205, 1.5)}${l(112, 231, 1.5)}${l(112, 256, 1.5)}${l(112, 279, 1.5)}${l(104, 301, 1.9)}${t(98, 305, '-5', 13)}${l(113, 325, 1.4)}${l(104, 347, 1.8)}${t(98, 351, '-10', 12)}${l(106, 375, 1.6)}${t(100, 379, '-20', 11)}</g>`
    // the dial's Ward-Beck logo, the real one (user, 2026-12-04: "this is not the logo … i expect the actual crest and
    // text"): the WBS cartouche and lettering of the M467's meter, as the big VU dials draw it (lib/wbs-logo.ts)
    // …and the theme's own (user, 2026-12-06: "this should be the logo accordingly"): McCurdy's badge, MXL's mark
    // (the dial is one symbol, copied into each meter: what a theme changes comes in through custom properties,
    // css/components/insert-rack.css --vu-*; the logos' ink is their currentColor)
    + `<g class="ir-vu-logo ir-vu-logo-wbs" transform="translate(66 36.4) scale(0.73)" style="display: var(--vu-logo-wbs, inline); color: var(--vu-logo-ink, #3b362e)"><path d="${WBS_LOGO_PATH}" fill="currentColor" fill-rule="evenodd"/></g>`
    + `<g class="ir-vu-logo ir-vu-logo-mc" transform="translate(93 44) scale(0.62)" style="display: var(--vu-logo-mc, none); color: var(--vu-logo-ink, #3b362e)">${mcBadge()}</g>`
    + `<g class="ir-vu-logo ir-vu-logo-mxl" style="display: var(--vu-logo-mxl, none); color: var(--vu-logo-ink, #3b362e)"><rect x="70" y="36" width="46" height="16" rx="1.5" fill="none" style="stroke: var(--vu-logo-box, #3b362e)" stroke-width="1.6"/><text x="93" y="48.6" text-anchor="middle" font-size="12" font-weight="900" letter-spacing="0.5" fill="currentColor" stroke="none">MXL</text></g></g>`;
})();

/** The vertical VU's face alone (the movement every module shares; installKnobDefs for its gradients, moveVane on its
 *  `.ir-vu-needle`): the fader strips' meter in the Ward-Beck.ca and McCurdy.ca themes (Faders.WBSps.ca strip-meter.ts) */
export const vuMeterSvg = (): string => vuSvg();
/**
 * The vertical VU's dial drawn once (user, 2026-12-11: "render one, copy it paste it"; #65: 75 elements a meter, 126 on
 * the page): all but the needle is two symbols in the defs, the housing, card and scale behind the needle and the glass in
 * front, and each meter is a copy (<use>) of them around its own needle. The symbols' holder is an .ir-vu, so the themes'
 * rules for the dial (`.theme-apk .ir-vu .ir-vu-glass` …) style the one drawing, and so every copy.
 */
const VU_VIEW = 'viewBox="18 10 144 420" preserveAspectRatio="none"';
const VU_DIAL_DEFS = `<svg id="irvu-defs" class="ir-vu" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">`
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
function vuSvg(_v?: PanelVu): string {
  return `<svg ${VU_VIEW} aria-hidden="true"><use href="#irVuBack" x="18" y="10" width="144" height="420"/>`
    + `<g clip-path="url(#ir-vu-lens)"><g class="ir-vu-needle" transform="translate(0 ${vuY(-20)})"><polygon class="ir-vu-glass" points="30,4 86,4 86,8 30,9" fill="rgba(0,0,0,0.32)"/>`
    + `<polygon class="ir-vu-vane" points="26,-3.5 85,-1.8 85,1.8 26,3.5" fill="url(#ir-vu-vane)"/><line x1="28" y1="-1.5" x2="84" y2="-0.8" stroke="#ff9c85" stroke-width="0.8" opacity="0.8"/>`
    + `<rect x="26" y="-7" width="14" height="14" rx="1.5" fill="#7a1509"/></g></g>`
    + `<use href="#irVuFront" x="18" y="10" width="144" height="420"/></svg>`;
}

/** The skirt's and caps' gradients, once in the document (a rack's own copy would go dark while its tab is hidden): [highlight, body, edge] (the plugin's `Cap::colours`). */
const CAPS: Record<Cap, [string, string, string]> = {
  green: ['#34d07d', '#169853', '#0b5c31'],
  yellow: ['#ffea4d', '#e5b800', '#9c7a00'],
  amber: ['#ffbf5a', '#e88a00', '#9c5a00'],
  red: ['#ff664d', '#d93218', '#871908'],
  black: ['#4d525a', '#22252a', '#101215'],
  white: ['#ffffff', '#dce0e4', '#9da3a9'],
};
const grad = (id: string, [hi, body, edge]: [string, string, string], body_at: number, fx: number, fy: number) =>
  `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5" fx="${fx}" fy="${fy}"><stop offset="0" stop-color="${hi}"/><stop offset="${body_at}" stop-color="${body}"/><stop offset="1" stop-color="${edge}"/></radialGradient>`;
const KNOB_DEFS = `<svg class="ir-defs" width="0" height="0" aria-hidden="true"><defs>`
  // the style guide's moulded Bakelite (2026-12-07): skirt #3c4047 → #1d1f23 → #0b0c0e, lit from the top left
  + grad('ir-skirt', ['#3c4047', '#1d1f23', '#0b0c0e'], 0.65, 0.4, 0.35)
  + `<linearGradient id="ir-wing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#15171a"/><stop offset="0.35" stop-color="#3a3d43"/><stop offset="1" stop-color="#0e0f12"/></linearGradient>`
  // the McCurdy themes' light grey Elma knob, as their DR knob's chrome (css/themes/mccurdy-*.css pick these)
  + grad('ir-skirt-grey', ['#f1f5f9', '#b6bec8', '#6b7684'], 0.7, 0.4, 0.35)
  + grad('ir-cap-grey', ['#ffffff', '#cbd5e1', '#8b95a3'], 0.65, 0.35, 0.3)
  // the MXL theme's caps (css/themes/mxl.css picks these; user, 2026-12-10: low ice blue like the VU, mid a darker blue,
  // then orange, the high end purple)
  + grad('ir-cap-ice', ['#e6f6ff', '#8fd3ff', '#3f8fc4'], 0.65, 0.35, 0.3)
  + grad('ir-cap-blue', ['#7fa6ff', '#2752c9', '#122a72'], 0.65, 0.35, 0.3)
  + grad('ir-cap-purple', ['#d6a6ff', '#8a3fd9', '#4a1785'], 0.65, 0.35, 0.3)
  + (Object.keys(CAPS) as Cap[]).map((k) => grad(`ir-cap-${k}`, CAPS[k], 0.65, 0.35, 0.3)).join('')
  // the two-flute knob's barrel, cap rim and flutes (the user's wbs-2flute-knob, 2026-12-09)
  + `<linearGradient id="ir-fl-barrel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b3d40"/><stop offset="0.5" stop-color="#1e1f21"/><stop offset="1" stop-color="#0e0f10"/></linearGradient>`
  + `<linearGradient id="ir-fl-rim" x1="0.2" y1="0.15" x2="0.85" y2="0.85"><stop offset="0" stop-color="#4e5155"/><stop offset="0.5" stop-color="#27292c"/><stop offset="1" stop-color="#121315"/></linearGradient>`
  + `<linearGradient id="ir-fl-left" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#474a4e"/><stop offset="1" stop-color="#282a2d"/></linearGradient>`
  + `<linearGradient id="ir-fl-right" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35373a"/><stop offset="1" stop-color="#18191b"/></linearGradient>`
  + VU_DEFS
  + `</defs></svg>`;

function ctlHtml(f: InsertFace, c: Ctl, s: Record<string, Setting>): string {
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

/** One step of a stepped knob as a fraction of its travel (a switch moves a whole position per notch). */
const oneStep = (c: Ctl | undefined) => (c?.kind === 'knob' && c.step && !c.log ? c.step / (c.max - c.min) : 0);

/** A panel knob's angle: 300° of travel (the M466 / M467 drawings), or its own `arc`. */
const PANEL_TRAVEL = 300;
const panelAngle = (t: number, k?: Pick<PanelKnob, 'arc'>) => {
  const [a, b] = k?.arc ?? [-PANEL_TRAVEL / 2, PANEL_TRAVEL / 2];
  return a + (b - a) * Math.max(0, Math.min(1, t));
};
/** the scale's minus a true minus sign, never a hyphen (the style guide) */
const minus = (s: string) => s.replace(/^-/, '−');
/** the panel's size round a knob (its legends included), in mm from its centre */
const knobReach = (k: PanelKnob) => Math.max(k.d / 2 + 5.2, (k.scaleR ?? 0) + 2.6);

/**
 * A knob on a panel, in mm, after the 400-series style guide (user, 2026-12-07; the M402B's winged and non-winged
 * concentric knobs): moulded black Bakelite lit from the top left, no flutes. Non-winged: a flanged base, a stepped
 * bevel (0.8), the raised cap (0.68) and a white index line from the centre to the cap's edge. Winged (`wing`): the
 * skirt with a tapered tab each side, the white pointer on the reading tab, a moulded rib on the other, its recessed
 * collar (0.7) for the small knob that sits on it (`onRing`: that knob's cap alone). Line ticks and the legends in
 * the panel's silkscreen ink round it.
 */
/** The Elma skirt's ribbed edge (user, 2026-12-08: "should be the ribbed elma", "like this but smaller"): `n` small
 *  rounded ribs round a circle of radius r, the grooves between them `depth` in. Centred on 0 0. */
export function ribbedEdge(r: number, n = 24, depth = 0.06): string {
  const pt = (rr: number, a: number) => `${(rr * Math.sin(a)).toFixed(3)} ${(-rr * Math.cos(a)).toFixed(3)}`;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 0.6) / n) * 2 * Math.PI, a2 = ((i + 1) / n) * 2 * Math.PI;
    d += `${i ? 'L' : 'M'}${pt(r, a0)} A${r} ${r} 0 0 1 ${pt(r, a1)} Q${pt(r * (1 - 2 * depth), (a1 + a2) / 2)} ${pt(r, a2)} `;
  }
  return `${d}Z`;
}
/** The small black ribbed Elma knob for strips (pans, auxes, SENS): viewBox centred on 0 0; its `.ir-turn` parts turn by
 *  --rot on the host (web-router.css .wr-pan). The McCurdy themes repaint it as their grey knob (.ir-knob rules). */
export function elmaKnobSvg(cap: Cap = 'black'): string {
  return `<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle class="ir-shadow" cx="0.4" cy="0.9" r="10.6"/>`
    + `<g class="ir-turn"><path class="ir-skirt" d="${ribbedEdge(10.4)}" fill="url(#ir-skirt)"/></g>`
    + `<circle class="ir-inner" r="8.3"/><circle class="ir-cap" r="7" fill="url(#ir-cap-${cap})"/>`
    + `<g class="ir-turn ir-ptr ir-ptr-${cap}"><line x1="0" y1="-1.6" x2="0" y2="-7"/></g></svg>`;
}
function panelKnobSvg(k: PanelKnob, t: number): string {
  const r = k.d / 2, R = knobReach(k), lr = k.scaleR ?? r + 3.5;
  const at = (a: number, rr: number) => { const b = (a * Math.PI) / 180; return [rr * Math.sin(b), -rr * Math.cos(b)].map((n) => n.toFixed(2)); };
  const n = k.ticks ?? 11;
  const t0 = k.scaleR ? lr - 2.4 : r + 0.6, t1 = k.scaleR ? lr - 1.2 : r + 1.7;
  // one path for the ticks (#65), not a <line> each
  const ticks = n > 1 ? `<path d="${Array.from({ length: n }, (_, i) => { const a = panelAngle(i / (n - 1), k), [x1, y1] = at(a, t0), [x2, y2] = at(a, t1); return `M${x1} ${y1}L${x2} ${y2}`; }).join('')}"/>` : '';
  const legends = k.scale.map(([v, s]) => { const [x, y] = at(panelAngle(toT(k, v), k), lr); return `<text x="${x}" y="${y}">${esc(minus(s))}</text>`; }).join('');
  const rot = `transform="rotate(${panelAngle(t, k).toFixed(1)})"`;
  const cap = k.cap ?? 'black';
  const f = (n: number) => (n * r).toFixed(2);
  const ptr = (len: number) => `<g class="ir-rot ir-ptr ir-ptr-${cap}" ${rot}><line x1="0" y1="0" x2="0" y2="${f(-len)}"/></g>`;
  let body: string;
  if (k.flute) {
    // the pasted knob drawn at radius 41: scaled to this one's
    const u = (n: number) => ((n * r) / 41).toFixed(2);
    const ribs = `<path fill="none" d="${Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, sx = Math.sin(a), cy = -Math.cos(a); return `M${u(40.5 * sx)} ${u(40.5 * cy)}L${u(33 * sx)} ${u(33 * cy)}`; }).join('')}"/>`;
    body = `<ellipse class="ir-fl-shadow" cx="${u(4)}" cy="${u(7)}" rx="${u(42)}" ry="${u(41)}"/>`
      + `<g class="ir-rot" ${rot}><circle r="${u(41)}" fill="url(#ir-fl-barrel)" stroke="#111213" stroke-width="${u(1.2)}"/>`
      + `<g class="ir-fl-ribs" stroke="#404347" stroke-width="${u(2.4)}" stroke-linecap="round">${ribs}</g>`
      + `<circle r="${u(33.5)}" fill="url(#ir-fl-rim)" stroke="#55585c" stroke-width="${u(0.9)}"/>`
      + `<path d="M0 ${u(-32.5)} A${u(32.5)} ${u(32.5)} 0 0 0 0 ${u(32.5)} Z" fill="url(#ir-fl-left)"/><path d="M0 ${u(-32.5)} A${u(32.5)} ${u(32.5)} 0 0 1 0 ${u(32.5)} Z" fill="url(#ir-fl-right)"/>`
      + `<line x1="0" y1="${u(-32.5)}" x2="0" y2="${u(32.5)}" stroke="#5b5e63" stroke-width="${u(1.2)}"/>`
      + `<circle class="ir-fl-dot" cy="${u(-16.5)}" r="${u(5.8)}" fill="#f2f3ef" stroke="#18191b" stroke-width="${u(0.6)}"/></g>`;
  } else if (k.barrel) {
    // the DR knob drawn at radius 50 (ribs 10 wide to 50, barrel 47, cap 41): scaled to this one's
    const u = (n: number) => ((n * r) / 50).toFixed(2);
    const ribs = Array.from({ length: 7 }, (_, i) => `<rect x="${u(-5)}" y="${u(-50)}" width="${u(10)}" height="${u(100)}" rx="${u(4)}" transform="rotate(${(i * 25.7).toFixed(1)})"/>`).join('');
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(r + 0.3).toFixed(2)}"/>`
      + `<g class="ir-rot" ${rot}><g class="ir-barrel" fill="url(#ir-skirt)" stroke="#0b0c0d" stroke-width="${u(0.8)}"><circle r="${u(47)}"/>${ribs}</g></g>`
      + `<circle class="ir-inner" r="${u(41.5)}"/><circle class="ir-cap" r="${u(39)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${u(38)}"/>${ptr(0.78)}`;
  } else if (k.onRing) {
    body = `<circle class="ir-cap ir-grip" r="${f(1)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${f(0.96)}"/>${ptr(0.9)}`;
  } else if (k.wing) {
    // the tabs (the guide's 200-unit knob: skirt 68, tab ±8 at 84 to ±5 at 56), the white pointer on the reading one
    const tab = (dir: 1 | -1) => `<polygon class="ir-wing" points="${f(-0.118)},${f(-1.235 * dir)} ${f(0.118)},${f(-1.235 * dir)} ${f(0.074)},${f(-0.824 * dir)} ${f(-0.074)},${f(-0.824 * dir)}" fill="url(#ir-wing)"/>`;
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(r + 0.3).toFixed(2)}"/>`
      + `<g class="ir-rot" ${rot}>${tab(1)}${tab(-1)}<line class="ir-wing-ptr" x1="0" y1="${f(-1.206)}" x2="0" y2="${f(-0.868)}"/><line class="ir-wing-rib" x1="0" y1="${f(0.868)}" x2="0" y2="${f(1.206)}"/></g>`
      + `<circle class="ir-skirt" r="${f(1)}" fill="url(#ir-skirt)"/><circle class="ir-hilite" r="${f(0.972)}"/>`
      + `<circle class="ir-inner" r="${f(0.705)}"/>`;
  } else {
    body = `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${(r + 0.3).toFixed(2)}"/><g class="ir-rot" ${rot}><path class="ir-skirt" d="${ribbedEdge(r, Math.max(18, Math.round(r * 5)))}" fill="url(#ir-skirt)"/></g>`
      + `<circle class="ir-inner" r="${f(0.8)}"/><circle class="ir-cap" r="${f(0.68)}" fill="url(#ir-cap-${cap})"/><circle class="ir-hilite" r="${f(0.66)}"/>${ptr(0.66)}`;
  }
  return `<svg viewBox="${-R} ${-R} ${2 * R} ${2 * R}" aria-hidden="true"><g class="ir-ticks">${ticks}</g><g class="ir-scale${k.small ? ' ir-scale-small' : ''}">${legends}</g>${body}</svg>`;
}

/** The vane's ballistics (the movement's spring and damping): where it is and how fast it moves, per meter. */
const vanes = new WeakMap<Element, { y: number; v: number; t: number }>();
/** Moves a VU's vane a frame on; true while it is still moving (at rest, nothing is written) */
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

/** Every module face's lettering 2 pt larger than drawn (user, 2026-12-06: "the text should be bumped up 2pt across all
 *  module faces"): 2 pt in the panel's millimetres. */
export const FACE_BUMP = (2 * 25.4) / 72;

/** The module's own panel, every part where its repo puts it. */
export function panelHtml(f: Pick<InsertFace, 'id'>, p: Panel, s: Record<string, Setting>, html?: Record<string, string>): string {
  const span = p.top - p.bottom;
  const pos = ([x, y]: At) => `left:${((x / p.w) * 100).toFixed(2)}%;top:${(((p.top - y) / span) * 100).toFixed(2)}%`;
  const mm = (n: number) => `calc(var(--u) * ${n})`;
  const data = (key: string) => `data-ir-mod="${f.id}" data-ir-key="${key}"`;
  // a wire runs straight across or down the panel, from one part's centre to the other's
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
        return `<div class="ir-p ir-knob ir-pknob${i.onRing ? ' ir-on-ring' : ''}" ${data(i.key)} data-ir-kind="knob" tabindex="0" role="slider" aria-label="${esc(i.label)}" aria-valuemin="${i.min}" aria-valuemax="${i.max}" aria-valuenow="${v}" title="${esc(`${i.label} ${fmtOf(i)(v)}`)}" style="${pos(i.at)};width:${size};height:${size}">${panelKnobSvg(i, toT(i, v))}</div>`;
      }
      case 'push': {
        const on = i.value === undefined ? !!s[i.key] : s[i.key] === i.value;
        const kind = i.value === undefined ? 'data-ir-kind="key"' : `data-ir-kind="radio" data-ir-val="${i.value}"`;
        const lamp = i.lamp !== undefined ? ` data-ir-lamp="${esc(i.lamp)}" data-ir-when=""` : '';
        const legend = i.legend ? `<span class="ir-push-legend" style="font-size:${mm(i.d * 0.24)}">${i.legend.map(esc).join('<br>')}</span>` : '';
        return `<button type="button" class="ir-p ir-push ir-push-${i.colour}${i.square ? ' ir-push-sq' : ''}${on ? ' active' : ''}" ${data(i.key)} ${kind}${lamp} aria-pressed="${on}" aria-label="${esc(i.label)}" title="${esc(i.label)}" style="${pos(i.at)};width:${mm(i.d)};height:${mm(i.d)}">${legend}</button>`;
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
        // sized from the panel's width only (never its height): the same VU on every module (vuSize)
        return `<div class="ir-p ir-vu" data-ir-vu="${esc(i.meter)}" style="${pos(i.at)};width:calc(100cqw * ${(i.w / p.w).toFixed(5)});height:calc(100cqw * ${(i.h / p.w).toFixed(5)})">${vuSvg(i)}</div>`;
      default:
        return '';
    }
  }).join('');
  return `<div class="ir-panel" style="--u:min(calc(100cqw / ${p.w}), calc(100cqh / ${span}))">`
    + `${parts}</div>`;
}

/** each module's last TAP press (performance.now) */
const taps = new Map<string, number>();

/** A rack module's output flow (the TAP's racks.rs out_flow_id). */
const rackFlowId = (id: string) => `wbs-rack-${id.toLowerCase().replace('.', '-')}`;
/** A channel's name: the 5.1 / 7.1 layouts by their speakers, any other count by number. */
const LAYOUTS: Record<number, string[]> = { 2: ['L', 'R'], 6: ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'], 8: ['L', 'R', 'C', 'LFE', 'Ls', 'Rs', 'Lrs', 'Rrs'] };
const chName = (c: number, n: number) => LAYOUTS[n]?.[c] ?? `${c + 1}`;
/** dBFS → a bar's height, -60 … 0. */
const barH = (db: number) => `${Math.max(0, Math.min(100, ((db + 60) / 60) * 100)).toFixed(0)}%`;

/** One module's face. */
/**
 * The RECEIVER hidden in the screw under its module (user, 2026-12-05: "this should all be hidden in the screw"):
 * the slot below a module is only its screw; a click on it opens the receiver (flow, what it transmits, the
 * monitor) over the module's foot, another closes it. Which are open survives the rack being drawn again.
 */
const rxOpen = new Set<string>();
/** The screw that hides a module's RECEIVER, for any rack whose slots carry one (TURRET, INTERCOM too): `id` the
 *  slot's own key, `said` what it receives (its tooltip). */
export const rxScrew = (id: string, said: string, err = false): string =>
  `<button type="button" class="ir-rx-screw${err ? ' ir-rx-err' : ''}" data-ir-rx-screw="${esc(id)}" aria-expanded="${rxOpen.has(id)}" title="${esc(`RECEIVER: ${said}`)}" aria-label="${esc(`${id} receiver: ${said}`)}"></button>`;
/** ' ir-rx-open' on a slot whose receiver is open */
export const rxSlotOpen = (id: string): string => (rxOpen.has(id) ? ' ir-rx-open' : '');
/** A click on a receiver's screw: open or close it. True when it was one. */
export function rxScrewClick(e: Event): boolean {
  const screw = (e.target as HTMLElement).closest<HTMLElement>('[data-ir-rx-screw]');
  if (!screw) return false;
  const id = screw.dataset.irRxScrew!;
  const open = !rxOpen.delete(id);
  if (open) rxOpen.add(id);
  screw.closest('.ir-slot')?.classList.toggle('ir-rx-open', open);
  screw.setAttribute('aria-expanded', String(open));
  return true;
}

/** Each module's rack and channel ID (user, 2026-12-09: "they each need a rack and channel ID"): the rack's code, its
 *  rack number and the module's place in it ("EQ2·3"), at the foot's bottom left. Set as a rack draws (InsertRack). */
const modIds = new Map<string, string>();
export const modIdHtml = (id: string | undefined) => (id ? `<div class="mod-id" aria-hidden="true">${id}</div>` : '');
/** number `faces` rack by rack: a new rack at a rackBreak, or after ten modules (from rack `rack`, `ch` places used) */
function numberRacks(faces: InsertFace[], code: string, rack = 1, ch = 0): void {
  for (const f of faces) {
    if ((f.rackBreak && ch) || ch >= 10) { rack++; ch = 0; }
    ch++;
    modIds.set(f.id, `${code}${rack}·${ch}`);
  }
}

/** A module's RECEIVER (its source pick, what it transmits, IN/OUT bars) and the screw that opens it on the rack; in
 *  the deep view the INPUT circuit card carries the receiver itself (user, 2026-12-10: "details about the reciever and
 *  the reciver selection shall be in the circuit card") */
function rxParts(f: InsertFace): { receiver: string; screw: string } {
  const m = racks.live(f.id);
  const own = rackFlowId(f.id);
  // the flows' options built once, shared by every module's picker; the picked one alone until it opens (#65)
  const kHz = { title: (x: RackFlow) => `${x.domain} · ${x.channels} ch · ${x.rate / 1000} kHz` };
  const { attr: optsAttr, opts } = flowOptions('ir-rx', () => false, m?.source, kHz, own);
  const lost = m && !racks.flows.some((x) => x.id === m.source) ? `<option value="${esc(m.source)}" selected>${esc(m.source_label || m.source)}</option>` : '';
  const bars = (io: string) => `<div class="ir-mon-row" data-io="${io}">${Array.from({ length: m?.channels || 6 }, (_, c) => `<i title="${esc(chName(c, m?.channels || 6))}"></i>`).join('')}</div>`;
  // the receiver sits above the module, not on its face (user, 2026-12-03: "this should be above the module")
  // a keyed module (the M467 gate) has a KEY input too: what opens it, itself unless another flow is picked
  // (user, 2026-12-04: "the Gate needs a key input" … "default is itself")
  const keyed = f.keyed || !!m?.keyed;
  const key = m?.key ?? '';
  const keyLost = key && !racks.flows.some((x) => x.id === key) ? `<option value="${esc(key)}" selected>${esc(m?.key_label || key)}</option>` : '';
  const { attr: keyAttr, opts: keyOpts } = flowOptions('ir-key', () => false, key, { ...kHz, prefix: 'KEY ' }, own);
  const keyPick = keyed
    ? `<select class="ir-rx-pick ir-key-pick"${keyAttr} data-ir-key-rx="${f.id}" aria-label="${esc(`${f.id} KEY: what opens the gate`)}" title="KEY: what opens the gate"${m ? '' : ' disabled'}><option value="">KEY: itself</option>${keyLost}${keyOpts}</select>`
    : '';
  const said = m?.error || (m ? `${m.source_label || m.source || 'receiving'}${m.out_label ? ` → ${m.out_label}` : ''}` : racks.online ? 'receiving nothing' : 'needs the Ward-Beck Audio Tap');
  const screw = `<button type="button" class="ir-rx-screw${m ? ' ir-rx-live' : ''}${m?.error ? ' ir-rx-err' : ''}" data-ir-rx-screw="${f.id}" aria-expanded="${rxOpen.has(f.id)}" title="${esc(`RECEIVER: ${said}`)}" aria-label="${esc(`${f.id} receiver: ${said}`)}"></button>`;
  const receiver = `<div class="wbs-mod-grp ir-rx${keyed ? ' ir-rx-keyed' : ''}" data-title="RECEIVER">
      <select class="ir-rx-pick"${optsAttr} data-ir-rx="${f.id}" aria-label="${esc(`${f.id} receives`)}"${racks.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it runs the racks"'}><option value="">${racks.online ? '— none —' : 'no TAP'}</option>${lost}${opts}</select>${keyPick}
      <div class="ir-tx${m?.error ? ' ir-tx-err' : ''}${racks.online ? '' : ' ir-tx-note'}" title="${esc(m?.error || (m?.out_flow ? `transmits ${m.out_flow}` : racks.online ? '' : 'The Ward-Beck Audio Tap runs the racks: start it to put this module on a router input'))}">${esc(m?.error || m?.out_label || (racks.online ? '' : 'needs the Ward-Beck Audio Tap'))}</div>
      <div class="ir-mon${m ? '' : ' wbs-dim'}" data-ir-mon="${f.id}" title="IN above, OUT below: a bar per channel">${bars('in')}${bars('out')}</div>
    </div>`;
  return { receiver, screw };
}

function faceHtml(f: InsertFace): string {
  if (f.follows) return meterFaceHtml(f);
  const m = racks.live(f.id);
  const s = racks.settingsOf(f.id); // receiving nothing: the panel's own defaults
  const info = inserts.modules.find((x) => x.id === modelOf(f.id));
  const row = m ? 0 : -1;
  const { receiver, screw } = rxParts(f);
  const groups = f.groups.map((g) => {
    const knobs = g.ctls.filter((c) => c.kind === 'knob' || c.kind === 'steps');
    const keys = g.ctls.filter((c) => c.kind === 'key' || c.kind === 'choice');
    return `<div class="wbs-mod-grp${row < 0 ? ' ir-idle' : ''}" data-title="${esc(g.title)}">
      ${keys.length ? `<div class="wbs-keys" style="--wbs-keys:${Math.min(3, keys.reduce((n, c) => n + (c.kind === 'choice' ? c.choices.length : 1), 0))}">${keys.map((c) => ctlHtml(f, c, s)).join('')}</div>` : ''}
      ${knobs.length ? `<div class="ir-knobs">${knobs.map((c) => ctlHtml(f, c, s)).join('')}</div>` : ''}
    </div>`;
  }).join('');
  const lamps = f.lamps?.length
    ? `<div class="wbs-mod-grp ir-lamps${row < 0 ? ' ir-idle' : ''}">${f.lamps.map(([k, l, col]) => `<span class="ir-lamp ir-lamp-${col}" data-ir-lamp="${k}"><i></i>${esc(l)}</span>`).join('')}</div>`
    : '';
  const inKey = f.inKey
    ? `<button type="button" class="wbs-key wbs-key-power${s[f.inKey] ? ' active' : ''}" data-ir-mod="${f.id}" data-ir-key="${f.inKey}" data-ir-kind="key" aria-pressed="${!!s[f.inKey]}" title="Switch the ${f.id} in / out">IN</button>`
    : '';
  return `<div class="ir-slot${rxOpen.has(f.id) ? ' ir-rx-open' : ''}" data-rack-units="1"${f.rackBreak ? ' data-rack-break="rack"' : ''}>${receiver}${screw}<section class="wbs-mod ir-mod" data-ir-face="${f.id}" aria-label="${esc(`${f.id.replace('.', ' #')} ${info?.name ?? f.label}`)}" title="${esc(`${info?.name ?? f.label}${info ? ` (${info.year})` : ''}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i>${f.follows ? `<span>${esc(f.model ?? modelOf(f.id))}</span>` /* a meter with no settings: the hold is its Module page (module-page.ts) */
      : `<span data-hold="600" tabindex="0" role="button" title="HOLD: SETTINGS" aria-label="${esc(`${f.model ?? modelOf(f.id)} settings`)}">${esc(f.model ?? modelOf(f.id))}</span>`}</div>
    <div class="wbs-mod-does">${esc(f.label)}</div>${modIdHtml(modIds.get(f.id))}
    ${f.panel ? `<div class="wbs-mod-grp ir-panel-grp${row < 0 ? ' ir-idle' : ''}">${panelHtml(f, f.panel, s, f.html?.(s))}</div>` : `${lamps}${groups}
    <div class="ir-foot${row < 0 ? ' ir-idle' : ''}">${inKey}</div>`}
  </section></div>`;
}

/** A meter module beside another: its panel only, its keys its own, dim while the module it follows receives nothing. */
function meterFaceHtml(f: InsertFace): string {
  const idle = !racks.live(f.follows!);
  return `<div class="ir-slot" data-rack-units="1"${f.rackBreak ? ' data-rack-break="rack"' : ''}><section class="wbs-mod ir-mod" data-ir-face="${f.id}" data-ir-follows="${f.follows}" aria-label="${esc(`${f.id.replace('.', ' #')} ${f.label} of ${f.follows}`)}" title="${esc(`${f.label}: ${f.follows}'s meter`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(f.model ?? modelOf(f.id))}</span></div>
    <div class="wbs-mod-does">${esc(f.label)}</div>${modIdHtml(modIds.get(f.id))}
    ${f.panel ? `<div class="wbs-mod-grp ir-panel-grp${idle ? ' ir-idle' : ''}">${(() => { const s = { ...racks.settingsOf(f.follows!), ...localOf(f) }; return panelHtml(f, f.panel, s, f.html?.(s)); })()}</div>` : ''}
  </section></div>`;
}

/** The knobs' and the VU's gradients, once in the document (other racks' faces draw with them too). */
export function installKnobDefs(): void {
  if (!document.getElementById('ir-skirt')) document.body.insertAdjacentHTML('beforeend', KNOB_DEFS);
  if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFS);
  if (!document.getElementById('irvu-defs')) document.body.insertAdjacentHTML('beforeend', VU_DIAL_DEFS);
}

/**
 * A rack of faces in another view's bay (the INTERCOM's turret chains, COMS.WBSps.ca; user, 2026-12-10: "Right beside
 * each announcer turret I would like an EQ and Compressor and GATE"): the rack's element is a display: contents
 * wrapper in the host's bay, so its faces are drawn bare (no bay of their own) and laid out with the host's modules.
 */
export interface InsertHost {
  /** the element whose showing wakes the rack (its own element has no box to watch) */
  seen: HTMLElement;
  /** the modules' IDs: the rack number and the places the host's module takes before the first face */
  rack?: number;
  places?: number;
  /** the deep view stands in the host's module's place: the break that module carries (rack-ratio.ts) */
  deepBreak?: 'rack' | 'page';
  /** the deep settings opened (the module's id) or closed (null), before the rack draws them */
  onDeep?: (id: string | null) => void;
}

/** Draws a rack of `faces` into `el` and drives it (`host`: inside another view's bay, InsertHost). */
export class InsertRack {
  /** the module whose deep settings are open (null: the rack) */
  private deep: string | null = null;
  private holdTimer = 0;
  /** what the lamps last drew from: racks' poll count, the rack's element, a vane still moving */
  private stamp = -1;
  private drawn: Element | null = null;
  private moving = false;
  /** `code`: the rack's short name on each module's ID (EQ, DYN, FX) */
  constructor(private el: HTMLElement, private faces: InsertFace[], code = '', private host?: InsertHost) { numberRacks(faces, code, host?.rack, host?.places); }
  /** what is watched for showing: the rack's element, or the host's */
  private get seen(): HTMLElement { return this.host?.seen ?? this.el; }
  /** the deep settings of `id` open (null: closed), the host told first */
  private setDeep(id: string | null): void {
    if (id === this.deep) return;
    this.deep = id;
    this.host?.onDeep?.(id);
  }

  /** Hold the model number: the deep settings open (or close). */
  private hold(e: PointerEvent): boolean {
    const model = (e.target as HTMLElement).closest<HTMLElement>('.wbs-mod-top > span:last-child');
    const id = model?.closest<HTMLElement>('[data-ir-face]')?.dataset.irFace;
    if (!model || !id || e.button !== 0 || this.faces.some((x) => x.id === id && x.follows)) return false;
    model.classList.add('ir-holding');
    const stop = () => { window.clearTimeout(this.holdTimer); model.classList.remove('ir-holding'); };
    this.holdTimer = window.setTimeout(() => { stop(); this.openDeep(this.deep === id ? null : id); }, 600);
    model.addEventListener('pointerup', stop, { once: true });
    model.addEventListener('pointerleave', stop, { once: true });
    model.addEventListener('pointercancel', stop, { once: true });
    return true;
  }

  private openDeep(id: string | null): void {
    this.setDeep(id);
    this.render();
    // its own address (user, 2026-12-05: "this needs a URL"): #filters/mxl/m462, a refresh or a link opens it again
    const [view = '', skin = ''] = location.hash.slice(1).split('/');
    const want = `#${view}${skin || id ? `/${skin}` : ''}${id ? `/${id.toLowerCase()}` : ''}`;
    if (view && location.hash !== want) history.replaceState(null, '', `${location.pathname}${location.search}${want}`);
  }

  /** The address's module (#filters/mxl/m462.2), if it is one of this rack's: its deep settings open, else closed. */
  private fromAddress(): void {
    const named = (location.hash.slice(1).split('/')[2] ?? '').toLowerCase();
    const f = named ? this.faces.find((x) => x.id.toLowerCase() === named) : undefined;
    const want = f?.id ?? (this.deep && !named ? null : this.deep);
    if (want !== this.deep) { this.setDeep(want); this.render(); }
  }

  build(): this {
    installKnobDefs();
    // off screen no work (#66, a trace 2026-12-11: every hidden insert rack drew its HTML again on each poll, ~0.2 s):
    // a change while hidden is drawn when the rack shows
    racks.onChange(() => { if (isShown(this.seen)) this.render(); else this.owed = true; });
    onShown(this.seen, (on) => { if (on && this.owed) { this.owed = false; this.render(); } });
    racks.watch(this.seen); // lazy: polled only while on screen
    void inserts.whenReady().then(() => this.render()); // the panels' defaults
    this.fromAddress();
    this.render();
    window.addEventListener('hashchange', () => this.fromAddress());
    window.addEventListener('xtm-address', () => this.fromAddress());
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('change', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-ir-rx]');
      if (t) racks.receive(t.dataset.irRx!, t.value);
      const k = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-ir-key-rx]');
      if (k) racks.key(k.dataset.irKeyRx!, k.value);
    });
    this.el.addEventListener('dblclick', (e) => this.reset(e));
    this.el.addEventListener('pointerdown', (e) => { if (!this.hold(e)) this.drag(e); });
    this.el.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    this.el.addEventListener('keydown', (e) => this.keys(e));
    // the deep settings: a typed value or a word chosen; Escape back to the rack
    this.el.addEventListener('change', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement>('[data-deep-key]');
      const v = t && deepValue(t);
      if (v) { racks.set(v[0], { [v[1]]: v[2] }); this.render(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.deep && this.seen.offsetParent !== null) this.openDeep(null); });
    // lazy: the lamps' frame loop only while on screen, and drawn only when the TAP said something new, the rack was
    // drawn again, or a vane is still on its way
    shownFrames(this.seen, () => {
      // in a host's bay: nothing while its faces are on another of the host's tabs (rack-ratio.ts .rack-spill)
      if (this.host && this.el.querySelector('.ir-slot')?.classList.contains('rack-spill')) return;
      if (racks.stamp === this.stamp && !this.moving && this.el.firstElementChild === this.drawn) return;
      this.stamp = racks.stamp;
      this.drawn = this.el.firstElementChild;
      this.moving = this.lamps();
    });
    registerApiHover((el) => this.apiOf(el));
    return this;
  }

  /** What a control is on the Audio Tap, for the card a resting pointer opens (src/app/api-hover.ts). */
  private apiOf(el: Element): ApiTarget | null {
    if (!this.el.contains(el)) return null;
    const mod = el.closest<HTMLElement>('[data-ir-face]') ?? el.closest('.ir-slot')?.querySelector<HTMLElement>('[data-ir-face]');
    const id = (el as HTMLElement).dataset?.irMod ?? (el as HTMLElement).dataset?.irRx;
    if (!id || !mod) return null;
    const module = mod.getAttribute('aria-label') ?? id;
    const does = mod.title || undefined;
    if (el.matches('select[data-ir-rx]')) {
      const m = racks.live(id);
      return { module, does, control: 'RECEIVER', value: m?.source_label || m?.source || 'nothing', range: 'any MXL flow: GET /api/racks/flows',
        method: 'POST', path: '/api/racks', body: { id, source: (el as HTMLSelectElement).value || '<flow id>' }, read: `/api/racks → racks["${id}"].source` };
    }
    const key = (el as HTMLElement).dataset.irKey;
    if (!key) return null;
    const c = this.ctl(id, key);
    const now = racks.settingsOf(id)[key];
    const kind = (el as HTMLElement).dataset.irKind;
    let send: unknown = now, range: string | undefined;
    if (kind === 'choice') send = (el as HTMLElement).dataset.irVal;
    else if (kind === 'radio') send = +(el as HTMLElement).dataset.irVal!;
    else if (kind === 'key') { send = !now; range = 'true | false'; }
    if (c && c.kind === 'knob') range = `${c.min} … ${c.max}${c.unit ? ` ${c.unit}` : ''}${c.log ? ' (log)' : ''}`;
    else if (c && c.kind === 'steps') range = `0 … ${c.legends.length - 1}: ${c.legends.join(' · ')}`;
    else if (c && c.kind === 'choice') range = c.choices.map(([v]) => v).join(' | ');
    const label = c?.label ?? (el as HTMLElement).getAttribute('aria-label') ?? key;
    return { module, does, control: label, value: String(now ?? '—'), range,
      method: 'POST', path: '/api/racks',
      ...(key === 'key_db' ? { body: { id, key_db: send }, read: `/api/racks → racks["${id}"].key_db` }
        : { body: { id, settings: { [key]: send } }, read: `/api/racks → racks["${id}"].settings.${key}` }) };
  }

  /** a change seen while the rack was hidden */
  private owed = false;
  private render(): void {
    if (this.dragging) return; // the knob being turned keeps its element
    // a value being typed keeps its field
    const a = document.activeElement;
    if (a && this.el.contains(a) && a.matches('input')) return;
    // the keyboard's place is kept through a redraw (product review 2.7): the same reachable thing, counted in order
    const REACH = 'button, select, a[href], [tabindex="0"]';
    const at = a && this.el.contains(a) ? [...this.el.querySelectorAll(REACH)].indexOf(a) : -1;
    const refocus = () => { if (at >= 0 && document.activeElement === document.body) this.el.querySelectorAll<HTMLElement>(REACH)[at]?.focus({ preventScroll: true }); };
    const f = this.deep ? this.faces.find((x) => x.id === this.deep) : undefined;
    if (!f) {
      const faces = this.faces.map((x) => faceHtml(x) + (x.after?.() ?? '')).join('');
      // only the modules that changed are drawn again (rack-patch.ts)
      patchRack(this.el, this.host ? faces : `<div class="wbs-bay ir-bay">${faces}</div>`);
      refocus();
      return;
    }
    if (this.host) {
      // in a host's bay: the module where the host's module stood (its break), its deep settings the rest of that rack
      const brk = this.host.deepBreak;
      const face = faceHtml({ ...f, rackBreak: !!brk }).replace('data-rack-break="rack"', `data-rack-break="${brk ?? 'rack'}"`);
      this.el.innerHTML = `${face}${deepHtml(f, (c, v) => ctlHtml(f, c, { [c.key]: v }), () => vuSvg({} as PanelVu), f.follows ? '' : rxParts(f).receiver)}`;
      paintCurve(this.el, f.id);
      refocus();
      return;
    }
    // the module in the rack's first place, its deep settings over the rest
    this.el.innerHTML = `<div class="wbs-bay ir-bay ir-deep-on">${faceHtml(f)}${deepHtml(f, (c, v) => ctlHtml(f, c, { [c.key]: v }), () => vuSvg({} as PanelVu), f.follows ? '' : rxParts(f).receiver)}</div>`;
    paintCurve(this.el, f.id);
    refocus();
  }

  /** a module's settings: a meter module's own (kept in this browser), any other's from the TAP; null if receiving nothing */
  private settingsOf(id: string): Record<string, Setting> | null {
    const mf = this.faces.find((x) => x.id === id && x.follows);
    return mf ? localOf(mf) : racks.live(id)?.settings ?? null;
  }
  /** writes a setting: a meter module's here (false: nothing re-rendered), any other's to the TAP (racks.set) */
  private write(id: string, key: string, v: Setting): boolean {
    const mf = this.faces.find((x) => x.id === id && x.follows);
    if (!mf) return !!racks.set(id, { [key]: v });
    setLocal(mf, key, v);
    return false;
  }

  private ctl(id: string, key: string): Ctl | undefined {
    const f = this.faces.find((f) => f.id === id);
    return [...(f?.groups.flatMap((g) => g.ctls) ?? []), ...(f?.panel?.items.filter((i): i is PanelKnob => i.kind === 'knob') ?? []), ...PRE_CTLS].find((c) => c.key === key);
  }

  private click(e: Event): void {
    if (rxScrewClick(e)) return;
    // a module's masking tape: written on, coloured or drawn on (its face's own store)
    const tape = (e.target as HTMLElement).closest<HTMLElement>('.mtape[data-mtape]');
    const tf = tape && this.faces.find((x) => x.id === tape.closest<HTMLElement>('[data-ir-face]')?.dataset.irFace);
    if (tape && tf?.tapes) { e.stopPropagation(); editTape(tape, tf.tapes, () => this.render(), tf.tapeMax ?? 12); return; }
    if ((e.target as HTMLElement).closest('[data-deep-close]')) return this.openDeep(null);
    const flag = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-deep-key]');
    const fv = flag && deepValue(flag);
    if (fv) { racks.set(fv[0], { [fv[1]]: fv[2] }); this.render(); return; }
    const t = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-mod]');
    if (!t) return;
    const id = t.dataset.irMod!;
    // a meter module's keys are its own (kept here), whatever the module it follows is doing
    const mf = this.faces.find((x) => x.id === id && x.follows);
    if (mf) {
      const key = t.dataset.irKey!;
      setLocal(mf, key, t.dataset.irKind === 'radio' ? +t.dataset.irVal! : !localOf(mf)[key]);
      this.render();
      return;
    }
    const m = racks.live(id);
    if (!m) return; // receiving nothing: nothing to switch
    const key = t.dataset.irKey!;
    if (t.dataset.irKind === 'step') {
      const lo = +(t.dataset.irMin ?? -Infinity), hi = +(t.dataset.irMax ?? Infinity);
      racks.set(id, { [key]: Math.max(lo, Math.min(hi, +(m.settings[key] ?? 0) + +t.dataset.irStep!)) });
    } else if (t.dataset.irKind === 'tap') {
      // TAP: the time between two presses (user, 2026-12-09: "a tap feature"), within the setting's range
      const now = performance.now(), last = taps.get(id) ?? 0, dt = Math.round(now - last);
      taps.set(id, now);
      if (dt >= +(t.dataset.irMin ?? 1) && dt <= +(t.dataset.irMax ?? 1000)) racks.set(id, { [key]: dt });
    } else if (t.dataset.irKind === 'choice') racks.set(id, { [key]: t.dataset.irVal! });
    else if (t.dataset.irKind === 'radio') racks.set(id, { [key]: +t.dataset.irVal! });
    else racks.set(id, { [key]: !m.settings[key] });
    this.render();
  }

  /** a knob's value from its control, after a step of `dt` (knobs: a fraction of the travel; steps: positions) */
  private turn(knob: HTMLElement, dt: number, from?: number): void {
    const id = knob.dataset.irMod!, key = knob.dataset.irKey!;
    const c = this.ctl(id, key);
    const p = this.settingsOf(id);
    if (!c || !p) return;
    const words = c.kind === 'knob' ? (c as PanelKnob).values : undefined;
    const cur = words ? Math.max(0, words.indexOf(String(p[key]))) : typeof p[key] === 'number' ? (p[key] as number) : 0;
    let v: number;
    if (c.kind === 'steps') v = Math.max(0, Math.min(c.legends.length - 1, Math.round((from ?? cur) + dt)));
    else if (c.kind === 'knob') v = fromT(c, Math.max(0, Math.min(1, (from ?? toT(c, cur)) + dt)));
    else return;
    if (v === cur) return;
    if (this.write(id, key, words ? words[v] : v)) return;
    if (this.deep === id) paintCurve(this.el, id);
    // only this knob is redrawn while it turns
    const t = c.kind === 'steps' ? v / (c.legends.length - 1) : toT(c, v);
    const rot = knob.querySelectorAll('.ir-rot');
    // a panel knob (the M402B's are switches whose group control is a steps): turned on its own arc
    const pk = knob.classList.contains('ir-pknob') ? this.faces.find((f) => f.id === id)?.panel?.items.find((i): i is PanelKnob => i.kind === 'knob' && i.key === key) : undefined;
    if (rot.length && pk) {
      rot.forEach((g) => g.setAttribute('transform', `rotate(${panelAngle(t, pk).toFixed(1)})`));
      knob.title = `${pk.label} ${fmtOf(pk)(v)}`;
    } else {
      knob.querySelector('svg')!.outerHTML = knobSvg(t, c, c.kind === 'steps' ? c.legends.length : undefined);
      knob.querySelector('.ir-val')!.textContent = c.kind === 'steps' ? c.legends[v] : fmtOf(c)(v);
    }
    knob.setAttribute('aria-valuenow', String(v));
  }

  private dragging = false;
  private drag(e: PointerEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob || !this.settingsOf(knob.dataset.irMod!)) return;
    const c = this.ctl(knob.dataset.irMod!, knob.dataset.irKey!);
    const p = this.settingsOf(knob.dataset.irMod!);
    if (!c || !p) return;
    e.preventDefault();
    knob.setPointerCapture(e.pointerId);
    this.dragging = true;
    const y0 = e.clientY;
    const words = c.kind === 'knob' ? (c as PanelKnob).values : undefined;
    const cur = words ? Math.max(0, words.indexOf(String(p[c.key]))) : (p[c.key] as number);
    const start = c.kind === 'knob' ? toT(c, cur) : cur;
    const move = (m: PointerEvent) => {
      const dy = y0 - m.clientY;
      this.turn(knob, c.kind === 'steps' ? dy / 14 : dy / 160, start);
    };
    const up = () => {
      knob.removeEventListener('pointermove', move);
      this.dragging = false;
      this.render();
    };
    knob.addEventListener('pointermove', move);
    knob.addEventListener('pointerup', up, { once: true });
    knob.addEventListener('pointercancel', up, { once: true });
  }

  private wheel(e: WheelEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob || !this.settingsOf(knob.dataset.irMod!)) return;
    e.preventDefault();
    const c = this.ctl(knob.dataset.irMod!, knob.dataset.irKey!);
    this.turn(knob, (e.deltaY < 0 ? 1 : -1) * (c?.kind === 'steps' ? 1 : Math.max(0.02, oneStep(c))));
  }

  private keys(e: KeyboardEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob) return;
    const c = this.ctl(knob.dataset.irMod!, knob.dataset.irKey!);
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    this.turn(knob, d * (c?.kind === 'steps' ? 1 : Math.max(0.01, oneStep(c))));
  }

  private reset(e: Event): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob) return;
    const id = knob.dataset.irMod!, key = knob.dataset.irKey!;
    const mf = this.faces.find((x) => x.id === id && x.follows);
    const d = mf ? mf.local?.[key] : inserts.defaultsOf(id)[key];
    if (typeof d === 'number' && this.settingsOf(id)) { this.write(id, key, d); this.render(); }
  }

  /** The modules' lamps from their meters (a frame the tab shows and something changed); true while a vane moves. */
  private lamps(): boolean {
    let moving = false;
    // the deep view's IN and OUT VUs: the loudest channel, 0 VU at the console's −20 dBFS
    this.el.querySelectorAll<HTMLElement>('[data-deep-vu]').forEach((v) => {
      const live = racks.live(v.dataset.deepVu!);
      const dbs = v.dataset.io === 'in' ? live?.in_dbfs : live?.out_dbfs;
      const needle = v.querySelector('.ir-vu-needle');
      if (needle && moveVane(needle, dbs?.length ? Math.max(...dbs) + 20 : -30)) moving = true;
    });
    this.el.querySelectorAll<HTMLElement>('[data-ir-face]').forEach((m) => {
      const id = m.dataset.irFace!;
      // a meter module reads the module it follows, through its own keys
      const mf = m.dataset.irFollows ? this.faces.find((x) => x.id === id) : undefined;
      const live = racks.live(m.dataset.irFollows ?? id);
      // the monitor: a bar per channel, in and out
      m.querySelectorAll<HTMLElement>('.ir-mon-row').forEach((row) => {
        const dbs = row.dataset.io === 'in' ? live?.in_dbfs : live?.out_dbfs;
        row.querySelectorAll<HTMLElement>('i').forEach((b, c) => {
          const db = dbs?.[c] ?? -120;
          const h = barH(db);
          if (b.style.getPropertyValue('--h') !== h) b.style.setProperty('--h', h);
          b.classList.toggle('hot', db > -12 && db <= -3);
          b.classList.toggle('over', db > -3);
        });
      });
      const lamps = m.querySelectorAll<HTMLElement>('[data-ir-lamp]');
      const vus = m.querySelectorAll<HTMLElement>('[data-ir-vu]');
      if (!lamps.length && !vus.length) return;
      const meters = mf?.meters ? (live ? mf.meters(live, localOf(mf)) : null) : racks.meters(id);
      const s = mf && live ? { ...live.settings, ...localOf(mf) } : live?.settings;
      lamps.forEach((l) => {
        const k = l.dataset.irLamp ?? '', not = k.startsWith('!'), key = not ? k.slice(1) : k;
        const metered = !key || (!!meters && (not ? !meters[key] : !!meters[key]));
        const when = (l.dataset.irWhen ?? '').split(',').filter(Boolean).every((w) => !!s?.[w]);
        const lit = !!s && metered && when;
        l.classList.toggle('lit', lit);
        // a lamp a key lights (no meter behind it) pulses 20 % at 1 PPS (user, 2026-12-05), every one on the second
        const pulse = lit && !key && !!l.dataset.irWhen;
        if (pulse !== l.classList.contains('ir-pulse')) {
          l.style.animationDelay = pulse ? `-${Date.now() % 1000}ms` : '';
          l.classList.toggle('ir-pulse', pulse);
        }
      });
      vus.forEach((v) => {
        const db = typeof meters?.[v.dataset.irVu!] === 'number' ? (meters[v.dataset.irVu!] as number) : -30;
        const dial = v.querySelector('.ir-vusq-needle');
        if (dial ? moveDial(dial, db) : moveVane(v.querySelector('.ir-vu-needle')!, db)) moving = true;
      });
    });
    return moving;
  }
}
