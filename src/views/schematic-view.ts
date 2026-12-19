/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SCHEMATIC view (DOCUMENTATION drop-up): the signal flow as a hand-drawn Ward-Beck schematic on 1970s copy paper.
 *
 * Why: the user asked for it (user, 2026-12-08: "a schematic editor of the flow. Think hand drawn schematic … all the
 * devices as sources, their IPs … lines and boxes showing signal flow … the Ward-Beck schematics and title block … paper
 * colour and make the ink like a 1970 copy paper"; "All VU meters", "selectors", "knobs to manipulate should be drawn").
 * Why a separate file: this file holds the view, the SIGNAL FLOW and OUTPUTS sheets and the editor. The sheet list is
 * in schematic-sheet-list.ts and the other sheets are in schematic-sheets.ts. app.ts uses this file.
 *
 * The SIGNAL FLOW goes from left to right, as on the drawings:
 * - SOURCES: each device heard, by IP: its streams out, multicast group : port, channels.
 * - The AoIP NETWORK rail, the TAP (the flows that it wraps and announces again) and the network / MoIP receivers of
 *   the router.
 * - ROUTER INPUTS CH 1 … 8 (sound card, browser tab, POD-33 REF 1 … 4, Bit Buddy, Network).
 * - The M419 Cinema Processor's 7.2.4 (13 channels): its wire goes AROUND the RX LINES block (each line's AMS-81 takes
 *   8), whole, to its own AES67 transmitter (the owner's decision on XTM #148, 2026-12-14).
 * - For each router output (OUTPUTS sheet): its SELECTOR (contacts = the inputs, the wiper on what is routed), its
 *   LEVEL pot when it has a knob, its VU meter, and its destination (XTM-4 INPUT n, sound card, AES67 multicast).
 * The data comes live from the TAP (/api/discovery, /api/aoip, /api/pipeline) and the router. The poll runs only
 * while the view is on screen.
 *
 * The editor:
 * - Drag a block to move it. Its wires follow. The position is kept in this browser.
 * - The wheel zooms. A drag on the paper pans. A double-click on the paper fits the sheet.
 * - Click a field of the title block to write it.
 *
 * More sheets come after it (schematic-sheets.ts; user, 2026-12-08: "a page two that explains all the routing for the
 * mixer racks", "each rack should get a … page", "the intercome needs a page as well"): MIXER ROUTING, then one sheet
 * for each rack (FADERS, PRE-MIX, AUTOFADER, A566, INTERCOM, STAGE, each place and sport). Each control is drawn as a
 * dotted external control from its URL. The sheet strip along the foot turns the sheets (kept in this browser,
 * xtm.schematic.sheet). Only the sheet on the paper is polled.
 *
 * The desk: each sheet has its own place (COLS in a row). When zoomed out, the other sheets show around it (and are
 * polled only then). The wheel into a sheet turns to it. A click on a sheet goes onto it.
 * DOWNLOAD SCHEMATIC AS PDF writes the full set, fresh from the TAP, one sheet on each page (pdf-pages.ts).
 *
 * Pinned (SchematicPin): another view shows the desk on one sheet only, with the same pan, zoom, double-click fit and
 * PDF, but no strip, no other sheets and no turning. MOIP → SIGNAL MAP (graph-view.ts) is the SIGNAL MAP sheet pinned
 * (user, 2026-12-13: "should be a full page experience like the schematics").
 */

import { INPUTS, OUTPUTS, RACK_COLS, OUT_SPEAKERS, OUT_CUE } from '../../WebRouter/src/kit';
import { shownEvery, isShown } from '../modules/visible-loop';
import { WBS_LOGO_PATH } from './xtm/lib/wbs-logo';
import { signature } from './signature';
import { vectorPdfOf } from './pdf-pages';
import { vuFace, routing, rackIO, inputList, outputList, logicSheet, type Drawn, type RouterIO, type LogicCard } from './schematic-sheets';
import { RACKS, SHEET_OF, SHEETS, FLOW_I, type Json } from './schematic-sheet-list';
import { CORE, describe } from '../modules/logic/core';
import { tapBase } from '../core/tap-base';

/** The address of the TAP. */
const DAEMON = tapBase();
/** The localStorage key of the block positions. */
const POS_KEY = 'xtm.schematic.pos';
/** Gives the drawing number K44-YYYYMM-DD-nnn (user, 2026-12-08): K44, the year and month, the day of the drawing, the sheet. */
function dwgNo(sheet: number, d = new Date()): string {
  const p = (v: number, k = 2) => String(v).padStart(k, '0');
  return `K44-${d.getFullYear()}${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(sheet, 3)}`;
}
/** The localStorage key of the title block fields. */
const TB_KEY = 'xtm.schematic.title';
/** The localStorage key of the sheet on the paper. */
const SHEET_KEY = 'xtm.schematic.sheet';
/**
 * The desk: each sheet in its own place, COLS in a row. PX × PY is the place of one sheet. The screen shows VW × VH
 * of the desk at zoom 1.
 *
 * Why: the user asked for it (user, 2026-12-08: "in the really zoomed out view all the pages should be there so we can
 * zoom into it").
 */
const COLS = 6, PX = 2900, PY = 2600, VW = 2600, VH = 1500;
/** The zoom below which the other sheets show (and are polled) around the sheet on the paper. */
const OVERVIEW = 0.75;
/** Gives the desk position of sheet i. */
const slot = (i: number): [number, number] => [(i % COLS) * PX, Math.floor(i / COLS) * PY];

/**
 * A desk pinned to one sheet: the key of the sheet, the view that shows it (CLOSE and Esc close that view), and who
 * hears each answer of the sheet's URL.
 *
 * Why: a view that is one sheet (MOIP → SIGNAL MAP) shows it on the desk, and reads the same answer for its own alarm
 * (one poll, not two).
 */
export interface SchematicPin { sheet: string; view: string; onData?: (d: Json | null) => void }

/** What the router tells the schematic. Why: app.ts gives the router to the view with this shape. */
export interface SchematicRouter { matrix: boolean[][]; inAlias?: string[]; speakerLevel?: number; pod33Outputs?: { levelDb: number }[] }

/** The side of a pin on a block. */
type Side = 'l' | 'r';
/** A pin on a block: its side, its y in the block and its labels. */
interface Pin { id: string; side: Side; y: number; label?: string; sub?: string }
/** A block on the signal flow sheet. `draw` gives its SVG. */
interface Block { id: string; x: number; y: number; w: number; h: number; draw: (b: Block) => string; pins: Pin[] }
/**
 * A wire from a pin to a pin or to the rail. `jog`: the vertical run is this far left of the target, so that runs side
 * by side do not overlap. `around`: the id of a block the wire goes round (under it), with `label` written on the
 * detour (the M419's 7.2.4 round the RX lines, XTM #148).
 */
interface Wire { a: [string, string]; b: [string, string] | 'rail'; arrow?: boolean; label?: string; jog?: number; around?: string }

/** Escapes text for SVG. Why: names come from the network. */
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Decodes the decimal escapes of mDNS names. */
const dns = (s: string) => s.replace(/\\(\d{3})/g, (_, d) => String.fromCharCode(+d));
/** Gives an escaped, upper-case name. Why: the drawings letter in capitals. */
const up = (s: unknown) => esc(dns(String(s ?? '')).toUpperCase());
/** Cuts a text to n characters with an ellipsis. */
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** Gives an SVG ink line. */
const L = (x1: number, y1: number, x2: number, y2: number, cls = 'sc-ink') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${cls}"/>`;
/** Gives an SVG text. */
const T = (x: number, y: number, s: string, cls = '', anchor = 'start') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="sc-t ${cls}" text-anchor="${anchor}">${s}</text>`;
/** Gives the year as the archive writes it: YYYY|n (n = YYYY - 1967). */
const yearMark = (d = new Date()) => `${d.getFullYear()}|${d.getFullYear() - 1967}`;

/** A WILD row of /api/discovery. */
interface Wild { protocol: string; name: string; origin_ip: string; multicast_ip: string | null; port: number | null; channels: number | null; sample_rate: number | null; encoding: string | null; translated: string | null }
/** A WRAPPED row of /api/discovery. */
interface Wrapped { id: string; name: string; from: string; multicast_ip: string; port: number; channels: number; on_sap?: boolean; on_ravenna?: boolean; on_nmos?: boolean }
/** A MINE row of /api/discovery. */
interface Mine { key: string; name: string; running: boolean; multicast_ip: string; port: number; channels: number }

/**
 * The SCHEMATIC view: the desk of sheets and the editor.
 *
 * Why: the user must see and print the signal flow and each rack as Ward-Beck drawings.
 */
export class SchematicView {
  private svg!: SVGSVGElement;
  private sheet!: SVGGElement;
  private pos: Record<string, [number, number]> = {};
  private title: Record<string, string> = {};
  private view = { x: 0, y: 0, k: 1 };
  private fitted = false;
  private data: { wild: Wild[]; wrapped: Wrapped[]; mine: Mine[]; dante: { name: string; ip: string; manufacturer?: string }[]; cards: string[]; tapIp: string; tapHost: string; mxl: string } =
    { wild: [], wrapped: [], mine: [], dante: [], cards: [], tapIp: '', tapHost: '', mxl: '' };
  private online = false;
  private blocks: Block[] = [];
  private wires: Wire[] = [];
  private W = 2300;
  private H = 1500;
  private key = '';
  /** The index of the sheet on the paper. */
  private ix = 0;
  /** What was drawn on the sheet on the paper. */
  private drawn: Drawn | null = null;
  /** Each sheet as last drawn (no pen filter). Why: the desk shows them around the sheet on the paper. */
  private cache = new Map<number, { W: number; H: number; svg: string }>();
  private others!: SVGGElement;
  private othersAt = 0;
  /** Fit the sheet after it is drawn (turned to from the strip or the desk). */
  private look = false;

  /** Keeps the host element and the router. Why: build() draws into the element, and the sheets read the router. */
  constructor(private el: HTMLElement, private router?: SchematicRouter | null, private pin?: SchematicPin) {}

  /** Draws the desk, connects the keys, the editor and the events, and starts the poll. Why: app.ts calls it once. */
  build(): this {
    try { this.pos = JSON.parse(localStorage.getItem(POS_KEY) || '{}'); } catch { /* A private window has no localStorage. */ }
    try { this.title = JSON.parse(localStorage.getItem(TB_KEY) || '{}'); } catch { /* A private window has no localStorage. */ }
    if (this.pin) this.ix = Math.max(0, SHEETS.findIndex((d) => d.key === this.pin!.sheet));
    else try { this.ix = Math.max(0, Math.min(SHEETS.length - 1, +(localStorage.getItem(SHEET_KEY) || 0) || 0)); } catch { /* A private window has no localStorage. */ }
    this.el.classList.add('sc-unit');
    this.el.innerHTML = `<div class="sc-desk"><svg class="sc-svg" xmlns="http://www.w3.org/2000/svg" aria-label="Signal flow schematic">
      <defs>
        <!-- the hand: a pen line that wanders a little -->
        <filter id="sc-hand" x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="wob"/>
          <feDisplacementMap in="SourceGraphic" in2="wob" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="hand"/>
          <!-- the copy: toner that took unevenly, a little soft -->
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="9" result="grain"/>
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.55" result="take"/>
          <feComposite in="hand" in2="take" operator="in" result="inked"/>
          <feGaussianBlur in="inked" stdDeviation="0.35"/>
        </filter>
        <filter id="sc-paper" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="3" seed="2" result="n"/>
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.38  0 0 0 0 0.28  0 0 0 0.16 0"/>
        </filter>
        <radialGradient id="sc-age" cx="50%" cy="45%" r="75%"><stop offset="0.6" stop-color="#b9a97c" stop-opacity="0"/><stop offset="1" stop-color="#9c8a58" stop-opacity="0.32"/></radialGradient>
        <marker id="sc-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 1.5 L9.5 5 L0 8.5" class="sc-arrowhead"/></marker>
      </defs>
      <g class="sc-view"><g class="sc-others"></g><g class="sc-sheet"></g></g></svg></div>
      ${this.pin ? `<button type="button" class="sc-pdf" title="This sheet, one PDF">DOWNLOAD ${esc(SHEETS[this.ix].name)} AS PDF</button>`
        : '<button type="button" class="sc-pdf" title="Every sheet, one PDF">DOWNLOAD SCHEMATIC AS PDF</button>'}
      <button type="button" class="sc-close" title="Close (Esc)" aria-label="Close">✕</button>`;
    // CLOSE, and Esc (user, 2026-12-09: "the schematic view needs a close and should close on esc key"). The rack
    // shows what it showed before.
    const close = () => (window as unknown as { xtmCloseView?: (v: string) => void }).xtmCloseView?.(this.pin?.view ?? 'schematic');
    this.el.querySelector('.sc-close')!.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      // isShown, not offsetParent: the desk is position: fixed, and a fixed element has no offsetParent.
      if (e.key !== 'Escape' || !isShown(this.el) || e.defaultPrevented) return;
      if ((e.target as HTMLElement).closest?.('input, textarea, select')) return;
      close();
    });
    this.svg = this.el.querySelector('svg')!;
    this.sheet = this.el.querySelector('.sc-sheet')!;
    this.others = this.el.querySelector('.sc-others')!;
    this.svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    const pdf = this.el.querySelector<HTMLButtonElement>('.sc-pdf')!;
    pdf.addEventListener('click', () => {
      if (pdf.disabled) return;
      pdf.disabled = true; const was = pdf.textContent;
      // Close the window at once. Draw and save the set behind it (user, 2026-12-09: "if I download the schematics,
      // it should close the window and process the request").
      close();
      void this.downloadPdf((n, of) => { pdf.textContent = `DRAWING SHEET ${n} / ${of}`; })
        .catch((e) => console.warn('[schematic] PDF', e))
        .finally(() => { pdf.disabled = false; pdf.textContent = was; });
    });
    this.wire();
    // Opened from a rack: show the sheet of that rack (lower-unit-switcher.ts sends xtm-schematic-for with the view that it left).
    // A pinned desk does not hear these: its sheet never turns.
    if (!this.pin) window.addEventListener('xtm-schematic-for', (e) => {
      const ix = SHEETS.findIndex((d) => d.key === (SHEET_OF[(e as CustomEvent<string>).detail] ?? 'flow'));
      if (ix >= 0 && ix !== this.ix) this.turn(ix, true);
    });
    // DOCUMENTATION pushed while the schematic shows: the next sheet, round (lower-unit-switcher.ts; user, 2026-12-13:
    // "each push of the DOCUMENTATION button goes to the next page")
    if (!this.pin) window.addEventListener('xtm-schematic-next', () => this.turn(this.ix + 1, true));
    shownEvery(this.el, 5000, () => { void this.poll(); });
    // The view covers the console down to the footer (its height: --sc-foot).
    const foot = () => {
      const d = document.querySelector('#auxDrawer .drawer-toggle') ?? document.getElementById('auxDrawer');
      if (d) this.el.style.setProperty('--sc-foot', `${Math.max(0, innerHeight - d.getBoundingClientRect().top).toFixed(0)}px`);
    };
    foot();
    shownEvery(this.el, 1000, foot);
    // Only while it shows. When hidden, it measured the footer on each resize of a view switch (XTM#66). shownEvery runs foot on show.
    window.addEventListener('resize', () => { if (isShown(this.el)) { foot(); this.fit(); } else this.fitted = false; });
    return this;
  }

  // ───────────────────────── data ─────────────────────────

  /** Gets JSON from the TAP with a 3 s time-out. Gives null on an error. */
  private async get(p: string): Promise<Json | null> {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3000);
    try { const r = await fetch(`${DAEMON}${p}`, { signal: ctl.signal, cache: 'no-store' }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); }
  }

  /** Draws sheet i (not the signal flow) from its own URL. The routing and list sheets read the URLs of all racks. */
  private async fetchSheet(i: number): Promise<Drawn> {
    const sh = SHEETS[i];
    if (sh.key === 'outputs') { if (i === this.ix) this.online = true; return this.outputsSheet(); }
    if (sh.key === 'inputlist' || sh.key === 'outputlist') {
      const all = await Promise.all(RACKS.map((r) => this.get(r.api!)));
      if (i === this.ix) this.online = all.some(Boolean);
      // One rack for each URL. SUMMING and STATIONS use the URL of their rack, so their I/O is listed one time, under it.
      const racks = RACKS.filter((r) => !r.more && r.key !== 'summing' && r.key !== 'coms-stations').map((r) => rackIO(r.key, r.name.replace(/ \d+-\d+$/, ''), r.api!, all[RACKS.indexOf(r)], true));
      return (sh.key === 'inputlist' ? inputList : outputList)(racks, this.routerIO());
    }
    if (sh.key === 'logic') {
      const d = await this.get('/api/logic');
      if (i === this.ix) this.online = !!d;
      let mine: Json[] = [];
      try { mine = JSON.parse(localStorage.getItem('xtm.logic.programs') || '[]'); } catch { /* A private window has no localStorage. */ }
      // The programs of the TAP have priority (their mode is the mode of the TAP). A program that only this browser has is also listed.
      const theirs: Json[] = d?.programs ?? [];
      const progs = [...theirs, ...mine.filter((p) => !theirs.some((t) => t.id === p.id))];
      const user: LogicCard[] = progs.map((p) => ({ name: String(p.name ?? p.id).toUpperCase(), sub: `MODE ${String(p.mode ?? 'off').toUpperCase()} · LOGIC TAB · POST /api/logic`, stacks: describe(p.ws) }));
      const core: LogicCard[] = CORE.map((c) => ({ name: c.name, sub: c.where, stacks: describe(c.ws) }));
      return logicSheet(user, core);
    }
    if (sh.key === 'routing') {
      const all = await Promise.all(RACKS.map((r) => this.get(r.api!)));
      if (i === this.ix) this.online = all.some(Boolean);
      return routing(RACKS.map((r, k) => (r.more ? null : rackIO(r.key, r.name.replace(/ \d+-\d+$/, ''), r.api!, all[k]))).filter((r): r is NonNullable<typeof r> => !!r).filter((r) => r.ins.length || r.outs.length));
    }
    const d = await this.get(sh.api!);
    if (i === this.ix) { this.online = !!d; this.pin?.onData?.(d); }
    return d || sh.always ? sh.draw!(d as Json) : { W: 2560, H: 1400, body: '', notes: [`${sh.api} NOT ANSWERING: THE AUDIO TAP IS NOT RUNNING, OR IS OLDER THAN THIS BUCKET (REBUILD IT).`] };
  }

  /** Polls the sheet on the paper (not the signal flow) and draws it when it changed. */
  private async pollSheet(): Promise<void> {
    const drawn = await this.fetchSheet(this.ix);
    const key = JSON.stringify([this.ix, drawn.body]);
    if (key === this.key) return;
    this.key = key;
    this.drawn = drawn;
    this.W = drawn.W; this.H = drawn.H;
    this.render();
    if (!this.fitted || this.look) { this.fit(); this.fitted = true; this.look = false; }
  }

  /** Turns to sheet i. It stays in its place on the desk. `look` moves the view onto it. */
  private turn(i: number, look = false): void {
    if (this.pin) return;
    this.ix = (i + SHEETS.length) % SHEETS.length;
    try { localStorage.setItem(SHEET_KEY, String(this.ix)); } catch { /* A private window has no localStorage. */ }
    this.key = ''; this.drawn = null;
    const c = this.cache.get(this.ix), [sx, sy] = slot(this.ix);
    if (c) { this.W = c.W; this.H = c.H; }
    // Show it as last seen until the fetch is done.
    this.sheet.setAttribute('transform', `translate(${sx} ${sy})`);
    this.sheet.innerHTML = c?.svg ?? '';
    this.drawOthers();
    this.look = look;
    if (look) this.fit();
    void this.poll();
  }

  /** Polls the sheet on the paper (and the desk when zoomed out). Why: the sheets are live. */
  private async poll(): Promise<void> {
    if (!this.pin && this.view.k < OVERVIEW) void this.pollOthers();
    if (this.ix !== FLOW_I) return this.pollSheet();
    await this.fetchFlow();
    const r = this.router;
    const key = JSON.stringify([this.data, r?.matrix, r?.inAlias, r?.speakerLevel, this.online]);
    if (key === this.key) return;
    this.key = key;
    this.layout();
    this.render();
    if (!this.fitted || this.look) { this.fit(); this.fitted = true; this.look = false; }
  }

  /** Polls the other sheets while the desk shows them (max. one time in 5 s). */
  private async pollOthers(force = false): Promise<void> {
    if (!force && Date.now() - this.othersAt < 4500) return;
    this.othersAt = Date.now();
    if (this.ix !== FLOW_I) await this.fetchFlow();
    const drawn = await Promise.all(SHEETS.map((_, i) => (i === FLOW_I || i === this.ix ? null : this.fetchSheet(i))));
    SHEETS.forEach((_, i) => { if (i !== this.ix) this.cache.set(i, this.as(i, drawn[i], () => ({ W: this.W, H: this.H, svg: this.inner(false) }))); });
    this.drawOthers();
  }

  /** Runs fn with the state of sheet i in the view, then puts the state back. The signal flow uses the last flow data. */
  private as<R>(i: number, drawn: Drawn | null, fn: () => R): R {
    const keep = { ix: this.ix, drawn: this.drawn, W: this.W, H: this.H, blocks: this.blocks, wires: this.wires, railX: this.railX };
    try {
      this.ix = i; this.drawn = drawn;
      if (i === FLOW_I) this.layout(); else if (drawn) { this.W = drawn.W; this.H = drawn.H; }
      return fn();
    } finally { Object.assign(this, keep); }
  }

  /** Draws the desk around the sheet on the paper (only when zoomed out). */
  private drawOthers(): void {
    if (this.view.k >= OVERVIEW) { if (this.others.firstChild) this.others.innerHTML = ''; return; }
    this.others.innerHTML = SHEETS.map((sh, i) => {
      if (i === this.ix) return '';
      const [x, y] = slot(i), c = this.cache.get(i);
      return `<g class="sc-other" data-goto="${i}" transform="translate(${x} ${y})">`
        + (c ? c.svg : `<rect class="sc-paper" width="2560" height="1400"/>` + T(1280, 700, `${i + 1}  ${esc(sh.name)}`, 'sc-head', 'middle'))
        + `</g>`;
    }).join('');
  }

  /** Gets the data of the signal flow sheet from the TAP. */
  private async fetchFlow(): Promise<void> {
    const get = (p: string) => this.get(p);
    const [disc, aoip, pipe] = await Promise.all([get('/api/discovery'), get('/api/aoip'), get('/api/pipeline')]);
    if (this.ix === FLOW_I) this.online = !!(disc || aoip || pipe);
    const nodes: { name: string; ip: string; host?: string }[] = aoip?.nmos?.nodes ?? [];
    const tap = nodes.find((n) => /tap/i.test(dns(n.name)));
    const l3 = pipe?.layers?.layer3_shared_memory_mxl?.telemetry;
    this.data = {
      wild: disc?.wild ?? [],
      wrapped: disc?.wrapped ?? [],
      mine: (disc?.mine ?? []).filter((m: Mine) => m.running),
      dante: aoip?.dante?.devices ?? [],
      cards: (pipe?.layers?.layer1_kernel_hardware?.telemetry?.cards ?? []) as string[],
      tapIp: tap?.ip ?? '', tapHost: (tap?.host ?? '').replace(/\.local\.?$/, ''),
      mxl: l3?.domain_id ?? '',
    };
  }

  // ───────────────────────── layout ─────────────────────────

  /** Places the blocks and wires of the signal flow sheet. A block that the user moved keeps its position. */
  private layout(): void {
    const B: Block[] = [], Wr: Wire[] = [];
    const d = this.data;
    const at = (id: string, x: number, y: number): [number, number] => this.pos[id] ?? [x, y];
    const add = (id: string, x0: number, y0: number, w: number, h: number, pins: Pin[], draw: (b: Block) => string) => {
      const [x, y] = at(id, x0, y0);
      const b = { id, x, y, w, h, pins, draw };
      B.push(b);
      return b;
    };

    // ── SOURCES: each device heard, by its IP ──
    const devs = new Map<string, { names: Set<string>; protos: Set<string>; streams: Wild[]; extra?: string }>();
    const dev = (ip: string) => { let v = devs.get(ip); if (!v) devs.set(ip, (v = { names: new Set(), protos: new Set(), streams: [] })); return v; };
    for (const w of d.wild) {
      if (!w.origin_ip || w.origin_ip === d.tapIp) continue;
      const v = dev(w.origin_ip);
      v.protos.add(w.protocol.toUpperCase());
      if (w.protocol === 'dante' || w.protocol === 'nmos') v.names.add(dns(w.name));
      if (w.multicast_ip) {
        const same = v.streams.find((s) => s.multicast_ip === w.multicast_ip && s.port === w.port);
        if (!same) v.streams.push(w);
        else if (!same.translated && w.translated) same.translated = w.translated;
      }
    }
    for (const dd of d.dante) { const v = dev(dd.ip); v.names.add(dns(dd.name)); v.protos.add('DANTE'); if (dd.manufacturer) v.extra = dd.manufacturer; }
    let y = 110;
    const srcX = 60, srcW = 330;
    const ips = [...devs.keys()].sort((a, b) => a.split('.').map(Number).reduce((s, n) => s * 256 + n, 0) - b.split('.').map(Number).reduce((s, n) => s * 256 + n, 0));
    for (const ip of ips) {
      const v = devs.get(ip)!;
      const names = v.names.size ? [...v.names] : [v.streams[0]?.name ? `${dns(v.streams[0].name).split(/[-\s]/)[0]} DEVICE` : 'DEVICE'];
      const rows = Math.max(1, v.streams.length);
      const h = 62 + rows * 30;
      const pins: Pin[] = v.streams.length
        ? v.streams.map((s, i) => ({ id: `s${i}`, side: 'r', y: 62 + i * 30 + 12, label: cut(dns(s.name), 26), sub: `${s.multicast_ip}:${s.port}  ${s.channels ?? '?'} CH ${s.encoding ?? ''}` }))
        : [{ id: 's0', side: 'r', y: 74, label: [...v.protos].join(' / '), sub: 'NO MULTICAST ANNOUNCED' }];
      add(`dev:${ip}`, srcX, y, srcW, h, pins, (b) => this.boxSvg(b, names.map((n) => cut(n.toUpperCase(), 30)), `IP ${ip}${v.extra ? `  · ${v.extra.toUpperCase()}` : ''}`, [...v.protos].join(' · ')));
      pins.forEach((p) => Wr.push({ a: [`dev:${ip}`, p.id], b: 'rail' }));
      y += h + 34;
    }
    const srcBottom = Math.max(y, 700);

    // ── The TAP: what it wraps and announces again ──
    const railX = 470;
    this.railX = this.pos.rail?.[0] ?? railX;
    const tapX = 560, tapW = 360;
    const wr = d.wrapped;
    const tapH = 96 + Math.max(1, wr.length) * 30;
    const tapPins: Pin[] = wr.map((w, i) => ({ id: w.id, side: 'l', y: 96 + i * 30, label: `${w.id.toUpperCase()}  ${cut(dns(w.name), 24)}`, sub: `${w.multicast_ip}:${w.port}  ${w.channels} CH  ${[w.on_sap && 'SAP', w.on_ravenna && 'RAVENNA', w.on_nmos && 'NMOS'].filter(Boolean).join(' ') || 'NOT ANNOUNCED'}` }));
    add('tap', tapX, 110, tapW, tapH, tapPins, (b) => this.boxSvg(b, ['WARD-BECK AUDIO TAP', 'DISCOVERY · WRAPPED FLOWS'], `${d.tapHost ? `${d.tapHost.toUpperCase()}  ` : ''}IP ${d.tapIp || '—'}`, this.online ? `MXL ${d.mxl.toUpperCase()}` : 'TAP NOT ANSWERING'));
    tapPins.forEach((p) => Wr.push({ a: ['tap', p.id], b: 'rail', arrow: true }));

    // ── The sources of the router ──
    const rIn = INPUTS.map((c, i) => ({ id: `ch${i}`, side: 'r' as Side, y: 70 + i * 34, label: `${c.tag}  ${cut((this.router?.inAlias?.[i] || c.name).toUpperCase(), 20)}` }));
    const rInL = INPUTS.map((_, i) => ({ id: `in${i}`, side: 'l' as Side, y: 70 + i * 34 }));
    const ry = 130 + tapH + 60;
    const busY = 70 + Math.round(((INPUTS.length - 1) * 34) / 2);
    add('rin', 1040, ry, 250, 70 + INPUTS.length * 34, [...rIn, ...rInL], (b) => {
      // The inputs join on BUS A, which goes on to the selector of each output module (the two router racks).
      const bx = b.x + b.w + 14, y0 = b.y + 70, y1 = b.y + 70 + (INPUTS.length - 1) * 34;
      return this.boxSvg(b, ['ROUTER INPUTS'], `CH 1 … ${INPUTS.length}`, '')
        + `<line x1="${bx}" y1="${y0}" x2="${bx}" y2="${y1}" class="sc-ink sc-railline"/>`
        + `<line x1="${bx}" y1="${b.y + busY}" x2="${bx + 30}" y2="${b.y + busY}" class="sc-ink sc-railline"/>`
        + T(bx + 8, b.y + busY - 8, 'BUS A', 'sc-pin');
    });
    // What feeds each input.
    const cardY = ry;
    const cards = d.cards.map((c) => c.replace(/^card (\d+): [^[]*\[([^\]]*)\], device (\d+): ([^[]*)\[?([^\]]*)\]?/, (_, n, card, dv, name, label) => `${n}.${dv} ${card} ${label || name}`.trim()));
    add('alsa', 640, cardY, 300, 70 + Math.max(1, Math.min(cards.length, 10)) * 18, [{ id: 'o', side: 'r', y: 44, label: '' }], (b) => this.boxSvg(b, ['ALSA HARDWARE'], `${cards.length} PCM DEVICES`, '', cards.slice(0, 10).map((c) => cut(c.toUpperCase(), 40))));
    Wr.push({ a: ['alsa', 'o'], b: ['rin', 'in0'], arrow: true });
    const genY = cardY + 90 + Math.min(cards.length, 10) * 18;
    add('tab', 640, genY, 300, 64, [{ id: 'o', side: 'r', y: 40 }], (b) => this.boxSvg(b, ['BROWSER TAB'], 'getDisplayMedia', ''));
    Wr.push({ a: ['tab', 'o'], b: ['rin', 'in1'], arrow: true });
    add('pod', 640, genY + 90, 300, 190, [0, 1, 2, 3].map((i) => ({ id: `r${i}`, side: 'r' as Side, y: 50 + i * 36 })), (b) => this.podSvg(b));
    [0, 1, 2, 3].forEach((i) => Wr.push({ a: ['pod', `r${i}`], b: ['rin', `in${2 + i}`], arrow: true }));
    add('bits', 640, genY + 306, 300, 64, [{ id: 'o', side: 'r', y: 40 }], (b) => this.boxSvg(b, ['M452S BIT BUDDY'], 'BIT SPITTER', ''));
    Wr.push({ a: ['bits', 'o'], b: ['rin', 'in6'], arrow: true });
    add('netrx', 640, genY + 396, 300, 120, [{ id: 'i', side: 'l', y: 40 }, { id: 'o', side: 'r', y: 40 }, { id: 'i2', side: 'l', y: 86 }, { id: 'o2', side: 'r', y: 86 }], (b) => this.boxSvg(b, ['TAP RECEIVERS'], 'AMS-81 FOLD-DOWN', '', ['NETWORK  (wbs-network-rx)', '', 'MOIP  (wbs-moip-rx)'].map((s) => s.toUpperCase())));
    Wr.push({ a: ['netrx', 'i'], b: 'rail', arrow: true }, { a: ['netrx', 'i2'], b: 'rail', arrow: true });
    Wr.push({ a: ['netrx', 'o'], b: ['rin', 'in7'], arrow: true }, { a: ['netrx', 'o2'], b: ['rin', 'in8'], arrow: true });

    Wr.forEach((w) => { if (Array.isArray(w.b) && w.b[0] === 'rin') w.jog = 24 + (8 - +w.b[1].slice(2)) * 9; });


    // ── The router's two racks, the meters' 4 × 1, the monitors (user, 2026-12-13, the SIGNAL FLOW sheet "is missing
    // parts": "the two routers", "the 4×1 selector that feeds the main XTM metering") ──
    // Each rack an M498 (BUS A) and eight one-output modules, each an 8 × 1 selector (kit.ts RACK_COLS): rack 1 MTR 1-4 +
    // RTR 1-4, rack 2 RTR 5-12. The contacts and the IN n are this page's router, live.
    const rowH = 34, rackH = 70 + 8 * rowH, rackX = 1440, rackW = 380;
    const rackPins = (cols: number[]): Pin[] => [{ id: 'a', side: 'l', y: 44 }, ...cols.map((c, i) => ({ id: `c${c}`, side: 'r' as Side, y: 70 + i * rowH }))];
    RACK_COLS.forEach((cols, k) => {
      add(`rack${k + 1}`, rackX, 110 + k * (rackH + 40), rackW, rackH, rackPins(cols), (b) => this.rackSvg(b, cols, k + 1));
      Wr.push({ a: ['rin', 'bus'], b: [`rack${k + 1}`, 'a'], arrow: true, jog: 40 });
    });
    B.find((v) => v.id === 'rin')!.pins.push({ id: 'bus', side: 'r', y: busY });
    // INPUT 1-4 of the meter = MTR 1-4 (xtm-inputs-from-router): the 4 × 1 under the DR picks one for the meters.
    const sel = this.meterInput();
    const selY = 110 + 70 - 30;
    add('sel4', 1920, selY, 200, 4 * rowH + 70, [0, 1, 2, 3].map((i) => ({ id: `i${i}`, side: 'l' as Side, y: 30 + i * rowH })).concat([{ id: 'o', side: 'r', y: 30 + Math.round(1.5 * rowH) }]), (b) => this.sel4Svg(b, sel));
    [0, 1, 2, 3].forEach((i) => Wr.push({ a: ['rack1', `c${RACK_COLS[0]![i]}`], b: ['sel4', `i${i}`], arrow: true, jog: 30 + (3 - i) * 8 }));
    add('meters', 2200, selY + 20, 290, 110, [{ id: 'i', side: 'l', y: 61 }], (b) => this.boxSvg(b, ['XTM-4 METERS', 'THE FACE · THE METER BRIDGE'], '', '', ['VU · PPM · BAR, AS THE THEME', 'LOUDNESS · PHASE OF THE SAME INPUT']));
    Wr.push({ a: ['sel4', 'o'], b: ['meters', 'i'], arrow: true });
    // The monitors: HW 1 SPEAKERS and HW 2 CUE / HP, each chosen on its M475A, to the sound card.
    const m = this.router?.matrix ?? [];
    const pick = (c: number) => { const r = INPUTS.findIndex((_, i) => m[i]?.[c]); return r < 0 ? 'NONE' : `IN ${r + 1}  ${cut((this.router?.inAlias?.[r] || INPUTS[r]!.name).toUpperCase(), 18)}`; };
    const monY = 110 + 2 * (rackH + 40);
    add('mon', rackX, monY, rackW, 130, [{ id: 'a', side: 'l', y: 44 }, { id: 'o', side: 'r', y: 70 }], (b) => this.boxSvg(b, ['M475A MONITORS', 'EACH ITS OWN 8 × 1 (THE KNOBS)'], '', '', [`HW 1  SPEAKERS  ◄ ${pick(OUT_SPEAKERS)}`, `HW 2  CUE / HP  ◄ ${pick(OUT_CUE)}`]));
    Wr.push({ a: ['rin', 'bus'], b: ['mon', 'a'], arrow: true, jog: 40 });
    add('card', 1920, monY + 40, 200, 64, [{ id: 'i', side: 'l', y: 30 }], (b) => this.boxSvg(b, ['SOUND CARD OUT'], 'ALSA', ''));
    Wr.push({ a: ['mon', 'o'], b: ['card', 'i'], arrow: true });
    // ── The M419 Cinema Processor's 7.2.4: AROUND the RX lines (the owner's decision on XTM #148, 2026-12-14: "draw it
    // accordingly"). An RX line's AMS-81 takes 8 channels, the 7.2.4 has 13 (the heights and LFE2 would drop), so the
    // flow passes under the RX LINES block, whole, to its own AES67 transmitter (wbs-aes67 on_demand). The Tap's
    // receivers refuse it (wbs-receivers AROUND_RX), the RX pickers do not list it (WebRouter AROUND_RX). ──
    const cinY = genY + 560;
    add('cinema', 640, cinY, 300, 150, [{ id: 'i', side: 'l', y: 40 }, { id: 'o', side: 'r', y: 125, label: 'wbs-cinema-out', sub: '13 CH  7.2.4' }], (b) =>
      this.boxSvg(b, ['M419 CINEMA PROCESSOR', 'MONITORING ▸ CINEMA'], '/api/cinema', '', ['L R C LFE1 LSS RSS LRS RRS', 'LTF RTF LTR RTR LFE2', 'METERED ON ITS OWN BARS']));
    Wr.push({ a: ['cinema', 'i'], b: 'rail', arrow: true });
    // The RX lines take from the network or an MXL flow (no rail wire: it would cross the M419).
    const rxlY = cinY + 65;
    add('rxl', 1040, rxlY, 250, 120, [], (b) =>
      this.boxSvg(b, ['RX LINES', 'RX 1 … 16 · EACH ITS AMS-81'], '8 CH IN → L / R', '', ['IN: AES67 · MXL FLOWS', 'OUT: wbs-rx<n>-ams81']));
    // The 7.2.4 OUT level with the detour under the RX lines, below the monitors.
    const cinOutY = Math.max(monY + 150, rxlY + 120 + 26 - 40);
    add('cinout', 1920, cinOutY, 300, 150, [{ id: 'i', side: 'l', y: 40 }], (b) =>
      this.boxSvg(b, ['7.2.4 OUT', 'WHOLE · 13 CHANNELS'], 'AES67 · 125 µs', 'ON DEMAND', ['ITS OWN AES67 TRANSMITTER', 'M605N DA → 8 SDPs', 'ANY READER OF THE MXL FLOW']));
    Wr.push({ a: ['cinema', 'o'], b: ['cinout', 'i'], arrow: true, around: 'rxl', label: '7.2.4 · 13 CH · AROUND THE RX LINES (AN AMS-81 TAKES 8)' });
    // On the next sheets: the RTR flows go out as AES67 to the mixers; the outputs sheet has every output.
    const at2 = (k: string) => SHEETS.findIndex((d) => d.key === k) + 1;
    add('next', 1920, 110 + rackH + 40 + 20, 300, 150, [], (b) => this.boxSvg(b, ['ON THE NEXT SHEETS'], '', '', [
      `OUTPUTS: EVERY OUTPUT  SHEET ${at2('outputs')}`, `MIXER ROUTING  SHEET ${at2('routing')}`, `FADERS  SHEET ${at2('faders')}`, `SUMMING  SHEET ${at2('summing')}`]));

    this.H = Math.max(srcBottom, cinY + 150 + 80, cinOutY + 150 + 120, monY + 130 + 120) + 260;
    this.W = 2560;
    this.blocks = B;
    this.wires = Wr;
  }
  /** The x of the AoIP NETWORK rail. The user can drag it. */
  private railX = 470;

  // ───────────────────────── drawing ─────────────────────────

  /** Gives the SVG of a box: its title lines, the IP and the protocols, the listed lines, and its pins with their labels outside. */
  private boxSvg(b: Block, title: string[], ip: string, proto: string, lines: string[] = []): string {
    let s = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" class="sc-box"/>`;
    title.forEach((t, i) => { s += T(b.x + b.w / 2, b.y + 22 + i * 17, esc(t), i ? 'sc-sub' : 'sc-title', 'middle'); });
    const y0 = b.y + 22 + title.length * 17;
    s += T(b.x + 10, y0 + 2, esc(ip), 'sc-ip');
    if (proto) s += T(b.x + b.w - 10, y0 + 2, esc(proto), 'sc-proto', 'end');
    lines.forEach((l, i) => { s += T(b.x + 14, y0 + 22 + i * 18, esc(l), 'sc-line'); });
    for (const p of b.pins) {
      const px = p.side === 'r' ? b.x + b.w : b.x, py = b.y + p.y;
      s += `<line x1="${px}" y1="${py}" x2="${px + (p.side === 'r' ? 14 : -14)}" y2="${py}" class="sc-ink"/>`;
      if (p.label) s += T(p.side === 'r' ? px - 8 : px + 8, py - 3, up(p.label), 'sc-pin', p.side === 'r' ? 'end' : 'start');
      if (p.sub) s += T(p.side === 'r' ? px - 8 : px + 8, py + 11, esc(p.sub), 'sc-pinsub', p.side === 'r' ? 'end' : 'start');
    }
    return s;
  }

  /**
   * Gives the POD-33 as Ward-Beck drew an oscillator (user, 2026-12-08, the M452 OSC MODULE drawing).
   *
   * Why: the drawings use the Ward-Beck symbols. The module is a box with its name underlined in it. Each output is a
   * line through its pad (a resistor, with its level under it) to a C terminal.
   */
  private podSvg(b: Block): string {
    const mx = b.x + 16, mw = 104, my = b.y + 34, mh = b.h - 48;
    let s = T(b.x + 16, b.y + 16, 'OSCILLATOR', 'sc-head');
    s += `<rect x="${mx}" y="${my}" width="${mw}" height="${mh}" class="sc-box"/>`;
    ['POD-33', 'OSC', 'MODULE'].forEach((t, i) => { s += T(mx + mw / 2, my + mh / 2 - 14 + i * 16, t, 'sc-sub sc-bold sc-under', 'middle'); });
    const lv = (this.router?.pod33Outputs ?? []).map((o) => o.levelDb);
    b.pins.forEach((p, i) => {
      const cy = b.y + p.y, x0 = mx + mw, tx = b.x + b.w - 4;
      const rx = x0 + 44;
      s += L(x0, cy, rx, cy) + `<path d="M${rx} ${cy} l4 -5 l6 10 l6 -10 l6 10 l6 -10 l4 5" class="sc-ink"/>` + L(rx + 32, cy, tx - 12, cy);
      if (typeof lv[i] === 'number') s += T(rx + 16, cy + 15, `(${lv[i]} dB)`, 'sc-ref', 'middle');
      // The C terminal: an open triangle that points back at the module.
      s += `<path d="M${tx} ${cy - 6} L${tx - 12} ${cy} L${tx} ${cy + 6} Z" class="sc-arrowhead"/>` + L(tx, cy, b.x + b.w + 14, cy);
      s += T(tx - 6, cy - 9, `C${i + 1}`, 'sc-ref', 'middle') + T(x0 + 6, cy - 4, `REF ${i + 1}`, 'sc-ref');
    });
    return s;
  }

  /** The XTM-4 INPUT (1-4) the meters read, as the panel saved it (wbs_xtm4_eeprom), else 1. */
  private meterInput(): number {
    try { const n = +(JSON.parse(localStorage.getItem('wbs_xtm4_eeprom') || '{}').selectedInput ?? 1); return n >= 1 && n <= 4 ? n : 1; } catch { return 1; }
  }

  /**
   * Gives one router rack: BUS A into the M498, then its eight one-output modules, each an 8 × 1 (contacts 1 … 8 = CH
   * 1 … 8, the routed one filled), its tag, the input it takes and where it goes.
   *
   * Why: the router is two racks of eight (router-parts-rtr; user, 2026-12-13: "the two routers").
   */
  private rackSvg(b: Block, cols: number[], k: number): string {
    const m = this.router?.matrix ?? [];
    let s = this.boxSvg(b, [`ROUTER · BUCKET ${k}`, `M498 + 8 ONE-OUTPUT MODULES`], '', '');
    s += T(b.x + 8, b.y + 48, 'BUS A', 'sc-ref');
    cols.forEach((c, i) => {
      const o = OUTPUTS[c]!, cy = b.y + 70 + i * 34, r = INPUTS.findIndex((_, j) => m[j]?.[c]);
      s += T(b.x + 10, cy + 4, up(o.tag), 'sc-pin');
      // the module's 8 × 1: eight contacts on a dotted bus, the routed one filled
      for (let j = 0; j < INPUTS.length; j++) s += `<circle cx="${b.x + 70 + j * 9}" cy="${cy}" r="2.4" class="sc-contact${j === r ? ' sc-on' : ''}"/>`;
      s += T(b.x + 146, cy + 4, r < 0 ? 'NONE' : `IN ${r + 1} ${cut((this.router?.inAlias?.[r] || INPUTS[r]!.name).toUpperCase(), 14)}`, 'sc-pinsub');
      const to = /^MTR (\d)/.exec(o.tag)?.[1] ? `INPUT ${o.tag.slice(4)}` : `AES67 ${/AES67 (\.\d+)/.exec(o.sub ?? '')?.[1] ?? ''}`;
      s += T(b.x + b.w - 8, cy + 4, to, 'sc-pinsub', 'end');
    });
    return s;
  }

  /**
   * Gives the meters' INPUT SELECTOR, a 4 × 1 under the DR: INPUT 1 … 4 (= MTR 1 … 4) on contacts, the wiper on the
   * one the meters read.
   *
   * Why: the user asked for "the 4×1 selector that feeds the main XTM metering" (2026-12-13).
   */
  private sel4Svg(b: Block, on: number): string {
    let s = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" class="sc-box sc-anc"/>`;
    const cx = b.x + 40, ox = b.x + b.w - 30, oy = b.y + b.pins.find((p) => p.id === 'o')!.y;
    for (const p of b.pins) {
      const px = p.side === 'r' ? b.x + b.w : b.x, py = b.y + p.y;
      s += L(px, py, px + (p.side === 'r' ? 14 : -14), py);
      if (p.side === 'l') s += L(b.x, py, cx - 3, py) + `<circle cx="${cx}" cy="${py}" r="3" class="sc-contact${+p.id.slice(1) + 1 === on ? ' sc-on' : ''}"/>` + T(b.x + 6, py - 5, `IN ${+p.id.slice(1) + 1}`, 'sc-ref');
    }
    const wy = b.y + 30 + (on - 1) * 34;
    s += `<circle cx="${ox}" cy="${oy}" r="3" class="sc-dot"/>` + L(ox, oy, cx + 4, wy, 'sc-ink sc-wiper') + L(ox, oy, b.x + b.w, oy);
    s += T(b.x + b.w / 2, b.y + b.h - 26, 'INPUT SELECTOR', 'sc-sub sc-bold sc-under', 'middle') + T(b.x + b.w / 2, b.y + b.h - 10, '4 × 1 · UNDER THE DR', 'sc-ref', 'middle');
    return s;
  }

  /** Gives the router as the I/O lists see it: its inputs (by their given names), its outputs and their flows. */
  private routerIO(): RouterIO | null {
    const r = this.router;
    if (!r) return null;
    return {
      ins: INPUTS.map((c, i) => ({ tag: c.tag, name: r.inAlias?.[i] || c.name })),
      outs: OUTPUTS.map((o) => ({ tag: o.tag, name: o.name, flow: /MXL flow (\S+)/.exec(o.sub ?? '')?.[1] ?? '',
        to: /^MTR (\d)/.test(o.tag) ? `XTM-4 INPUT ${o.tag.slice(4)}` : /^HW/.test(o.tag) ? 'SOUND CARD' : 'AES67' })),
      matrix: r.matrix,
    };
  }

  /** Draws the OUTPUTS sheet: the AoIP network on the left, each router output from it, in three columns. */
  private outputsSheet(): Drawn {
    const m = this.router?.matrix ?? [];
    const railX = 130, colX = [300, 1040, 1780], rowH = 112, perCol = Math.ceil(OUTPUTS.length / 3), oy = 150;
    let body = T(60, 74, 'OUTPUTS · SELECTORS · LEVELS · VU METERS', 'sc-head');
    body += `<line x1="${railX}" y1="${oy - 30}" x2="${railX}" y2="${oy + perCol * rowH}" class="sc-ink sc-railline"/>` + T(railX, oy - 40, 'AoIP NETWORK', 'sc-sub', 'middle');
    for (const x of colX.slice(1)) {
      const bx = x - 70, last = oy + (perCol - 1) * rowH + 40;
      body += `<path d="M${railX} ${oy - 30} H${bx} V${last}" class="sc-ink sc-railline"/><circle cx="${railX}" cy="${oy - 30}" r="3" class="sc-dot"/>`;
    }
    OUTPUTS.forEach((o, c) => {
      const col = Math.floor(c / perCol), row = c % perCol;
      const b: Block = { id: `out:${c}`, x: colX[col]!, y: oy + row * rowH, w: 400, h: 80, pins: [], draw: () => '' };
      const on = INPUTS.map((_, r) => !!m[r]?.[c]);
      const pot = c === 4 || c === 5; // The sound card outputs have a knob (MON LEVEL).
      const cy = b.y + 40;
      // From the bus of its column (each bus is a branch of the network along the top), never across another column.
      const bx = col === 0 ? railX : b.x - 70;
      body += `<path d="M${bx} ${cy} H${b.x - 14}" class="sc-ink"/><circle cx="${bx}" cy="${cy}" r="3" class="sc-dot"/>`;
      body += this.stripSvg(b, o, on, pot ? (this.router?.speakerLevel ?? 0.7) : null, c);
    });
    return { W: 2560, H: Math.max(1400, oy + perCol * rowH + 360), body, notes: [
      `EACH OUTPUT AN M498 ${INPUTS.length} × 1 SELECTOR: CONTACTS 1 … ${INPUTS.length} = ROUTER INPUTS CH 1 … ${INPUTS.length} (BUS A).`,
      'MTR 1-4 FEED THE XTM-4 INPUTS, HW 1-2 THE SOUND CARD, X67-1 … 6 AND RTR 1-12 GO OUT AS AES67.',
      'DRAWN LIVE FROM THE TAP AND THIS PAGE\'S ROUTER.',
    ] };
  }

  /**
   * Gives one router output: the SELECTOR (an M498 8 × 1; contacts 1 … 8 = ROUTER INPUTS CH 1 … 8, the wiper on each
   * routed contact), its LEVEL pot when it has a knob, its VU meter, and the arrow to its destination.
   *
   * Why: the user asked for the VU meters, selectors and knobs on the schematic (user, 2026-12-08).
   */
  private stripSvg(b: Block, o: { tag: string; name: string; sub?: string }, on: boolean[], level: number | null, c: number): string {
    const x = b.x, cy = b.y + 40;
    let s = `<line x1="${x - 14}" y1="${cy}" x2="${x}" y2="${cy}" class="sc-ink"/>`;
    // The selector as Ward-Beck drew the M498 8 × 1 (user, 2026-12-08, the 8 x 1 LINE SELECTORS drawing): a dashed
    // box, each input into its left edge on a contact (filled when routed), the output from its right edge.
    const sx = x + 46, n = INPUTS.length, bh = 64, by = cy - bh / 2, bw = 52;
    const com: [number, number] = [sx + bw, cy];
    s += `<rect x="${sx}" y="${by}" width="${bw}" height="${bh}" class="sc-box sc-anc"/>`;
    s += L(sx - 18, by + 4, sx - 18, by + bh - 4, 'sc-ink sc-bus');
    for (let i = 0; i < n; i++) {
      const py = by + 4 + ((bh - 8) * i) / (n - 1);
      s += L(sx - 18, py, sx - 6, py) + `<circle cx="${sx - 4}" cy="${py.toFixed(1)}" r="2" class="sc-contact${on[i] ? ' sc-on' : ''}"/>` + L(sx - 2, py, sx, py);
      if (i === 0 || i === n - 1 || on[i]) s += T(sx - 22, py + 3, String(i + 1), 'sc-micro', 'end');
    }
    s += T(sx + bw / 2, cy - 12, 'M498', 'sc-micro sc-bold sc-under', 'middle') + T(sx + bw / 2, cy - 2, `${n} × 1`, 'sc-micro sc-under', 'middle') + T(sx + bw / 2, cy + 8, 'SELECTOR', 'sc-micro sc-under', 'middle');
    const sel = on.map((v, i) => (v ? i + 1 : 0)).filter(Boolean);
    s += T(sx + bw / 2, cy + 22, sel.length ? `IN ${sel.join(' ')}` : 'NONE', 'sc-micro sc-bold', 'middle');
    s += `<line x1="${x}" y1="${cy}" x2="${sx - 18}" y2="${cy}" class="sc-ink sc-bus"/>` + T(x + 8, cy - 6, 'A', 'sc-ref', 'middle');
    s += T(sx + bw / 2, by + bh + 12, `SW${c + 1}`, 'sc-ref', 'middle');
    let ex = com[0] + 4;
    // The knob: a pot, with its wiper arrow at its setting.
    if (level !== null) {
      const px = ex + 30;
      s += `<line x1="${com[0]}" y1="${cy}" x2="${px}" y2="${cy}" class="sc-ink"/>`;
      s += `<path d="M${px} ${cy} l4 -6 l6 12 l6 -12 l6 12 l6 -12 l6 12 l4 -6" class="sc-ink"/>`;
      // It is the M475 monitor module (user, 2026-12-08, the MONITORING drawing): a box around its level.
      s += `<rect x="${px - 10}" y="${cy - 30}" width="58" height="46" class="sc-box"/>` + T(px + 19, cy - 34, 'M475 MONITOR', 'sc-micro sc-bold sc-under', 'middle');
      const wx = px + 2 + level * 34;
      s += `<line x1="${wx}" y1="${cy - 22}" x2="${wx}" y2="${cy - 8}" class="sc-ink" marker-end="url(#sc-arrow)"/>` + T(px + 19, cy + 28, `LEVEL ${Math.round(level * 100)}%`, 'sc-ref', 'middle');
      ex = px + 38;
    }
    // The VU meter, bridged across the line.
    const vx = ex + 44;
    s += `<line x1="${level !== null ? ex : com[0]}" y1="${cy}" x2="${b.x + b.w - 40}" y2="${cy}" class="sc-ink"/>`;
    s += `<circle cx="${vx}" cy="${cy}" r="2.4" class="sc-dot"/><line x1="${vx}" y1="${cy}" x2="${vx}" y2="${cy + 16}" class="sc-ink"/>`;
    s += vuFace(vx, cy + 32);
    // The destination.
    s += `<line x1="${b.x + b.w - 40}" y1="${cy}" x2="${b.x + b.w}" y2="${cy}" class="sc-ink" marker-end="url(#sc-arrow)"/>`;
    s += T(b.x + b.w - 40, cy - 10, up(o.tag), 'sc-pin', 'end');
    s += T(b.x + b.w - 40, cy + 16, up(cut(o.name, 22)), 'sc-pinsub', 'end');
    const dest = /^MTR (\d)/.exec(o.tag)?.[1];
    s += T(b.x + b.w + 6, cy + 4, dest ? `XTM-4 INPUT ${dest}` : /^HW/.test(o.tag) ? 'SOUND CARD' : 'AES67', 'sc-dest');
    return s;
  }

  /**
   * Gives the Ward-Beck title block, in the bottom-right corner of the sheet as on the 1985 sheets.
   *
   * Why: the drawings copy the Ward-Beck sheets. The block holds the WBS logo and name, ENGINEERED BY with the signature
   * of Tony Kuzub (signature.ts) beside the title, the drawing number, the date and the issue.
   */
  private titleBlock(): string {
    const w = 600, h = 196, x = this.W - 24 - w, y = this.H - 24 - h;
    const r1 = y + 50, r2 = y + 146, cx = x + 170, tx = (cx + x + w) / 2;
    // The user writes the fields of the signal flow sheet. The other sheets show the name of their rack and their number.
    const n = this.ix + 1, first = this.ix === FLOW_I, no = dwgNo(n);
    const f = (k: string, d: string) => esc(first ? (this.title[k] ?? d) : d);
    const L = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="sc-ink sc-border"/>`;
    return `<g class="sc-tb">`
      + `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="sc-ink sc-border"/>`
      + L(x, r1, x + w, r1) + L(x, r2, x + w, r2) + L(cx, r1, cx, r2) + L(x + 290, r2, x + 290, y + h) + L(x + w - 110, r2, x + w - 110, y + h)
      + `<path d="${WBS_LOGO_PATH}" transform="translate(${x + 14} ${y + 10}) scale(1.4)" class="sc-dot" fill-rule="evenodd"/>`
      + T(x + 124, y + 33, 'WARD-BECK SYSTEMS', 'sc-tb-name')
      + T(x + w - 16, y + 33, `SHEET ${n} / ${SHEETS.length}`, 'sc-tb-sheet', 'end')
      + T(x + 85, r1 + 15, 'ENGINEERED BY', 'sc-ref', 'middle') + signature(x + 85, r1 + 58, 80)
      + T(tx, r1 + 28, f('model', 'XTM'), 'sc-tb-t sc-edit" data-tb="model', 'middle')
      + T(tx, r1 + 54, f('title', first ? 'SIGNAL FLOW' : SHEETS[this.ix].name), 'sc-tb-t sc-edit" data-tb="title', 'middle')
      + T(tx, r1 + 80, f('kind', first ? 'SCHEMATIC' : SHEETS[this.ix].kind ?? (SHEETS[this.ix].key === 'routing' ? 'MIXER ROUTING' : SHEETS[this.ix].key === 'outputs' ? 'SELECTORS · LEVELS' : 'MIXER · EXTERNAL CONTROL')), 'sc-tb-t sc-edit" data-tb="kind', 'middle')
      + T(x + 16, r2 + 33, f('dwg', no), 'sc-tb-no sc-edit" data-tb="dwg', 'start')
      + T((x + 290 + x + w - 110) / 2, r2 + 30, `DATE ${yearMark()}`, 'sc-ref', 'middle')
      + T(x + w - 55, r2 + 33, `ISS.${f('iss', '1')}`, 'sc-tb-no sc-edit" data-tb="iss', 'middle')
      + `</g>`;
  }

  /** Gives the sheet strip along the foot: each sheet, the sheet on the paper inked in. A click turns to a sheet. A pinned desk has none. */
  private sheetStrip(): string {
    if (this.pin) return '';
    const x0 = 60, y = this.H - 92, gap = 4;
    const w = Math.min(130, (this.W - 720 - x0) / SHEETS.length - gap);
    let s = T(x0, y - 10, 'SHEETS', 'sc-ref');
    SHEETS.forEach((sh, i) => {
      const x = x0 + i * (w + gap), on = i === this.ix;
      s += `<g class="sc-tab${on ? ' sc-tab-on' : ''}" data-sheet="${i}"><rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="34" class="sc-box sc-tabbox"/>`
        + T(x + w / 2, y + 14, String(i + 1), 'sc-ref sc-tabt', 'middle') + T(x + w / 2, y + 27, esc(cut(sh.name, Math.max(4, Math.floor(w / 7)))), 'sc-tiny sc-tabt', 'middle') + `</g>`;
    });
    return s;
  }

  /** Gives the NOTES of the sheet. */
  private notes(): string {
    const x = this.W - 640, y = this.H - 330;
    if (this.ix !== FLOW_I) {
      // The notes of the sheet, wrapped to the width of the title block.
      const lines = (this.drawn?.notes ?? []).flatMap((n, i) => {
        const words = `${i + 1}.  ${n}`.split(' '), out: string[] = [];
        let l = '';
        for (const w of words) { if ((l + w).length > 74 && l.trim()) { out.push(l.trimEnd()); l = '    '; } l += `${w} `; }
        return [...out, l.trimEnd()];
      });
      const y0 = this.H - 250 - lines.length * 19;
      return T(x, y0, '<tspan text-decoration="underline">NOTES</tspan>:', 'sc-note') + lines.map((l, i) => T(x + (l.startsWith(' ') ? 26 : 0), y0 + 22 + i * 19, esc(l.trim()), 'sc-note sc-note-s')).join('');
    }
    return T(x, y, '<tspan text-decoration="underline">NOTES</tspan>:', 'sc-note')
      + T(x, y + 22, '1.  ALL STREAMS L24 / 48 kHz UNLESS OTHERWISE SPECIFIED.', 'sc-note')
      + T(x, y + 42, '2.  MULTICAST GROUP : PORT AS ANNOUNCED (SAP / RAVENNA / NMOS).', 'sc-note')
      + T(x, y + 62, `3.  EACH OUTPUT AN M498 ${INPUTS.length} × 1 SELECTOR: CONTACTS 1 … ${INPUTS.length} =`, 'sc-note')
      + T(x + 26, y + 82, `ROUTER INPUTS CH 1 … ${INPUTS.length} (BUS A).`, 'sc-note')
      + T(x, y + 102, '4.  DRAWN LIVE FROM THE TAP; BLOCKS MAY BE MOVED BY HAND.', 'sc-note');
  }

  /** Gives the end point and side of a pin, or null. */
  private pinAt(id: string, pin: string): [number, number, Side] | null {
    const b = this.blocks.find((v) => v.id === id); const p = b?.pins.find((v) => v.id === pin);
    if (!b || !p) return null;
    return [b.x + (p.side === 'r' ? b.w + 14 : -14), b.y + p.y, p.side];
  }

  /** Gives the SVG of a wire. */
  private wireSvg(w: Wire): string {
    const a = this.pinAt(w.a[0], w.a[1]);
    if (!a) return '';
    const [ax, ay] = a;
    if (w.b === 'rail') {
      // Go straight across to the rail, with a dot at the joint.
      return `<path d="M${ax} ${ay} H${this.railX}" class="sc-ink"${w.arrow ? ' marker-start="url(#sc-arrow)"' : ''}/><circle cx="${this.railX}" cy="${ay}" r="3" class="sc-dot"/>`;
    }
    const b = this.pinAt(w.b[0], w.b[1]);
    if (!b) return '';
    const [bx, by] = b;
    const v = w.around ? this.blocks.find((k) => k.id === w.around) : undefined;
    if (v) {
      // Round the block: along to its left, down under it, across, then up / down into the target.
      const g = 26, lx = v.x - g - 14, rx = v.x + v.w + g, uy = v.y + v.h + g;
      return `<path d="M${ax} ${ay} H${lx} V${uy} H${rx} V${by} H${bx}" class="sc-ink sc-live"${w.arrow ? ' marker-end="url(#sc-arrow)"' : ''}/>`
        + (w.label ? T(v.x + v.w / 2, uy + 16, esc(w.label), 'sc-ref', 'middle') : '');
    }
    const mx = w.jog !== undefined ? bx - w.jog : Math.round((ax + bx) / 2);
    return `<path d="M${ax} ${ay} H${mx} V${by} H${bx}" class="sc-ink"${w.arrow ? ' marker-end="url(#sc-arrow)"' : ''}/>`;
  }

  /** Draws the sheet on the paper, in its place on the desk. */
  private render(): void {
    const [x, y] = slot(this.ix);
    this.sheet.setAttribute('transform', `translate(${x} ${y})`);
    this.sheet.innerHTML = this.inner(true);
  }

  /**
   * Gives the sheet as SVG.
   * - `pen`: the hand-drawn, copied look (the filters). It is off for the desk around the sheet.
   * - `clean`: the look of the download: white paper, black ink, straight lines, no grain or age (user, 2026-12-09:
   *   "the downloaded PDFs should be clean not stylized").
   */
  private inner(pen: boolean, clean = false): string {
    const ink = clean ? '<g class="sc-inkl sc-clean">' : `<g class="sc-inkl"${pen ? ' filter="url(#sc-hand)"' : ''}>`;
    if (this.ix !== FLOW_I) {
      return this.paper(pen, clean) + ink
        + `<rect x="24" y="24" width="${this.W - 48}" height="${this.H - 48}" class="sc-ink sc-border"/>`
        + (this.drawn?.body ?? '') + this.notes() + this.titleBlock() + this.sheetStrip() + `</g>`;
    }
    const ys = this.wires.filter((w) => w.b === 'rail').map((w) => this.pinAt(w.a[0], w.a[1])?.[1] ?? 0);
    const r0 = Math.min(100, ...ys) - 20, r1 = Math.max(400, ...ys) + 40;
    return this.paper(pen, clean) + ink
      + `<rect x="24" y="24" width="${this.W - 48}" height="${this.H - 48}" class="sc-ink sc-border"/>`
      + T(60, 74, 'SOURCES', 'sc-head') + T(560, 74, 'NETWORK · TAP', 'sc-head') + T(1040, 74, 'ROUTER', 'sc-head') + T(1440, 74, 'ROUTER BUCKETS', 'sc-head') + T(1920, 74, 'METERS · MONITORS', 'sc-head')
      + `<g class="sc-rail" data-block="rail"><line x1="${this.railX}" y1="${r0}" x2="${this.railX}" y2="${r1}" class="sc-ink sc-railline"/>`
      + T(this.railX, r0 - 10, 'AoIP NETWORK', 'sc-sub', 'middle') + `</g>`
      + this.wires.map((w) => this.wireSvg(w)).join('')
      + this.blocks.map((b) => `<g class="sc-block" data-block="${esc(b.id)}">${b.draw(b)}</g>`).join('')
      + this.notes() + this.titleBlock() + this.sheetStrip()
      + `</g>`;
  }

  /** Gives the copy paper: the stock, its grain (`pen` only) and its age. */
  private paper(pen = true, clean = false): string {
    if (clean) return `<rect width="${this.W}" height="${this.H}" fill="#fff"/>`;
    return `<rect class="sc-paper" width="${this.W}" height="${this.H}"/>`
      + (pen ? `<rect width="${this.W}" height="${this.H}" filter="url(#sc-paper)"/>` : '') + `<rect width="${this.W}" height="${this.H}" fill="url(#sc-age)"/>`;
  }

  /**
   * Downloads each sheet, fresh from the TAP, as one PDF. Each sheet is clean (white, black ink, no pen or paper) and
   * in vectors.
   *
   * Why: the user asked for it (user, 2026-12-08: "Download schematic as PDF … downloads the schematics as a set").
   */
  private async downloadPdf(step: (n: number, of: number) => void): Promise<void> {
    const css = [...document.styleSheets].flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } })
      .map((r) => r.cssText).filter((t) => /\.sc-/.test(t) && !/#schematicStage|#signalmapStage|\.sc-(desk|svg|input|pdf|unit)\b/.test(t)).join('\n')
      + '\n.sc-clean { --ink: #000; } .sc-clean .sc-contact:not(.sc-on), .sc-clean .sc-paper, .sc-clean .sc-node { fill: #fff; }';
    const defs = this.svg.querySelector('defs')!.outerHTML;
    if (!this.pin) await this.fetchFlow();
    const sheets: { svg: string; w: number; h: number }[] = [];
    // Pinned: its one sheet. Else the full set.
    const set = this.pin ? [this.ix] : SHEETS.map((_, i) => i);
    for (const [n, i] of set.entries()) {
      step(n + 1, set.length);
      const drawn = i === FLOW_I ? null : await this.fetchSheet(i);
      const { W, H, svg } = this.as(i, drawn, () => ({ W: this.W, H: this.H, svg: this.inner(false, true) }));
      sheets.push({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style><![CDATA[${css}]]></style>${defs}${svg}</svg>`, w: W, h: H });
    }
    const d = new Date(), name = this.pin ? `${dwgNo(this.ix + 1, d)} XTM ${SHEETS[this.ix].name}.pdf` : `${dwgNo(1, d).replace(/-001$/, '')} XTM SCHEMATIC SET.pdf`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await vectorPdfOf(sheets, `XTM schematic set ${dwgNo(1, d)}`, step));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  // ───────────────────────── the editor ─────────────────────────

  /** Fits the sheet on the paper to the screen. */
  private fit(): void {
    const r = this.svg.getBoundingClientRect();
    if (!r.width) return;
    // The window's shape, not a fixed 2600 × 1500: the sheet as big as the window allows, the whole page showing
    // (user, 2026-12-13: "the documentation page opens full screen, so the whole page shows")
    const vh = VW * r.height / r.width;
    this.svg.setAttribute('viewBox', `0 0 ${VW} ${vh.toFixed(1)}`);
    const [sx, sy] = slot(this.ix), k = Math.min(VW / this.W, vh / this.H) * 0.95; // (a margin: CLOSE and the PDF key above the sheet's border)
    this.view = { x: (VW - this.W * k) / 2 - sx * k, y: (vh - this.H * k) / 2 - sy * k, k };
    this.apply();
  }
  /** Applies the view transform. Why: each zoom and pan calls it. */
  private apply(): void {
    this.el.querySelector<SVGGElement>('.sc-view')!.setAttribute('transform', `translate(${this.view.x} ${this.view.y}) scale(${this.view.k})`);
    // The desk shows (and polls) the other sheets only when zoomed out.
    const out = !this.pin && this.view.k < OVERVIEW;
    if (out !== !!this.others.firstChild) { this.drawOthers(); if (out) void this.pollOthers(); }
  }
  /** Gives the pointer position on the sheet on the paper (in its own units). */
  private ptSheet(e: PointerEvent | WheelEvent): [number, number] {
    const [x, y] = this.pt(e), [sx, sy] = slot(this.ix);
    return [x - sx, y - sy];
  }
  /** Gives the index of the sheet under the desk point (x, y), or -1. */
  private sheetAt(x: number, y: number): number {
    return SHEETS.findIndex((_, i) => {
      const [sx, sy] = slot(i), c = i === this.ix ? { W: this.W, H: this.H } : this.cache.get(i) ?? { W: 2560, H: 1400 };
      return x >= sx && x <= sx + c.W && y >= sy && y <= sy + c.H;
    });
  }
  /** Gives the pointer position in desk units. */
  private pt(e: PointerEvent | WheelEvent): [number, number] {
    const m = this.svg.getScreenCTM();
    if (!m) return [0, 0];
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [(p.x - this.view.x) / this.view.k, (p.y - this.view.y) / this.view.k];
  }

  /** Connects the editor: drag, pan, pinch, wheel zoom, double-click fit, sheet clicks and title block fields. */
  private wire(): void {
    let drag: { id: string; dx: number; dy: number } | null = null;
    let pan: { x: number; y: number; vx: number; vy: number } | null = null;
    let moved = 0;
    // Fingers (touch audit, 2026-12-12): two fingers pinch to zoom about their middle and slide with it. The click
    // test uses the distance from the press, because the movementX of a finger is not reliable.
    const fingers = new Map<number, [number, number]>();
    let pinch: { d: number; px: number; py: number; k: number } | null = null;
    let from: [number, number] = [0, 0];
    const svgAt = (cx: number, cy: number): [number, number] => {
      const m = this.svg.getScreenCTM();
      if (!m) return [cx, cy];
      const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
      return [p.x, p.y];
    };
    const two = () => {
      const [a, b] = [...fingers.values()];
      return { d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, mid: svgAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) };
    };
    this.svg.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
        if (fingers.size >= 2) {
          drag = null; pan = null; moved = 99;
          const { d, mid } = two();
          // The sheet point under the middle of the fingers stays under it.
          pinch = { d, px: (mid[0] - this.view.x) / this.view.k, py: (mid[1] - this.view.y) / this.view.k, k: this.view.k };
          this.svg.setPointerCapture(e.pointerId);
          return;
        }
      }
      from = [e.clientX, e.clientY];
      moved = 0;
      const t = e.target as Element;
      if (t.closest('.sc-edit, [data-sheet]')) return;
      const g = t.closest<SVGGElement>('.sc-sheet [data-block]');
      const [x, y] = this.ptSheet(e);
      if (g) {
        const id = g.dataset.block!;
        if (id === 'rail') drag = { id, dx: x - this.railX, dy: 0 };
        else { const b = this.blocks.find((v) => v.id === id); if (b) drag = { id, dx: x - b.x, dy: y - b.y }; }
      } else {
        const m = this.svg.getScreenCTM();
        pan = { x: e.clientX, y: e.clientY, vx: this.view.x, vy: this.view.y };
        if (m) pan = { ...pan, x: e.clientX / m.a, y: e.clientY / m.d };
      }
      this.svg.setPointerCapture(e.pointerId);
    });
    this.svg.addEventListener('pointermove', (e) => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch) {
        if (fingers.size < 2) return;
        const { d, mid } = two();
        const k = Math.max(0.1, Math.min(6, pinch.k * (d / pinch.d)));
        this.view.k = k; this.view.x = mid[0] - k * pinch.px; this.view.y = mid[1] - k * pinch.py;
        this.apply();
        return;
      }
      moved = Math.max(moved, Math.hypot(e.clientX - from[0], e.clientY - from[1]));
      if (drag) {
        const [x, y] = this.ptSheet(e);
        if (drag.id === 'rail') { this.railX = Math.round(x - drag.dx); this.pos.rail = [this.railX, 0]; }
        else {
          const b = this.blocks.find((v) => v.id === drag!.id);
          if (b) { b.x = Math.round((x - drag.dx) / 5) * 5; b.y = Math.round((y - drag.dy) / 5) * 5; this.pos[b.id] = [b.x, b.y]; }
        }
        this.render();
      } else if (pan) {
        const m = this.svg.getScreenCTM();
        const sx = m ? e.clientX / m.a : e.clientX, sy = m ? e.clientY / m.d : e.clientY;
        this.view.x = pan.vx + (sx - pan.x); this.view.y = pan.vy + (sy - pan.y);
        this.apply();
      }
    });
    const end = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      if (pinch) { if (fingers.size < 2) pinch = null; return; } // The finger that stays does nothing until it lifts.
      if (drag) { try { localStorage.setItem(POS_KEY, JSON.stringify(this.pos)); } catch { /* A private window has no localStorage. */ } }
      drag = null; pan = null;
    };
    this.svg.addEventListener('pointerup', end);
    this.svg.addEventListener('pointercancel', end);
    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [x, y] = this.pt(e);
      const k = Math.max(0.1, Math.min(6, this.view.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      this.view.x += (this.view.k - k) * x; this.view.y += (this.view.k - k) * y; this.view.k = k;
      // A zoom into another sheet on the desk turns to it, in its place.
      if (e.deltaY < 0) { const j = this.sheetAt(x, y); if (j >= 0 && j !== this.ix) this.turn(j); }
      this.apply();
    }, { passive: false });
    this.svg.addEventListener('dblclick', (e) => {
      if ((e.target as Element).closest('[data-block], .sc-edit, [data-sheet], [data-goto]')) return;
      this.fit();
    });
    // The title block: click a field to write it.
    this.svg.addEventListener('click', (e) => {
      if (moved > 6) return;
      const tab = (e.target as Element).closest<SVGGElement>('[data-sheet]');
      if (tab) { this.turn(+tab.dataset.sheet!, true); return; }
      // A sheet on the desk: go onto it.
      const other = (e.target as Element).closest<SVGGElement>('[data-goto]');
      if (other) { this.turn(+other.dataset.goto!, true); return; }
      const t = (e.target as Element).closest<SVGTextElement>('.sc-edit');
      if (!t || this.ix !== FLOW_I) return;
      const k = t.dataset.tb!;
      const r = t.getBoundingClientRect(), host = this.el.getBoundingClientRect();
      const inp = document.createElement('input');
      inp.className = 'sc-input';
      inp.value = this.title[k] ?? (t.textContent ?? '').replace(/^B |^ISS\./, '');
      Object.assign(inp.style, { left: `${r.left - host.left - 8}px`, top: `${r.top - host.top - 4}px`, width: `${Math.max(120, r.width + 40)}px`, height: `${r.height + 8}px` });
      this.el.appendChild(inp);
      inp.focus(); inp.select();
      const done = (keep: boolean) => {
        if (keep) { this.title[k] = inp.value.toUpperCase(); try { localStorage.setItem(TB_KEY, JSON.stringify(this.title)); } catch { /* A private window has no localStorage. */ } }
        inp.remove(); this.render();
      };
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); });
      inp.addEventListener('blur', () => { if (inp.isConnected) done(true); });
    });
  }
}
