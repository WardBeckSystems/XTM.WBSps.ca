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

import { inserts } from '../audio/engine/inserts';
import { INPUTS } from '../../WebRouter/src';

export type Setting = number | boolean | string;

export interface KnobCtl { kind: 'knob'; key: string; label: string; min: number; max: number; log?: boolean; step?: number; unit?: string; fmt?: (v: number) => string }
/** a switch with positions 0 … n-1, each with its legend (the M464 / M404 cut selectors) */
export interface StepsCtl { kind: 'steps'; key: string; label: string; legends: string[] }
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
}

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const hz = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `${Math.round(v)}`);
const fmtOf = (c: KnobCtl) => c.fmt ?? ((v: number) => (c.unit === 'Hz' ? hz(v) : `${+v.toFixed(Math.abs(v) < 10 ? 1 : 0)}${c.unit === 'dB' ? '' : c.unit === 's' ? 's' : c.unit ?? ''}`));

/** 0 … 1 along the knob's travel. */
const toT = (c: KnobCtl, v: number) => (c.log ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min));
const fromT = (c: KnobCtl, t: number) => {
  const v = c.log ? c.min * Math.pow(c.max / c.min, t) : c.min + t * (c.max - c.min);
  return c.step ? Math.round(v / c.step) * c.step : v;
};

/** The knob's cap and pointer, its travel 300° (the M466 / M462 skirts). */
function knobSvg(t: number): string {
  const a = (-150 + 300 * Math.max(0, Math.min(1, t))) * (Math.PI / 180);
  const x = 20 + 11 * Math.sin(a), y = 20 - 11 * Math.cos(a);
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const b = (-150 + 30 * i) * (Math.PI / 180);
    return `<line x1="${20 + 17 * Math.sin(b)}" y1="${20 - 17 * Math.cos(b)}" x2="${20 + 19.5 * Math.sin(b)}" y2="${20 - 19.5 * Math.cos(b)}"/>`;
  }).join('');
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><g class="ir-ticks">${ticks}</g><circle class="ir-skirt" cx="20" cy="20" r="15"/><circle class="ir-cap" cx="20" cy="20" r="12"/><line class="ir-ptr" x1="20" y1="20" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}"/></svg>`;
}

function ctlHtml(f: InsertFace, c: Ctl, s: Record<string, Setting>): string {
  const v = s[c.key];
  const data = `data-ir-mod="${f.id}" data-ir-key="${c.key}"`;
  switch (c.kind) {
    case 'knob': {
      const n = typeof v === 'number' ? v : c.min;
      return `<div class="ir-knob" ${data} data-ir-kind="knob" tabindex="0" role="slider" aria-label="${esc(c.label)}" aria-valuemin="${c.min}" aria-valuemax="${c.max}" aria-valuenow="${n}" title="${esc(c.label)}">${knobSvg(toT(c, n))}<span class="ir-legend">${esc(c.label)}</span><span class="ir-val">${esc(fmtOf(c)(n))}</span></div>`;
    }
    case 'steps': {
      const n = typeof v === 'number' ? v : 0;
      return `<div class="ir-knob" ${data} data-ir-kind="steps" tabindex="0" role="slider" aria-label="${esc(c.label)}" aria-valuemin="0" aria-valuemax="${c.legends.length - 1}" aria-valuenow="${n}" title="${esc(c.label)}">${knobSvg(n / (c.legends.length - 1))}<span class="ir-legend">${esc(c.label)}</span><span class="ir-val">${esc(c.legends[n] ?? '')}</span></div>`;
    }
    case 'key':
      return `<button type="button" class="wbs-key${v ? ' active' : ''}" ${data} data-ir-kind="key" aria-pressed="${!!v}"${c.title ? ` title="${esc(c.title)}"` : ''}>${esc(c.label)}</button>`;
    case 'choice':
      return c.choices.map(([val, lbl]) => `<button type="button" class="wbs-key${v === val ? ' active' : ''}" ${data} data-ir-kind="choice" data-ir-val="${esc(val)}" aria-pressed="${v === val}">${esc(lbl)}</button>`).join('');
  }
}

/** One module's face. */
function faceHtml(f: InsertFace): string {
  const p = inserts.places[f.id];
  const s = p?.settings ?? {};
  const info = inserts.modules.find((m) => m.id === f.id);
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
  return `<section class="wbs-mod ir-mod" data-ir-face="${f.id}" aria-label="${esc(`${f.id} ${info?.name ?? f.label}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(f.id)}</span></div>
    <div class="wbs-mod-label" title="${esc(`${info?.name ?? f.label}${info ? ` (${info.year})` : ''}`)}">${esc(f.label)}</div>
    <div class="wbs-mod-grp" data-title="INPUT"><div class="wbs-keys" style="--wbs-keys:3">${inputs}</div></div>
    ${lamps}${groups}
    <div class="ir-foot${row < 0 ? ' wbs-dim' : ''}">${inKey}</div>
  </section>`;
}

/** Draws a rack of `faces` into `el` and drives it. */
export class InsertRack {
  private raf = 0;
  constructor(private el: HTMLElement, private faces: InsertFace[]) {}

  build(): this {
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
    return this.faces.find((f) => f.id === id)?.groups.flatMap((g) => g.ctls).find((c) => c.key === key);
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
    else inserts.set(id, { [key]: !inserts.places[id].settings[key] });
  }

  /** a knob's value from its control, after a step of `dt` (knobs: a fraction of the travel; steps: positions) */
  private turn(knob: HTMLElement, dt: number, from?: number): void {
    const id = knob.dataset.irMod!, key = knob.dataset.irKey!;
    const c = this.ctl(id, key);
    const p = inserts.places[id];
    if (!c || !p) return;
    const cur = typeof p.settings[key] === 'number' ? (p.settings[key] as number) : 0;
    let v: number;
    if (c.kind === 'steps') v = Math.max(0, Math.min(c.legends.length - 1, Math.round((from ?? cur) + dt)));
    else if (c.kind === 'knob') v = fromT(c, Math.max(0, Math.min(1, (from ?? toT(c, cur)) + dt)));
    else return;
    if (v === cur) return;
    if (inserts.set(id, { [key]: v })) return;
    // only this knob is redrawn while it turns
    const t = c.kind === 'steps' ? v / (c.legends.length - 1) : toT(c, v);
    knob.querySelector('svg')!.outerHTML = knobSvg(t);
    knob.querySelector('.ir-val')!.textContent = c.kind === 'steps' ? c.legends[v] : fmtOf(c)(v);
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
    const cur = p.settings[c.key] as number;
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
    this.turn(knob, (e.deltaY < 0 ? 1 : -1) * (c?.kind === 'steps' ? 1 : 0.02));
  }

  private keys(e: KeyboardEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob) return;
    const c = this.ctl(knob.dataset.irMod!, knob.dataset.irKey!);
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    this.turn(knob, d * (c?.kind === 'steps' ? 1 : 0.01));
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
      if (!lamps.length) return;
      const meters = inserts.meters(m.dataset.irFace!);
      lamps.forEach((l) => l.classList.toggle('lit', !!meters?.[l.dataset.irLamp!]));
    });
  }
}
