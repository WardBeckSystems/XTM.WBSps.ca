/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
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
const pieceSizes = new ResizeObserver((es) => es.forEach((e) => {
  const s = (e.target as Element).closest<HTMLElement>('.meter-unit.routing-unit');
  if (s?.classList.contains('rack-fitted')) refit(s);
}));

function fit(stage: HTMLElement): void {
  const W = stage.clientWidth, H = stage.clientHeight;
  if (!W || !H) {
    // hidden: done again when shown; a stage that names its tabs has them in the menu already (user, 2026-12-05:
    // CAPTURE "should be two tabs": SPROCKETS and MAG WRITER before the recorder is ever opened)
    stage.classList.remove('rack-fitted');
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
  if (partner && Math.abs(+(partner.dataset.rackZ || 0) - z) > 1e-3) fit(partner);
  stage.style.setProperty('--rack-rows', String(rows * span));
  stage.classList.toggle('rack-cascade', rows * span > 1);
  // over two racks, a bay fills only the tabs it shows (SPROCKETS up top, its blanks one rack's rows, MAG WRITER's bay
  // under it); a lone bay over both, both racks' rows
  const lit = onPage.filter((ps) => ps.length).length;
  // …and each bay then one rack's height (css/components/wbs-modules.css .rack-span-bays)
  stage.classList.toggle('rack-span-bays', span > 1 && lit > 1);
  stage.style.setProperty('--rack-span', String(span));
  const bayRows = onPage.map((ps) => (span > 1 && lit > 1 ? rows * Math.max(1, new Set(ps.map((p) => pageOf.get(p))).size) : rows * span));
  blanks(bays, onPage, Math.max(1, Math.floor(W / (REF_W * z) + 0.01)), bayRows, stage.dataset.rackAlign === 'east');
  // a piece that draws late (the data tab's lanes) fits the rack again when its size settles
  bays.forEach((b) => Array.from(b.children).forEach((c) => { if (!c.classList.contains('rack-blank')) pieceSizes.observe(c); }));
  // the modules' foot titles on the screw's line, once this layout is drawn (src/modules/foot-title.ts)
  requestAnimationFrame(() => layoutFootTitles(stage));
  // the rails were up already; now the inside of the rack, at its scale (css/components/wbs-modules.css)
  stage.classList.add('rack-fitted');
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
 * Blank panels (user, 2026-12-03): what the modules leave of a row is filled with blank modules, the
 * module's own width, face, side trims and screws (one centred top and bottom). One row: after the modules,
 * to the right; rows: after the last module, and whole rows of them below.
 */
const BLANK = '<div class="wbs-mod rack-blank" aria-hidden="true"><div class="wbs-mod-top"><span></span><i class="wbs-screw"></i><span></span></div></div>';
/** `east`: the modules against the right-hand end, every blank to their left (data-rack-align="east": the Monitoring
 *  rack, user, 2026-12-05: "the monitor section can always be sticky east") */
function blanks(bays: Element[], pieces: Piece[][], cap: number, rowsOf: number[], east = false): void {
  bays.forEach((bay, i) => {
    const rows = rowsOf[i];
    bay.querySelectorAll(':scope > .rack-blank, .rack-blank-b, .rack-filler').forEach((b) => b.remove());
    const make = (n: number, side: string) => { const t = document.createElement('template'); t.innerHTML = BLANK.replace('rack-blank', `rack-blank rack-blank-${side}`).repeat(n); return t.content; };
    // a piece that starts a rack of its own (data-rack-break="rack") on a row already begun: blanks fill that row
    // first, so the rack it starts begins on a row of its own on screen too (the bay only wraps)
    let r = 1, used = 0;
    const fill: [Element, number][] = [];
    for (const p of pieces[i]) {
      const brk = (p.brk ?? p.el.getAttribute('data-rack-break')) === 'rack';
      if (used && (used + p.u > cap || brk)) {
        if (brk && used < cap) fill.push([p.el, cap - used]);
        r++; used = 0;
      }
      used += p.u;
    }
    // spares (data-rack-spare, user, 2026-12-08: "if there is ever 3 spaces … include the CM10 ball here"): a module
    // that stands in the blanks' room when a one-row rack has that many free after the piece before it; else hidden
    const spares = [...bay.querySelectorAll<HTMLElement>('[data-rack-spare]')];
    spares.forEach((sp) => { sp.style.display = 'none'; });
    if (!pieces[i].length || r > rows || used > cap) return; // overflowing: it scrolls, no room for blanks
    // (the piece may sit in a display: contents wrapper of the bay: the blanks go beside it there)
    for (const [el, n] of fill) el.parentElement?.insertBefore(make(n, 'b'), el);
    if (rows === 1) {
      let free = cap - used;
      // a row the modules fill gets no blank: a blank is always a whole module (1.6 × 3U, wbs-modules.css), so one
      // more pushed the row a module too wide and it scrolled the first module out of sight (user, 2026-12-05: "lost
      // a module"); what is under a module's width shows as the bay's own panel
      for (const sp of spares) {
        const u = Math.max(1, +(sp.dataset.rackUnits || 1)), prev = sp.previousElementSibling;
        if (free < u || !prev || prev.classList.contains('rack-spill') || getComputedStyle(prev).display === 'none') continue;
        sp.style.display = '';
        free -= u;
      }
      // sticky east: every blank to the left
      if (east) { if (free) bay.prepend(make(free, 'l')); return; }
      // left anchored (user, 2026-12-05: "the rack should always be drawn left anchored with the extra space on the
      // right"): every blank after the modules
      if (free) bay.append(make(free, 'r'));
      // …and the room a full rack still leaves on a wide window (more than its modules' count): blanks while one
      // more fits without scrolling (user, 2026-12-09: "weird spacing here": the first PANELS rack ended in bare panel
      // where the next one had blanks)
      for (let k = 0; k < 40; k++) {
        const t = make(1, 'r'), el = t.firstElementChild as HTMLElement;
        bay.append(t);
        if (bay.scrollWidth > bay.clientWidth + 1) { el.remove(); break; }
      }
    } else {
      const n = cap - used + (rows - r) * cap;
      if (n) bay.append(make(n, 'r'));
    }
    // a piece drawn wider than its modules count (the data tab's lanes, an SVG) leaves less room than counted: the
    // blanks that would hang off the right-hand end go (the rack never scrolls for a blank)
    const rb = bay.querySelectorAll<HTMLElement>(':scope > .rack-blank-r');
    for (let k = rb.length - 1; k >= 0 && bay.scrollWidth > bay.clientWidth + 1; k--) rb[k].remove();
    // the part-module every row leaves after its last blank, on one rack or stacked racks alike (user,
    // 2026-12-09: "the blank space does strange things": it grew on a lone rack only, and a stacked one kept a bare strip)
    // …as a narrow filler panel of its own, every blank one module wide (user, 2026-12-09: "this rack has a weird filler":
    // the last blank grown wider than a module)
    const filler = () => Object.assign(document.createElement('i'), { className: 'rack-blank rack-filler' });
    const bl = [...bay.querySelectorAll<HTMLElement>(':scope .rack-blank')];
    if (east) { if (bl[0]) bl[0].before(filler()); }
    else bl.forEach((b, k) => { if (!bl[k + 1] || bl[k + 1].offsetTop !== b.offsetTop) b.after(filler()); });
    // a filler too narrow to be a panel (a few pixels: only its two trims showed, stray lines; user, 2026-12-09 "what is
    // up here"): none, the blank beside it takes those pixels
    bay.querySelectorAll<HTMLElement>(':scope .rack-filler').forEach((f) => {
      const w = f.offsetWidth;
      if (w >= 14) return;
      const b = (east ? f.nextElementSibling : f.previousElementSibling) as HTMLElement | null;
      f.remove();
      if (b?.classList.contains('rack-blank') && w > 0) {
        const bw = b.offsetWidth + w;
        for (const k of ['width', 'min-width', 'max-width', 'flex-basis']) b.style.setProperty(k, `${bw}px`, 'important');
      }
    });
  });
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
    timers.set(s, window.setTimeout(() => { timers.delete(s); fit(s); }, 120));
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
    const real = (n: Node) => n instanceof Element && !n.classList.contains('rack-blank')
      && (n.matches(PIECE) || (!n.closest('.wbs-mod, .dv-m498') && !!n.querySelector(PIECE)));
    // at once (a microtask, before the paint): a rebuilt rack never shows its next tab's modules for a moment
    new MutationObserver((ms) => { if (ms.some((m) => m.type === 'childList' && Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).some(real))) fit(s); })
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
