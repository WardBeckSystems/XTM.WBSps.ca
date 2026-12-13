/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * SCHEMATIC (DOCUMENTATION drop-up): the signal flow drawn as a hand-drawn Ward-Beck schematic on 1970s copy paper (user,
 * 2026-12-08: "a schematic editor of the flow. Think hand drawn schematic … all the devices as sources, their IPs … lines
 * and boxes showing signal flow … the Ward-Beck schematics and title block … paper colour and make the ink like a 1970
 * copy paper"; "All VU meters", "selectors", "knobs to manipulate should be drawn").
 *
 * Left to right, as the drawings run:
 *   SOURCES (every device heard, by IP: its streams out, multicast group : port, channels)
 *   → the AoIP NETWORK rail → the TAP (the flows it wraps and re-announces) and the router's network / MoIP receivers
 *   → ROUTER INPUTS CH 1 … 8 (sound card, browser tab, POD-33 REF 1 … 4, Bit Buddy, Network)
 *   → per router output: its SELECTOR (contacts = the inputs, the wiper on what is routed), its LEVEL pot where it has a
 *     knob, its VU meter, and where it goes (XTM-4 INPUT n, sound card, AES67 multicast).
 * Live from the TAP (/api/discovery, /api/aoip, /api/pipeline) and the router, polled only while on screen.
 *
 * The editor: drag any block (its wires follow; kept in this browser), the wheel zooms, dragging the paper pans,
 * double-click the paper to fit; click a title block field to write it.
 *
 * More sheets after it (schematic-sheets.ts; user, 2026-12-08: "a page two that explains all the routing for the mixer
 * racks", "each rack should get a … page", "the intercome needs a page as well"): SHEET 2 MIXER ROUTING, then one sheet
 * a rack (FADERS, PRE-MIX, AUTOFADER, A566, INTERCOM, STAGE, every place and sport), every control drawn as a dotted
 * external control off the URL. The sheet strip along the foot turns them (kept in this browser, xtm.schematic.sheet);
 * only the sheet on the paper is polled.
 *
 * The desk: every sheet lies in its own place (COLS a row); zoomed out, the others are drawn round it (polled only
 * then), the wheel into one turns to it, a click on one goes onto it. DOWNLOAD SCHEMATIC AS PDF writes the whole set,
 * fresh from the TAP, one sheet a page (pdf-pages.ts).
 */

import { INPUTS, OUTPUTS } from '../../WebRouter/src/kit';
import { shownEvery, isShown } from '../modules/visible-loop';
import { WBS_LOGO_PATH } from './xtm/lib/wbs-logo';
import { signature } from './signature';
import { vectorPdfOf } from './pdf-pages';
import { vuFace, mixer, fadersMixer, summingMixer, premixMixer, podsMixer, a566Mixer, placeMixer, insertsMixer, recorderMixer, intercom, intercomStations, routing, rackIO, inputList, outputList, logicSheet, type Drawn, type RouterIO, type LogicCard } from './schematic-sheets';
import { CORE, describe } from '../modules/logic/core';
import { catalogue, current, patchOf } from '../modules/venue/pick';

const DAEMON = 'http://localhost:8467';
const POS_KEY = 'xtm.schematic.pos';
/** The drawing number K44-YYYYMM-DD-nnn (user, 2026-12-08): K44, the year and month, the day it was drawn, the sheet. */
function dwgNo(sheet: number, d = new Date()): string {
  const p = (v: number, k = 2) => String(v).padStart(k, '0');
  return `K44-${d.getFullYear()}${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(sheet, 3)}`;
}
const TB_KEY = 'xtm.schematic.title';
const SHEET_KEY = 'xtm.schematic.sheet';
/** the desk: every sheet in its own place, COLS a row (user, 2026-12-08: "in the really zoomed out view all the pages
 *  should be there so we can zoom into it"); the screen shows VW × VH of it at zoom 1 */
const COLS = 6, PX = 2900, PY = 2600, VW = 2600, VH = 1500;
/** zoomed out past this, the other sheets are drawn (and polled) around the one on the paper */
const OVERVIEW = 0.75;
const slot = (i: number): [number, number] => [(i % COLS) * PX, Math.floor(i / COLS) * PY];

/** the sheets: the signal flow, the mixer routing, then one a rack (its URL on the TAP, how it is drawn) */
type Json = Record<string, any>;
interface SheetDef { key: string; name: string; api?: string; draw?: (d: Json) => Drawn; /** drawn from its defaults when the TAP has no answer */ always?: boolean }
const PLACES: [string, string][] = [['stage', 'STAGE'], ['arena', 'ARENA'], ['stadium', 'STADIUM'], ['studio', 'STUDIO'], ['gathering', 'GATHERING'],
  ['audience', 'STUDIO AUDIENCE'], ['concerthall', 'CONCERT HALL'], ['openfield', 'OPEN FIELD'], ['bobsleigh', 'BOBSLEIGH'], ['tennis', 'TENNIS'],
  ['pingpong', 'PING PONG'], ['hockey', 'HOCKEY'], ['boxing', 'BOXING'], ['swimming', 'SWIMMING'], ['places', 'PLACES'], ['sports', 'SPORTS']];
/** the placement map picked (lower-unit-switcher.ts PLACE_KEY), else the STAGE */
const placeNow = (): [string, string] => {
  let k = '';
  try { k = localStorage.getItem('xtm.placement.v1') || ''; } catch { /* private window */ }
  return PLACES.find(([v]) => v === k) ?? PLACES[0];
};
/** a sheet as wide as its strips need (a full insert rack runs past 2560) */
/** a mixer sheet as wide as its strips need, 150 each, beside its masters (user, 2026-12-10: "spread this out", "i love
 *  the ultra wide pages") */
const wide = (m: Parameters<typeof mixer>[0]) => {
  const busCtl = m.buses.reduce((k, b) => Math.max(k, b.ctls.length), 0);
  return mixer(m, Math.max(2560, 230 + m.strips.length * 150 + (m.buses.length ? 320 + busCtl * 96 : 0)));
};
const RACKS: SheetDef[] = [
  { key: 'faders', name: 'FADERS', api: '/api/faders', draw: (d) => wide(fadersMixer(d)) },
  { key: 'summing', name: 'SUMMING', api: '/api/faders', draw: (d) => wide(summingMixer(d)) },
  { key: 'premix', name: 'PRE-MIX', api: '/api/premix', draw: (d) => wide(premixMixer(d)) },
  { key: 'pods', name: 'AUTOFADER', api: '/api/pods', draw: (d) => wide(podsMixer(d)) },
  { key: 'a566', name: 'A566', api: '/api/a566', draw: (d) => wide(a566Mixer(d)) },
  { key: 'coms', name: 'INTERCOM', api: '/api/coms', draw: (d) => intercom(d) },
  { key: 'coms-stations', name: 'STATIONS', api: '/api/coms', draw: (d) => intercomStations(d) },
  // the processing racks and the recorder (user, 2026-12-09: "there are no pages in the schematic of the dynamics and
  // filters and reverb", "the recorder is not on the schematic")
  { key: 'filters', name: 'FILTERS', api: '/api/racks', always: true, draw: (d) => wide(insertsMixer('FILTERS', 'FILTERS', d)) },
  { key: 'dynamics', name: 'DYNAMICS', api: '/api/racks', always: true, draw: (d) => wide(insertsMixer('DYNAMICS', 'DYNAMICS', d)) },
  { key: 'echo', name: 'ECHO', api: '/api/racks', always: true, draw: (d) => wide(insertsMixer('ECHO', 'ECHO · CROSSTALK', d)) },
  { key: 'reverb', name: 'REVERB', api: '/api/racks', always: true, draw: (d) => wide(insertsMixer('REVERB', 'REVERB · DELAY · DEFECTS', d)) },
  { key: 'recorder', name: 'RECORDER', api: '/api/sprockets', always: true, draw: (d) => wide(recorderMixer(d)) },
  // one placement sheet, the map picked (user, 2026-12-09: "one schematic", "the selected venue gets draw[n]")
  {
    key: 'placement', always: true,
    get name() { return placeNow()[1]; },
    get api() { return `/api/${placeNow()[0]}`; },
    draw: (d) => {
      const [k, n] = placeNow();
      // past the positions: the talkers through their announcer turrets, the athletes (Placements.WBSps.ca)
      const f = k === 'sports' || k === 'places' ? current(k, catalogue(k)) : null;
      const pat = f ? f.patch ?? [] : patchOf('venue', k);
      const m = placeMixer(n, `/api/${k}`, d);
      // the field's size: each position's time to the centre point on the plan
      if (m.map && f) m.map.half = f.half;
      // the patch table: every channel and where it patches (the positions: their flow off the network into POS n;
      // the talent: their turret, then the console; the athletes: straight to the console)
      const pos = new Map((m.map?.pos ?? []).map((p) => [p.n, p]));
      const flowOf = new Map(m.strips.map((st, i) => [i + 1, st.flow ?? '']));
      const chans: { ch: number; name: string; mic: string; at?: string; box?: string; to?: string }[] = pat.length ? pat : (m.map?.pos ?? []).map((p) => ({ ch: p.n, name: p.name, mic: '' }));
      const patch = chans.map((r) => {
        const p = r.ch <= 16 ? pos.get(r.ch) : undefined;
        if (r.ch <= 16) return { ch: r.ch, name: p?.tape ? p.name : r.name, tape: p?.tape, mic: r.mic, source: flowOf.get(r.ch) || '—', point: `POS ${r.ch}` };
        return { ch: r.ch, name: r.name, mic: r.mic, source: r.at ?? '—', point: r.box ? `${r.box} → ${r.to ?? 'CONSOLE'}` : r.to ?? 'CONSOLE' };
      });
      return mixer({ ...m, talk: pat.filter((p) => p.box || p.ch > 16), patch });
    },
  },
];
/** The sheet a rack's view opens at (user, 2026-12-09: "if I am in a rack and press the schematic button the schematics
 *  of it should open up"): the view → its sheet's key; any other view, the signal flow. */
const SHEET_OF: Record<string, string> = {
  faders: 'faders', fadersroute: 'faders', summing: 'summing', premix: 'premix', p160: 'pods', a566: 'a566',
  coms: 'coms', ifb: 'coms', filters: 'filters', compressor: 'dynamics', echo: 'echo', reverb: 'reverb', sprockets: 'recorder',
  routing: 'routing', monitoring: 'outputs', distribution: 'outputs',
  stage: 'placement', sports: 'placement', places: 'placement', arena: 'placement', stadium: 'placement', studio: 'placement',
  gathering: 'placement', audience: 'placement', concerthall: 'placement', openfield: 'placement', bobsleigh: 'placement',
  tennis: 'placement', pingpong: 'placement', hockey: 'placement', boxing: 'placement', swimming: 'placement',
};
// the placement sheet first (user, 2026-12-09: "the placement should be page 1"), then the signal flow, the routing, the racks
const SHEETS: SheetDef[] = [RACKS.find((r) => r.key === 'placement')!, { key: 'flow', name: 'SIGNAL FLOW' }, { key: 'outputs', name: 'OUTPUTS' }, { key: 'routing', name: 'MIXER ROUTING' }, ...RACKS.filter((r) => r.key !== 'placement'),
  // the last pages: every input and output, patched or not, and its patch path; then the logic (user, 2026-12-11)
  { key: 'inputlist', name: 'INPUT LIST' }, { key: 'outputlist', name: 'OUTPUT LIST' }, { key: 'logic', name: 'LOGIC' }];
/** the signal flow sheet: drawn here, not from one URL */
const FLOW_I = SHEETS.findIndex((x) => x.key === 'flow');

/** what the router tells the schematic */
export interface SchematicRouter { matrix: boolean[][]; inAlias?: string[]; speakerLevel?: number; pod33Outputs?: { levelDb: number }[] }

type Side = 'l' | 'r';
interface Pin { id: string; side: Side; y: number; label?: string; sub?: string }
interface Block { id: string; x: number; y: number; w: number; h: number; draw: (b: Block) => string; pins: Pin[] }
interface Wire { a: [string, string]; b: [string, string] | 'rail'; arrow?: boolean; label?: string; /** its vertical run this far left of the target, so runs side by side don't overlap */ jog?: number }

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const dns = (s: string) => s.replace(/\\(\d{3})/g, (_, d) => String.fromCharCode(+d));
const up = (s: unknown) => esc(dns(String(s ?? '')).toUpperCase());
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const L = (x1: number, y1: number, x2: number, y2: number, cls = 'sc-ink') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${cls}"/>`;
const T = (x: number, y: number, s: string, cls = '', anchor = 'start') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="sc-t ${cls}" text-anchor="${anchor}">${s}</text>`;
/** the year as the archive writes it: YYYY|n (n = YYYY - 1967) */
const yearMark = (d = new Date()) => `${d.getFullYear()}|${d.getFullYear() - 1967}`;

interface Wild { protocol: string; name: string; origin_ip: string; multicast_ip: string | null; port: number | null; channels: number | null; sample_rate: number | null; encoding: string | null; translated: string | null }
interface Wrapped { id: string; name: string; from: string; multicast_ip: string; port: number; channels: number; on_sap?: boolean; on_ravenna?: boolean; on_nmos?: boolean }
interface Mine { key: string; name: string; running: boolean; multicast_ip: string; port: number; channels: number }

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
  /** the sheet on the paper (0 = the signal flow) and what was drawn on it */
  private ix = 0;
  private drawn: Drawn | null = null;
  /** every sheet as last drawn (no pen filter), for the desk around the one on the paper */
  private cache = new Map<number, { W: number; H: number; svg: string }>();
  private others!: SVGGElement;
  private othersAt = 0;
  /** fit the sheet once it is drawn (turned to from the strip or the desk) */
  private look = false;

  constructor(private el: HTMLElement, private router?: SchematicRouter | null) {}

  build(): this {
    try { this.pos = JSON.parse(localStorage.getItem(POS_KEY) || '{}'); } catch { /* private window */ }
    try { this.title = JSON.parse(localStorage.getItem(TB_KEY) || '{}'); } catch { /* private window */ }
    try { this.ix = Math.max(0, Math.min(SHEETS.length - 1, +(localStorage.getItem(SHEET_KEY) || 0) || 0)); } catch { /* private window */ }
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
      <button type="button" class="sc-pdf" title="Every sheet, one PDF">DOWNLOAD SCHEMATIC AS PDF</button>
      <button type="button" class="sc-close" title="Close (Esc)" aria-label="Close the schematic">✕</button>`;
    // CLOSE, and Esc (user, 2026-12-09: "the schematic view needs a close and should close on esc key"): the rack
    // shows what it had before
    const close = () => (window as unknown as { xtmCloseView?: (v: string) => void }).xtmCloseView?.('schematic');
    this.el.querySelector('.sc-close')!.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || this.el.offsetParent === null || e.defaultPrevented) return;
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
      // the window shuts at once, the set drawn and saved behind it (user, 2026-12-09: "if I download the schematics,
      // it should close the window and process the request")
      close();
      void this.downloadPdf((n, of) => { pdf.textContent = `DRAWING SHEET ${n} / ${of}`; })
        .catch((e) => console.warn('[schematic] PDF', e))
        .finally(() => { pdf.disabled = false; pdf.textContent = was; });
    });
    this.wire();
    // opened from a rack: that rack's sheet (lower-unit-switcher.ts dispatches xtm-schematic-for with the view it left)
    window.addEventListener('xtm-schematic-for', (e) => {
      const ix = SHEETS.findIndex((d) => d.key === (SHEET_OF[(e as CustomEvent<string>).detail] ?? 'flow'));
      if (ix >= 0 && ix !== this.ix) this.turn(ix, true);
    });
    shownEvery(this.el, 5000, () => { void this.poll(); });
    // full window over the console, down to the footer (its height: --sc-foot)
    const foot = () => {
      const d = document.querySelector('#auxDrawer .drawer-toggle') ?? document.getElementById('auxDrawer');
      if (d) this.el.style.setProperty('--sc-foot', `${Math.max(0, innerHeight - d.getBoundingClientRect().top).toFixed(0)}px`);
    };
    foot();
    shownEvery(this.el, 1000, foot);
    // only while it shows (hidden it measured the footer on every view switch's resize, XTM#66); shownEvery runs foot on show
    window.addEventListener('resize', () => { if (isShown(this.el)) { foot(); this.fit(); } else this.fitted = false; });
    return this;
  }

  // ───────────────────────── data ─────────────────────────

  private async get(p: string): Promise<Json | null> {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3000);
    try { const r = await fetch(`${DAEMON}${p}`, { signal: ctl.signal, cache: 'no-store' }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); }
  }

  /** sheet i (after the first) from its own URL (the routing sheet: every rack's) */
  private async fetchSheet(i: number): Promise<Drawn> {
    const sh = SHEETS[i];
    if (sh.key === 'outputs') { if (i === this.ix) this.online = true; return this.outputsSheet(); }
    if (sh.key === 'inputlist' || sh.key === 'outputlist') {
      const all = await Promise.all(RACKS.map((r) => this.get(r.api!)));
      if (i === this.ix) this.online = all.some(Boolean);
      // one rack per URL (SUMMING and STATIONS share their rack's: their I/O is listed once, under it)
      const racks = RACKS.filter((r) => r.key !== 'summing' && r.key !== 'coms-stations').map((r) => rackIO(r.key, r.name, r.api!, all[RACKS.indexOf(r)], true));
      return (sh.key === 'inputlist' ? inputList : outputList)(racks, this.routerIO());
    }
    if (sh.key === 'logic') {
      const d = await this.get('/api/logic');
      if (i === this.ix) this.online = !!d;
      let mine: Json[] = [];
      try { mine = JSON.parse(localStorage.getItem('xtm.logic.programs') || '[]'); } catch { /* private window */ }
      // the TAP's programs win (their mode is the TAP's); one only this browser has is listed too
      const theirs: Json[] = d?.programs ?? [];
      const progs = [...theirs, ...mine.filter((p) => !theirs.some((t) => t.id === p.id))];
      const user: LogicCard[] = progs.map((p) => ({ name: String(p.name ?? p.id).toUpperCase(), sub: `MODE ${String(p.mode ?? 'off').toUpperCase()} · LOGIC TAB · POST /api/logic`, stacks: describe(p.ws) }));
      const core: LogicCard[] = CORE.map((c) => ({ name: c.name, sub: c.where, stacks: describe(c.ws) }));
      return logicSheet(user, core);
    }
    if (sh.key === 'routing') {
      const all = await Promise.all(RACKS.map((r) => this.get(r.api!)));
      if (i === this.ix) this.online = all.some(Boolean);
      return routing(RACKS.map((r, k) => rackIO(r.key, r.name, r.api!, all[k])).filter((r) => r.ins.length || r.outs.length));
    }
    const d = await this.get(sh.api!);
    if (i === this.ix) this.online = !!d;
    return d || sh.always ? sh.draw!(d as Json) : { W: 2560, H: 1400, body: '', notes: [`${sh.api} NOT ANSWERING: THE AUDIO TAP IS NOT RUNNING, OR IS OLDER THAN THIS RACK (REBUILD IT).`] };
  }

  /** a sheet after the first: only its own URL */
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

  /** turn to sheet i: it stays in its place on the desk; `look` moves the view onto it */
  private turn(i: number, look = false): void {
    this.ix = (i + SHEETS.length) % SHEETS.length;
    try { localStorage.setItem(SHEET_KEY, String(this.ix)); } catch { /* private window */ }
    this.key = ''; this.drawn = null;
    const c = this.cache.get(this.ix), [sx, sy] = slot(this.ix);
    if (c) { this.W = c.W; this.H = c.H; }
    // as last seen until it is fetched
    this.sheet.setAttribute('transform', `translate(${sx} ${sy})`);
    this.sheet.innerHTML = c?.svg ?? '';
    this.drawOthers();
    this.look = look;
    if (look) this.fit();
    void this.poll();
  }

  private async poll(): Promise<void> {
    if (this.view.k < OVERVIEW) void this.pollOthers();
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

  /** the other sheets, while the desk shows them (at most every 5 s) */
  private async pollOthers(force = false): Promise<void> {
    if (!force && Date.now() - this.othersAt < 4500) return;
    this.othersAt = Date.now();
    if (this.ix !== FLOW_I) await this.fetchFlow();
    const drawn = await Promise.all(SHEETS.map((_, i) => (i === FLOW_I || i === this.ix ? null : this.fetchSheet(i))));
    SHEETS.forEach((_, i) => { if (i !== this.ix) this.cache.set(i, this.as(i, drawn[i], () => ({ W: this.W, H: this.H, svg: this.inner(false) }))); });
    this.drawOthers();
  }

  /** sheet i drawn with this view's state swapped in (sheet 0: laid out from the last flow data) */
  private as<R>(i: number, drawn: Drawn | null, fn: () => R): R {
    const keep = { ix: this.ix, drawn: this.drawn, W: this.W, H: this.H, blocks: this.blocks, wires: this.wires, railX: this.railX };
    try {
      this.ix = i; this.drawn = drawn;
      if (i === FLOW_I) this.layout(); else if (drawn) { this.W = drawn.W; this.H = drawn.H; }
      return fn();
    } finally { Object.assign(this, keep); }
  }

  /** the desk around the sheet on the paper (only zoomed out) */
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

    // ── SOURCES: every device heard, by its IP ──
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

    // ── the TAP: what it wraps, re-announced ──
    const railX = 470;
    this.railX = this.pos.rail?.[0] ?? railX;
    const tapX = 560, tapW = 360;
    const wr = d.wrapped;
    const tapH = 96 + Math.max(1, wr.length) * 30;
    const tapPins: Pin[] = wr.map((w, i) => ({ id: w.id, side: 'l', y: 96 + i * 30, label: `${w.id.toUpperCase()}  ${cut(dns(w.name), 24)}`, sub: `${w.multicast_ip}:${w.port}  ${w.channels} CH  ${[w.on_sap && 'SAP', w.on_ravenna && 'RAVENNA', w.on_nmos && 'NMOS'].filter(Boolean).join(' ') || 'NOT ANNOUNCED'}` }));
    add('tap', tapX, 110, tapW, tapH, tapPins, (b) => this.boxSvg(b, ['WARD-BECK AUDIO TAP', 'DISCOVERY · WRAPPED FLOWS'], `${d.tapHost ? `${d.tapHost.toUpperCase()}  ` : ''}IP ${d.tapIp || '—'}`, this.online ? `MXL ${d.mxl.toUpperCase()}` : 'TAP NOT ANSWERING'));
    tapPins.forEach((p) => Wr.push({ a: ['tap', p.id], b: 'rail', arrow: true }));

    // ── the router's sources ──
    const rIn = INPUTS.map((c, i) => ({ id: `ch${i}`, side: 'r' as Side, y: 70 + i * 34, label: `${c.tag}  ${cut((this.router?.inAlias?.[i] || c.name).toUpperCase(), 20)}` }));
    const rInL = INPUTS.map((_, i) => ({ id: `in${i}`, side: 'l' as Side, y: 70 + i * 34 }));
    const ry = 130 + tapH + 60;
    add('rin', 1040, ry, 250, 70 + INPUTS.length * 34, [...rIn, ...rInL], (b) => {
      // the inputs joined on BUS A, which runs on to every output's selector
      const bx = b.x + b.w + 14, y0 = b.y + 70, y1 = b.y + 70 + (INPUTS.length - 1) * 34, ym = Math.round((y0 + y1) / 2);
      return this.boxSvg(b, ['ROUTER INPUTS'], `CH 1 … ${INPUTS.length}`, '')
        + `<line x1="${bx}" y1="${y0}" x2="${bx}" y2="${y1}" class="sc-ink sc-railline"/>`
        + `<line x1="${bx}" y1="${ym}" x2="${bx + 70}" y2="${ym}" class="sc-ink" marker-end="url(#sc-arrow)"/>`
        + T(bx + 8, ym - 8, 'BUS A', 'sc-pin') + T(bx + 8, ym + 16, 'TO SW1 … SW22', 'sc-pinsub');
    });
    // what feeds each input
    const cardY = ry;
    const cards = d.cards.map((c) => c.replace(/^card (\d+): [^[]*\[([^\]]*)\], device (\d+): ([^[]*)\[?([^\]]*)\]?/, (_, n, card, dv, name, label) => `${n}.${dv} ${card} ${label || name}`.trim()));
    add('alsa', 640, cardY, 300, 70 + Math.max(1, Math.min(cards.length, 10)) * 18, [{ id: 'o', side: 'r', y: 44, label: '' }], (b) => this.boxSvg(b, ['ALSA HARDWARE'], `${cards.length} PCM DEVICES`, '', cards.slice(0, 10).map((c) => cut(c.toUpperCase(), 40))));
    Wr.push({ a: ['alsa', 'o'], b: ['rin', 'in0'], arrow: true });
    const genY = cardY + 90 + Math.min(cards.length, 10) * 18;
    add('tab', 640, genY, 300, 64, [{ id: 'o', side: 'r', y: 40 }], (b) => this.boxSvg(b, ['BROWSER TAB'], 'getDisplayMedia', ''));
    Wr.push({ a: ['tab', 'o'], b: ['rin', 'in1'], arrow: true });
    add('pod', 640, genY + 90, 300, 190, [0, 1, 2, 3].map((i) => ({ id: `r${i}`, side: 'r' as Side, y: 50 + i * 36 })), (b) => this.podSvg(b));
    [0, 1, 2, 3].forEach((i) => Wr.push({ a: ['pod', `r${i}`], b: ['rin', `in${2 + i}`], arrow: true }));
    add('bits', 640, genY + 306, 300, 64, [{ id: 'o', side: 'r', y: 40 }], (b) => this.boxSvg(b, ['ABS-1 BIT BUDDY'], 'BIT SPITTER', ''));
    Wr.push({ a: ['bits', 'o'], b: ['rin', 'in6'], arrow: true });
    add('netrx', 640, genY + 396, 300, 120, [{ id: 'i', side: 'l', y: 40 }, { id: 'o', side: 'r', y: 40 }, { id: 'i2', side: 'l', y: 86 }, { id: 'o2', side: 'r', y: 86 }], (b) => this.boxSvg(b, ['TAP RECEIVERS'], 'AMS-81 FOLD-DOWN', '', ['NETWORK  (wbs-network-rx)', '', 'MOIP  (wbs-moip-rx)'].map((s) => s.toUpperCase())));
    Wr.push({ a: ['netrx', 'i'], b: 'rail', arrow: true }, { a: ['netrx', 'i2'], b: 'rail', arrow: true });
    Wr.push({ a: ['netrx', 'o'], b: ['rin', 'in7'], arrow: true }, { a: ['netrx', 'o2'], b: ['rin', 'in8'], arrow: true });

    Wr.forEach((w) => { if (Array.isArray(w.b) && w.b[0] === 'rin') w.jog = 24 + (8 - +w.b[1].slice(2)) * 9; });
    // the outputs (SELECTOR → LEVEL → VU → where it goes) are a sheet of their own (user, 2026-12-09: "this should be on
    // its own page"): outputsSheet()
    this.H = Math.max(srcBottom, genY + 560) + 260;
    this.W = 2560;
    this.blocks = B;
    this.wires = Wr;
  }
  private railX = 470;

  // ───────────────────────── drawing ─────────────────────────

  /** A box: its title lines, the IP and what it speaks, any listed lines, and its pins with their labels outside. */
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
   * The POD-33 as Ward-Beck drew an oscillator (user, 2026-12-08, the M452 OSC MODULE drawing): the module a box, its
   * name underlined in it; each output a line out through its pad (a resistor, its level under it) to a C terminal.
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
      // the C terminal: an open triangle pointing back at the module
      s += `<path d="M${tx} ${cy - 6} L${tx - 12} ${cy} L${tx} ${cy + 6} Z" class="sc-arrowhead"/>` + L(tx, cy, b.x + b.w + 14, cy);
      s += T(tx - 6, cy - 9, `C${i + 1}`, 'sc-ref', 'middle') + T(x0 + 6, cy - 4, `REF ${i + 1}`, 'sc-ref');
    });
    return s;
  }

  /** The OUTPUTS sheet: the AoIP network down the left, every router output off it, three columns of eight */
  /** the router as the I/O lists see it: its inputs (by the names given them), its outputs and the flows they make */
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
      const pot = c === 4 || c === 5; // the sound card outs have their knob (MON LEVEL)
      const cy = b.y + 40;
      // off its column's bus (each a branch of the network along the top), never across another column
      const bx = col === 0 ? railX : b.x - 70;
      body += `<path d="M${bx} ${cy} H${b.x - 14}" class="sc-ink"/><circle cx="${bx}" cy="${cy}" r="3" class="sc-dot"/>`;
      body += this.stripSvg(b, o, on, pot ? (this.router?.speakerLevel ?? 0.7) : null, c);
    });
    return { W: 2560, H: Math.max(1400, oy + perCol * rowH + 360), body, notes: [
      `EACH OUTPUT AN M498 ${INPUTS.length} × 1 SELECTOR: CONTACTS 1 … ${INPUTS.length} = ROUTER INPUTS CH 1 … ${INPUTS.length} (BUS A).`,
      'MTR 1-4 FEED THE XTM-4 INPUTS, HW 1-2 THE SOUND CARD, MXL67-1 … 6 AND RTR 1-12 GO OUT AS AES67.',
      'DRAWN LIVE FROM THE TAP AND THIS PAGE\'S ROUTER.',
    ] };
  }

  /**
   * One router output: the SELECTOR (an M498 8 × 1; contacts 1 … 8 = ROUTER INPUTS CH 1 … 8, the wiper on each one
   * routed), its LEVEL pot where it has a knob, its VU meter, and the arrow to where it goes.
   */
  private stripSvg(b: Block, o: { tag: string; name: string; sub?: string }, on: boolean[], level: number | null, c: number): string {
    const x = b.x, cy = b.y + 40;
    let s = `<line x1="${x - 14}" y1="${cy}" x2="${x}" y2="${cy}" class="sc-ink"/>`;
    // the selector as Ward-Beck drew the M498 8 × 1 (user, 2026-12-08, the 8 x 1 LINE SELECTORS drawing): a dashed
    // box, the inputs into its left edge each on a contact (filled where it is routed), the output from its right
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
    // the knob: a pot, its wiper arrow where it is set
    if (level !== null) {
      const px = ex + 30;
      s += `<line x1="${com[0]}" y1="${cy}" x2="${px}" y2="${cy}" class="sc-ink"/>`;
      s += `<path d="M${px} ${cy} l4 -6 l6 12 l6 -12 l6 12 l6 -12 l6 12 l4 -6" class="sc-ink"/>`;
      // the M475 monitor module it is (user, 2026-12-08, the MONITORING drawing): a box round its level
      s += `<rect x="${px - 10}" y="${cy - 30}" width="58" height="46" class="sc-box"/>` + T(px + 19, cy - 34, 'M475 MONITOR', 'sc-micro sc-bold sc-under', 'middle');
      const wx = px + 2 + level * 34;
      s += `<line x1="${wx}" y1="${cy - 22}" x2="${wx}" y2="${cy - 8}" class="sc-ink" marker-end="url(#sc-arrow)"/>` + T(px + 19, cy + 28, `LEVEL ${Math.round(level * 100)}%`, 'sc-ref', 'middle');
      ex = px + 38;
    }
    // the VU meter, bridged across the line
    const vx = ex + 44;
    s += `<line x1="${level !== null ? ex : com[0]}" y1="${cy}" x2="${b.x + b.w - 40}" y2="${cy}" class="sc-ink"/>`;
    s += `<circle cx="${vx}" cy="${cy}" r="2.4" class="sc-dot"/><line x1="${vx}" y1="${cy}" x2="${vx}" y2="${cy + 16}" class="sc-ink"/>`;
    s += vuFace(vx, cy + 32);
    // where it goes
    s += `<line x1="${b.x + b.w - 40}" y1="${cy}" x2="${b.x + b.w}" y2="${cy}" class="sc-ink" marker-end="url(#sc-arrow)"/>`;
    s += T(b.x + b.w - 40, cy - 10, up(o.tag), 'sc-pin', 'end');
    s += T(b.x + b.w - 40, cy + 16, up(cut(o.name, 22)), 'sc-pinsub', 'end');
    const dest = /^MTR (\d)/.exec(o.tag)?.[1];
    s += T(b.x + b.w + 6, cy + 4, dest ? `XTM-4 INPUT ${dest}` : /^HW/.test(o.tag) ? 'SOUND CARD' : 'AES67', 'sc-dest');
    return s;
  }

  /** The Ward-Beck title block, boxed into the sheet's bottom-right corner as on the 1985 sheets: the WBS logo and name,
   *  ENGINEERED BY with Tony Kuzub's signature (signature.ts) beside the title, then the drawing number, the date and the issue. */
  private titleBlock(): string {
    const w = 600, h = 196, x = this.W - 24 - w, y = this.H - 24 - h;
    const r1 = y + 50, r2 = y + 146, cx = x + 170, tx = (cx + x + w) / 2;
    // the first sheet's fields are the user's to write; the others carry their rack's name and their number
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
      + T(tx, r1 + 80, f('kind', first ? 'SCHEMATIC' : SHEETS[this.ix].key === 'routing' ? 'MIXER ROUTING' : SHEETS[this.ix].key === 'outputs' ? 'SELECTORS · LEVELS' : 'MIXER · EXTERNAL CONTROL'), 'sc-tb-t sc-edit" data-tb="kind', 'middle')
      + T(x + 16, r2 + 33, f('dwg', no), 'sc-tb-no sc-edit" data-tb="dwg', 'start')
      + T((x + 290 + x + w - 110) / 2, r2 + 30, `DATE ${yearMark()}`, 'sc-ref', 'middle')
      + T(x + w - 55, r2 + 33, `ISS.${f('iss', '1')}`, 'sc-tb-no sc-edit" data-tb="iss', 'middle')
      + `</g>`;
  }

  /** the sheet strip along the foot: every sheet, the one on the paper inked in; click to turn */
  private sheetStrip(): string {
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

  private notes(): string {
    const x = this.W - 640, y = this.H - 330;
    if (this.ix !== FLOW_I) {
      // the sheet's own notes, wrapped to the title block's width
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

  private pinAt(id: string, pin: string): [number, number, Side] | null {
    const b = this.blocks.find((v) => v.id === id); const p = b?.pins.find((v) => v.id === pin);
    if (!b || !p) return null;
    return [b.x + (p.side === 'r' ? b.w + 14 : -14), b.y + p.y, p.side];
  }

  private wireSvg(w: Wire): string {
    const a = this.pinAt(w.a[0], w.a[1]);
    if (!a) return '';
    const [ax, ay] = a;
    if (w.b === 'rail') {
      // straight across to the rail, a dot where it joins
      return `<path d="M${ax} ${ay} H${this.railX}" class="sc-ink"${w.arrow ? ' marker-start="url(#sc-arrow)"' : ''}/><circle cx="${this.railX}" cy="${ay}" r="3" class="sc-dot"/>`;
    }
    const b = this.pinAt(w.b[0], w.b[1]);
    if (!b) return '';
    const [bx, by] = b;
    const mx = w.jog !== undefined ? bx - w.jog : Math.round((ax + bx) / 2);
    return `<path d="M${ax} ${ay} H${mx} V${by} H${bx}" class="sc-ink"${w.arrow ? ' marker-end="url(#sc-arrow)"' : ''}/>`;
  }

  /** the sheet on the paper, in its place on the desk */
  private render(): void {
    const [x, y] = slot(this.ix);
    this.sheet.setAttribute('transform', `translate(${x} ${y})`);
    this.sheet.innerHTML = this.inner(true);
  }

  /** the sheet as svg: `pen` = the hand-drawn, copied look (the filters); off for the desk around it */
  /** `clean`: the download's (user, 2026-12-09: "the downloaded PDFs should be clean not stylized"): white paper,
   *  black ink, straight lines, no grain or age */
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
      + T(60, 74, 'SOURCES', 'sc-head') + T(560, 74, 'NETWORK · TAP', 'sc-head') + T(1040, 74, 'ROUTER', 'sc-head') + T(1420, 74, 'OUTPUTS: THE NEXT SHEET', 'sc-head')
      + `<g class="sc-rail" data-block="rail"><line x1="${this.railX}" y1="${r0}" x2="${this.railX}" y2="${r1}" class="sc-ink sc-railline"/>`
      + T(this.railX, r0 - 10, 'AoIP NETWORK', 'sc-sub', 'middle') + `</g>`
      + this.wires.map((w) => this.wireSvg(w)).join('')
      + this.blocks.map((b) => `<g class="sc-block" data-block="${esc(b.id)}">${b.draw(b)}</g>`).join('')
      + this.notes() + this.titleBlock() + this.sheetStrip()
      + `</g>`;
  }

  /** the copy paper: the stock, its grain (`pen` only), its age */
  private paper(pen = true, clean = false): string {
    if (clean) return `<rect width="${this.W}" height="${this.H}" fill="#fff"/>`;
    return `<rect class="sc-paper" width="${this.W}" height="${this.H}"/>`
      + (pen ? `<rect width="${this.W}" height="${this.H}" filter="url(#sc-paper)"/>` : '') + `<rect width="${this.W}" height="${this.H}" fill="url(#sc-age)"/>`;
  }

  /** every sheet, fresh from the TAP, as one PDF (user, 2026-12-08: "Download schematic as PDF … downloads the
   *  schematics as a set"): each drawn clean (white, black ink, no pen or paper), as vectors */
  private async downloadPdf(step: (n: number, of: number) => void): Promise<void> {
    const css = [...document.styleSheets].flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } })
      .map((r) => r.cssText).filter((t) => /\.sc-/.test(t) && !/#schematicStage|\.sc-(desk|svg|input|pdf|unit)\b/.test(t)).join('\n')
      + '\n.sc-clean { --ink: #000; } .sc-clean .sc-contact:not(.sc-on), .sc-clean .sc-paper { fill: #fff; }';
    const defs = this.svg.querySelector('defs')!.outerHTML;
    await this.fetchFlow();
    const sheets: { svg: string; w: number; h: number }[] = [];
    for (let i = 0; i < SHEETS.length; i++) {
      step(i + 1, SHEETS.length);
      const drawn = i === FLOW_I ? null : await this.fetchSheet(i);
      const { W, H, svg } = this.as(i, drawn, () => ({ W: this.W, H: this.H, svg: this.inner(false, true) }));
      sheets.push({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style><![CDATA[${css}]]></style>${defs}${svg}</svg>`, w: W, h: H });
    }
    const d = new Date(), name = `${dwgNo(1, d).replace(/-001$/, '')} XTM SCHEMATIC SET.pdf`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await vectorPdfOf(sheets, `XTM schematic set ${dwgNo(1, d)}`, step));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  // ───────────────────────── the editor ─────────────────────────

  /** the sheet on the paper, filling the screen */
  private fit(): void {
    const r = this.svg.getBoundingClientRect();
    if (!r.width) return;
    const [sx, sy] = slot(this.ix), k = Math.min(VW / this.W, VH / this.H);
    this.view = { x: (VW - this.W * k) / 2 - sx * k, y: (VH - this.H * k) / 2 - sy * k, k };
    this.apply();
  }
  private apply(): void {
    this.el.querySelector<SVGGElement>('.sc-view')!.setAttribute('transform', `translate(${this.view.x} ${this.view.y}) scale(${this.view.k})`);
    // the desk shows (and polls) the other sheets only zoomed out
    const out = this.view.k < OVERVIEW;
    if (out !== !!this.others.firstChild) { this.drawOthers(); if (out) void this.pollOthers(); }
  }
  /** the pointer on the sheet on the paper (its own units) */
  private ptSheet(e: PointerEvent | WheelEvent): [number, number] {
    const [x, y] = this.pt(e), [sx, sy] = slot(this.ix);
    return [x - sx, y - sy];
  }
  /** the sheet under the desk point (x, y), if any */
  private sheetAt(x: number, y: number): number {
    return SHEETS.findIndex((_, i) => {
      const [sx, sy] = slot(i), c = i === this.ix ? { W: this.W, H: this.H } : this.cache.get(i) ?? { W: 2560, H: 1400 };
      return x >= sx && x <= sx + c.W && y >= sy && y <= sy + c.H;
    });
  }
  /** the pointer in sheet units */
  private pt(e: PointerEvent | WheelEvent): [number, number] {
    const m = this.svg.getScreenCTM();
    if (!m) return [0, 0];
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [(p.x - this.view.x) / this.view.k, (p.y - this.view.y) / this.view.k];
  }

  private wire(): void {
    let drag: { id: string; dx: number; dy: number } | null = null;
    let pan: { x: number; y: number; vx: number; vy: number } | null = null;
    let moved = 0;
    // fingers (touch audit, 2026-12-12): two = pinch to zoom about their middle and slide with it; the click test by
    // distance from the press (a finger's movementX is not to be trusted)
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
          // the sheet point under the fingers' middle stays under it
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
      if (pinch) { if (fingers.size < 2) pinch = null; return; } // the finger left behind does nothing until lifted
      if (drag) { try { localStorage.setItem(POS_KEY, JSON.stringify(this.pos)); } catch { /* private window */ } }
      drag = null; pan = null;
    };
    this.svg.addEventListener('pointerup', end);
    this.svg.addEventListener('pointercancel', end);
    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [x, y] = this.pt(e);
      const k = Math.max(0.1, Math.min(6, this.view.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      this.view.x += (this.view.k - k) * x; this.view.y += (this.view.k - k) * y; this.view.k = k;
      // zooming into another sheet on the desk turns to it, where it lies
      if (e.deltaY < 0) { const j = this.sheetAt(x, y); if (j >= 0 && j !== this.ix) this.turn(j); }
      this.apply();
    }, { passive: false });
    this.svg.addEventListener('dblclick', (e) => {
      if ((e.target as Element).closest('[data-block], .sc-edit, [data-sheet], [data-goto]')) return;
      this.fit();
    });
    // the title block: click a field to write it
    this.svg.addEventListener('click', (e) => {
      if (moved > 6) return;
      const tab = (e.target as Element).closest<SVGGElement>('[data-sheet]');
      if (tab) { this.turn(+tab.dataset.sheet!, true); return; }
      // a sheet on the desk: onto it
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
        if (keep) { this.title[k] = inp.value.toUpperCase(); try { localStorage.setItem(TB_KEY, JSON.stringify(this.title)); } catch { /* private window */ } }
        inp.remove(); this.render();
      };
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); });
      inp.addEventListener('blur', () => { if (inp.isConnected) done(true); });
    });
  }
}
