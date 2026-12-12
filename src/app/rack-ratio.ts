/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import { layoutFootTitles } from '../modules/foot-title';
/**
 * The Rack's module ratio (user, 2026-12-03): every module is a 3U panel, 1.6 wide by 3 × 1.75 = 5.25
 * tall, drawn at one size (REF_W × REF_H) and zoomed, so its face keeps its proportions everywhere.
 * The Rack never stretches a module longer: when there is room for another row of modules, another
 * row is made, and the modules cascade into it. If one piece is wider than a row (the router's
 * crosspoint table, one module per output), it scrolls sideways at full height.
 *
 * Each stage of The Rack gets --rack-z (the zoom) and --rack-rows; .rack-cascade when it has rows > 1.
 * Ten modules make a rack; more spill to another tab (PER_RACK, below).
 */

const RATIO = 1.6 / 5.25;
export const REF_W = 175;
export const REF_H = REF_W / RATIO; // 574.2 px: one module's drawn height at zoom 1
const MOD = '.wbs-mod, .dv-m498';
/** What an insert rack's slot adds under a module's height, px at zoom 1: nothing now, its RECEIVER hides in the
 *  module's own bottom screw (css/components/insert-rack.css .ir-rx-screw). */
const HAT = 0;
const BAYS = '.wr-grid-card, .wbs-bay, .rc-top-monitoring-deck';

/** How many modules wide a piece is: --rack-units (CSS) or data-rack-units, else one. */
function units(el: Element, cs: CSSStyleDeclaration): number {
  return Math.max(1, Math.round(+(el.getAttribute('data-rack-units') || cs.getPropertyValue('--rack-units') || 1)));
}

/** A piece a bay flows: a module, or a group that stays together, and how many modules wide it is. */
interface Piece { el: Element; u: number; /** a break the piece's display: contents wrapper asks for */ brk?: string; }

/** The pieces a bay flows: modules, or groups that stay together (counted in modules). */
function atoms(bay: Element): Piece[] {
  const out: Piece[] = [];
  // a display: contents wrapper with data-rack-break (the Monitoring rack's IFBs: "then IFB as a whole page") hands it
  // to its first piece
  let carry = '';
  const push = (p: Piece) => { if (carry) { p.brk = carry; carry = ''; } out.push(p); };
  const walk = (el: Element) => {
    for (const c of Array.from(el.children)) {
      if (c.classList.contains('rack-blank') || c.hasAttribute('data-rack-spare')) continue; // a spare: only in blanks' room
      const cs = getComputedStyle(c);
      if (cs.display === 'none') continue;
      if (cs.display === 'contents') { carry = c.getAttribute('data-rack-break') || carry; walk(c); continue; }
      if (c.matches(MOD) || c.hasAttribute('data-rack-units')) { push({ el: c, u: units(c, cs) }); continue; }
      if (c.classList.contains('wr-wire-wrap')) {
        // the crosspoint table: the input module and one module per output column
        const cols = Array.from(c.querySelectorAll('thead tr:last-child > *')).filter((th) => getComputedStyle(th).display !== 'none').length;
        if (cols) push({ el: c, u: cols });
        continue;
      }
      const n = Array.from(c.querySelectorAll(MOD)).filter((m) => getComputedStyle(m).display !== 'none').reduce((a, m) => a + units(m, getComputedStyle(m)), 0);
      if (n) push({ el: c, u: n });
    }
  };
  walk(bay);
  return out;
}

/**
 * Ten modules to a rack (user, 2026-12-03: "10 modules per rack the normal … anything above spills to a
 * new tab"). The Rack is ten modules wide; when the window is tall enough for another rack of ten, another
 * rack stands under it. What the racks of a tab cannot hold goes to the next tab ("routing 2" …): the
 * footer gets a button per tab (lower-unit-switcher.ts, from the 'rack-pages' event). A piece wider than a
 * rack (the router's crosspoint table) has a rack of its own and scrolls sideways.
 */
export const PER_RACK = 10;

/** In quadrants, the rack beside this one (quad-a ↔ quad-b), when it is showing; in APK.audio the rack over or under
 *  it (user, 2026-12-06: "spacing is not proper": each fitted alone, the two racks' modules came out different widths
 *  and their columns did not line up) */
function quadPartner(stage: HTMLElement): HTMLElement | null {
  const html = document.documentElement.classList;
  if (!html.contains('xtm-quad') && !html.contains('xtm-apk')) return null;
  const other = stage.classList.contains('quad-a') ? 'quad-b' : stage.classList.contains('quad-b') ? 'quad-a' : '';
  const p = other ? document.querySelector<HTMLElement>(`.meter-unit.routing-unit.${other}`) : null;
  return p && p !== stage && p.clientWidth > 0 ? p : null;
}

/** Fits a stage again a moment later (set by initRackRatio); a piece's size changing calls it */
let refit: (s: HTMLElement) => void = () => {};
/** each piece's size as last seen: a piece's first report (when it is first watched) is its size, not a change */
const pieceSize = new WeakMap<Element, string>();
const pieceSizes = new ResizeObserver((es) => es.forEach((e) => {
  // a hidden tab's pieces report 0 × 0: not a size (showing the tab again is not a change of its pieces; it was a whole
  // fit again after every show, and one at the end of every rack's reveal)
  if (!e.contentRect.width || !e.contentRect.height) return;
  const was = pieceSize.get(e.target), now = `${Math.round(e.contentRect.width)}x${Math.round(e.contentRect.height)}`;
  pieceSize.set(e.target, now);
  if (was === undefined || was === now) return;
  const s = (e.target as Element).closest<HTMLElement>('.meter-unit.routing-unit');
  // uncovered: a mask is its module's width, but not always its height (a module's inside can be taller than its
  // empty face); the fit goes by widths, so only a new width fits the rack again, once the masks are all lifted
  if (s?.classList.contains('rack-revealing')) { if (was.split('x')[0] !== now.split('x')[0]) resized.add(s); return; }
  // a module coming out from under its mask is not a change: the rack is fitted once when they all are
  if (s?.classList.contains('rack-fitted') && !s.classList.contains('rack-revealing')) { changed(s); refit(s); }
}));

/**
 * The rack builds up, one module at a time under a loading mask (user, 2026-12-11: "the racks render MANY MANY MANY
 * of the same elements … it could render one, copy it paste it render the others one at a lime lifting the loading
 * mask"; #66 #67: the first frame of a shown rack was one layout of every module in it, 0.3-2.6 s). While a stage is
 * hidden each of its modules but the first wears .rack-mask (css/components/wbs-modules.css): content-visibility:
 * hidden, so the browser styles and lays out only its empty panel, a copy of the module's face at its size. Shown, the
 * rack is fitted on those panels at once (the rails, to scale), then the masks are lifted in order, a few a frame (one,
 * then twice as many, up to eight, while frames stay quick), and the rack is fitted once more at the end. Nothing is rebuilt: each
 * module keeps its elements, its listeners and its state under the mask.
 */
const PANEL_SEL = '.wbs-mod, .dv-m498, [data-rack-units]';

/**
 * A module redrawn in place (src/modules/rack-patch.ts): the new one takes the old one's place in the rack as this
 * file left it (its tab, spill, width, mask), and the swap is not a change of the rack's pieces, so no fit follows
 * (#66: every TAP poll rebuilt a whole rack and fitted it again, ~0.3 s). A new size is still seen (pieceSizes).
 */
const quiet = new WeakSet<Node>();
const FIT_PIECES = '.wbs-mod, .dv-m498, [data-rack-units], .ir-slot';
export function swapPiece(old: Element, nu: Element): void {
  const a = [old, ...old.querySelectorAll(FIT_PIECES)], b = [nu, ...nu.querySelectorAll(FIT_PIECES)];
  if (a.length === b.length) a.forEach((o, i) => {
    const n = b[i] as HTMLElement, oh = o as HTMLElement;
    for (const c of ['rack-spill', 'rack-grown', 'rack-mask']) n.classList.toggle(c, oh.classList.contains(c));
    if (oh.dataset.rackPage !== undefined) n.dataset.rackPage = oh.dataset.rackPage;
    if (oh.style.width && !n.style.width) { n.style.width = oh.style.width; n.style.minWidth = oh.style.minWidth; }
  });
  quiet.add(old); quiet.add(nu);
  const was = pieceSize.get(old);
  if (was !== undefined) pieceSize.set(nu, was); // the same size: not a change
  old.replaceWith(nu);
  if (nu.parentElement?.matches(BAYS)) pieceSizes.observe(nu);
}
const reveals = new WeakMap<HTMLElement, number>();
/** a stage whose modules changed size as they were uncovered: fitted again at the end (else it stands as fitted) */
const resized = new WeakSet<HTMLElement>();
function maskPanels(stage: HTMLElement): void {
  const cancel = reveals.get(stage);
  if (cancel) { cancelAnimationFrame(cancel); reveals.delete(stage); }
  stage.classList.remove('rack-revealing');
  let first = true;
  for (const el of stage.querySelectorAll<HTMLElement>(PANEL_SEL)) {
    // only a whole module (not a part inside one), never a blank, a spare or the router's crosspoint table
    if (el.classList.contains('rack-blank') || el.hasAttribute('data-rack-spare') || el.parentElement?.closest('.wbs-mod, .dv-m498, [data-rack-units], .wr-wire-wrap')) continue;
    if (first) { first = false; el.classList.remove('rack-mask'); continue; } // the first, rendered whole
    el.classList.add('rack-mask');
  }
}
function liftMasks(stage: HTMLElement): void {
  if (reveals.has(stage) || !stage.querySelector('.rack-mask')) return;
  stage.classList.add('rack-revealing');
  resized.delete(stage);
  let batch = 1, last = performance.now();
  const step = () => {
    const now = performance.now();
    // quick frames: twice as many next time; a slow one: half
    batch = now - last < 24 ? Math.min(8, batch * 2) : Math.max(1, batch >> 1);
    last = now;
    const left = stage.querySelectorAll<HTMLElement>('.rack-mask');
    let n = 0;
    for (const el of left) {
      el.classList.remove('rack-mask');
      // one on another tab (display: none) costs nothing: not counted
      if (!el.closest('.rack-spill') && ++n >= batch) break;
    }
    if (stage.querySelector('.rack-mask')) { reveals.set(stage, requestAnimationFrame(step)); return; }
    reveals.delete(stage);
    stage.classList.remove('rack-revealing');
    // the rack was fitted on the masks, each its module's own size: fitted again only if one came out another size
    // (#66: the whole fit again at the end was a 0.3 s frame)
    if (resized.has(stage)) { resized.delete(stage); changed(stage); fit(stage); } else footTitlesSoon(stage);
    // what measures its modules (insert-rack.ts fitVus) measures them now
    stage.dispatchEvent(new CustomEvent('rack-revealed'));
  };
  // the first module a frame after the switch: the switch's own frame (the footer's and side keys' fit, the foot titles)
  // measures the rack on its masks, not with modules being uncovered under it
  reveals.set(stage, requestAnimationFrame(() => { last = performance.now(); reveals.set(stage, requestAnimationFrame(step)); }));
}

/**
 * What a fit depends on (#67, a trace 2026-12-11: the same rack fitted again on every click, each fit a few forced
 * layouts of the whole page): its size, its tab, the rack beside it, the theme and the page's layout classes, and a
 * count that its pieces changing (added, removed, resized) moves. The same as last time: nothing to do.
 */
const pieceRev = new WeakMap<HTMLElement, number>();
const fitSig = new WeakMap<HTMLElement, string>();
const changed = (stage: HTMLElement) => { pieceRev.set(stage, (pieceRev.get(stage) ?? 0) + 1); };
function sigOf(stage: HTMLElement, W: number, H: number): string {
  const p = quadPartner(stage);
  return [W, H, stage.dataset.rackPage ?? '', stage.dataset.rackSpan ?? '', stage.dataset.rackAlign ?? '', p?.dataset.rackZn ?? '',
    pieceRev.get(stage) ?? 0, document.body.className, document.documentElement.className].join('|');
}

/** the modules' foot titles on the screw's line, once a frame a stage, after its layout is drawn (foot-title.ts) */
const titlesDue = new Set<HTMLElement>();
let titlesRaf = 0;
function footTitlesSoon(stage: HTMLElement): void {
  if (stage.querySelector('.rack-mask')) return; // laid out when the masks are lifted (its last fit)
  titlesDue.add(stage);
  titlesRaf ||= requestAnimationFrame(() => { titlesRaf = 0; const ss = [...titlesDue]; titlesDue.clear(); ss.forEach((s) => layoutFootTitles(s)); });
}

function fit(stage: HTMLElement, force = false): void {
  const W = stage.clientWidth, H = stage.clientHeight;
  if (W && H) {
    const sig = sigOf(stage, W, H);
    // shown again as it was fitted (its size, tab, theme and modules the same): its masks lifted, nothing measured
    // (#66: every view's opening fitted its rack again, ~80 ms of its first frame)
    if (!force && stage.classList.contains('rack-fitted') && fitSig.get(stage) === sig) {
      if (stage.querySelector('.rack-mask')) liftMasks(stage);
      return;
    }
    fitSig.set(stage, sig);
  }
  if (!W || !H) {
    maskPanels(stage);
    // hidden: its fit kept (its blanks, tabs and sizes stay on it), done again on show only if what it was fitted to
    // changed (sigOf: a module changed while hidden moves pieceRev); a stage that names its tabs has them in the menu
    // already (user, 2026-12-05: CAPTURE "should be two tabs": SPROCKETS and MAG WRITER before the recorder is ever opened)
    const named = stage.dataset.rackPageNames?.split('|').length ?? 0;
    if (named > 1 && !stage.dataset.rackPages) {
      stage.dataset.rackPages = String(named);
      stage.dispatchEvent(new CustomEvent('rack-pages', { bubbles: true, detail: { pages: named } }));
    }
    return;
  }
  // what an earlier tab hid is measured again
  stage.querySelectorAll('.rack-spill').forEach((e) => e.classList.remove('rack-spill'));
  const bays = Array.from(stage.querySelectorAll(BAYS)).filter((b) => !b.parentElement?.closest(BAYS));
  // a module with its RECEIVER under it (an insert rack, css/components/insert-rack.css --ir-hat) is not
  // shrunk to make room: a row is then a whole module and the receiver tall
  // a stage of shorter modules (data-rack-h: the Transmitters are half height, two rows) fits more rows
  const unitH = REF_H * (+(stage.dataset.rackH || 1) || 1) + (stage.querySelector('.ir-slot') ? HAT : 0);
  // a stage over two racks (data-rack-span="2", APK.audio's two tabs of one view): laid out for one rack's height,
  // that many tabs shown one over the other
  const span = Math.max(1, +(stage.dataset.rackSpan || 1) || 1), Hr = H / span;
  // ten modules across (a hair under, so ten always fit one line); as many racks down as there is
  // room for at that size, and never taller than the stage
  const across = (n: number) => {
    const zW = W / (n * REF_W) * 0.999;
    const rows = Math.max(1, Math.floor(Hr / (unitH * zW) + 0.01));
    return { n, rows, z: Math.min(zW, Hr / rows / unitH) };
  };
  // a rack only ever splits at its centre (user, 2026-12-04: "5 and 5 split … always have a center split
  // point"): on a tall, narrow window a rack of ten stands as two rows of five, never 6 + 4 or a row of ten
  // shrunk to a sliver, when the halves come out bigger. A tab then holds whole racks (rows in pairs).
  // a lone panel at its own address (lower-unit-switcher.ts PANEL): a rack of one, as big as the window allows
  const lone = document.documentElement.classList.contains('xtm-panel');
  let lay = across(lone ? +(stage.querySelector('[data-rack-units]')?.getAttribute('data-rack-units') ?? 1) || 1 : PER_RACK);
  const half = across(PER_RACK / 2);
  if (!lone && half.rows >= 2) {
    half.rows -= half.rows % 2;
    if (half.z > lay.z) lay = half;
  }
  let { rows, z } = lay;
  // a bank too short for its racks of ten to fill its width (the modules sized by its height) is filled
  // with modules, not blanks: as many as fit across, and only what the whole bank cannot hold goes to
  // another tab (user, 2026-12-04: "the bottom half of the screen should be modules in the whole bank …
  // it could be everything at once")
  lay.n = Math.max(lay.n, Math.floor(W / (REF_W * z) + 0.01));
  // every piece of the stage, in order, into rows of `lay.n` (racks of ten, or their halves); a tab holds `rows`
  const pieces = bays.map(atoms);
  const pageOf = new Map<Piece, number>();
  const rowOf = new Map<Piece, number>();
  const rowUsed: number[] = [];
  let rack = 0, used = 0;
  // a group (data-rack-group, the transmitters' groups) fills the room the one before it left (user, 2026-12-06:
  // "fill the empty space with the next group of transmitters"); it starts a tab of its own only when the rest of
  // this tab cannot hold it whole (and a whole tab can)
  const flat = pieces.flat(), perPage = rows * lay.n;
  const groupU = (k: number) => {
    let n = flat[k].u;
    for (let j = k + 1; j < flat.length && !flat[j].el.hasAttribute('data-rack-group'); j++) n += flat[j].u;
    return n;
  };
  pieces.forEach((ps, i) => {
    // a bay with data-rack-break="page" starts a tab of its own (SPROCKETS: the M411s on MAG WRITER)
    if (bays[i].getAttribute('data-rack-break') === 'page' && ps.length && (used || rack % rows)) {
      rack = (Math.floor(rack / rows) + 1) * rows; used = 0;
    }
    for (const p of ps) {
      // a piece with data-rack-break="page" starts a tab of its own too (DATA 2: the 4D, 5D and EXAMINER)
      if ((p.brk ?? p.el.getAttribute('data-rack-break')) === 'page' && (used || rack % rows)) {
        rack = (Math.floor(rack / rows) + 1) * rows; used = 0;
      }
      if (p.el.hasAttribute('data-rack-group') && (used || rack % rows)) {
        const g = groupU(flat.indexOf(p)), taken = (rack % rows) * lay.n + used;
        if (taken + g > perPage && g <= perPage) { rack = (Math.floor(rack / rows) + 1) * rows; used = 0; }
      }
      // data-rack-break="rack" starts a rack of its own (user, 2026-12-06: COMPRESSOR and FILTERS "2 racks of 4 …
      // 8 modules each rack"); the rest of the row is blanks
      if (used && (used + p.u > lay.n || (p.brk ?? p.el.getAttribute('data-rack-break')) === 'rack')) { rack++; used = 0; }
      used += p.u;
      pageOf.set(p, Math.floor(rack / rows));
      rowOf.set(p, rack);
      rowUsed[rack] = used;
    }
  });
  const pages = pieces.flat().length ? Math.floor(rack / rows) + 1 : 1;
  // the groups name the tabs they start on (TONES · SPITTERS …); the first group on a tab is its source
  // (lower-unit-switcher.ts txSource)
  const grouped = flat.filter((p) => p.el.hasAttribute('data-rack-group'));
  if (grouped.length) {
    const names: string[][] = Array.from({ length: pages }, () => []), keys: string[] = Array(pages).fill('');
    for (const p of grouped) {
      const pg = pageOf.get(p)!;
      names[pg].push(p.el.getAttribute('data-rack-group-name') || p.el.getAttribute('data-rack-group')!);
      keys[pg] ||= p.el.getAttribute('data-rack-group')!;
    }
    const n = names.map((x) => x.join(' · ')).join('|');
    if (stage.dataset.rackPageNames !== n) { stage.dataset.rackPageNames = n; stage.dataset.rackPages = ''; }
    stage.dataset.rackPageGroups = keys.join('|');
  }
  // a short rack (under ten modules, all in one row) drops its blanks to grow into the height it would leave empty
  // (user, 2026-12-05: "when zoomed out this far a blank space can be dropped so the vertical space is grown")
  // the same on every tab when each tab is one short row (DATA | DATA 2: a tab broken early is not a rack of blanks)
  const racksOn = new Map<number, Set<number>>(), widest = new Map<number, number>();
  pageOf.forEach((pg, p) => {
    if (!racksOn.has(pg)) racksOn.set(pg, new Set());
    racksOn.get(pg)!.add(rowOf.get(p)!);
    widest.set(pg, (widest.get(pg) ?? 0) + p.u);
  });
  const longest = Math.max(0, ...widest.values());
  if (longest && longest < lay.n && [...racksOn.values()].every((r) => r.size === 1)) {
    const grown = Math.min(W / (longest * REF_W) * 0.999, Hr / unitH);
    if (grown > z) { z = grown; rows = 1; }
  }
  // quadrants: the two racks side by side wear one module height, the smaller of the two (user, 2026-12-05: "the
  // modules should be the same height"); each keeps its own size in rackZn, and the other is fitted again to match
  stage.dataset.rackZn = z.toFixed(4);
  const partner = quadPartner(stage);
  if (partner?.dataset.rackZn) z = Math.min(z, +partner.dataset.rackZn);
  const page = Math.min(Math.max(0, +(stage.dataset.rackPage || 0)), pages - 1);
  const showing = (pg: number | undefined) => pg !== undefined && pg >= page && pg < page + span;
  pageOf.forEach((pg, p) => { if (!showing(pg)) p.el.classList.add('rack-spill'); });
  // each piece says which tab it is on (lower-unit-switcher.ts: the announcers' tabs go to TURRETS)
  pageOf.forEach((pg, p) => { (p.el as HTMLElement).dataset.rackPage = String(pg); });
  // a piece that may grow (data-rack-grow="5": MICROCOM III's screen, user, 2026-12-05: "if the space allows, make the
  // terminal larger") takes the whole modules its row leaves free, up to that many
  for (const p of pieces.flat()) {
    const el = p.el as HTMLElement, max = +(el.dataset.rackGrow || 0);
    if (!max) continue;
    const r = rowOf.get(p)!;
    const extra = showing(pageOf.get(p)) ? Math.max(0, Math.min(max - p.u, lay.n - rowUsed[r])) : 0;
    rowUsed[r] += extra;
    p.u += extra;
    const w = extra ? `${REF_W * p.u}px` : '';
    el.style.width = w; el.style.minWidth = w;
    el.classList.toggle('rack-grown', !!extra);
  }
  const onPage = pieces.map((ps) => ps.filter((p) => showing(pageOf.get(p))));
  const shown = onPage.map((ps) => ps.map((p) => p.u));
  // a bay with nothing on this tab takes no room (SPROCKETS: the machine's bay on MAG WRITER)
  bays.forEach((b, i) => { if (pieces[i].length && !shown[i].length) b.classList.add('rack-spill'); });
  stage.style.setProperty('--rack-z', z.toFixed(4));
  stage.dataset.rackZ = z.toFixed(4);
  if (partner && Math.abs(+(partner.dataset.rackZ || 0) - z) > 1e-3) fit(partner, true);
  stage.style.setProperty('--rack-rows', String(rows * span));
  stage.classList.toggle('rack-cascade', rows * span > 1);
  // over two racks, a bay fills only the tabs it shows (SPROCKETS up top, its blanks one rack's rows, MAG WRITER's bay
  // under it); a lone bay over both, both racks' rows
  const lit = onPage.filter((ps) => ps.length).length;
  // …and each bay then one rack's height (css/components/wbs-modules.css .rack-span-bays)
  stage.classList.toggle('rack-span-bays', span > 1 && lit > 1);
  stage.style.setProperty('--rack-span', String(span));
  const bayRows = onPage.map((ps) => (span > 1 && lit > 1 ? rows * Math.max(1, new Set(ps.map((p) => pageOf.get(p))).size) : rows * span));
  blanks(bays, onPage, Math.max(1, Math.floor(W / (REF_W * z) + 0.01)), bayRows, stage.dataset.rackAlign);
  // a piece that draws late (the data tab's lanes) fits the rack again when its size settles
  bays.forEach((b) => Array.from(b.children).forEach((c) => { if (!c.classList.contains('rack-blank')) pieceSizes.observe(c); }));
  // the modules' foot titles on the screw's line, once this layout is drawn (src/modules/foot-title.ts)
  footTitlesSoon(stage);
  // the rails were up already; now the inside of the rack, at its scale (css/components/wbs-modules.css)
  stage.classList.add('rack-fitted');
  // then the modules, out from under their masks
  liftMasks(stage);
  // a lone panel shown now, at its size (index.html hid it until this, its first fit)
  if (document.documentElement.classList.contains('xtm-panel-boot') && stage.offsetWidth) {
    requestAnimationFrame(() => document.documentElement.classList.remove('xtm-panel-boot'));
  }
  if (stage.dataset.rackPages !== String(pages)) {
    stage.dataset.rackPages = String(pages);
    stage.dispatchEvent(new CustomEvent('rack-pages', { bubbles: true, detail: { pages } }));
  }
}

/**
 * Blank panels: ONE rule, the same on every rack, tab, theme and window (user, 2026-12-09: "what is up with the filler
 * modules… overhaul it so it's the same no matter what"):
 *   1. every row is measured as drawn: its pieces' real widths (a crosspoint table or an SVG lane may be wider than
 *      its count of modules);
 *   2. the room a row leaves takes as many blanks as fit whole: each exactly one module wide, the module's face, trims
 *      and screws, never stretched or shrunk;
 *   3. what is left under one module's width is one filler at the row's end: plain plate, no screws, whatever its width;
 *   4. the rows a tab has under its last piece are whole rows of blanks, each with its filler, the same as above.
 * Left anchored (blanks after the modules); a sticky-east rack (data-rack-align="east": Monitoring) has them before; a
 * centred one (data-rack-align="centre": the TIMER) half each side, an odd blank and the part-module shared by a filler
 * at each end.
 */
const BLANK = '<div class="wbs-mod rack-blank" aria-hidden="true"><div class="wbs-mod-top"><span></span><i class="wbs-screw"></i><span></span></div></div>';
function blanks(bays: Element[], pieces: Piece[][], cap: number, rowsOf: number[], align = ''): void {
  const east = align === 'east';
  const make = (n: number, side: string) => {
    const t = document.createElement('template');
    t.innerHTML = BLANK.replace('rack-blank', `rack-blank rack-blank-${side}`).repeat(n) + `<i class="rack-blank rack-filler rack-filler-${side}"></i>`;
    return t.content;
  };
  // every bay at once, in three steps (#67, a trace 2026-12-11: a probe and a measure per bay, a forced layout each):
  // 1. writes: the old blanks out, the spares hidden
  const live = bays.map((bay, i) => {
    bay.querySelectorAll(':scope .rack-blank').forEach((b) => b.remove());
    // spares (data-rack-spare, user, 2026-12-08: "if there is ever 3 spaces … include the CM10 ball here"): a module
    // that stands in the blanks' room when a one-row rack has that many free after the piece before it; else hidden
    const spares = [...bay.querySelectorAll<HTMLElement>('[data-rack-spare]')];
    spares.forEach((sp) => { sp.style.display = 'none'; });
    return { bay, i, spares, rows: rowsOf[i] };
  }).filter((b) => pieces[b.i].length);
  if (!live.length) return;
  // the spares that stand (a read of the pieces before them, then their writes)
  const standing = live.map(({ i, spares, rows }) => {
    if (rows !== 1) return [];
    let free = cap - pieces[i].reduce((a, p) => a + p.u, 0);
    return spares.filter((sp) => {
      const u = Math.max(1, +(sp.dataset.rackUnits || 1)), prev = sp.previousElementSibling;
      if (free < u || !prev || prev.classList.contains('rack-spill') || getComputedStyle(prev).display === 'none') return false;
      free -= u;
      return true;
    });
  });
  standing.flat().forEach((sp) => { sp.style.display = ''; });
  // 2. reads, one layout: one module's width as a blank draws it (one probe for the stage), each bay's room, and the
  //    rows as each bay wraps them from its pieces' real widths (+ the spares shown)
  const probe = make(1, 'r').firstElementChild as HTMLElement;
  live[0].bay.append(probe);
  const { width: mw, height: mh } = probe.getBoundingClientRect();
  const plans = live.map(({ bay, i, rows }, k) => {
    const W = bay.clientWidth;
    const shown = [...pieces[i].map((p) => ({ el: p.el as HTMLElement, brk: (p.brk ?? p.el.getAttribute('data-rack-break')) === 'rack' })),
      ...standing[k].map((el) => ({ el, brk: false }))];
    const rowEnds: { after: HTMLElement; next: HTMLElement | null; px: number }[] = [];
    let px = 0, last: HTMLElement | null = null;
    for (const p of shown) {
      const w = p.el.getBoundingClientRect().width;
      if (last && (px + w > W + 1 || p.brk)) { rowEnds.push({ after: last, next: p.el, px }); px = 0; }
      px += w; last = p.el;
    }
    rowEnds.push({ after: last!, next: null, px });
    return { bay, rows, W, rowEnds };
  });
  probe.remove();
  if (!mw) return;
  // 3. writes: the blanks
  for (const { bay, rows, W, rowEnds } of plans) {
    if (!W || rowEnds.length > rows || rowEnds.some((r) => r.px > W + 1)) continue; // overflowing: it scrolls, no blanks
    const fit = (used: number) => Math.max(0, Math.floor((W - used) / mw + 0.001));
    rowEnds.forEach((r, k) => {
      const n = fit(r.px);
      if (r.next) { r.next.parentElement?.insertBefore(make(n, 'b'), r.next); return; } // a row broken early
      if (east && rows === 1) { bay.prepend(make(n, 'l')); return; }
      if (align === 'centre' && rows === 1) { const h = Math.floor(n / 2); bay.prepend(make(h, 'l')); bay.append(make(h, 'r')); return; }
      bay.append(make(n, 'r'));
      // whole rows of blanks under the last piece, each with its filler
      for (let q = k + 1; q < rows; q++) bay.append(make(fit(0), 'r'));
    });
    // a filler stands as tall as a blank (not the bay's full height under the modules)
    bay.querySelectorAll<HTMLElement>(':scope .rack-filler').forEach((f) => { f.style.height = `${mh}px`; });
  }
}

/**
 * Show tab `page` (0 = the first) of a stage's racks: what the switcher calls for "routing 2" and so on. Called as
 * the tab is shown, it fits the rack there and then, before the browser paints (user, 2026-12-04: "when changing
 * from tab to tab there should be NO rendering or effects … load the rails then the inside of the rack … always to
 * scale"): never a frame at the last tab's size.
 */
export function showRackPage(stage: HTMLElement, page: number): void {
  stage.dataset.rackPage = String(page);
  fit(stage);
}

export function initRackRatio(): void {
  const stages = Array.from(document.querySelectorAll<HTMLElement>('.meter-unit.routing-unit'));
  const timers = new Map<HTMLElement, number>();
  const later = (s: HTMLElement) => {
    if (timers.has(s)) return;
    timers.set(s, window.setTimeout(() => { timers.delete(s); changed(s); fit(s); }, 120));
  };
  refit = later;
  // a stage whose size changed is fitted at once, before the paint (user, 2026-12-05: "the filter always opens with
  // more models than displayed … then fits": the meters above drew after the rack was shown, the rack came out
  // shorter, and 120 ms of the old, bigger modules showed before the refit)
  const ro = new ResizeObserver((es) => es.forEach((e) => {
    const s = e.target as HTMLElement;
    const t = timers.get(s);
    if (t !== undefined) { clearTimeout(t); timers.delete(s); }
    fit(s);
  }));
  stages.forEach((s) => {
    ro.observe(s);
    // modules mount late and tabs re-render: fit again when the stage's modules change
    // (the blank panels this file puts in do not count, nor anything inside a module: its screens redraw every
    // frame and its foot title is split by the fit itself, so counting them fitted the rack every frame, more and
    // more often, until the LTC rack crawled — user, 2026-12-08: "starts fast then lags to nothing")
    const PIECE = '.wbs-mod, .dv-m498, .wbs-bay, [data-rack-units], .ir-slot';
    const real = (n: Node) => n instanceof Element && !quiet.has(n) && !n.classList.contains('rack-blank')
      && (n.matches(PIECE) || (!n.closest('.wbs-mod, .dv-m498') && !!n.querySelector(PIECE)));
    // at once (a microtask, before the paint): a rebuilt rack never shows its next tab's modules for a moment
    new MutationObserver((ms) => { if (ms.some((m) => m.type === 'childList' && Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).some(real))) { changed(s); fit(s); } })
      .observe(s, { childList: true, subtree: true });
    fit(s);
  });
  // a theme can show or hide a module (the .ca themes' PHASE module): fit every stage again, on a change of
  // theme only (not every class the page wears)
  const themeOf = () => Array.from(document.body.classList).filter((c) => c.startsWith('theme-')).sort().join(' ');
  let theme = themeOf();
  new MutationObserver(() => { const t = themeOf(); if (t !== theme) { theme = t; stages.forEach(later); } })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // the router drops its TAP-only columns when the TAP is off (a class on #routerStage)
  const rs = document.getElementById('routerStage');
  if (rs) new MutationObserver(() => later(rs.closest<HTMLElement>('.routing-unit')!)).observe(rs, { attributes: true, attributeFilter: ['class'] });
}
