/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * A rack of insert modules (the FILTERS and COMPRESSOR racks): each module a WBS module face (the module
 * contract, docs/MODULE-CONTRACT.md) driving its Rust DSP through `inserts` (src/audio/engine/inserts.ts).
 *
 *   INPUT   nine keys, one per router input (CH 1 … 9): the module sits on that input's chain, the lit key
 *           pressed again takes it out. One input per module.
 *   IN      the module's own in / out switch (its EQ IN, INSERT, GATE …): a latching key.
 *   knobs   drag up / down (or the wheel) to turn, double-click for the panel's default; the value under it.
 *   lamps   the module's own lamps (the M466's COMP / LIM / -6 / -12, the M467's gate) lit from its meters.
 *
 * Faces are data (`InsertFace`): the racks' own folders (Filters.WBSps.ca, Compressor.WBSps.ca) describe
 * their modules; this draws and drives them.
 */

import { inserts, modelOf } from '../audio/engine/inserts';
import { INPUTS } from '../../WebRouter/src';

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
  /** the designation strip */
  label: string;
  /** the module's own IN switch (a flag in its settings) */
  inKey?: string;
  /** groups of controls, each under its engraved legend */
  groups: { title: string; ctls: Ctl[] }[];
  /** lamps lit from the meters: [meter key, legend, colour] */
  lamps?: [string, string, 'green' | 'amber' | 'red'][];
  /** the module's own panel (its repo's front panel), drawn instead of `groups` / `lamps` / `inKey` */
  panel?: Panel;
}

/** A point on a panel in mm, as the module repo's MECHANICAL/<Mxxx>.model.json gives its holes: x across from the
 *  panel's left edge, y up from its bottom. */
export type At = [number, number];
/** a knob: `d` its skirt's diameter, `scale` the engraved legends at their values; `values` makes it a switch over a
 *  setting that is a word (position i = values[i], the M404's HI / BOTH / LO) */
export interface PanelKnob extends KnobCtl { at: At; d: number; scale: [number, string][]; values?: string[] }
/** a push key: a latching flag, or with `value` one of an interlocked set over a number (the M467's COMP TIE) */
export interface PanelPush { kind: 'push'; key: string; label: string; at: At; d: number; colour: 'red' | 'white' | 'black'; value?: number }
/** a lamp: lit while meter `meter` is (`!meter`: is not) and every setting in `when` is on */
export interface PanelLed { kind: 'led'; label: string; at: At; colour: 'red' | 'green' | 'amber'; meter?: string; when?: string[] }
/** the line printed between a lamp and its key */
export interface PanelWire { kind: 'wire'; from: At; to: At }
/** engraving: `size` the letter height in mm, `down` set letter over letter */
export interface PanelText { kind: 'text'; at: At; s: string; size?: number; down?: boolean }
/** an edgewise VU (−20 … +3) on meter `meter`, `at` its centre, `w` × `h` mm */
export interface PanelVu { kind: 'vu'; at: At; w: number; h: number; meter: string }
export type PanelItem = PanelKnob | PanelPush | PanelLed | PanelWire | PanelText | PanelVu;
/** `w` the panel's width (mm), `top` … `bottom` the band of it drawn under the INPUT keys */
export interface Panel { w: number; top: number; bottom: number; items: PanelItem[] }

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const hz = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `${Math.round(v)}`);
const fmtOf = (c: KnobCtl) => c.fmt ?? ((v: number) => (c.unit === 'Hz' ? hz(v) : `${+v.toFixed(Math.abs(v) < 10 ? 1 : 0)}${c.unit === 'dB' ? '' : c.unit === 's' ? 's' : c.unit ?? ''}`));

/** 0 … 1 along the knob's travel. */
const toT = (c: KnobCtl, v: number) => {
  const t = c.log ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min);
  return c.reverse ? 1 - t : t;
};
const fromT = (c: KnobCtl, t: number) => {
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
  const line = (a: number, r0: number, r1: number) => `<line ${xy(a, r0, '1')} ${xy(a, r1, '2')}/>`;
  const n = positions ?? c.ticks ?? 11;
  const ticks = n > 1 ? Array.from({ length: n }, (_, i) => line(deg(i / (n - 1)), 16.2, 19.6)).join('') : '';
  const a = deg(t);
  const flutes = Array.from({ length: 8 }, (_, i) => line(a + (i / 8) * 2 * Math.PI, 12.1, 15.4)).join('');
  const cap = c.cap ?? 'black';
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><g class="ir-ticks">${ticks}</g>`
    + `<circle class="ir-shadow" cx="20.7" cy="21.8" r="16.2"/>`
    + `<circle class="ir-skirt" cx="20" cy="20" r="15.4" fill="url(#ir-skirt)"/><g class="ir-flutes">${flutes}</g>`
    + `<circle class="ir-inner" cx="20" cy="20" r="12.1"/>`
    + `<circle class="ir-cap" cx="20" cy="20" r="10.6" fill="url(#ir-cap-${cap})"/>`
    + `<g class="ir-ptr ir-ptr-${cap}">${line(a, 2.5, 10.6)}</g></svg>`;
}

/** The skirt's and caps' gradients, once in the document (a rack's own copy would go dark while its tab is hidden): [highlight, body, edge] (the plugin's `Cap::colours`). */
const CAPS: Record<Cap, [string, string, string]> = {
  green: ['#34d07d', '#169853', '#0b5c31'],
  yellow: ['#ffea4d', '#e5b800', '#9c7a00'],
  amber: ['#ffbf5a', '#e88a00', '#9c5a00'],
  red: ['#ff664d', '#d93218', '#871908'],
  black: ['#484d54', '#202327', '#0e1012'],
  white: ['#ffffff', '#dce0e4', '#9da3a9'],
};
const grad = (id: string, [hi, body, edge]: [string, string, string], body_at: number, fx: number, fy: number) =>
  `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5" fx="${fx}" fy="${fy}"><stop offset="0" stop-color="${hi}"/><stop offset="${body_at}" stop-color="${body}"/><stop offset="1" stop-color="${edge}"/></radialGradient>`;
const KNOB_DEFS = `<svg class="ir-defs" width="0" height="0" aria-hidden="true"><defs>`
  + grad('ir-skirt', ['#3b4046', '#1b1e21', '#0c0e10'], 0.7, 0.4, 0.35)
  + (Object.keys(CAPS) as Cap[]).map((k) => grad(`ir-cap-${k}`, CAPS[k], 0.65, 0.35, 0.3)).join('')
  + `<linearGradient id="ir-vu-face"><stop offset="0" stop-color="#d4bd7d"/><stop offset="0.2" stop-color="#f5e7b8"/><stop offset="0.5" stop-color="#fff4cf"/><stop offset="0.85" stop-color="#ebd79c"/><stop offset="1" stop-color="#bfa663"/></linearGradient>`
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

/** A panel knob's angle: 300° of travel, as the scales on the M466 / M467 drawings. */
const PANEL_TRAVEL = 300;
const panelAngle = (t: number) => -PANEL_TRAVEL / 2 + PANEL_TRAVEL * Math.max(0, Math.min(1, t));

/** A knob on a panel, in mm: tick dots and the engraved legends round a black fluted skirt, the coloured cap. */
function panelKnobSvg(k: PanelKnob, t: number): string {
  const r = k.d / 2, R = r + 5.2;
  const at = (a: number, rr: number) => { const b = (a * Math.PI) / 180; return [rr * Math.sin(b), -rr * Math.cos(b)].map((n) => n.toFixed(2)); };
  const n = k.ticks ?? 11;
  const dots = Array.from({ length: n }, (_, i) => { const [x, y] = at(panelAngle(i / (n - 1)), r + 1.25); return `<circle cx="${x}" cy="${y}" r="0.42"/>`; }).join('');
  const legends = k.scale.map(([v, s]) => { const [x, y] = at(panelAngle(toT(k, v)), r + 3.5); return `<text x="${x}" y="${y}">${esc(s)}</text>`; }).join('');
  const flutes = Array.from({ length: 14 }, (_, i) => { const [x1, y1] = at((i * 360) / 14, r * 0.8), [x2, y2] = at((i * 360) / 14, r); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
  const rot = `transform="rotate(${panelAngle(t).toFixed(1)})"`;
  const cap = k.cap ?? 'black';
  return `<svg viewBox="${-R} ${-R} ${2 * R} ${2 * R}" aria-hidden="true"><g class="ir-dots">${dots}</g><g class="ir-scale">${legends}</g>`
    + `<circle class="ir-shadow" cx="0.35" cy="0.8" r="${r + 0.3}"/><circle class="ir-skirt" r="${r}" fill="url(#ir-skirt)"/>`
    + `<g class="ir-rot ir-flutes" ${rot}>${flutes}</g><circle class="ir-inner" r="${(r * 0.8).toFixed(2)}"/>`
    + `<circle class="ir-cap" r="${(r * 0.68).toFixed(2)}" fill="url(#ir-cap-${cap})"/>`
    + `<g class="ir-rot ir-ptr ir-ptr-${cap}" ${rot}><line x1="0" y1="${(-r * 0.12).toFixed(2)}" x2="0" y2="${(-r * 0.9).toFixed(2)}"/></g></svg>`;
}

/** The edgewise VU, as the plugins draw it (Ward-Beck-Plugin-Core panel `edgewise_vu`): −20 … +3 bottom → top. */
const vuPos = (db: number, h: number) => {
  const t = Math.max(0, Math.min(1, (Math.pow(10, db / 20) - 0.1) / (1.4125 - 0.1)));
  return h - 4 - t * (h - 8);
};
function vuSvg(v: PanelVu): string {
  const { w, h } = v, mid = w * 0.55;
  const marks = ([[-20, '20'], [-10, '10'], [-7, '7'], [-5, '5'], [-3, '3'], [-1, '1'], [0, '0'], [1, '1'], [2, '2'], [3, '3']] as [number, string][])
    .map(([db, s]) => { const y = vuPos(db, h).toFixed(2), c = db >= 0 ? 'ir-vu-red' : ''; return `<line class="${c}" x1="${mid - 3.5}" y1="${y}" x2="${mid + 0.6}" y2="${y}"/><text class="${c}" x="${mid - 6.2}" y="${y}">${s}</text>`; }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect class="ir-vu-bezel" width="${w}" height="${h}" rx="1.6"/>`
    + `<rect class="ir-vu-face" x="1.6" y="1.6" width="${w - 3.2}" height="${h - 3.2}" fill="url(#ir-vu-face)"/>`
    + `<rect class="ir-vu-band" x="${mid - 1}" y="${vuPos(3, h)}" width="2" height="${vuPos(0, h) - vuPos(3, h)}"/>`
    + `<g class="ir-vu-scale">${marks}<text class="ir-vu-name" x="${mid + 4.6}" y="${h / 2}">VU</text></g>`
    + `<line class="ir-vu-needle" x1="2.2" x2="${w - 2.2}" y1="${vuPos(-20, h)}" y2="${vuPos(-20, h)}"/></svg>`;
}

/** The module's own panel, every part where its repo puts it. */
function panelHtml(f: InsertFace, p: Panel, s: Record<string, Setting>): string {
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
        const size = mm(i.d + 10.4);
        return `<div class="ir-p ir-knob ir-pknob" ${data(i.key)} data-ir-kind="knob" tabindex="0" role="slider" aria-label="${esc(i.label)}" aria-valuemin="${i.min}" aria-valuemax="${i.max}" aria-valuenow="${v}" title="${esc(`${i.label} ${fmtOf(i)(v)}`)}" style="${pos(i.at)};width:${size};height:${size}">${panelKnobSvg(i, toT(i, v))}</div>`;
      }
      case 'push': {
        const on = i.value === undefined ? !!s[i.key] : s[i.key] === i.value;
        const kind = i.value === undefined ? 'data-ir-kind="key"' : `data-ir-kind="radio" data-ir-val="${i.value}"`;
        return `<button type="button" class="ir-p ir-push ir-push-${i.colour}${on ? ' active' : ''}" ${data(i.key)} ${kind} aria-pressed="${on}" aria-label="${esc(i.label)}" title="${esc(i.label)}" style="${pos(i.at)};width:${mm(i.d)};height:${mm(i.d)}"></button>`;
      }
      case 'led':
        return `<span class="ir-p ir-led ir-led-${i.colour}" data-ir-lamp="${esc(i.meter ?? '')}" data-ir-when="${esc((i.when ?? []).join(','))}" title="${esc(i.label)}" style="${pos(i.at)};width:${mm(4.6)};height:${mm(4.6)}"></span>`;
      case 'text':
        return `<span class="ir-p ir-t${i.down ? ' ir-t-down' : ''}" style="${pos(i.at)};font-size:${mm(i.size ?? 2.5)}">${esc(i.s)}</span>`;
      case 'wire':
        return wire(i);
      case 'vu':
        return `<div class="ir-p ir-vu" data-ir-vu="${esc(i.meter)}" style="${pos(i.at)};width:${mm(i.w)};height:${mm(i.h)}">${vuSvg(i)}</div>`;
      default:
        return '';
    }
  }).join('');
  return `<div class="ir-panel" style="--u:min(calc(100cqw / ${p.w}), calc(100cqh / ${span}))">`
    + `${parts}</div>`;
}

/** One module's face. */
function faceHtml(f: InsertFace): string {
  const p = inserts.places[f.id];
  const s = p?.settings ?? inserts.defaultsOf(f.id); // off any input: the panel's own defaults
  const info = inserts.modules.find((m) => m.id === modelOf(f.id));
  const row = p?.row ?? -1;
  const inputs = INPUTS.map((c, r) => `<button type="button" class="wbs-key${r === row ? ' active' : ''}" data-ir-mod="${f.id}" data-ir-row="${r}" aria-pressed="${r === row}" title="${esc(c.name)}">${r + 1}</button>`).join('');
  const groups = f.groups.map((g) => {
    const knobs = g.ctls.filter((c) => c.kind === 'knob' || c.kind === 'steps');
    const keys = g.ctls.filter((c) => c.kind === 'key' || c.kind === 'choice');
    return `<div class="wbs-mod-grp${row < 0 ? ' wbs-dim' : ''}" data-title="${esc(g.title)}">
      ${keys.length ? `<div class="wbs-keys" style="--wbs-keys:${Math.min(3, keys.reduce((n, c) => n + (c.kind === 'choice' ? c.choices.length : 1), 0))}">${keys.map((c) => ctlHtml(f, c, s)).join('')}</div>` : ''}
      ${knobs.length ? `<div class="ir-knobs">${knobs.map((c) => ctlHtml(f, c, s)).join('')}</div>` : ''}
    </div>`;
  }).join('');
  const lamps = f.lamps?.length
    ? `<div class="wbs-mod-grp ir-lamps${row < 0 ? ' wbs-dim' : ''}">${f.lamps.map(([k, l, col]) => `<span class="ir-lamp ir-lamp-${col}" data-ir-lamp="${k}"><i></i>${esc(l)}</span>`).join('')}</div>`
    : '';
  const inKey = f.inKey
    ? `<button type="button" class="wbs-key wbs-key-power${s[f.inKey] ? ' active' : ''}" data-ir-mod="${f.id}" data-ir-key="${f.inKey}" data-ir-kind="key" aria-pressed="${!!s[f.inKey]}" title="Switch the ${f.id} in / out">IN</button>`
    : '';
  return `<section class="wbs-mod ir-mod" data-ir-face="${f.id}" aria-label="${esc(`${f.id.replace('.', ' #')} ${info?.name ?? f.label}`)}" title="${esc(`${info?.name ?? f.label}${info ? ` (${info.year})` : ''}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(modelOf(f.id))}</span></div>
    <div class="wbs-mod-does">${esc(f.label)}</div>
    <div class="wbs-mod-grp" data-title="INPUT"><div class="wbs-keys" style="--wbs-keys:3">${inputs}</div></div>
    ${f.panel ? `<div class="wbs-mod-grp ir-panel-grp${row < 0 ? ' wbs-dim' : ''}">${panelHtml(f, f.panel, s)}</div>` : `${lamps}${groups}
    <div class="ir-foot${row < 0 ? ' wbs-dim' : ''}">${inKey}</div>`}
  </section>`;
}

/** Draws a rack of `faces` into `el` and drives it. */
export class InsertRack {
  private raf = 0;
  constructor(private el: HTMLElement, private faces: InsertFace[]) {}

  build(): this {
    if (!document.getElementById('ir-skirt')) document.body.insertAdjacentHTML('beforeend', KNOB_DEFS);
    inserts.onChange(() => this.render());
    void inserts.whenReady().then(() => this.render());
    this.render();
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('dblclick', (e) => this.reset(e));
    this.el.addEventListener('pointerdown', (e) => this.drag(e));
    this.el.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    this.el.addEventListener('keydown', (e) => this.keys(e));
    const tick = () => { this.raf = requestAnimationFrame(tick); if (this.el.offsetParent !== null) this.lamps(); };
    tick();
    return this;
  }

  private render(): void {
    if (this.dragging) return; // the knob being turned keeps its element
    this.el.innerHTML = `<div class="wbs-bay ir-bay">${this.faces.map(faceHtml).join('')}</div>`;
  }

  private ctl(id: string, key: string): Ctl | undefined {
    const f = this.faces.find((f) => f.id === id);
    return [...(f?.groups.flatMap((g) => g.ctls) ?? []), ...(f?.panel?.items.filter((i): i is PanelKnob => i.kind === 'knob') ?? [])].find((c) => c.key === key);
  }

  private click(e: Event): void {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-mod]');
    if (!t) return;
    const id = t.dataset.irMod!;
    if (t.dataset.irRow !== undefined) {
      const r = +t.dataset.irRow;
      inserts.place(id, inserts.places[id]?.row === r ? -1 : r);
      return;
    }
    if (!inserts.places[id]) return; // on no input: nothing to switch
    const key = t.dataset.irKey!;
    if (t.dataset.irKind === 'choice') inserts.set(id, { [key]: t.dataset.irVal! });
    else if (t.dataset.irKind === 'radio') inserts.set(id, { [key]: +t.dataset.irVal! });
    else inserts.set(id, { [key]: !inserts.places[id].settings[key] });
  }

  /** a knob's value from its control, after a step of `dt` (knobs: a fraction of the travel; steps: positions) */
  private turn(knob: HTMLElement, dt: number, from?: number): void {
    const id = knob.dataset.irMod!, key = knob.dataset.irKey!;
    const c = this.ctl(id, key);
    const p = inserts.places[id];
    if (!c || !p) return;
    const words = c.kind === 'knob' ? (c as PanelKnob).values : undefined;
    const cur = words ? Math.max(0, words.indexOf(String(p.settings[key]))) : typeof p.settings[key] === 'number' ? (p.settings[key] as number) : 0;
    let v: number;
    if (c.kind === 'steps') v = Math.max(0, Math.min(c.legends.length - 1, Math.round((from ?? cur) + dt)));
    else if (c.kind === 'knob') v = fromT(c, Math.max(0, Math.min(1, (from ?? toT(c, cur)) + dt)));
    else return;
    if (v === cur) return;
    if (inserts.set(id, { [key]: words ? words[v] : v })) return;
    // only this knob is redrawn while it turns
    const t = c.kind === 'steps' ? v / (c.legends.length - 1) : toT(c, v);
    const rot = knob.querySelectorAll('.ir-rot');
    if (rot.length && c.kind === 'knob') {
      rot.forEach((g) => g.setAttribute('transform', `rotate(${panelAngle(t).toFixed(1)})`));
      knob.title = `${c.label} ${fmtOf(c)(v)}`;
    } else {
      knob.querySelector('svg')!.outerHTML = knobSvg(t, c, c.kind === 'steps' ? c.legends.length : undefined);
      knob.querySelector('.ir-val')!.textContent = c.kind === 'steps' ? c.legends[v] : fmtOf(c)(v);
    }
    knob.setAttribute('aria-valuenow', String(v));
  }

  private dragging = false;
  private drag(e: PointerEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob || !inserts.places[knob.dataset.irMod!]) return;
    const c = this.ctl(knob.dataset.irMod!, knob.dataset.irKey!);
    const p = inserts.places[knob.dataset.irMod!];
    if (!c || !p) return;
    e.preventDefault();
    knob.setPointerCapture(e.pointerId);
    this.dragging = true;
    const y0 = e.clientY;
    const words = c.kind === 'knob' ? (c as PanelKnob).values : undefined;
    const cur = words ? Math.max(0, words.indexOf(String(p.settings[c.key]))) : (p.settings[c.key] as number);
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
    if (!knob || !inserts.places[knob.dataset.irMod!]) return;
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
    const d = inserts.defaultsOf(id)[key];
    if (typeof d === 'number' && inserts.places[id]) inserts.set(id, { [key]: d });
  }

  /** The modules' lamps from their meters (each frame the tab shows). */
  private lamps(): void {
    this.el.querySelectorAll<HTMLElement>('[data-ir-face]').forEach((m) => {
      const lamps = m.querySelectorAll<HTMLElement>('[data-ir-lamp]');
      const vus = m.querySelectorAll<HTMLElement>('[data-ir-vu]');
      if (!lamps.length && !vus.length) return;
      const id = m.dataset.irFace!;
      const meters = inserts.meters(id);
      const s = inserts.places[id]?.settings;
      lamps.forEach((l) => {
        const k = l.dataset.irLamp ?? '', not = k.startsWith('!'), key = not ? k.slice(1) : k;
        const metered = !key || (!!meters && (not ? !meters[key] : !!meters[key]));
        const when = (l.dataset.irWhen ?? '').split(',').filter(Boolean).every((w) => !!s?.[w]);
        l.classList.toggle('lit', !!s && metered && when);
      });
      vus.forEach((v) => {
        const db = typeof meters?.[v.dataset.irVu!] === 'number' ? (meters[v.dataset.irVu!] as number) : -30;
        const needle = v.querySelector('.ir-vu-needle')!, h = +v.querySelector('svg')!.viewBox.baseVal.height;
        const y = vuPos(db, h).toFixed(2);
        needle.setAttribute('y1', y); needle.setAttribute('y2', y);
      });
    });
  }
}
