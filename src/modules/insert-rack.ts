/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A rack of insert modules (the FILTERS and COMPRESSOR racks and others). Each module is a WBS module face (the module
 * contract, docs/MODULE-CONTRACT.md) that controls its Rust DSP in the Audio Tap (src/audio/engine/racks.ts →
 * /api/racks).
 *
 *   RECEIVER  The MXL flow that the module takes (any domain, 1 … 64 channels; the output of a different module
 *             makes a chain). Below it: what the module transmits: <source>.Filtered / .Equalized / .Compressed /
 *             .Gated. The TAP runs it (src/audio/engine/racks.ts → /api/racks). Without the TAP, the module shows in
 *             colour but idle (nothing lit), with a note that it needs the TAP (user, 2026-12-04).
 *   IN / OUT  A small monitor: one bar for each channel in and out (5.1, 7.1.4, 22.2 … as many as the flow has).
 *   IN        The in / out switch of the module (its EQ IN, INSERT, GATE …): a latching key.
 *   knobs     Drag up / down (or use the wheel) to turn. Double-click to set the default of the panel. The value
 *             shows below the knob.
 *   lamps     The lamps of the module (COMP / LIM / -6 / -12 on the M466, the gate on the M467). Its meters light them.
 *   model     Hold it (0.6 s): the module goes to the first place of the rack, and its deep settings fill the rest
 *             (deep-panel.ts).
 *
 * The faces are data (`InsertFace`, insert-face.ts). The folders of the racks (Filters.WBSps.ca, Compressor.WBSps.ca)
 * describe their modules. This file draws the racks and controls them. insert-panel.ts draws the knobs, VUs and
 * panels. This file re-exports the public items of both files, so the faces import from this file as before.
 *
 * Used by: the faces of Filters, Compressor, Reverb, Echo, DIST, Faders, P160, PreMix, Sprockets, PLACE.STAGE, COMS,
 * Browser, Loudness, Generators and WebRouter, and deep-panel.ts, venue/faces.ts and venue/view.ts.
 */

import { patchRack } from './rack-patch';
import { moveDial } from './square-vu';
import { inserts, modelOf } from '../audio/engine/inserts';
import { racks, type RackFlow } from '../audio/engine/racks';
import { flowOptions } from './flow-options';
import { isShown, onShown, shownFrames } from './visible-loop';
import { registerApiHover, type ApiTarget } from '../app/api-hover';
import { deepHtml, deepValue, paintCurve, PRE_CTLS } from './deep-panel';
import { editTape } from './masking-tape';
import { setDotName } from '../views/xtm/lib/dot-name';
import type { Ctl, InsertFace, PanelKnob, PanelVu, Setting } from './insert-face';
import { knobDrag, knobPositions, wheelNotches, wheelTurn } from './knob-drag';
import { esc, fmtOf, toT, fromT, knobSvg, vuSvg, ctlHtml, oneStep, knobXf, moveVane, panelHtml, installKnobDefs } from './insert-panel';

export type { Setting, Cap, KnobCtl, StepsCtl, KeyCtl, ChoiceCtl, Ctl, InsertFace, At, PanelKnob, PanelPush, PanelLed, PanelWire, PanelText, PanelVu, PanelSlotIn, PanelItem, Panel } from './insert-face';
export { vuSize, fitVus, toT, fromT, vuMeterSvg, ribbedEdge, elmaKnobSvg, moveVane, FACE_BUMP, panelHtml, installKnobDefs } from './insert-panel';

/** The localStorage key prefix of the keys of a meter module (xtm.ir.local.<id>). */
const LOCAL = 'xtm.ir.local.';
/** Gives the settings of a meter module: its defaults, then the keys that this browser keeps. Why: a meter module has no DSP in the TAP. */
export function localOf(f: InsertFace): Record<string, Setting> {
  let saved: Record<string, Setting> = {};
  try { saved = JSON.parse(localStorage.getItem(LOCAL + f.id) || '{}'); } catch { /* Nothing kept. */ }
  return { ...f.local, ...saved };
}
/** Keeps one key of a meter module in this browser. */
function setLocal(f: InsertFace, key: string, v: Setting): void {
  const all = { ...localOf(f), [key]: v };
  try { localStorage.setItem(LOCAL + f.id, JSON.stringify(all)); } catch { /* This session only. */ }
}

/** The time of the last push of the TAP key of each module (performance.now). */
const taps = new Map<string, number>();

/** Gives the id of the output flow of a rack module (out_flow_id in racks.rs of the TAP). Why: a module must not pick its own output. */
const rackFlowId = (id: string) => `wbs-rack-${id.toLowerCase().replace('.', '-')}`;
/** The channel names of the 2.0, 5.1 and 7.1 layouts, by speaker. */
const LAYOUTS: Record<number, string[]> = { 2: ['L', 'R'], 6: ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'], 8: ['L', 'R', 'C', 'LFE', 'Ls', 'Rs', 'Lrs', 'Rrs'] };
/** Gives the name of channel `c` of `n`: by speaker for a known layout, else by number. */
const chName = (c: number, n: number) => LAYOUTS[n]?.[c] ?? `${c + 1}`;
/** Gives the height of a monitor bar for a level in dBFS, -60 … 0. */
const barH = (db: number) => `${Math.max(0, Math.min(100, ((db + 60) / 60) * 100)).toFixed(0)}%`;

/**
 * The ids of the open RECEIVERs. The RECEIVER is hidden in the screw below its module (user, 2026-12-05: "this should
 * all be hidden in the screw"). The slot below a module shows only its screw. A click on the screw opens the receiver
 * (the flow, what it transmits, the monitor) over the foot of the module. A second click closes it. The open state
 * stays when the rack draws again.
 */
const rxOpen = new Set<string>();
/**
 * Gives the screw that hides the RECEIVER of a module. `id`: the key of the slot. `said`: what it receives (its tooltip).
 *
 * Why: other racks whose slots have a receiver (TURRET, INTERCOM) use the same screw.
 */
export const rxScrew = (id: string, said: string, err = false): string =>
  `<button type="button" class="ir-rx-screw${err ? ' ir-rx-err' : ''}" data-ir-rx-screw="${esc(id)}" aria-expanded="${rxOpen.has(id)}" title="${esc(`RECEIVER: ${said}`)}" aria-label="${esc(`${id} receiver: ${said}`)}"></button>`;
/** Gives ' ir-rx-open' for a slot whose receiver is open. Why: the other racks with a screw draw their slots with it. */
export const rxSlotOpen = (id: string): string => (rxOpen.has(id) ? ' ir-rx-open' : '');
/** Handles a click on the screw of a receiver: it opens or closes the receiver. Returns true when the click was on a screw. Why: each rack with screws calls it first. */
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

/**
 * The rack and channel ID of each module (user, 2026-12-09: "they each need a rack and channel ID"): the code of the
 * rack, its rack number and the place of the module in it ("EQ2·3"), at the bottom left of the foot. InsertRack sets
 * them when it is made.
 */
const modIds = new Map<string, string>();
/** Gives the HTML of a module ID. Why: other racks show the same ID on their modules. */
export const modIdHtml = (id: string | undefined) => (id ? `<div class="mod-id" aria-hidden="true">${id}</div>` : '');
/** Numbers `faces`, rack by rack: a new rack at a rackBreak or after ten modules. It starts at rack `rack`, with `ch` places used. */
function numberRacks(faces: InsertFace[], code: string, rack = 1, ch = 0): void {
  for (const f of faces) {
    const u = f.units ?? 1; // a wide module takes its places (it is numbered by its first)
    if ((f.rackBreak && ch) || ch + u > 10) { rack++; ch = 0; }
    modIds.set(f.id, `${code}${rack}·${ch + 1}`);
    ch += u;
  }
}

/**
 * Gives the RECEIVER of a module (its source picker, what it transmits, the IN/OUT bars) and the screw that opens it
 * on the rack.
 *
 * Why: in the deep view, the INPUT circuit card holds the receiver itself (user, 2026-12-10: "details about the
 * reciever and the reciver selection shall be in the circuit card"). So the rack and the deep view both need it.
 */
function rxParts(f: InsertFace): { receiver: string; screw: string } {
  const m = racks.live(f.id);
  const own = rackFlowId(f.id);
  // The options of the flows are built one time and shared by the pickers of all modules. A picker holds only its
  // picked flow until it opens (#65).
  const kHz = { title: (x: RackFlow) => `${x.domain} · ${x.channels} ch · ${x.rate / 1000} kHz` };
  const { attr: optsAttr, opts } = flowOptions('ir-rx', () => false, m?.source, kHz, own);
  const lost = m && !racks.flows.some((x) => x.id === m.source) ? `<option value="${esc(m.source)}" selected>${esc(m.source_label || m.source)}</option>` : '';
  const bars = (io: string) => `<div class="ir-mon-row" data-io="${io}">${Array.from({ length: m?.channels || 6 }, (_, c) => `<i title="${esc(chName(c, m?.channels || 6))}"></i>`).join('')}</div>`;
  // The receiver is above the module, not on its face (user, 2026-12-03: "this should be above the module").
  // A keyed module (the M467 gate) also has a KEY input: the flow that opens it. It is the module itself unless the
  // user picks a different flow (user, 2026-12-04: "the Gate needs a key input" … "default is itself").
  const keyed = f.keyed || !!m?.keyed;
  const key = m?.key ?? '';
  const keyLost = key && !racks.flows.some((x) => x.id === key) ? `<option value="${esc(key)}" selected>${esc(m?.key_label || key)}</option>` : '';
  const { attr: keyAttr, opts: keyOpts } = flowOptions('ir-key', () => false, key, { ...kHz, prefix: 'KEY ' }, own);
  // What the KEY does: it opens the gate (M467), or its detector hears it (the M466 and its parts, XTM#133).
  const keyDoes = f.keyDoes ?? (f.id.startsWith('M467') ? 'what opens the gate' : 'what its detector hears');
  const keyPick = keyed
    ? `<select class="ir-rx-pick ir-key-pick"${keyAttr} data-ir-key-rx="${f.id}" aria-label="${esc(`${f.id} KEY: ${keyDoes}`)}" title="${esc(`KEY: ${keyDoes}`)}"${m ? '' : ' disabled'}><option value="">KEY: itself</option>${keyLost}${keyOpts}</select>`
    : '';
  const said = m?.error || (m ? `${m.source_label || m.source || 'receiving'}${m.out_label ? ` → ${m.out_label}` : ''}` : racks.online ? 'receiving nothing' : 'needs the Ward-Beck Audio Tap');
  const screw = `<button type="button" class="ir-rx-screw${m ? ' ir-rx-live' : ''}${m?.error ? ' ir-rx-err' : ''}" data-ir-rx-screw="${f.id}" aria-expanded="${rxOpen.has(f.id)}" title="${esc(`RECEIVER: ${said}`)}" aria-label="${esc(`${f.id} receiver: ${said}`)}"></button>`;
  const receiver = `<div class="wbs-mod-grp ir-rx${keyed ? ' ir-rx-keyed' : ''}" data-title="RECEIVER">
      <select class="ir-rx-pick"${optsAttr} data-ir-rx="${f.id}" aria-label="${esc(`${f.id} receives`)}"${racks.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it runs the buckets"'}><option value="">${racks.online ? '— none —' : 'no TAP'}</option>${lost}${opts}</select>${keyPick}
      <div class="ir-tx${m?.error ? ' ir-tx-err' : ''}${racks.online ? '' : ' ir-tx-note'}" title="${esc(m?.error || (m?.out_flow ? `transmits ${m.out_flow}` : racks.online ? '' : 'The Ward-Beck Audio Tap runs the buckets: start it to put this module on a router input'))}">${esc(m?.error || m?.out_label || (racks.online ? '' : 'needs the Ward-Beck Audio Tap'))}</div>
      <div class="ir-mon${m ? '' : ' wbs-dim'}" data-ir-mon="${f.id}" title="IN above, OUT below: a bar per channel">${bars('in')}${bars('out')}</div>
    </div>`;
  return { receiver, screw };
}

/** Gives the HTML of the slot of one module: the receiver, the screw and the face. Why: the rack and the deep view draw each face with it. */
function faceHtml(f: InsertFace): string {
  if (f.follows) return meterFaceHtml(f);
  const m = racks.live(f.id);
  const s = racks.settingsOf(f.id, f.init); // When it receives nothing: the defaults of the panel (and its face's init).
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
  const u = f.units ?? 1;
  return `<div class="ir-slot${rxOpen.has(f.id) ? ' ir-rx-open' : ''}" data-rack-units="${u}"${u > 1 ? ` style="--rack-units:${u}"` : ''}${f.rackBreak ? ` data-rack-break="${f.rackBreak === 'page' ? 'page' : 'rack'}"` : ''}>${receiver}${screw}<section class="wbs-mod ir-mod" data-ir-face="${f.id}" aria-label="${esc(`${f.id.replace('.', ' #')} ${info?.name ?? f.label}`)}" title="${esc(`${info?.name ?? f.label}${info ? ` (${info.year})` : ''}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i>${f.follows ? `<span>${esc(f.model ?? modelOf(f.id))}</span>` /* A meter with no settings: the hold opens its Module page (module-page.ts). */
      : `<span data-hold="600" tabindex="0" role="button" title="HOLD: SETTINGS" aria-label="${esc(`${f.model ?? modelOf(f.id)} settings`)}">${esc(f.model ?? modelOf(f.id))}</span>`}</div>
    <div class="wbs-mod-does">${esc(f.label)}</div>${modIdHtml(modIds.get(f.id))}
    ${f.panel ? `<div class="wbs-mod-grp ir-panel-grp${row < 0 ? ' ir-idle' : ''}">${panelHtml(f, f.panel, s, f.html?.(s))}</div>` : `${lamps}${groups}
    <div class="ir-foot${row < 0 ? ' ir-idle' : ''}">${inKey}</div>`}
  </section></div>`;
}

/** Gives the HTML of a meter module next to another module: only its panel, with its own keys. It is dim while the module that it follows receives nothing. */
function meterFaceHtml(f: InsertFace): string {
  const idle = !racks.live(f.follows!);
  return `<div class="ir-slot" data-rack-units="1"${f.rackBreak ? ' data-rack-break="rack"' : ''}><section class="wbs-mod ir-mod" data-ir-face="${f.id}" data-ir-follows="${f.follows}" aria-label="${esc(`${f.id.replace('.', ' #')} ${f.label} of ${f.follows}`)}" title="${esc(`${f.label}: ${f.follows}'s meter`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(f.model ?? modelOf(f.id))}</span></div>
    <div class="wbs-mod-does">${esc(f.label)}</div>${modIdHtml(modIds.get(f.id))}
    ${f.panel ? `<div class="wbs-mod-grp ir-panel-grp${idle ? ' ir-idle' : ''}">${(() => { const s = { ...racks.settingsOf(f.follows!), ...localOf(f) }; return panelHtml(f, f.panel, s, f.html?.(s)); })()}</div>` : ''}
  </section></div>`;
}

/**
 * The host of a rack of faces in the bay of a different view (the turret chains of the INTERCOM, COMS.WBSps.ca; user,
 * 2026-12-10: "Right beside each announcer turret I would like an EQ and Compressor and GATE"). The element of the rack
 * is a display: contents wrapper in the bay of the host. So the faces have no bay of their own, and the layout puts
 * them with the modules of the host.
 */
export interface InsertHost {
  /** The element that starts the rack when it shows (the element of the rack has no box to watch). */
  seen: HTMLElement;
  /** For the module IDs: the rack number, and the places that the module of the host uses before the first face. */
  rack?: number;
  places?: number;
  /** The deep view takes the place of the module of the host: the break of that module (rack-ratio.ts). */
  deepBreak?: 'rack' | 'page';
  /** Called when the deep settings open (the id of the module) or close (null), before the rack draws them. */
  onDeep?: (id: string | null) => void;
}

/**
 * Draws a rack of `faces` into `el` and controls it. `host`: the rack is in the bay of a different view (InsertHost).
 *
 * Why: each insert rack (FILTERS, COMPRESSOR, the console inserts, the turret chains …) is one InsertRack.
 */
export class InsertRack {
  /** The module whose deep settings are open (null: the rack). */
  private deep: string | null = null;
  /** The timer of the hold on the model number. */
  private holdTimer = 0;
  /** What the lamps last drew from: the poll count of racks, the element of the rack, a vane that still moves. */
  private stamp = -1;
  private drawn: Element | null = null;
  private moving = false;
  /** `code`: the short name of the rack in the ID of each module (EQ, DYN, FX). */
  constructor(private el: HTMLElement, private faces: InsertFace[], private code = '', private host?: InsertHost) { numberRacks(faces, code, host?.rack, host?.places); }
  /** The element that the lazy loops watch: the element of the rack, or of the host. */
  private get seen(): HTMLElement { return this.host?.seen ?? this.el; }
  /** Opens the deep settings of `id` (null: closes them). It tells the host first. */
  private setDeep(id: string | null): void {
    if (id === this.deep) return;
    this.deep = id;
    this.host?.onDeep?.(id);
  }

  /** Starts a hold on the model number. After 600 ms, the deep settings open (or close). Returns true when it is a hold. */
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

  /** Opens or closes the deep settings, draws the rack and sets the address. */
  private openDeep(id: string | null): void {
    this.setDeep(id);
    this.render();
    // The deep view has its own address (user, 2026-12-05: "this needs a URL"): #filters/mxl/m462. A refresh or a link
    // opens it again.
    const [view = '', skin = ''] = location.hash.slice(1).split('/');
    const want = `#${view}${skin || id ? `/${skin}` : ''}${id ? `/${id.toLowerCase()}` : ''}`;
    if (view && location.hash !== want) history.replaceState(null, '', `${location.pathname}${location.search}${want}`);
  }

  /** Opens the deep settings of the module in the address (#filters/mxl/m462.2) when it is in this rack. Else it closes them. Why: links and refreshes open the deep view. */
  private fromAddress(): void {
    const named = (location.hash.slice(1).split('/')[2] ?? '').toLowerCase();
    const f = named ? this.faces.find((x) => x.id.toLowerCase() === named) : undefined;
    const want = f?.id ?? (this.deep && !named ? null : this.deep);
    if (want !== this.deep) { this.setDeep(want); this.render(); }
  }

  /**
   * Draws the rack and starts its listeners and its lazy loops.
   *
   * Why: the view that owns the rack calls it one time.
   */
  build(): this {
    installKnobDefs();
    // No work off screen (#66, a trace 2026-12-11: each hidden insert rack drew its HTML again at each poll, approx.
    // 0.2 s). A change while the rack is hidden is drawn when the rack shows.
    racks.onChange(() => { if (isShown(this.seen)) this.render(); else this.owed = true; });
    onShown(this.seen, (on) => { if (on && this.owed) { this.owed = false; this.render(); } });
    racks.watch(this.seen); // Lazy: the poll runs only while the rack is on screen.
    void inserts.whenReady().then(() => this.render()); // The defaults of the panels.
    this.fromAddress();
    this.render();
    // The pair tape's crease follows the seam when the rack's size changes (seamTapes).
    new ResizeObserver(() => seamTapes(this.el)).observe(this.el);
    window.addEventListener('hashchange', () => this.fromAddress());
    window.addEventListener('xtm-address', () => this.fromAddress());
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('change', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-ir-rx]');
      if (t) racks.receive(t.dataset.irRx!, t.value, this.faces.find((x) => x.id === t.dataset.irRx)?.init);
      const k = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-ir-key-rx]');
      if (k) racks.key(k.dataset.irKeyRx!, k.value);
    });
    this.el.addEventListener('dblclick', (e) => this.reset(e));
    this.el.addEventListener('pointerdown', (e) => { if (!this.hold(e)) this.drag(e); });
    this.el.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    this.el.addEventListener('keydown', (e) => this.keys(e));
    // The deep settings: a typed value or a picked word. Escape goes back to the rack.
    this.el.addEventListener('change', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement>('[data-deep-key]');
      const v = t && deepValue(t);
      if (v) { racks.set(v[0], { [v[1]]: v[2] }); this.render(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.deep && this.seen.offsetParent !== null) this.openDeep(null); });
    // Lazy: the frame loop of the lamps runs only while the rack is on screen. It draws only when the TAP sent new data,
    // the rack drew again, or a vane still moves.
    shownFrames(this.seen, () => {
      // In the bay of a host: do nothing while the faces are on a different tab of the host (rack-ratio.ts .rack-spill).
      if (this.host && this.el.querySelector('.ir-slot')?.classList.contains('rack-spill')) return;
      if (racks.stamp === this.stamp && !this.moving && this.el.firstElementChild === this.drawn) return;
      this.stamp = racks.stamp;
      this.drawn = this.el.firstElementChild;
      this.moving = this.lamps();
    });
    registerApiHover((el) => this.apiOf(el));
    return this;
  }

  /** Gives the API of a control on the Audio Tap. Why: a pointer that rests on a control opens a card with it (src/app/api-hover.ts). */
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

  /** True when a change came while the rack was hidden. */
  private owed = false;
  /** Draws the rack, or the deep view of the open module. Why: each change of the racks or the settings calls it. */
  /**
   * Draws the rack again now (when it shows; else when it next shows).
   *
   * Why: a rack whose faces show what another view owns (a turret's tape fed down its mic chain, COMS) redraws when
   * that changes.
   */
  redraw(): void { if (isShown(this.seen)) this.render(); else this.owed = true; }
  /** Gives the rack other faces (the same modules laid out again: the CONSOLE EQ's banks a row) and draws it again. */
  setFaces(faces: InsertFace[]): void { this.faces = faces; numberRacks(faces, this.code, this.host?.rack, this.host?.places); this.redraw(); }

  private render(): void {
    if (this.dragging) return; // The knob that turns keeps its element.
    // A value that the user types keeps its field.
    const a = document.activeElement;
    if (a && this.el.contains(a) && a.matches('input')) return;
    // Keep the keyboard focus through a redraw (product review 2.7): the same focusable item, counted in order.
    const REACH = 'button, select, a[href], [tabindex="0"]';
    const at = a && this.el.contains(a) ? [...this.el.querySelectorAll(REACH)].indexOf(a) : -1;
    const refocus = () => { if (at >= 0 && document.activeElement === document.body) this.el.querySelectorAll<HTMLElement>(REACH)[at]?.focus({ preventScroll: true }); };
    const f = this.deep ? this.faces.find((x) => x.id === this.deep) : undefined;
    if (!f) {
      const faces = this.faces.map((x) => faceHtml(x) + (x.after?.() ?? '')).join('');
      // Draw again only the modules that changed (rack-patch.ts).
      patchRack(this.el, this.host ? faces : `<div class="wbs-bay ir-bay">${faces}</div>`);
      seamTapes(this.el);
      refocus();
      return;
    }
    if (this.host) {
      // In the bay of a host: the module takes the place of the module of the host (its break). Its deep settings fill
      // the rest of that rack.
      const brk = this.host.deepBreak;
      const face = faceHtml({ ...f, rackBreak: !!brk }).replace('data-rack-break="rack"', `data-rack-break="${brk ?? 'rack'}"`);
      this.el.innerHTML = `${face}${deepHtml(f, (c, v) => ctlHtml(f, c, { [c.key]: v }), () => vuSvg({} as PanelVu), f.follows ? '' : rxParts(f).receiver)}`;
      paintCurve(this.el, f.id);
      refocus();
      return;
    }
    // The module in the first place of the rack, and its deep settings over the rest.
    this.el.innerHTML = `<div class="wbs-bay ir-bay ir-deep-on">${faceHtml(f)}${deepHtml(f, (c, v) => ctlHtml(f, c, { [c.key]: v }), () => vuSvg({} as PanelVu), f.follows ? '' : rxParts(f).receiver)}</div>`;
    paintCurve(this.el, f.id);
    refocus();
  }

  /** Gives the settings of a module: for a meter module, its own (kept in this browser); for others, from the TAP. Null when it receives nothing. */
  private settingsOf(id: string): Record<string, Setting> | null {
    const mf = this.faces.find((x) => x.id === id && x.follows);
    return mf ? localOf(mf) : racks.live(id)?.settings ?? null;
  }
  /** Writes a setting: for a meter module, here (returns false: nothing drawn again); for others, to the TAP (racks.set). */
  private write(id: string, key: string, v: Setting): boolean {
    const mf = this.faces.find((x) => x.id === id && x.follows);
    if (!mf) return !!racks.set(id, { [key]: v });
    setLocal(mf, key, v);
    return false;
  }

  /** Finds the control of `key` on module `id`: in its groups, on its panel, or in the preamp. */
  private ctl(id: string, key: string): Ctl | undefined {
    const f = this.faces.find((f) => f.id === id);
    return [...(f?.groups.flatMap((g) => g.ctls) ?? []), ...(f?.panel?.items.filter((i): i is PanelKnob => i.kind === 'knob') ?? []), ...PRE_CTLS].find((c) => c.key === key);
  }

  /** Handles a click in the rack: screws, tapes, the deep view and the keys. */
  private click(e: Event): void {
    if (rxScrewClick(e)) return;
    // The masking tape of a module: open its editor (the store of its face).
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
    // The keys of a meter module are its own (kept here), whatever the module that it follows does.
    const mf = this.faces.find((x) => x.id === id && x.follows);
    if (mf) {
      const key = t.dataset.irKey!;
      setLocal(mf, key, t.dataset.irKind === 'radio' ? +t.dataset.irVal! : !localOf(mf)[key]);
      this.render();
      return;
    }
    const m = racks.live(id);
    if (!m) return; // It receives nothing: there is nothing to switch.
    const key = t.dataset.irKey!;
    if (t.dataset.irKind === 'step') {
      const lo = +(t.dataset.irMin ?? -Infinity), hi = +(t.dataset.irMax ?? Infinity);
      racks.set(id, { [key]: Math.max(lo, Math.min(hi, +(m.settings[key] ?? 0) + +t.dataset.irStep!)) });
    } else if (t.dataset.irKind === 'tap') {
      // TAP: the time between two pushes (user, 2026-12-09: "a tap feature"), in the range of the setting.
      const now = performance.now(), last = taps.get(id) ?? 0, dt = Math.round(now - last);
      taps.set(id, now);
      if (dt >= +(t.dataset.irMin ?? 1) && dt <= +(t.dataset.irMax ?? 1000)) racks.set(id, { [key]: dt });
    } else if (t.dataset.irKind === 'bpm') {
      // BPM: the tempo of the BPM module (Tap /api/bpm, LOGGING ▸ BPM), rounded, in the range of the setting
      // (M465E Multi-tap Echo, XTM.WBSps.ca#140: "tempo from the BPM module"). Loaded on the first push only.
      const lo = +(t.dataset.irMin ?? 1), hi = +(t.dataset.irMax ?? 999);
      void import('../app/bpm-feed').then(async ({ bpmFeed }) => {
        if (!bpmFeed.now) await bpmFeed.poll();
        const b = bpmFeed.now?.bpm;
        if (b && Number.isFinite(b)) { racks.set(id, { [key]: Math.max(lo, Math.min(hi, Math.round(b))) }); this.render(); }
      });
    } else if (t.dataset.irKind === 'choice') racks.set(id, { [key]: t.dataset.irVal! });
    else if (t.dataset.irKind === 'radio') racks.set(id, { [key]: +t.dataset.irVal! });
    else racks.set(id, { [key]: !m.settings[key] });
    this.render();
  }

  /** Turns a knob by `dt` (knobs: a fraction of the travel; steps: positions) and writes the new value. */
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
    // Draw only this knob again while it turns.
    const t = c.kind === 'steps' ? v / (c.legends.length - 1) : toT(c, v);
    const rot = knob.querySelectorAll('.ir-rot');
    // A panel knob turns on its own arc (the knobs of the M402B are switches whose group control is a steps).
    const pk = knob.classList.contains('ir-pknob') ? this.faces.find((f) => f.id === id)?.panel?.items.find((i): i is PanelKnob => i.kind === 'knob' && i.key === key) : undefined;
    if (rot.length && pk) {
      rot.forEach((g) => g.setAttribute('transform', knobXf(t, pk)));
      knob.title = `${pk.label} ${fmtOf(pk)(v)}`;
    } else {
      knob.querySelector('svg')!.outerHTML = knobSvg(t, c, c.kind === 'steps' ? c.legends.length : undefined);
      knob.querySelector('.ir-val')!.textContent = c.kind === 'steps' ? c.legends[v] : fmtOf(c)(v);
    }
    knob.setAttribute('aria-valuenow', String(v));
  }

  /** True while the user drags a knob. */
  private dragging = false;
  /**
   * Turns a knob by the drag law (knob-drag.ts): up / down, 200 px for the sweep, a step for each 24 px of a stepped
   * knob, Shift / Ctrl / a second finger 4× finer, a tap changes nothing.
   */
  private drag(e: PointerEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob || !this.settingsOf(knob.dataset.irMod!)) return;
    const c = this.ctl(knob.dataset.irMod!, knob.dataset.irKey!);
    const p = this.settingsOf(knob.dataset.irMod!);
    if (!c || !p) return;
    const words = c.kind === 'knob' ? (c as PanelKnob).values : undefined;
    const cur = words ? Math.max(0, words.indexOf(String(p[c.key]))) : (p[c.key] as number);
    const end = () => { this.dragging = false; this.render(); };
    this.dragging = true;
    if (c.kind === 'steps') { knobDrag(e, knob, { steps: c.legends.length, from: cur, to: (i) => this.turn(knob, i, 0), end }); return; }
    if (c.kind !== 'knob') { this.dragging = false; return; }
    const n = knobPositions(c);
    if (n) knobDrag(e, knob, { steps: n, from: Math.round(toT(c, cur) * (n - 1)), to: (i) => this.turn(knob, i / (n - 1), 0), end });
    else knobDrag(e, knob, { from: toT(c, cur), to: (t) => this.turn(knob, t, 0), end });
  }

  /** Turns a knob by the wheel: one notch is 1 % of the travel (at least its own step), or one step of a stepped knob. */
  private wheel(e: WheelEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob || !this.settingsOf(knob.dataset.irMod!)) return;
    e.preventDefault();
    const c = this.ctl(knob.dataset.irMod!, knob.dataset.irKey!);
    const n = c?.kind === 'knob' ? knobPositions(c) : undefined;
    if (c?.kind === 'steps') { const d = wheelNotches(e); if (d) this.turn(knob, d); return; }
    if (n) { const d = wheelNotches(e); if (d) this.turn(knob, d / (n - 1)); return; }
    const d = wheelTurn(e, oneStep(c));
    if (d) this.turn(knob, d);
  }

  /** Turns a knob with the arrow keys. */
  private keys(e: KeyboardEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob) return;
    const c = this.ctl(knob.dataset.irMod!, knob.dataset.irKey!);
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    this.turn(knob, d * (c?.kind === 'steps' ? 1 : Math.max(0.01, oneStep(c))));
  }

  /** Sets a knob to its default on a double-click. */
  private reset(e: Event): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob) return;
    const id = knob.dataset.irMod!, key = knob.dataset.irKey!;
    const mf = this.faces.find((x) => x.id === id && x.follows);
    const d = mf ? mf.local?.[key] : inserts.defaultsOf(id)[key];
    if (typeof d === 'number' && this.settingsOf(id)) { this.write(id, key, d); this.render(); }
  }

  /** Lights the lamps and moves the meters of the modules from their meters. Returns true while a vane moves. Why: the frame loop calls it when something changed. */
  private lamps(): boolean {
    let moving = false;
    // The IN and OUT VUs of the deep view: the loudest channel, 0 VU at −20 dBFS (the level of the console).
    this.el.querySelectorAll<HTMLElement>('[data-deep-vu]').forEach((v) => {
      const live = racks.live(v.dataset.deepVu!);
      const dbs = v.dataset.io === 'in' ? live?.in_dbfs : live?.out_dbfs;
      const needle = v.querySelector('.ir-vu-needle');
      if (needle && moveVane(needle, dbs?.length ? Math.max(...dbs) + 20 : -30)) moving = true;
    });
    this.el.querySelectorAll<HTMLElement>('[data-ir-face]').forEach((m) => {
      const id = m.dataset.irFace!;
      // A meter module reads the module that it follows, through its own keys.
      const mf = m.dataset.irFollows ? this.faces.find((x) => x.id === id) : undefined;
      const live = racks.live(m.dataset.irFollows ?? id);
      // The monitor: one bar for each channel, in and out.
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
      // A face that draws its readings (the CM-14's bars, the CM-15's curves) draws them from its meters.
      const drawn = this.faces.find((x) => x.id === id && x.draw);
      if (drawn && !mf) drawn.draw!(m, (racks.meters(id) as Record<string, unknown> | null) ?? null);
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
        // A lamp that a key lights (no meter behind it) pulses 20 % at 1 PPS (user, 2026-12-05), all on the second.
        const pulse = lit && !key && !!l.dataset.irWhen;
        if (pulse !== l.classList.contains('ir-pulse')) {
          l.style.animationDelay = pulse ? `-${Date.now() % 1000}ms` : '';
          l.classList.toggle('ir-pulse', pulse);
        }
      });
      const face = mf ?? this.faces.find((x) => x.id === id);
      if (face?.screens) {
        const t = face.screens((meters as Record<string, unknown> | null) ?? null);
        m.querySelectorAll<HTMLElement>('[data-ir-screen]').forEach((e) => setDotName(e, t[e.dataset.irScreen!] ?? '', +(e.dataset.irCols ?? 8)));
      }
      vus.forEach((v) => {
        const db = typeof meters?.[v.dataset.irVu!] === 'number' ? (meters[v.dataset.irVu!] as number) : -30;
        const dial = v.querySelector('.ir-vusq-needle');
        if (dial ? moveDial(dial, db) : moveVane(v.querySelector('.ir-vu-needle')!, db)) moving = true;
      });
    });
    return moving;
  }
}

/**
 * Puts the crease of each pair tape (a meter module's tape over the module it follows) on the seam of the two modules.
 *
 * Why: the tape sits in the panel's text box, narrower than the module, so CSS alone centres it on that box's edge, not
 * on the module's edge (user, 2026-12-13: "this masking tape line should be AT the border of the two modules"). Sets
 * --ir-seam-dx on the tape: how far the box's left edge is in from the module's (insert-rack.css reads it).
 */
function seamTapes(root: HTMLElement): void {
  for (const t of root.querySelectorAll<HTMLElement>('.ir-mod[data-ir-follows] .ir-tape-4')) {
    const box = t.parentElement;
    const mod = t.closest<HTMLElement>('.ir-mod');
    if (!box || !mod || !box.offsetWidth) continue;
    const b = box.getBoundingClientRect();
    const scale = b.width / box.offsetWidth || 1; // a rack drawn scaled: back to CSS px of the tape
    t.style.setProperty('--ir-seam-dx', `${((b.left - mod.getBoundingClientRect().left) / scale).toFixed(2)}px`);
  }
}
