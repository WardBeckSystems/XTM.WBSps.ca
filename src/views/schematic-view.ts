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
 * - SOURCES: each device heard, by IP (Internet Protocol) address: its streams out, multicast group : port, channels.
 * - The AoIP NETWORK rail, the TAP (the flows that it wraps and announces again) and the network / MoIP receivers of
 *   the router.
 * - `ROUTER INPUTS CH 1 … 8` (sound card, browser tab, POD-33 `REF 1 … 4`, Bit Buddy, Network).
 * - The M419 Cinema Processor's 7.2.4 (13 channels): its wire goes AROUND the `RX LINES` block (each line's AMS-81 takes
 *   8), whole, to its own AES67 transmitter (the owner's decision on XTM (Ward-Beck XTM console) #148, 2026-12-14).
 * - For each router output (OUTPUTS sheet): its SELECTOR (contacts = the inputs, the wiper on what is routed), its
 *   LEVEL pot when it has a knob, its VU (Volume Unit) meter, and its destination (`XTM-4 INPUT n`, sound card, AES67 multicast).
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
 * dotted external control from its URL (Uniform Resource Locator). The sheet strip along the foot turns the sheets (kept in this browser,
 * xtm.schematic.sheet). Only the sheet on the paper is polled.
 *
 * The desk: each sheet has its own place (DESK_COLUMNS in a row). When zoomed out, the other sheets show around it (and are
 * polled only then; only the sheets on the screen are in the page). A view that does not show keeps no sheet in the page: it
 * draws them again, from what it last read, when it shows (XTM (Ward-Beck XTM console) #264). The wheel into a sheet turns to it. A click on a sheet goes onto it.
 * `DOWNLOAD SCHEMATIC AS PDF` writes the full set, fresh from the TAP, one sheet on each page (pdf-pages.ts).
 *
 * Pinned (SchematicPin): another view shows the desk on one sheet only, with the same pan, zoom, double-click fit and
 * PDF (Portable Document Format), but no strip, no other sheets and no turning. MOIP (Media over Internet Protocol) → SIGNAL MAP (graph-view.ts) is the SIGNAL MAP sheet pinned
 * (user, 2026-12-13: "should be a full page experience like the schematics").
 */

import { INPUTS, OUTPUTS, RACK_COLUMNS, OUT_SPEAKERS, OUT_CUE } from '../../SUB MODULE - WebRouter/src/kit';
import { shownEvery, isShown } from '../modules/visible-loop';
import { showDocumentationPage } from './documentation-pages';
import { WBS_LOGO_PATH } from './xtm/lib/wbs-logo';
import { signature } from './signature';
import { vectorPdfOf } from './pdf-pages';
import { vuFace, routing, rackIO, inputList, outputList, logicSheet, type Drawn, type RouterIO, type LogicCard } from './schematic-sheets';
import { RACKS, SHEET_OF, SHEETS, FLOW_SHEET_INDEX, type Json } from './schematic-sheet-list';
import { CORE, describe } from '../modules/logic/core';
import { tapBase } from '../core/tap-base';
import { escapeMarkup } from '../core/escape-markup';

/** The address of the TAP. */
const DAEMON = tapBase();
/** The localStorage key of the block positions. */
const POSITIONS_KEY = 'xtm.schematic.pos';
/** Gives the drawing number K44-YYYYMM-DD-nnn (user, 2026-12-08): K44, the year and month, the day of the drawing, the sheet. */
function drawingNumber(sheet: number, date = new Date()): string {
  const pad = (value: number, width = 2) => String(value).padStart(width, '0');
  return `K44-${date.getFullYear()}${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(sheet, 3)}`;
}
/** The localStorage key of the title block fields. */
const TITLE_BLOCK_KEY = 'xtm.schematic.title';
/** The localStorage key of the sheet on the paper. */
const SHEET_KEY = 'xtm.schematic.sheet';
/**
 * The desk: each sheet in its own place, DESK_COLUMNS in a row. PLACE_WIDTH × PLACE_HEIGHT is the place of one sheet.
 * The screen shows VIEW_WIDTH × VIEW_HEIGHT
 * of the desk at zoom 1.
 *
 * Why: the user asked for it (user, 2026-12-08: "in the really zoomed out view all the pages should be there so we can
 * zoom into it").
 */
const DESK_COLUMNS = 6, PLACE_WIDTH = 2900, PLACE_HEIGHT = 2600, VIEW_WIDTH = 2600, VIEW_HEIGHT = 1500;
/** The zoom below which the other sheets show (and are polled) around the sheet on the paper. */
const OVERVIEW = 0.75;
/** Gives the desk position of sheet i. */
const slot = (sheetNumber: number): [number, number] => [(sheetNumber % DESK_COLUMNS) * PLACE_WIDTH, Math.floor(sheetNumber / DESK_COLUMNS) * PLACE_HEIGHT];

/**
 * A desk pinned to one sheet: the key of the sheet, the view that shows it (CLOSE and Escape close that view), and who
 * hears each answer of the sheet's URL.
 *
 * Why: a view that is one sheet (MOIP → SIGNAL MAP) shows it on the desk, and reads the same answer for its own alarm
 * (one poll, not two).
 */
export interface SchematicPin { sheet: string; view: string; onData?: (answer: Json | null) => void }

/** What the router tells the schematic. Why: app.ts gives the router to the view with this shape. */
export interface SchematicRouter { matrix: boolean[][]; inAlias?: string[]; speakerLevel?: number; pod33Outputs?: { levelDb: number }[] }

/** The side of a pin on a block. */
type Side = 'l' | 'r';
/** A pin on a block: its side, its y in the block and its labels. */
interface Pin { id: string; side: Side; top: number; label?: string; sub?: string }
/** A block on the signal flow sheet. `draw` gives its SVG (Scalable Vector Graphics). */
interface Block { id: string; left: number; top: number; width: number; height: number; draw: (block: Block) => string; pins: Pin[] }
/**
 * A wire from a pin to a pin or to the rail. `jog`: the vertical run is this far left of the target, so that runs side
 * by side do not overlap. `around`: the id of a block the wire goes round (under it), with `label` written on the
 * detour (the M419's 7.2.4 round the `RX LINES`, XTM #148).
 */
interface Wire { from: [string, string]; to: [string, string] | 'rail'; arrow?: boolean; label?: string; jog?: number; around?: string }

/** Decodes the decimal escapes of mDNS names. */
const decodeServiceName = (serviceName: string) => serviceName.replace(/\\(\d{3})/g, (_, decimalCode) => String.fromCharCode(+decimalCode));
/** Gives an escaped, upper-case name. Why: the drawings letter in capitals. */
const upperName = (name: unknown) => escapeMarkup(decodeServiceName(String(name ?? '')).toUpperCase());
/** Cuts a text to n characters with an ellipsis. */
const cut = (text: string, characterCount: number) => (text.length > characterCount ? `${text.slice(0, characterCount - 1)}…` : text);
/** Gives an SVG ink line. */
const inkLine = (startLeft: number, startTop: number, endLeft: number, endTop: number, className = 'sc-ink') => `<line x1="${startLeft.toFixed(1)}" y1="${startTop.toFixed(1)}" x2="${endLeft.toFixed(1)}" y2="${endTop.toFixed(1)}" class="${className}"/>`;
/** Gives an SVG text. */
const svgText = (left: number, top: number, content: string, className = '', anchor = 'start') => `<text x="${left.toFixed(1)}" y="${top.toFixed(1)}" class="sc-t ${className}" text-anchor="${anchor}">${content}</text>`;
/** Gives the year as the archive writes it: YYYY|n (n = YYYY - 1967). */
const yearMark = (date = new Date()) => `${date.getFullYear()}|${date.getFullYear() - 1967}`;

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
  private positions: Record<string, [number, number]> = {};
  private title: Record<string, string> = {};
  private view = { left: 0, top: 0, zoom: 1 };
  private fitted = false;
  private data: { wild: Wild[]; wrapped: Wrapped[]; mine: Mine[]; dante: { name: string; ip: string; manufacturer?: string }[]; cards: string[]; tapIp: string; tapHost: string; mxl: string } =
    { wild: [], wrapped: [], mine: [], dante: [], cards: [], tapIp: '', tapHost: '', mxl: '' };
  private online = false;
  private blocks: Block[] = [];
  private wires: Wire[] = [];
  private sheetWidth = 2300;
  private sheetHeight = 1500;
  private key = '';
  /** The index of the sheet on the paper. */
  private sheetIndex = 0;
  /** What was drawn on the sheet on the paper. */
  private drawn: Drawn | null = null;
  /** Each sheet as last drawn (no pen filter). Why: the desk shows them around the sheet on the paper. */
  private cache = new Map<number, { width: number; height: number; svg: string }>();
  private others!: SVGGElement;
  private othersAt = 0;
  /** The markup that each other sheet on the desk was drawn from. */
  private othersDrawn = new WeakMap<Element, string>();
  /** True while the view does not show: its sheets are then not in the page. */
  private emptied = false;
  /** Fit the sheet after it is drawn (turned to from the strip or the desk). */
  private look = false;

  /** Keeps the host element and the router. Why: build() draws into the element, and the sheets read the router. */
  constructor(private host: HTMLElement, private router?: SchematicRouter | null, private pin?: SchematicPin) {}

  /** Draws the desk, connects the keys, the editor and the events, and starts the poll. Why: app.ts calls it once. */
  build(): this {
    try { this.positions = JSON.parse(localStorage.getItem(POSITIONS_KEY) || '{}'); } catch { /* A private window has no localStorage. */ }
    try { this.title = JSON.parse(localStorage.getItem(TITLE_BLOCK_KEY) || '{}'); } catch { /* A private window has no localStorage. */ }
    if (this.pin) this.sheetIndex = Math.max(0, SHEETS.findIndex((sheetEntry) => sheetEntry.key === this.pin!.sheet));
    else try { this.sheetIndex = Math.max(0, Math.min(SHEETS.length - 1, +(localStorage.getItem(SHEET_KEY) || 0) || 0)); } catch { /* A private window has no localStorage. */ }
    this.host.classList.add('sc-unit');
    this.host.innerHTML = `<div class="sc-desk"><svg class="sc-svg" xmlns="http://www.w3.org/2000/svg" aria-label="Signal flow schematic">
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
      ${this.pin ? `<button type="button" class="sc-pdf" title="This sheet, one PDF">DOWNLOAD ${escapeMarkup(SHEETS[this.sheetIndex].name)} AS PDF</button>`
        : '<button type="button" class="sc-pdf" title="Every sheet, one PDF">DOWNLOAD SCHEMATIC AS PDF</button>'}
      <button type="button" class="sc-close" title="Close (Esc)" aria-label="Close">✕</button>`;
    // the way to the other page of DOCUMENTATION, and the name of this one; in the order they stand on the desk, so that
    // the Tab key meets them left to right
    if (!this.pin) {
      this.host.querySelector('.sc-close')!.insertAdjacentHTML('afterend', '<button type="button" class="sc-reference" title="Open the API reference: every control, storage key and Tap address">API REFERENCE</button>');
      this.host.insertAdjacentHTML('afterbegin', '<h1 class="sc-name">Schematic</h1>');
    }
    // CLOSE, and Escape (user, 2026-12-09: `"the schematic view needs a close and should close on esc key"`). The rack
    // shows what it showed before.
    const close = () => (window as unknown as { xtmCloseView?: (view: string) => void }).xtmCloseView?.(this.pin?.view ?? 'schematic');
    this.host.querySelector('.sc-close')!.addEventListener('click', close);
    // the schematic covers the side menus, so the way to the other page is here (user, 2026-12-24: "i cant seem to get
    // to it or change to it while the schematic is up")
    this.host.querySelector('.sc-reference')?.addEventListener('click', () => showDocumentationPage('reference', '#referenceStage .ref-title'));
    document.addEventListener('keydown', (keyEvent) => {
      // isShown, not offsetParent: the desk is position: fixed, and a fixed element has no offsetParent.
      if (keyEvent.key !== 'Escape' || !isShown(this.host) || keyEvent.defaultPrevented) return;
      if ((keyEvent.target as HTMLElement).closest?.('input, textarea, select')) return;
      close();
    });
    this.svg = this.host.querySelector('svg')!;
    this.sheet = this.host.querySelector('.sc-sheet')!;
    this.others = this.host.querySelector('.sc-others')!;
    this.svg.setAttribute('viewBox', `0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`);
    const pdf = this.host.querySelector<HTMLButtonElement>('.sc-pdf')!;
    pdf.addEventListener('click', () => {
      if (pdf.disabled) return;
      pdf.disabled = true; const was = pdf.textContent;
      // Close the window at once. Draw and save the set behind it (user, 2026-12-09: "if I download the schematics,
      // it should close the window and process the request").
      close();
      void this.downloadPdf((sheetNumber, of) => { pdf.textContent = `DRAWING SHEET ${sheetNumber} / ${of}`; })
        .catch((pdfError) => console.warn('[schematic] PDF', pdfError))
        .finally(() => { pdf.disabled = false; pdf.textContent = was; });
    });
    this.wire();
    // Opened from a rack: show the sheet of that rack (lower-unit-switcher.ts sends xtm-schematic-for with the view that it left).
    // A pinned desk does not hear these: its sheet never turns.
    if (!this.pin) window.addEventListener('xtm-schematic-for', (forEvent) => {
      const sheetIndex = SHEETS.findIndex((sheetEntry) => sheetEntry.key === (SHEET_OF[(forEvent as CustomEvent<string>).detail] ?? 'system'));
      if (sheetIndex >= 0 && sheetIndex !== this.sheetIndex) this.turn(sheetIndex, true);
    });
    // DOCUMENTATION pushed while the schematic shows: the next sheet, round (lower-unit-switcher.ts; user, 2026-12-13:
    // "each push of the DOCUMENTATION button goes to the next page")
    if (!this.pin) window.addEventListener('xtm-schematic-next', () => this.turn(this.sheetIndex + 1, true));
    shownEvery(this.host, 5000, () => { void this.poll(); });
    // The view covers the console down to the footer (its height: --sc-foot).
    const foot = () => {
      const drawer = document.querySelector('#auxDrawer .drawer-toggle') ?? document.getElementById('auxDrawer');
      if (drawer) this.host.style.setProperty('--sc-foot', `${Math.max(0, innerHeight - drawer.getBoundingClientRect().top).toFixed(0)}px`);
    };
    foot();
    shownEvery(this.host, 1000, foot);
    // Only while it shows. When hidden, it measured the footer on each resize of a view switch (XTM#66). shownEvery runs foot on show.
    // A ResizeObserver runs after the layout, so fit() reads the sizes without forcing one. The window's resize event ran
    // before the layout, and each view switch sends it: fit() then cost a layout of the full page.
    // A view that does not show has no width or no height (a closed desk keeps its width at height 0: it then drew each
    // sheet of the desk at zoom 0). Its sheets leave the page, and come back before the next paint when it shows.
    new ResizeObserver(() => { if (this.host.clientWidth && this.host.clientHeight) { foot(); this.restore(); this.fit(); } else { this.fitted = false; this.empty(); } }).observe(this.host);
    return this;
  }

  /** Takes the sheets out of the page. Why: a hidden desk was tens of thousands of elements (XTM (Ward-Beck XTM console) #264). */
  private empty(): void {
    this.emptied = true;
    this.sheet.replaceChildren();
    this.others.replaceChildren();
  }

  /** Puts the sheets back from what the view holds, without a new read of the TAP. */
  private restore(): void {
    if (!this.emptied) return;
    this.emptied = false;
    // Drawn since the last turn: draw it again. Turned and not read yet: show it as last seen.
    if (this.key) this.render();
    else {
      const [left, top] = slot(this.sheetIndex);
      this.sheet.setAttribute('transform', `translate(${left} ${top})`);
      this.sheet.innerHTML = this.cache.get(this.sheetIndex)?.svg ?? '';
    }
    this.drawOthers();
  }

  // ───────────────────────── data ─────────────────────────

  /** Gets JSON (JavaScript Object Notation) from the TAP with a 3 second time-out. Gives null on an error. */
  private async get(path: string): Promise<Json | null> {
    const abortController = new AbortController(); const timeoutHandle = setTimeout(() => abortController.abort(), 3000);
    try { const response = await fetch(`${DAEMON}${path}`, { signal: abortController.signal, cache: 'no-store' }); return response.ok ? await response.json() : null; } catch { return null; } finally { clearTimeout(timeoutHandle); }
  }

  /** Draws sheet i (not the signal flow) from its own URL. The routing and list sheets read the URLs of all racks. */
  private async fetchSheet(sheetIndex: number): Promise<Drawn> {
    const sheetEntry = SHEETS[sheetIndex];
    if (sheetEntry.key === 'outputs') { if (sheetIndex === this.sheetIndex) this.online = true; return this.outputsSheet(); }
    if (sheetEntry.key === 'inputlist' || sheetEntry.key === 'outputlist') {
      const all = await Promise.all(RACKS.map((rack) => this.get(rack.api!)));
      if (sheetIndex === this.sheetIndex) this.online = all.some(Boolean);
      // One rack for each URL. SUMMING and STATIONS use the URL of their rack, so their I/O is listed one time, under it.
      const racks = RACKS.filter((rack) => !rack.more && rack.key !== 'summing' && rack.key !== 'coms-stations' && rack.key !== 'panels' && rack.key !== 'crew').map((rack) => rackIO(rack.key, rack.name.replace(/ \d+-\d+$/, ''), rack.api!, all[RACKS.indexOf(rack)], true));
      return (sheetEntry.key === 'inputlist' ? inputList : outputList)(racks, this.routerIO());
    }
    if (sheetEntry.key === 'logic') {
      const answer = await this.get('/api/logic');
      if (sheetIndex === this.sheetIndex) this.online = !!answer;
      let mine: Json[] = [];
      try { mine = JSON.parse(localStorage.getItem('xtm.logic.programs') || '[]'); } catch { /* A private window has no localStorage. */ }
      // The programs of the TAP have priority (their mode is the mode of the TAP). A program that only this browser has is also listed.
      const theirs: Json[] = answer?.programs ?? [];
      const programs = [...theirs, ...mine.filter((localProgram) => !theirs.some((theirProgram) => theirProgram.id === localProgram.id))];
      const user: LogicCard[] = programs.map((program) => ({ name: String(program.name ?? program.id).toUpperCase(), sub: `MODE ${String(program.mode ?? 'off').toUpperCase()} · LOGIC TAB · POST /api/logic`, stacks: describe(program.ws) }));
      const core: LogicCard[] = CORE.map((card) => ({ name: card.name, sub: card.where, stacks: describe(card.ws) }));
      return logicSheet(user, core);
    }
    if (sheetEntry.key === 'routing') {
      const all = await Promise.all(RACKS.map((rack) => this.get(rack.api!)));
      if (sheetIndex === this.sheetIndex) this.online = all.some(Boolean);
      return routing(RACKS.map((rack, rackIndex) => (rack.more ? null : rackIO(rack.key, rack.name.replace(/ \d+-\d+$/, ''), rack.api!, all[rackIndex]))).filter((rackOrNull): rackOrNull is NonNullable<typeof rackOrNull> => !!rackOrNull).filter((listed) => listed.inputs.length || listed.outputs.length));
    }
    const answer = await this.get(sheetEntry.api!);
    if (sheetIndex === this.sheetIndex) { this.online = !!answer; this.pin?.onData?.(answer); }
    return answer || sheetEntry.always ? sheetEntry.draw!(answer as Json) : { width: 2560, height: 1400, body: '', notes: [`${sheetEntry.api} NOT ANSWERING: THE AUDIO TAP IS NOT RUNNING, OR IS OLDER THAN THIS BUCKET (REBUILD IT).`] };
  }

  /** Polls the sheet on the paper (not the signal flow) and draws it when it changed. */
  private async pollSheet(): Promise<void> {
    const drawn = await this.fetchSheet(this.sheetIndex);
    const key = JSON.stringify([this.sheetIndex, drawn.body]);
    if (key === this.key) return;
    this.key = key;
    this.drawn = drawn;
    this.sheetWidth = drawn.width; this.sheetHeight = drawn.height;
    this.render();
    if (!this.fitted || this.look) { this.fit(); this.fitted = true; this.look = false; }
  }

  /** Turns to sheet i. It stays in its place on the desk. `look` moves the view onto it. */
  private turn(sheetIndex: number, look = false): void {
    if (this.pin) return;
    this.sheetIndex = (sheetIndex + SHEETS.length) % SHEETS.length;
    try { localStorage.setItem(SHEET_KEY, String(this.sheetIndex)); } catch { /* A private window has no localStorage. */ }
    this.key = ''; this.drawn = null;
    const cached = this.cache.get(this.sheetIndex), [sheetLeft, sheetTop] = slot(this.sheetIndex);
    if (cached) { this.sheetWidth = cached.width; this.sheetHeight = cached.height; }
    // Show it as last seen until the fetch is done.
    this.sheet.setAttribute('transform', `translate(${sheetLeft} ${sheetTop})`);
    if (!this.emptied) this.sheet.innerHTML = cached?.svg ?? '';
    this.drawOthers();
    this.look = look;
    // Hidden: the ResizeObserver fits it when it shows. A measurement now would force a layout of the full page.
    if (look && !this.emptied) this.fit();
    void this.poll();
  }

  /** Polls the sheet on the paper (and the desk when zoomed out). Why: the sheets are live. */
  private async poll(): Promise<void> {
    if (!this.pin && this.view.zoom < OVERVIEW) void this.pollOthers();
    if (this.sheetIndex !== FLOW_SHEET_INDEX) return this.pollSheet();
    await this.fetchFlow();
    const router = this.router;
    const key = JSON.stringify([this.data, router?.matrix, router?.inAlias, router?.speakerLevel, this.online]);
    if (key === this.key) return;
    this.key = key;
    this.layout();
    this.render();
    if (!this.fitted || this.look) { this.fit(); this.fitted = true; this.look = false; }
  }

  /** Polls the other sheets while the desk shows them (at most one time in 5 seconds). */
  private async pollOthers(force = false): Promise<void> {
    if (!force && Date.now() - this.othersAt < 4500) return;
    this.othersAt = Date.now();
    if (this.sheetIndex !== FLOW_SHEET_INDEX) await this.fetchFlow();
    const drawn = await Promise.all(SHEETS.map((_, sheetIndex) => (sheetIndex === FLOW_SHEET_INDEX || sheetIndex === this.sheetIndex ? null : this.fetchSheet(sheetIndex))));
    SHEETS.forEach((_, sheetIndex) => { if (sheetIndex !== this.sheetIndex) this.cache.set(sheetIndex, this.as(sheetIndex, drawn[sheetIndex], () => ({ width: this.sheetWidth, height: this.sheetHeight, svg: this.inner(false) }))); });
    this.drawOthers();
  }

  /** Runs `job` with the state of sheet `sheetIndex` in the view, then puts the state back. The signal flow uses the last flow data. */
  private as<Result>(sheetIndex: number, drawn: Drawn | null, job: () => Result): Result {
    const keep = { sheetIndex: this.sheetIndex, drawn: this.drawn, sheetWidth: this.sheetWidth, sheetHeight: this.sheetHeight, blocks: this.blocks, wires: this.wires, railLeft: this.railLeft };
    try {
      this.sheetIndex = sheetIndex; this.drawn = drawn;
      if (sheetIndex === FLOW_SHEET_INDEX) this.layout(); else if (drawn) { this.sheetWidth = drawn.width; this.sheetHeight = drawn.height; }
      return job();
    } finally { Object.assign(this, keep); }
  }

  /** Draws the desk around the sheet on the paper: only when zoomed out, and only the sheets that are on the screen. */
  private drawOthers(): void {
    if (this.emptied) return;
    const wanted = this.view.zoom < OVERVIEW ? this.sheetsOnScreen() : [];
    const kept = new Map<number, Element>();
    for (const group of Array.from(this.others.children)) {
      const sheetIndex = Number(group.getAttribute('data-goto'));
      if (wanted.includes(sheetIndex)) kept.set(sheetIndex, group); else group.remove();
    }
    for (const sheetIndex of wanted) {
      let group = kept.get(sheetIndex);
      if (!group) {
        const [left, top] = slot(sheetIndex);
        group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        group.setAttribute('class', 'sc-other');
        group.setAttribute('data-goto', String(sheetIndex));
        group.setAttribute('transform', `translate(${left} ${top})`);
        this.others.appendChild(group);
      }
      const markup = this.cache.get(sheetIndex)?.svg
        ?? `<rect class="sc-paper" width="2560" height="1400"/>` + svgText(1280, 700, `${sheetIndex + 1}  ${escapeMarkup(SHEETS[sheetIndex].name)}`, 'sc-head', 'middle');
      // The same sheet as drawn now: do not parse it again (each poll rebuilt all of them).
      if (this.othersDrawn.get(group) !== markup) { this.othersDrawn.set(group, markup); group.innerHTML = markup; }
    }
  }

  /**
   * Gives the other sheets that are on the screen, with half a place around it.
   *
   * Why: the desk has tens of sheets. Those off the screen need no elements (XTM (Ward-Beck XTM console) #264).
   */
  private sheetsOnScreen(): number[] {
    const { left, top, zoom } = this.view, viewHeight = this.svg.viewBox.baseVal.height;
    const screenLeft = -left / zoom - PLACE_WIDTH / 2, screenRight = (VIEW_WIDTH - left) / zoom + PLACE_WIDTH / 2;
    const screenTop = -top / zoom - PLACE_HEIGHT / 2, screenBottom = (viewHeight - top) / zoom + PLACE_HEIGHT / 2;
    return SHEETS.map((_, sheetIndex) => sheetIndex).filter((sheetIndex) => {
      const [sheetLeft, sheetTop] = slot(sheetIndex), size = this.cache.get(sheetIndex) ?? { width: 2560, height: 1400 };
      return sheetIndex !== this.sheetIndex && sheetLeft < screenRight && sheetLeft + size.width > screenLeft && sheetTop < screenBottom && sheetTop + size.height > screenTop;
    });
  }

  /** Gets the data of the signal flow sheet from the TAP. */
  private async fetchFlow(): Promise<void> {
    const get = (path: string) => this.get(path);
    const [discovery, aoip, pipeline] = await Promise.all([get('/api/discovery'), get('/api/aoip'), get('/api/pipeline')]);
    if (this.sheetIndex === FLOW_SHEET_INDEX) this.online = !!(discovery || aoip || pipeline);
    const nodes: { name: string; ip: string; host?: string }[] = aoip?.nmos?.nodes ?? [];
    const tap = nodes.find((node) => /tap/i.test(decodeServiceName(node.name)));
    const sharedMemory = pipeline?.layers?.layer3_shared_memory_mxl?.telemetry;
    this.data = {
      wild: discovery?.wild ?? [],
      wrapped: discovery?.wrapped ?? [],
      mine: (discovery?.mine ?? []).filter((mineRow: Mine) => mineRow.running),
      dante: aoip?.dante?.devices ?? [],
      cards: (pipeline?.layers?.layer1_kernel_hardware?.telemetry?.cards ?? []) as string[],
      tapIp: tap?.ip ?? '', tapHost: (tap?.host ?? '').replace(/\.local\.?$/, ''),
      mxl: sharedMemory?.domain_id ?? '',
    };
  }

  // ───────────────────────── layout ─────────────────────────

  /** Places the blocks and wires of the signal flow sheet. A block that the user moved keeps its position. */
  private layout(): void {
    const placedBlocks: Block[] = [], placedWires: Wire[] = [];
    const data = this.data;
    const at = (id: string, left: number, top: number): [number, number] => this.positions[id] ?? [left, top];
    const add = (id: string, defaultLeft: number, defaultTop: number, width: number, height: number, pins: Pin[], draw: (block: Block) => string) => {
      const [left, top] = at(id, defaultLeft, defaultTop);
      const block = { id, left, top, width, height, pins, draw };
      placedBlocks.push(block);
      return block;
    };

    // ── SOURCES: each device heard, by its IP ──
    const devices = new Map<string, { names: Set<string>; protocols: Set<string>; streams: Wild[]; extra?: string }>();
    const deviceOf = (ip: string) => { let entry = devices.get(ip); if (!entry) devices.set(ip, (entry = { names: new Set(), protocols: new Set(), streams: [] })); return entry; };
    for (const wildRow of data.wild) {
      if (!wildRow.origin_ip || wildRow.origin_ip === data.tapIp) continue;
      const entry = deviceOf(wildRow.origin_ip);
      entry.protocols.add(wildRow.protocol.toUpperCase());
      if (wildRow.protocol === 'dante' || wildRow.protocol === 'nmos') entry.names.add(decodeServiceName(wildRow.name));
      if (wildRow.multicast_ip) {
        const same = entry.streams.find((stream) => stream.multicast_ip === wildRow.multicast_ip && stream.port === wildRow.port);
        if (!same) entry.streams.push(wildRow);
        else if (!same.translated && wildRow.translated) same.translated = wildRow.translated;
      }
    }
    for (const danteDevice of data.dante) { const entry = deviceOf(danteDevice.ip); entry.names.add(decodeServiceName(danteDevice.name)); entry.protocols.add('DANTE'); if (danteDevice.manufacturer) entry.extra = danteDevice.manufacturer; }
    let top = 110;
    const sourceLeft = 60, sourceWidth = 330;
    const deviceAddresses = [...devices.keys()].sort((left, right) => left.split('.').map(Number).reduce((sum, octet) => sum * 256 + octet, 0) - right.split('.').map(Number).reduce((sum, octet) => sum * 256 + octet, 0));
    for (const ip of deviceAddresses) {
      const entry = devices.get(ip)!;
      const names = entry.names.size ? [...entry.names] : [entry.streams[0]?.name ? `${decodeServiceName(entry.streams[0].name).split(/[-\s]/)[0]} DEVICE` : 'DEVICE'];
      const rows = Math.max(1, entry.streams.length);
      const height = 62 + rows * 30;
      const pins: Pin[] = entry.streams.length
        ? entry.streams.map((stream, streamIndex) => ({ id: `s${streamIndex}`, side: 'r', top: 62 + streamIndex * 30 + 12, label: cut(decodeServiceName(stream.name), 26), sub: `${stream.multicast_ip}:${stream.port}  ${stream.channels ?? '?'} CH ${stream.encoding ?? ''}` }))
        : [{ id: 's0', side: 'r', top: 74, label: [...entry.protocols].join(' / '), sub: 'NO MULTICAST ANNOUNCED' }];
      add(`dev:${ip}`, sourceLeft, top, sourceWidth, height, pins, (block) => this.boxSvg(block, names.map((name) => cut(name.toUpperCase(), 30)), `IP ${ip}${entry.extra ? `  · ${entry.extra.toUpperCase()}` : ''}`, [...entry.protocols].join(' · ')));
      pins.forEach((pin) => placedWires.push({ from: [`dev:${ip}`, pin.id], to: 'rail' }));
      top += height + 34;
    }
    const sourceBottom = Math.max(top, 700);

    // ── The TAP: what it wraps and announces again ──
    const defaultRail = 470;
    this.railLeft = this.positions.rail?.[0] ?? defaultRail;
    const tapLeft = 560, tapWidth = 360;
    const wrapped = data.wrapped;
    const tapHeight = 96 + Math.max(1, wrapped.length) * 30;
    const tapPins: Pin[] = wrapped.map((wrappedRow, wrappedIndex) => ({ id: wrappedRow.id, side: 'l', top: 96 + wrappedIndex * 30, label: `${wrappedRow.id.toUpperCase()}  ${cut(decodeServiceName(wrappedRow.name), 24)}`, sub: `${wrappedRow.multicast_ip}:${wrappedRow.port}  ${wrappedRow.channels} CH  ${[wrappedRow.on_sap && 'SAP', wrappedRow.on_ravenna && 'RAVENNA', wrappedRow.on_nmos && 'NMOS'].filter(Boolean).join(' ') || 'NOT ANNOUNCED'}` }));
    add('tap', tapLeft, 110, tapWidth, tapHeight, tapPins, (block) => this.boxSvg(block, ['WARD-BECK AUDIO TAP', 'DISCOVERY · WRAPPED FLOWS'], `${data.tapHost ? `${data.tapHost.toUpperCase()}  ` : ''}IP ${data.tapIp || '—'}`, this.online ? `MXL ${data.mxl.toUpperCase()}` : 'TAP NOT ANSWERING'));
    tapPins.forEach((pin) => placedWires.push({ from: ['tap', pin.id], to: 'rail', arrow: true }));

    // ── The sources of the router ──
    const routerOutputPins = INPUTS.map((input, inputIndex) => ({ id: `ch${inputIndex}`, side: 'r' as Side, top: 70 + inputIndex * 34, label: `${input.tag}  ${cut((this.router?.inAlias?.[inputIndex] || input.name).toUpperCase(), 20)}` }));
    const routerInputPins = INPUTS.map((_, inputIndex) => ({ id: `in${inputIndex}`, side: 'l' as Side, top: 70 + inputIndex * 34 }));
    const routerTop = 130 + tapHeight + 60;
    const busTop = 70 + Math.round(((INPUTS.length - 1) * 34) / 2);
    add('rin', 1040, routerTop, 250, 70 + INPUTS.length * 34, [...routerOutputPins, ...routerInputPins], (block) => {
      // The inputs join on BUS A, which goes on to the selector of each output module (the two router racks).
      const busLeft = block.left + block.width + 14, busStart = block.top + 70, busEnd = block.top + 70 + (INPUTS.length - 1) * 34;
      return this.boxSvg(block, ['ROUTER INPUTS'], `CH 1 … ${INPUTS.length}`, '')
        + `<line x1="${busLeft}" y1="${busStart}" x2="${busLeft}" y2="${busEnd}" class="sc-ink sc-railline"/>`
        + `<line x1="${busLeft}" y1="${block.top + busTop}" x2="${busLeft + 30}" y2="${block.top + busTop}" class="sc-ink sc-railline"/>`
        + svgText(busLeft + 8, block.top + busTop - 8, 'BUS A', 'sc-pin');
    });
    // What feeds each input.
    const cardTop = routerTop;
    const cards = data.cards.map((cardLine) => cardLine.replace(/^card (\d+): [^[]*\[([^\]]*)\], device (\d+): ([^[]*)\[?([^\]]*)\]?/, (_, cardNumber, card, deviceNumber, name, label) => `${cardNumber}.${deviceNumber} ${card} ${label || name}`.trim()));
    add('alsa', 640, cardTop, 300, 70 + Math.max(1, Math.min(cards.length, 10)) * 18, [{ id: 'o', side: 'r', top: 44, label: '' }], (block) => this.boxSvg(block, ['ALSA HARDWARE'], `${cards.length} PCM DEVICES`, '', cards.slice(0, 10).map((cardText) => cut(cardText.toUpperCase(), 40))));
    placedWires.push({ from: ['alsa', 'o'], to: ['rin', 'in0'], arrow: true });
    const generatorTop = cardTop + 90 + Math.min(cards.length, 10) * 18;
    add('tab', 640, generatorTop, 300, 64, [{ id: 'o', side: 'r', top: 40 }], (block) => this.boxSvg(block, ['BROWSER TAB'], 'getDisplayMedia', ''));
    placedWires.push({ from: ['tab', 'o'], to: ['rin', 'in1'], arrow: true });
    add('pod', 640, generatorTop + 90, 300, 190, [0, 1, 2, 3].map((podIndex) => ({ id: `r${podIndex}`, side: 'r' as Side, top: 50 + podIndex * 36 })), (block) => this.podSvg(block));
    [0, 1, 2, 3].forEach((podIndex) => placedWires.push({ from: ['pod', `r${podIndex}`], to: ['rin', `in${2 + podIndex}`], arrow: true }));
    add('bits', 640, generatorTop + 306, 300, 64, [{ id: 'o', side: 'r', top: 40 }], (block) => this.boxSvg(block, ['M452S BIT BUDDY'], 'BIT SPITTER', ''));
    placedWires.push({ from: ['bits', 'o'], to: ['rin', 'in6'], arrow: true });
    add('netrx', 640, generatorTop + 396, 300, 120, [{ id: 'i', side: 'l', top: 40 }, { id: 'o', side: 'r', top: 40 }, { id: 'i2', side: 'l', top: 86 }, { id: 'o2', side: 'r', top: 86 }], (block) => this.boxSvg(block, ['TAP RECEIVERS'], 'AMS-81 FOLD-DOWN', '', ['NETWORK  (wbs-network-rx)', '', 'MOIP  (wbs-moip-rx)'].map((line) => line.toUpperCase())));
    placedWires.push({ from: ['netrx', 'i'], to: 'rail', arrow: true }, { from: ['netrx', 'i2'], to: 'rail', arrow: true });
    placedWires.push({ from: ['netrx', 'o'], to: ['rin', 'in7'], arrow: true }, { from: ['netrx', 'o2'], to: ['rin', 'in8'], arrow: true });

    placedWires.forEach((wire) => { if (Array.isArray(wire.to) && wire.to[0] === 'rin') wire.jog = 24 + (8 - +wire.to[1].slice(2)) * 9; });


    // ── The router's two racks, the meters' 4 × 1, the monitors (user, 2026-12-13, the SIGNAL FLOW sheet "is missing
    // parts": "the two routers", "the 4×1 selector that feeds the main XTM metering") ──
    // Each rack an M498 (BUS A) and eight one-output modules, each an 8 × 1 selector (kit.ts RACK_COLUMNS): rack 1 `MTR` 1-4 +
    // RTR (Right Top Rear) 1-4, rack 2 RTR 5-12. The contacts and the IN n are this page's router, live.
    const rowHeight = 34, rackHeight = 70 + 8 * rowHeight, rackLeft = 1440, rackWidth = 380;
    const rackPins = (columns: number[]): Pin[] => [{ id: 'a', side: 'l', top: 44 }, ...columns.map((column, columnIndex) => ({ id: `c${column}`, side: 'r' as Side, top: 70 + columnIndex * rowHeight }))];
    RACK_COLUMNS.forEach((columns, rackIndex) => {
      add(`rack${rackIndex + 1}`, rackLeft, 110 + rackIndex * (rackHeight + 40), rackWidth, rackHeight, rackPins(columns), (block) => this.rackSvg(block, columns, rackIndex + 1));
      placedWires.push({ from: ['rin', 'bus'], to: [`rack${rackIndex + 1}`, 'a'], arrow: true, jog: 40 });
    });
    placedBlocks.find((candidate) => candidate.id === 'rin')!.pins.push({ id: 'bus', side: 'r', top: busTop });
    // INPUT 1-4 of the meter = `MTR` 1-4 (xtm-inputs-from-router): the 4 × 1 under the DR picks one for the meters.
    const meterSelection = this.meterInput();
    const selectorTop = 110 + 70 - 30;
    add('sel4', 1920, selectorTop, 200, 4 * rowHeight + 70, [0, 1, 2, 3].map((contactIndex) => ({ id: `i${contactIndex}`, side: 'l' as Side, top: 30 + contactIndex * rowHeight })).concat([{ id: 'o', side: 'r', top: 30 + Math.round(1.5 * rowHeight) }]), (block) => this.selectorSvg(block, meterSelection));
    [0, 1, 2, 3].forEach((contactIndex) => placedWires.push({ from: ['rack1', `c${RACK_COLUMNS[0]![contactIndex]}`], to: ['sel4', `i${contactIndex}`], arrow: true, jog: 30 + (3 - contactIndex) * 8 }));
    add('meters', 2200, selectorTop + 20, 290, 110, [{ id: 'i', side: 'l', top: 61 }], (block) => this.boxSvg(block, ['XTM-4 METERS', 'THE FACE · THE METER BRIDGE'], '', '', ['VU · PPM · BAR, AS THE THEME', 'LOUDNESS · PHASE OF THE SAME INPUT']));
    placedWires.push({ from: ['sel4', 'o'], to: ['meters', 'i'], arrow: true });
    // The monitors: `HW` 1 SPEAKERS and `HW` 2 CUE / HP, each chosen on its M475A, to the sound card.
    const matrix = this.router?.matrix ?? [];
    const pick = (output: number) => { const routedInput = INPUTS.findIndex((_, inputIndex) => matrix[inputIndex]?.[output]); return routedInput < 0 ? 'NONE' : `IN ${routedInput + 1}  ${cut((this.router?.inAlias?.[routedInput] || INPUTS[routedInput]!.name).toUpperCase(), 18)}`; };
    const monitorTop = 110 + 2 * (rackHeight + 40);
    add('mon', rackLeft, monitorTop, rackWidth, 130, [{ id: 'a', side: 'l', top: 44 }, { id: 'o', side: 'r', top: 70 }], (block) => this.boxSvg(block, ['M475A MONITORS', 'EACH ITS OWN 8 × 1 (THE KNOBS)'], '', '', [`HW 1  SPEAKERS  ◄ ${pick(OUT_SPEAKERS)}`, `HW 2  CUE / HP  ◄ ${pick(OUT_CUE)}`]));
    placedWires.push({ from: ['rin', 'bus'], to: ['mon', 'a'], arrow: true, jog: 40 });
    add('card', 1920, monitorTop + 40, 200, 64, [{ id: 'i', side: 'l', top: 30 }], (block) => this.boxSvg(block, ['SOUND CARD OUT'], 'ALSA', ''));
    placedWires.push({ from: ['mon', 'o'], to: ['card', 'i'], arrow: true });
    // ── The M419 Cinema Processor's 7.2.4: AROUND the `RX LINES` (the owner's decision on XTM #148, 2026-12-14: "draw
    // it accordingly"). A receive line's AMS-81 takes 8 channels, the 7.2.4 has 13 (the heights and LFE2 would drop),
    // so the flow passes under the `RX LINES` block, whole, to its own AES67 transmitter (wbs-aes67 on_demand). The
    // Tap's receivers refuse it (wbs-receivers `AROUND_RECEIVERS`), the receive-line pickers do not list it (WebRouter
    // `AROUND_RECEIVERS`). ──
    const cinemaTop = generatorTop + 560;
    add('cinema', 640, cinemaTop, 300, 150, [{ id: 'i', side: 'l', top: 40 }, { id: 'o', side: 'r', top: 125, label: 'wbs-cinema-out', sub: '13 CH  7.2.4' }], (block) =>
      this.boxSvg(block, ['M419 CINEMA PROCESSOR', 'MONITORING ▸ CINEMA'], '/api/cinema', '', ['L R C LFE1 LSS RSS LRS RRS', 'LTF RTF LTR RTR LFE2', 'METERED ON ITS OWN BARS']));
    placedWires.push({ from: ['cinema', 'i'], to: 'rail', arrow: true });
    // The receive lines take from the network or an MXL (Media eXchange Layer) flow (no rail wire: it would cross the M419).
    const receiveLinesTop = cinemaTop + 65;
    add('rxl', 1040, receiveLinesTop, 250, 120, [], (block) =>
      this.boxSvg(block, ['RX LINES', 'RX 1 … 16 · EACH ITS AMS-81'], '8 CH IN → L / R', '', ['IN: AES67 · MXL FLOWS', 'OUT: wbs-rx<n>-ams81']));
    // The 7.2.4 OUT level with the detour under the receive lines, below the monitors.
    const cinemaOutTop = Math.max(monitorTop + 150, receiveLinesTop + 120 + 26 - 40);
    add('cinout', 1920, cinemaOutTop, 300, 150, [{ id: 'i', side: 'l', top: 40 }], (block) =>
      this.boxSvg(block, ['7.2.4 OUT', 'WHOLE · 13 CHANNELS'], 'AES67 · 125 µs', 'ON DEMAND', ['ITS OWN AES67 TRANSMITTER', 'M605N DA → 8 SDPs', 'ANY READER OF THE MXL FLOW']));
    placedWires.push({ from: ['cinema', 'o'], to: ['cinout', 'i'], arrow: true, around: 'rxl', label: '7.2.4 · 13 CH · AROUND THE RX LINES (AN AMS-81 TAKES 8)' });
    // On the next sheets: the RTR flows go out as AES67 to the mixers; the outputs sheet has every output.
    const sheetNumberOf = (sheetKey: string) => SHEETS.findIndex((sheetEntry) => sheetEntry.key === sheetKey) + 1;
    add('next', 1920, 110 + rackHeight + 40 + 20, 300, 150, [], (block) => this.boxSvg(block, ['ON THE NEXT SHEETS'], '', '', [
      `OUTPUTS: EVERY OUTPUT  SHEET ${sheetNumberOf('outputs')}`, `MIXER ROUTING  SHEET ${sheetNumberOf('routing')}`, `FADERS  SHEET ${sheetNumberOf('faders')}`, `SUMMING  SHEET ${sheetNumberOf('summing')}`]));

    this.sheetHeight = Math.max(sourceBottom, cinemaTop + 150 + 80, cinemaOutTop + 150 + 120, monitorTop + 130 + 120) + 260;
    this.sheetWidth = 2560;
    this.blocks = placedBlocks;
    this.wires = placedWires;
  }
  /** The x of the AoIP NETWORK rail. The user can drag it. */
  private railLeft = 470;

  // ───────────────────────── drawing ─────────────────────────

  /** Gives the SVG of a box: its title lines, the IP and the protocols, the listed lines, and its pins with their labels outside. */
  private boxSvg(block: Block, title: string[], ip: string, protocol: string, lines: string[] = []): string {
    let markup = `<rect x="${block.left}" y="${block.top}" width="${block.width}" height="${block.height}" class="sc-box"/>`;
    title.forEach((titleLine, lineIndex) => { markup += svgText(block.left + block.width / 2, block.top + 22 + lineIndex * 17, escapeMarkup(titleLine), lineIndex ? 'sc-sub' : 'sc-title', 'middle'); });
    const textTop = block.top + 22 + title.length * 17;
    markup += svgText(block.left + 10, textTop + 2, escapeMarkup(ip), 'sc-ip');
    if (protocol) markup += svgText(block.left + block.width - 10, textTop + 2, escapeMarkup(protocol), 'sc-proto', 'end');
    lines.forEach((line, lineIndex) => { markup += svgText(block.left + 14, textTop + 22 + lineIndex * 18, escapeMarkup(line), 'sc-line'); });
    for (const pin of block.pins) {
      const pinLeft = pin.side === 'r' ? block.left + block.width : block.left, pinTop = block.top + pin.top;
      markup += `<line x1="${pinLeft}" y1="${pinTop}" x2="${pinLeft + (pin.side === 'r' ? 14 : -14)}" y2="${pinTop}" class="sc-ink"/>`;
      if (pin.label) markup += svgText(pin.side === 'r' ? pinLeft - 8 : pinLeft + 8, pinTop - 3, upperName(pin.label), 'sc-pin', pin.side === 'r' ? 'end' : 'start');
      if (pin.sub) markup += svgText(pin.side === 'r' ? pinLeft - 8 : pinLeft + 8, pinTop + 11, escapeMarkup(pin.sub), 'sc-pinsub', pin.side === 'r' ? 'end' : 'start');
    }
    return markup;
  }

  /**
   * Gives the POD-33 as Ward-Beck drew an oscillator (user, 2026-12-08, the `M452 OSC MODULE` drawing).
   *
   * Why: the drawings use the Ward-Beck symbols. The module is a box with its name underlined in it. Each output is a
   * line through its pad (a resistor, with its level under it) to a C terminal.
   */
  private podSvg(block: Block): string {
    const moduleLeft = block.left + 16, moduleWidth = 104, moduleTop = block.top + 34, moduleHeight = block.height - 48;
    let markup = svgText(block.left + 16, block.top + 16, 'OSCILLATOR', 'sc-head');
    markup += `<rect x="${moduleLeft}" y="${moduleTop}" width="${moduleWidth}" height="${moduleHeight}" class="sc-box"/>`;
    ['POD-33', 'OSC', 'MODULE'].forEach((word, wordIndex) => { markup += svgText(moduleLeft + moduleWidth / 2, moduleTop + moduleHeight / 2 - 14 + wordIndex * 16, word, 'sc-sub sc-bold sc-under', 'middle'); });
    const levels = (this.router?.pod33Outputs ?? []).map((output) => output.levelDb);
    block.pins.forEach((pin, pinIndex) => {
      const lineTop = block.top + pin.top, lineStart = moduleLeft + moduleWidth, terminalLeft = block.left + block.width - 4;
      const resistorLeft = lineStart + 44;
      markup += inkLine(lineStart, lineTop, resistorLeft, lineTop) + `<path d="M${resistorLeft} ${lineTop} l4 -5 l6 10 l6 -10 l6 10 l6 -10 l4 5" class="sc-ink"/>` + inkLine(resistorLeft + 32, lineTop, terminalLeft - 12, lineTop);
      if (typeof levels[pinIndex] === 'number') markup += svgText(resistorLeft + 16, lineTop + 15, `(${levels[pinIndex]} dB)`, 'sc-ref', 'middle');
      // The C terminal: an open triangle that points back at the module.
      markup += `<path d="M${terminalLeft} ${lineTop - 6} L${terminalLeft - 12} ${lineTop} L${terminalLeft} ${lineTop + 6} Z" class="sc-arrowhead"/>` + inkLine(terminalLeft, lineTop, block.left + block.width + 14, lineTop);
      markup += svgText(terminalLeft - 6, lineTop - 9, `C${pinIndex + 1}`, 'sc-ref', 'middle') + svgText(lineStart + 6, lineTop - 4, `REF ${pinIndex + 1}`, 'sc-ref');
    });
    return markup;
  }

  /** The XTM-4 INPUT (1-4) the meters read, as the panel saved it (wbs_xtm4_eeprom), else 1. */
  private meterInput(): number {
    try { const input = +(JSON.parse(localStorage.getItem('wbs_xtm4_eeprom') || '{}').selectedInput ?? 1); return input >= 1 && input <= 4 ? input : 1; } catch { return 1; }
  }

  /**
   * Gives one router rack: BUS A into the M498, then its eight one-output modules, each an 8 × 1 (contacts 1 … 8 = `CH 1 … 8`, the
   * routed one filled), its tag, the input it takes and where it goes.
   *
   * Why: the router is two racks of eight (router-parts-rtr; user, 2026-12-13: "the two routers").
   */
  private rackSvg(block: Block, columns: number[], rackNumber: number): string {
    const matrix = this.router?.matrix ?? [];
    let markup = this.boxSvg(block, [`ROUTER · BUCKET ${rackNumber}`, `M498 + 8 ONE-OUTPUT MODULES`], '', '');
    markup += svgText(block.left + 8, block.top + 48, 'BUS A', 'sc-ref');
    columns.forEach((column, columnIndex) => {
      const output = OUTPUTS[column]!, rowTop = block.top + 70 + columnIndex * 34, routedInput = INPUTS.findIndex((_, inputIndex) => matrix[inputIndex]?.[column]);
      markup += svgText(block.left + 10, rowTop + 4, upperName(output.tag), 'sc-pin');
      // the module's 8 × 1: eight contacts on a dotted bus, the routed one filled
      for (let contactIndex = 0; contactIndex < INPUTS.length; contactIndex++) markup += `<circle cx="${block.left + 70 + contactIndex * 9}" cy="${rowTop}" r="2.4" class="sc-contact${contactIndex === routedInput ? ' sc-on' : ''}"/>`;
      markup += svgText(block.left + 146, rowTop + 4, routedInput < 0 ? 'NONE' : `IN ${routedInput + 1} ${cut((this.router?.inAlias?.[routedInput] || INPUTS[routedInput]!.name).toUpperCase(), 14)}`, 'sc-pinsub');
      const to = /^MTR (\d)/.exec(output.tag)?.[1] ? `INPUT ${output.tag.slice(4)}` : `AES67 ${/AES67 (\.\d+)/.exec(output.sub ?? '')?.[1] ?? ''}`;
      markup += svgText(block.left + block.width - 8, rowTop + 4, to, 'sc-pinsub', 'end');
    });
    return markup;
  }

  /**
   * Gives the meters' INPUT SELECTOR, a 4 × 1 under the DR: INPUT 1 … 4 (= `MTR` 1 … 4) on contacts, the wiper on the
   * one the meters read.
   *
   * Why: the user asked for "the 4×1 selector that feeds the main XTM metering" (2026-12-13).
   */
  private selectorSvg(block: Block, on: number): string {
    let markup = `<rect x="${block.left}" y="${block.top}" width="${block.width}" height="${block.height}" class="sc-box sc-anc"/>`;
    const contactLeft = block.left + 40, outputLeft = block.left + block.width - 30, outputTop = block.top + block.pins.find((pin) => pin.id === 'o')!.top;
    for (const pin of block.pins) {
      const pinLeft = pin.side === 'r' ? block.left + block.width : block.left, pinTop = block.top + pin.top;
      markup += inkLine(pinLeft, pinTop, pinLeft + (pin.side === 'r' ? 14 : -14), pinTop);
      if (pin.side === 'l') markup += inkLine(block.left, pinTop, contactLeft - 3, pinTop) + `<circle cx="${contactLeft}" cy="${pinTop}" r="3" class="sc-contact${+pin.id.slice(1) + 1 === on ? ' sc-on' : ''}"/>` + svgText(block.left + 6, pinTop - 5, `IN ${+pin.id.slice(1) + 1}`, 'sc-ref');
    }
    const wiperTop = block.top + 30 + (on - 1) * 34;
    markup += `<circle cx="${outputLeft}" cy="${outputTop}" r="3" class="sc-dot"/>` + inkLine(outputLeft, outputTop, contactLeft + 4, wiperTop, 'sc-ink sc-wiper') + inkLine(outputLeft, outputTop, block.left + block.width, outputTop);
    markup += svgText(block.left + block.width / 2, block.top + block.height - 26, 'INPUT SELECTOR', 'sc-sub sc-bold sc-under', 'middle') + svgText(block.left + block.width / 2, block.top + block.height - 10, '4 × 1 · UNDER THE DR', 'sc-ref', 'middle');
    return markup;
  }

  /** Gives the router as the I/O lists see it: its inputs (by their given names), its outputs and their flows. */
  private routerIO(): RouterIO | null {
    const router = this.router;
    if (!router) return null;
    return {
      inputs: INPUTS.map((input, inputIndex) => ({ tag: input.tag, name: router.inAlias?.[inputIndex] || input.name })),
      outputs: OUTPUTS.map((output) => ({ tag: output.tag, name: output.name, flow: /MXL flow (\S+)/.exec(output.sub ?? '')?.[1] ?? '',
        to: /^MTR (\d)/.test(output.tag) ? `XTM-4 INPUT ${output.tag.slice(4)}` : /^HW/.test(output.tag) ? 'SOUND CARD' : 'AES67' })),
      matrix: router.matrix,
    };
  }

  /** Draws the OUTPUTS sheet: the AoIP network on the left, each router output from it, in three columns. */
  private outputsSheet(): Drawn {
    const matrix = this.router?.matrix ?? [];
    const railLeft = 130, columnLeft = [300, 1040, 1780], rowHeight = 112, perColumn = Math.ceil(OUTPUTS.length / 3), outputsTop = 150;
    let body = svgText(60, 74, 'OUTPUTS · SELECTORS · LEVELS · VU METERS', 'sc-head');
    body += `<line x1="${railLeft}" y1="${outputsTop - 30}" x2="${railLeft}" y2="${outputsTop + perColumn * rowHeight}" class="sc-ink sc-railline"/>` + svgText(railLeft, outputsTop - 40, 'AoIP NETWORK', 'sc-sub', 'middle');
    for (const left of columnLeft.slice(1)) {
      const busLeft = left - 70, last = outputsTop + (perColumn - 1) * rowHeight + 40;
      body += `<path d="M${railLeft} ${outputsTop - 30} H${busLeft} V${last}" class="sc-ink sc-railline"/><circle cx="${railLeft}" cy="${outputsTop - 30}" r="3" class="sc-dot"/>`;
    }
    OUTPUTS.forEach((output, outputIndex) => {
      const column = Math.floor(outputIndex / perColumn), row = outputIndex % perColumn;
      const block: Block = { id: `out:${outputIndex}`, left: columnLeft[column]!, top: outputsTop + row * rowHeight, width: 400, height: 80, pins: [], draw: () => '' };
      const on = INPUTS.map((_, inputIndex) => !!matrix[inputIndex]?.[outputIndex]);
      const pot = outputIndex === 4 || outputIndex === 5; // The sound card outputs have a knob (MON LEVEL).
      const lineTop = block.top + 40;
      // From the bus of its column (each bus is a branch of the network along the top), never across another column.
      const busLeft = column === 0 ? railLeft : block.left - 70;
      body += `<path d="M${busLeft} ${lineTop} H${block.left - 14}" class="sc-ink"/><circle cx="${busLeft}" cy="${lineTop}" r="3" class="sc-dot"/>`;
      body += this.stripSvg(block, output, on, pot ? (this.router?.speakerLevel ?? 0.7) : null, outputIndex);
    });
    return { width: 2560, height: Math.max(1400, outputsTop + perColumn * rowHeight + 360), body, notes: [
      `EACH OUTPUT AN M498 ${INPUTS.length} × 1 SELECTOR: CONTACTS 1 … ${INPUTS.length} = ROUTER INPUTS CH 1 … ${INPUTS.length} (BUS A).`,
      'MTR 1-4 FEED THE XTM-4 INPUTS, HW 1-2 THE SOUND CARD, X67-1 … 6 AND RTR 1-12 GO OUT AS AES67.',
      'DRAWN LIVE FROM THE TAP AND THIS PAGE\'S ROUTER.',
    ] };
  }

  /**
   * Gives one router output: the SELECTOR (an M498 8 × 1; contacts 1 … 8 = `ROUTER INPUTS CH 1 … 8`, the wiper on each
   * routed contact), its LEVEL pot when it has a knob, its VU meter, and the arrow to its destination.
   *
   * Why: the user asked for the VU meters, selectors and knobs on the schematic (user, 2026-12-08).
   */
  private stripSvg(block: Block, output: { tag: string; name: string; sub?: string }, on: boolean[], level: number | null, outputIndex: number): string {
    const left = block.left, lineTop = block.top + 40;
    let markup = `<line x1="${left - 14}" y1="${lineTop}" x2="${left}" y2="${lineTop}" class="sc-ink"/>`;
    // The selector as Ward-Beck drew the M498 8 × 1 (user, 2026-12-08, the 8 x 1 LINE SELECTORS drawing): a dashed
    // box, each input into its left edge on a contact (filled when routed), the output from its right edge.
    const selectorLeft = left + 46, inputCount = INPUTS.length, boxHeight = 64, boxTop = lineTop - boxHeight / 2, boxWidth = 52;
    const common: [number, number] = [selectorLeft + boxWidth, lineTop];
    markup += `<rect x="${selectorLeft}" y="${boxTop}" width="${boxWidth}" height="${boxHeight}" class="sc-box sc-anc"/>`;
    markup += inkLine(selectorLeft - 18, boxTop + 4, selectorLeft - 18, boxTop + boxHeight - 4, 'sc-ink sc-bus');
    for (let contact = 0; contact < inputCount; contact++) {
      const contactTop = boxTop + 4 + ((boxHeight - 8) * contact) / (inputCount - 1);
      markup += inkLine(selectorLeft - 18, contactTop, selectorLeft - 6, contactTop) + `<circle cx="${selectorLeft - 4}" cy="${contactTop.toFixed(1)}" r="2" class="sc-contact${on[contact] ? ' sc-on' : ''}"/>` + inkLine(selectorLeft - 2, contactTop, selectorLeft, contactTop);
      if (contact === 0 || contact === inputCount - 1 || on[contact]) markup += svgText(selectorLeft - 22, contactTop + 3, String(contact + 1), 'sc-micro', 'end');
    }
    markup += svgText(selectorLeft + boxWidth / 2, lineTop - 12, 'M498', 'sc-micro sc-bold sc-under', 'middle') + svgText(selectorLeft + boxWidth / 2, lineTop - 2, `${inputCount} × 1`, 'sc-micro sc-under', 'middle') + svgText(selectorLeft + boxWidth / 2, lineTop + 8, 'SELECTOR', 'sc-micro sc-under', 'middle');
    const selected = on.map((routed, contact) => (routed ? contact + 1 : 0)).filter(Boolean);
    markup += svgText(selectorLeft + boxWidth / 2, lineTop + 22, selected.length ? `IN ${selected.join(' ')}` : 'NONE', 'sc-micro sc-bold', 'middle');
    markup += `<line x1="${left}" y1="${lineTop}" x2="${selectorLeft - 18}" y2="${lineTop}" class="sc-ink sc-bus"/>` + svgText(left + 8, lineTop - 6, 'A', 'sc-ref', 'middle');
    markup += svgText(selectorLeft + boxWidth / 2, boxTop + boxHeight + 12, `SW${outputIndex + 1}`, 'sc-ref', 'middle');
    let lineEnd = common[0] + 4;
    // The knob: a pot, with its wiper arrow at its setting.
    if (level !== null) {
      const potLeft = lineEnd + 30;
      markup += `<line x1="${common[0]}" y1="${lineTop}" x2="${potLeft}" y2="${lineTop}" class="sc-ink"/>`;
      markup += `<path d="M${potLeft} ${lineTop} l4 -6 l6 12 l6 -12 l6 12 l6 -12 l6 12 l4 -6" class="sc-ink"/>`;
      // It is the M475 monitor module (user, 2026-12-08, the MONITORING drawing): a box around its level.
      markup += `<rect x="${potLeft - 10}" y="${lineTop - 30}" width="58" height="46" class="sc-box"/>` + svgText(potLeft + 19, lineTop - 34, 'M475 MONITOR', 'sc-micro sc-bold sc-under', 'middle');
      const wiperLeft = potLeft + 2 + level * 34;
      markup += `<line x1="${wiperLeft}" y1="${lineTop - 22}" x2="${wiperLeft}" y2="${lineTop - 8}" class="sc-ink" marker-end="url(#sc-arrow)"/>` + svgText(potLeft + 19, lineTop + 28, `LEVEL ${Math.round(level * 100)}%`, 'sc-ref', 'middle');
      lineEnd = potLeft + 38;
    }
    // The VU meter, bridged across the line.
    const meterLeft = lineEnd + 44;
    markup += `<line x1="${level !== null ? lineEnd : common[0]}" y1="${lineTop}" x2="${block.left + block.width - 40}" y2="${lineTop}" class="sc-ink"/>`;
    markup += `<circle cx="${meterLeft}" cy="${lineTop}" r="2.4" class="sc-dot"/><line x1="${meterLeft}" y1="${lineTop}" x2="${meterLeft}" y2="${lineTop + 16}" class="sc-ink"/>`;
    markup += vuFace(meterLeft, lineTop + 32);
    // The destination.
    markup += `<line x1="${block.left + block.width - 40}" y1="${lineTop}" x2="${block.left + block.width}" y2="${lineTop}" class="sc-ink" marker-end="url(#sc-arrow)"/>`;
    markup += svgText(block.left + block.width - 40, lineTop - 10, upperName(output.tag), 'sc-pin', 'end');
    markup += svgText(block.left + block.width - 40, lineTop + 16, upperName(cut(output.name, 22)), 'sc-pinsub', 'end');
    const destination = /^MTR (\d)/.exec(output.tag)?.[1];
    markup += svgText(block.left + block.width + 6, lineTop + 4, destination ? `XTM-4 INPUT ${destination}` : /^HW/.test(output.tag) ? 'SOUND CARD' : 'AES67', 'sc-dest');
    return markup;
  }

  /**
   * Gives the Ward-Beck title block, in the bottom-right corner of the sheet as on the 1985 sheets.
   *
   * Why: the drawings copy the Ward-Beck sheets. The block holds the WBS (Ward-Beck Systems) logo and name, ENGINEERED BY with the signature
   * of Tony Kuzub (signature.ts) beside the title, the drawing number, the date and the issue.
   */
  private titleBlock(): string {
    const width = 600, height = 196, left = this.sheetWidth - 24 - width, top = this.sheetHeight - 24 - height;
    const firstRule = top + 50, secondRule = top + 146, signatureRight = left + 170, titleCentre = (signatureRight + left + width) / 2;
    // The user writes the fields of the signal flow sheet. The other sheets show the name of their rack and their number.
    const sheetNumber = this.sheetIndex + 1, first = this.sheetIndex === FLOW_SHEET_INDEX, drawingNumberText = drawingNumber(sheetNumber);
    const field = (fieldKey: string, fallback: string) => escapeMarkup(first ? (this.title[fieldKey] ?? fallback) : fallback);
    const borderLine = (startLeft: number, startTop: number, endLeft: number, endTop: number) => `<line x1="${startLeft}" y1="${startTop}" x2="${endLeft}" y2="${endTop}" class="sc-ink sc-border"/>`;
    return `<g class="sc-tb">`
      + `<rect x="${left}" y="${top}" width="${width}" height="${height}" class="sc-ink sc-border"/>`
      + borderLine(left, firstRule, left + width, firstRule) + borderLine(left, secondRule, left + width, secondRule) + borderLine(signatureRight, firstRule, signatureRight, secondRule) + borderLine(left + 290, secondRule, left + 290, top + height) + borderLine(left + width - 110, secondRule, left + width - 110, top + height)
      + `<path d="${WBS_LOGO_PATH}" transform="translate(${left + 14} ${top + 10}) scale(1.4)" class="sc-dot" fill-rule="evenodd"/>`
      + svgText(left + 124, top + 33, 'WARD-BECK SYSTEMS', 'sc-tb-name')
      + svgText(left + width - 16, top + 33, `SHEET ${sheetNumber} / ${SHEETS.length}`, 'sc-tb-sheet', 'end')
      + svgText(left + 85, firstRule + 15, 'ENGINEERED BY', 'sc-ref', 'middle') + signature(left + 85, firstRule + 58, 80)
      + svgText(titleCentre, firstRule + 28, field('model', 'XTM'), 'sc-tb-t sc-edit" data-tb="model', 'middle')
      + svgText(titleCentre, firstRule + 54, field('title', first ? 'SIGNAL FLOW' : SHEETS[this.sheetIndex].name), 'sc-tb-t sc-edit" data-tb="title', 'middle')
      + svgText(titleCentre, firstRule + 80, field('kind', first ? 'SCHEMATIC' : SHEETS[this.sheetIndex].kind ?? (SHEETS[this.sheetIndex].key === 'routing' ? 'MIXER ROUTING' : SHEETS[this.sheetIndex].key === 'outputs' ? 'SELECTORS · LEVELS' : 'MIXER · EXTERNAL CONTROL')), 'sc-tb-t sc-edit" data-tb="kind', 'middle')
      + svgText(left + 16, secondRule + 33, field('dwg', drawingNumberText), 'sc-tb-no sc-edit" data-tb="dwg', 'start')
      + svgText((left + 290 + left + width - 110) / 2, secondRule + 30, `DATE ${yearMark()}`, 'sc-ref', 'middle')
      + svgText(left + width - 55, secondRule + 33, `ISS.${field('iss', '1')}`, 'sc-tb-no sc-edit" data-tb="iss', 'middle')
      + `</g>`;
  }

  /** Gives the sheet strip along the foot: each sheet, the sheet on the paper inked in. A click turns to a sheet. A pinned desk has none. */
  private sheetStrip(): string {
    if (this.pin) return '';
    const stripLeft = 60, top = this.sheetHeight - 92, gap = 4;
    const width = Math.min(130, (this.sheetWidth - 720 - stripLeft) / SHEETS.length - gap);
    let markup = svgText(stripLeft, top - 10, 'SHEETS', 'sc-ref');
    SHEETS.forEach((sheetEntry, sheetIndex) => {
      const left = stripLeft + sheetIndex * (width + gap), on = sheetIndex === this.sheetIndex;
      markup += `<g class="sc-tab${on ? ' sc-tab-on' : ''}" data-sheet="${sheetIndex}"><rect x="${left}" y="${top}" width="${width.toFixed(1)}" height="34" class="sc-box sc-tabbox"/>`
        + svgText(left + width / 2, top + 14, String(sheetIndex + 1), 'sc-ref sc-tabt', 'middle') + svgText(left + width / 2, top + 27, escapeMarkup(cut(sheetEntry.name, Math.max(4, Math.floor(width / 7)))), 'sc-tiny sc-tabt', 'middle') + `</g>`;
    });
    return markup;
  }

  /** Gives the NOTES of the sheet. */
  private notes(): string {
    const left = this.sheetWidth - 640, top = this.sheetHeight - 330;
    if (this.sheetIndex !== FLOW_SHEET_INDEX) {
      // The notes of the sheet, wrapped to the width of the title block.
      const lines = (this.drawn?.notes ?? []).flatMap((note, noteIndex) => {
        const words = `${noteIndex + 1}.  ${note}`.split(' '), out: string[] = [];
        let line = '';
        for (const word of words) { if ((line + word).length > 74 && line.trim()) { out.push(line.trimEnd()); line = '    '; } line += `${word} `; }
        return [...out, line.trimEnd()];
      });
      const notesTop = this.sheetHeight - 250 - lines.length * 19;
      return svgText(left, notesTop, '<tspan text-decoration="underline">NOTES</tspan>:', 'sc-note') + lines.map((line, lineIndex) => svgText(left + (line.startsWith(' ') ? 26 : 0), notesTop + 22 + lineIndex * 19, escapeMarkup(line.trim()), 'sc-note sc-note-s')).join('');
    }
    return svgText(left, top, '<tspan text-decoration="underline">NOTES</tspan>:', 'sc-note')
      + svgText(left, top + 22, '1.  ALL STREAMS L24 / 48 kHz UNLESS OTHERWISE SPECIFIED.', 'sc-note')
      + svgText(left, top + 42, '2.  MULTICAST GROUP : PORT AS ANNOUNCED (SAP / RAVENNA / NMOS).', 'sc-note')
      + svgText(left, top + 62, `3.  EACH OUTPUT AN M498 ${INPUTS.length} × 1 SELECTOR: CONTACTS 1 … ${INPUTS.length} =`, 'sc-note')
      + svgText(left + 26, top + 82, `ROUTER INPUTS CH 1 … ${INPUTS.length} (BUS A).`, 'sc-note')
      + svgText(left, top + 102, '4.  DRAWN LIVE FROM THE TAP; BLOCKS MAY BE MOVED BY HAND.', 'sc-note');
  }

  /** Gives the end point and side of a pin, or null. */
  private pinAt(id: string, pin: string): [number, number, Side] | null {
    const block = this.blocks.find((candidate) => candidate.id === id); const pinEntry = block?.pins.find((candidate) => candidate.id === pin);
    if (!block || !pinEntry) return null;
    return [block.left + (pinEntry.side === 'r' ? block.width + 14 : -14), block.top + pinEntry.top, pinEntry.side];
  }

  /** Gives the SVG of a wire. */
  private wireSvg(wire: Wire): string {
    const start = this.pinAt(wire.from[0], wire.from[1]);
    if (!start) return '';
    const [startLeft, startTop] = start;
    if (wire.to === 'rail') {
      // Go straight across to the rail, with a dot at the joint.
      return `<path d="M${startLeft} ${startTop} H${this.railLeft}" class="sc-ink"${wire.arrow ? ' marker-start="url(#sc-arrow)"' : ''}/><circle cx="${this.railLeft}" cy="${startTop}" r="3" class="sc-dot"/>`;
    }
    const end = this.pinAt(wire.to[0], wire.to[1]);
    if (!end) return '';
    const [endLeft, endTop] = end;
    const aroundBlock = wire.around ? this.blocks.find((candidate) => candidate.id === wire.around) : undefined;
    if (aroundBlock) {
      // Round the block: along to its left, down under it, across, then up / down into the target.
      const gap = 26, detourLeft = aroundBlock.left - gap - 14, detourRight = aroundBlock.left + aroundBlock.width + gap, detourTop = aroundBlock.top + aroundBlock.height + gap;
      return `<path d="M${startLeft} ${startTop} H${detourLeft} V${detourTop} H${detourRight} V${endTop} H${endLeft}" class="sc-ink sc-live"${wire.arrow ? ' marker-end="url(#sc-arrow)"' : ''}/>`
        + (wire.label ? svgText(aroundBlock.left + aroundBlock.width / 2, detourTop + 16, escapeMarkup(wire.label), 'sc-ref', 'middle') : '');
    }
    const jogLeft = wire.jog !== undefined ? endLeft - wire.jog : Math.round((startLeft + endLeft) / 2);
    return `<path d="M${startLeft} ${startTop} H${jogLeft} V${endTop} H${endLeft}" class="sc-ink"${wire.arrow ? ' marker-end="url(#sc-arrow)"' : ''}/>`;
  }

  /** Draws the sheet on the paper, in its place on the desk. */
  private render(): void {
    if (this.emptied) return; // restore() draws it when the view shows.
    const [left, top] = slot(this.sheetIndex);
    this.sheet.setAttribute('transform', `translate(${left} ${top})`);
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
    if (this.sheetIndex !== FLOW_SHEET_INDEX) {
      return this.paper(pen, clean) + ink
        + `<rect x="24" y="24" width="${this.sheetWidth - 48}" height="${this.sheetHeight - 48}" class="sc-ink sc-border"/>`
        + (this.drawn?.body ?? '') + this.notes() + this.titleBlock() + this.sheetStrip() + `</g>`;
    }
    const railTops = this.wires.filter((wire) => wire.to === 'rail').map((wire) => this.pinAt(wire.from[0], wire.from[1])?.[1] ?? 0);
    const railStart = Math.min(100, ...railTops) - 20, railEnd = Math.max(400, ...railTops) + 40;
    return this.paper(pen, clean) + ink
      + `<rect x="24" y="24" width="${this.sheetWidth - 48}" height="${this.sheetHeight - 48}" class="sc-ink sc-border"/>`
      + svgText(60, 74, 'SOURCES', 'sc-head') + svgText(560, 74, 'NETWORK · TAP', 'sc-head') + svgText(1040, 74, 'ROUTER', 'sc-head') + svgText(1440, 74, 'ROUTER BUCKETS', 'sc-head') + svgText(1920, 74, 'METERS · MONITORS', 'sc-head')
      + `<g class="sc-rail" data-block="rail"><line x1="${this.railLeft}" y1="${railStart}" x2="${this.railLeft}" y2="${railEnd}" class="sc-ink sc-railline"/>`
      + svgText(this.railLeft, railStart - 10, 'AoIP NETWORK', 'sc-sub', 'middle') + `</g>`
      + this.wires.map((wire) => this.wireSvg(wire)).join('')
      + this.blocks.map((block) => `<g class="sc-block" data-block="${escapeMarkup(block.id)}">${block.draw(block)}</g>`).join('')
      + this.notes() + this.titleBlock() + this.sheetStrip()
      + `</g>`;
  }

  /** Gives the copy paper: the stock, its grain (`pen` only) and its age. */
  private paper(pen = true, clean = false): string {
    if (clean) return `<rect width="${this.sheetWidth}" height="${this.sheetHeight}" fill="#fff"/>`;
    return `<rect class="sc-paper" width="${this.sheetWidth}" height="${this.sheetHeight}"/>`
      + (pen ? `<rect width="${this.sheetWidth}" height="${this.sheetHeight}" filter="url(#sc-paper)"/>` : '') + `<rect width="${this.sheetWidth}" height="${this.sheetHeight}" fill="url(#sc-age)"/>`;
  }

  /**
   * Downloads each sheet, fresh from the TAP, as one PDF. Each sheet is clean (white, black ink, no pen or paper) and
   * in vectors.
   *
   * Why: the user asked for it (user, 2026-12-08: "Download schematic as PDF … downloads the schematics as a set").
   */
  private async downloadPdf(step: (sheetNumber: number, of: number) => void): Promise<void> {
    const css = [...document.styleSheets].flatMap((styleSheet) => { try { return [...styleSheet.cssRules]; } catch { return []; } })
      .map((rule) => rule.cssText).filter((ruleText) => /\.sc-/.test(ruleText) && !/#schematicStage|#signalmapStage|\.sc-(desk|svg|input|pdf|unit)\b/.test(ruleText)).join('\n')
      + '\n.sc-clean { --ink: #000; } .sc-clean .sc-contact:not(.sc-on), .sc-clean .sc-paper, .sc-clean .sc-node { fill: #fff; }';
    const definitions = this.svg.querySelector('defs')!.outerHTML;
    if (!this.pin) await this.fetchFlow();
    const sheets: { svg: string; width: number; height: number }[] = [];
    // Pinned: its one sheet. Else the full set.
    const set = this.pin ? [this.sheetIndex] : SHEETS.map((_, sheetIndex) => sheetIndex);
    for (const [pageIndex, sheetIndex] of set.entries()) {
      step(pageIndex + 1, set.length);
      const drawn = sheetIndex === FLOW_SHEET_INDEX ? null : await this.fetchSheet(sheetIndex);
      const { width, height, svg } = this.as(sheetIndex, drawn, () => ({ width: this.sheetWidth, height: this.sheetHeight, svg: this.inner(false, true) }));
      sheets.push({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><style><![CDATA[${css}]]></style>${definitions}${svg}</svg>`, width: width, height: height });
    }
    const date = new Date(), name = this.pin ? `${drawingNumber(this.sheetIndex + 1, date)} XTM ${SHEETS[this.sheetIndex].name}.pdf` : `${drawingNumber(1, date).replace(/-001$/, '')} XTM SCHEMATIC SET.pdf`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await vectorPdfOf(sheets, `XTM schematic set ${drawingNumber(1, date)}`, step));
    link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  // ───────────────────────── the editor ─────────────────────────

  /** Fits the sheet on the paper to the screen. */
  private fit(): void {
    const box = this.svg.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // The window's shape, not a fixed 2600 × 1500: the sheet as big as the window allows, the whole page showing
    // (user, 2026-12-13: "the documentation page opens full screen, so the whole page shows")
    const viewHeight = VIEW_WIDTH * box.height / box.width;
    this.svg.setAttribute('viewBox', `0 0 ${VIEW_WIDTH} ${viewHeight.toFixed(1)}`);
    const [sheetLeft, sheetTop] = slot(this.sheetIndex), zoom = Math.min(VIEW_WIDTH / this.sheetWidth, viewHeight / this.sheetHeight) * 0.95; // (a margin: CLOSE and the PDF key above the sheet's border)
    this.view = { left: (VIEW_WIDTH - this.sheetWidth * zoom) / 2 - sheetLeft * zoom, top: (viewHeight - this.sheetHeight * zoom) / 2 - sheetTop * zoom, zoom: zoom };
    this.apply();
  }
  /** Applies the view transform. Why: each zoom and pan calls it. */
  private apply(): void {
    this.host.querySelector<SVGGElement>('.sc-view')!.setAttribute('transform', `translate(${this.view.left} ${this.view.top}) scale(${this.view.zoom})`);
    // The desk shows (and polls) the other sheets only when zoomed out. A zoom or a pan changes which are on the screen.
    if (this.pin) return;
    const had = !!this.others.firstChild;
    this.drawOthers();
    if (!had && this.view.zoom < OVERVIEW) void this.pollOthers();
  }
  /** Gives the pointer position on the sheet on the paper (in its own units). */
  private pointerOnSheet(pointerEvent: PointerEvent | WheelEvent): [number, number] {
    const [left, top] = this.pointerOnDesk(pointerEvent), [sheetLeft, sheetTop] = slot(this.sheetIndex);
    return [left - sheetLeft, top - sheetTop];
  }
  /** Gives the index of the sheet under the desk point (x, y), or -1. */
  private sheetAt(left: number, top: number): number {
    return SHEETS.findIndex((_, sheetIndex) => {
      const [sheetLeft, sheetTop] = slot(sheetIndex), size = sheetIndex === this.sheetIndex ? { width: this.sheetWidth, height: this.sheetHeight } : this.cache.get(sheetIndex) ?? { width: 2560, height: 1400 };
      return left >= sheetLeft && left <= sheetLeft + size.width && top >= sheetTop && top <= sheetTop + size.height;
    });
  }
  /** Gives the pointer position in desk units. */
  private pointerOnDesk(pointerEvent: PointerEvent | WheelEvent): [number, number] {
    const matrix = this.svg.getScreenCTM();
    if (!matrix) return [0, 0];
    const point = new DOMPoint(pointerEvent.clientX, pointerEvent.clientY).matrixTransform(matrix.inverse());
    return [(point.x - this.view.left) / this.view.zoom, (point.y - this.view.top) / this.view.zoom];
  }

  /** Connects the editor: drag, pan, pinch, wheel zoom, double-click fit, sheet clicks and title block fields. */
  private wire(): void {
    let drag: { id: string; offsetLeft: number; offsetTop: number } | null = null;
    let pan: { left: number; top: number; viewLeft: number; viewTop: number } | null = null;
    let moved = 0;
    // Fingers (touch audit, 2026-12-12): two fingers pinch to zoom about their middle and slide with it. The click
    // test uses the distance from the press, because the movementX of a finger is not reliable.
    const fingers = new Map<number, [number, number]>();
    let pinch: { distance: number; sheetLeft: number; sheetTop: number; zoom: number } | null = null;
    let from: [number, number] = [0, 0];
    const toSvg = (clientLeft: number, clientTop: number): [number, number] => {
      const matrix = this.svg.getScreenCTM();
      if (!matrix) return [clientLeft, clientTop];
      const point = new DOMPoint(clientLeft, clientTop).matrixTransform(matrix.inverse());
      return [point.x, point.y];
    };
    const two = () => {
      const [first, second] = [...fingers.values()];
      return { distance: Math.hypot(second[0] - first[0], second[1] - first[1]) || 1, middle: toSvg((first[0] + second[0]) / 2, (first[1] + second[1]) / 2) };
    };
    this.svg.addEventListener('pointerdown', (pointerEvent) => {
      if (pointerEvent.pointerType === 'touch') {
        fingers.set(pointerEvent.pointerId, [pointerEvent.clientX, pointerEvent.clientY]);
        if (fingers.size >= 2) {
          drag = null; pan = null; moved = 99;
          const { distance: distance, middle: middle } = two();
          // The sheet point under the middle of the fingers stays under it.
          pinch = { distance: distance, sheetLeft: (middle[0] - this.view.left) / this.view.zoom, sheetTop: (middle[1] - this.view.top) / this.view.zoom, zoom: this.view.zoom };
          this.svg.setPointerCapture(pointerEvent.pointerId);
          return;
        }
      }
      from = [pointerEvent.clientX, pointerEvent.clientY];
      moved = 0;
      const target = pointerEvent.target as Element;
      if (target.closest('.sc-edit, [data-sheet]')) return;
      const blockGroup = target.closest<SVGGElement>('.sc-sheet [data-block]');
      const [left, top] = this.pointerOnSheet(pointerEvent);
      if (blockGroup) {
        const id = blockGroup.dataset.block!;
        if (id === 'rail') drag = { id, offsetLeft: left - this.railLeft, offsetTop: 0 };
        else { const block = this.blocks.find((candidate) => candidate.id === id); if (block) drag = { id, offsetLeft: left - block.left, offsetTop: top - block.top }; }
      } else {
        const matrix = this.svg.getScreenCTM();
        pan = { left: pointerEvent.clientX, top: pointerEvent.clientY, viewLeft: this.view.left, viewTop: this.view.top };
        if (matrix) pan = { ...pan, left: pointerEvent.clientX / matrix.a, top: pointerEvent.clientY / matrix.d };
      }
      this.svg.setPointerCapture(pointerEvent.pointerId);
    });
    this.svg.addEventListener('pointermove', (pointerEvent) => {
      if (fingers.has(pointerEvent.pointerId)) fingers.set(pointerEvent.pointerId, [pointerEvent.clientX, pointerEvent.clientY]);
      if (pinch) {
        if (fingers.size < 2) return;
        const { distance: distance, middle: middle } = two();
        const zoom = Math.max(0.1, Math.min(6, pinch.zoom * (distance / pinch.distance)));
        this.view.zoom = zoom; this.view.left = middle[0] - zoom * pinch.sheetLeft; this.view.top = middle[1] - zoom * pinch.sheetTop;
        this.apply();
        return;
      }
      moved = Math.max(moved, Math.hypot(pointerEvent.clientX - from[0], pointerEvent.clientY - from[1]));
      if (drag) {
        const [left, top] = this.pointerOnSheet(pointerEvent);
        if (drag.id === 'rail') { this.railLeft = Math.round(left - drag.offsetLeft); this.positions.rail = [this.railLeft, 0]; }
        else {
          const block = this.blocks.find((candidate) => candidate.id === drag!.id);
          if (block) { block.left = Math.round((left - drag.offsetLeft) / 5) * 5; block.top = Math.round((top - drag.offsetTop) / 5) * 5; this.positions[block.id] = [block.left, block.top]; }
        }
        this.render();
      } else if (pan) {
        const matrix = this.svg.getScreenCTM();
        const screenLeft = matrix ? pointerEvent.clientX / matrix.a : pointerEvent.clientX, screenTop = matrix ? pointerEvent.clientY / matrix.d : pointerEvent.clientY;
        this.view.left = pan.viewLeft + (screenLeft - pan.left); this.view.top = pan.viewTop + (screenTop - pan.top);
        this.apply();
      }
    });
    const end = (pointerEvent: PointerEvent) => {
      fingers.delete(pointerEvent.pointerId);
      if (pinch) { if (fingers.size < 2) pinch = null; return; } // The finger that stays does nothing until it lifts.
      if (drag) { try { localStorage.setItem(POSITIONS_KEY, JSON.stringify(this.positions)); } catch { /* A private window has no localStorage. */ } }
      drag = null; pan = null;
    };
    this.svg.addEventListener('pointerup', end);
    this.svg.addEventListener('pointercancel', end);
    this.svg.addEventListener('wheel', (wheelEvent) => {
      wheelEvent.preventDefault();
      const [left, top] = this.pointerOnDesk(wheelEvent);
      const zoom = Math.max(0.1, Math.min(6, this.view.zoom * (wheelEvent.deltaY < 0 ? 1.12 : 1 / 1.12)));
      this.view.left += (this.view.zoom - zoom) * left; this.view.top += (this.view.zoom - zoom) * top; this.view.zoom = zoom;
      // A zoom into another sheet on the desk turns to it, in its place.
      if (wheelEvent.deltaY < 0) { const sheetUnder = this.sheetAt(left, top); if (sheetUnder >= 0 && sheetUnder !== this.sheetIndex) this.turn(sheetUnder); }
      this.apply();
    }, { passive: false });
    this.svg.addEventListener('dblclick', (mouseEvent) => {
      if ((mouseEvent.target as Element).closest('[data-block], .sc-edit, [data-sheet], [data-goto]')) return;
      this.fit();
    });
    // The title block: click a field to write it.
    this.svg.addEventListener('click', (clickEvent) => {
      if (moved > 6) return;
      const tab = (clickEvent.target as Element).closest<SVGGElement>('[data-sheet]');
      if (tab) { this.turn(+tab.dataset.sheet!, true); return; }
      // A sheet on the desk: go onto it.
      const other = (clickEvent.target as Element).closest<SVGGElement>('[data-goto]');
      if (other) { this.turn(+other.dataset.goto!, true); return; }
      const field = (clickEvent.target as Element).closest<SVGTextElement>('.sc-edit');
      if (!field || this.sheetIndex !== FLOW_SHEET_INDEX) return;
      const fieldKey = field.dataset.tb!;
      const box = field.getBoundingClientRect(), hostBox = this.host.getBoundingClientRect();
      const input = document.createElement('input');
      input.className = 'sc-input';
      input.value = this.title[fieldKey] ?? (field.textContent ?? '').replace(/^B |^ISS\./, '');
      Object.assign(input.style, { left: `${box.left - hostBox.left - 8}px`, top: `${box.top - hostBox.top - 4}px`, width: `${Math.max(120, box.width + 40)}px`, height: `${box.height + 8}px` });
      this.host.appendChild(input);
      input.focus(); input.select();
      const done = (keep: boolean) => {
        if (keep) { this.title[fieldKey] = input.value.toUpperCase(); try { localStorage.setItem(TITLE_BLOCK_KEY, JSON.stringify(this.title)); } catch { /* A private window has no localStorage. */ } }
        input.remove(); this.render();
      };
      input.addEventListener('keydown', (keyEvent) => { if (keyEvent.key === 'Enter') done(true); if (keyEvent.key === 'Escape') done(false); });
      input.addEventListener('blur', () => { if (input.isConnected) done(true); });
    });
  }
}
