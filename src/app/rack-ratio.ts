/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The fit of The Rack: the module ratio, the zoom, the rows, the tabs and the reveal of the modules.
 *
 * Why it is a separate file: all the racks of all the views use one fit. Used by: src/app.ts, lower-unit-switcher.ts,
 * src/modules/rack-patch.ts (swapPiece), src/views/pipeline-graph.ts and SUB MODULE - COMS.WBSps.ca/web/index.ts. The blank panels
 * are in rack-blanks.ts.
 *
 * The module ratio (user, 2026-12-03):
 * - Each module is a 3U panel, 1.6 wide by 3 × 1.75 = 5.25 high. It is drawn at one size (REFERENCE_WIDTH × REFERENCE_HEIGHT) and zoomed,
 *   so that its face keeps its proportions in all places.
 * - The Rack never makes a module longer. When there is space for one more row of modules, it makes one more row,
 *   and the modules continue into it.
 * - A piece wider than a row (the router's crosspoint table, one module for each output) scrolls sideways at full height.
 *
 * Each stage of The Rack gets --rack-z (the zoom) and --rack-rows, and .rack-cascade when it has more than 1 row.
 * Ten modules make a rack. More modules go to another tab (PER_RACK, below).
 */
import { clockAt, CLOCK_LIST } from '../../SUB MODULE - Studio-Clock.WBSps.ca/web/clock-list';
import { keepFootTitles, layoutFootTitles } from '../modules/foot-title';
import { blanksAll, type BlankJob, type Piece } from './rack-blanks';

import { REFERENCE_WIDTH, REFERENCE_HEIGHT, PER_RACK, rackLay, layWithLeast } from './rack-lay';
export { REFERENCE_WIDTH, REFERENCE_HEIGHT, PER_RACK } from './rack-lay';
/** The selector of a module. */
const MODULE_SELECTOR = '.wbs-mod, .dv-m498';
/**
 * The height that an insert rack's slot adds under a module, in pixels at zoom 1. It is 0 now: the RECEIVER is in the
 * module's own bottom screw (css/components/insert-rack.css .ir-rx-screw).
 */
const HAT = 0;
/** The selector of a bay (a container of pieces). */
const BAYS = '.wr-grid-card, .wbs-bay, .rc-top-monitoring-deck';

/**
 * A window with only some pieces of one rack (?popout&in=<stage>&only=<first>-<last>&across=<n>[&part=<n>]), or null.
 *
 * Why: a module or a rack in a window of its own (user, 2026-12-16, src/app/module-pop.ts). The numbers are the places
 * of the pieces in the stage (data-rack-at); `across` is the width of the rack that they came from, for the views that
 * lay their pieces out by it. `part` is one module of a piece of more modules (an S482 without its AMS-81s).
 */
export const ONLY = ((query) => {
  const onlyRange = /^(\d+)-(\d+)$/.exec(query.get('only') ?? '');
  if (onlyRange) return { stage: query.get('in') ?? '', from: +onlyRange[1], to: +onlyRange[2], across: +(query.get('across') ?? 0) || 10, part: query.has('part') ? +query.get('part')! : -1, model: '' };
  // ?model=M470B: the module of that model number, in whichever stage of the view holds it (the ACTIVE monitors of
  // the preservationalists, src/views/members/members-view.ts: each slot is the live module, user, 2026-12-19)
  const model = (query.get('model') ?? '').trim().toUpperCase();
  if (model) return { stage: '', from: -1, to: -1, across: 0, part: -1, model };
  // a clock at its own address (/M752C-D): the clocks view draws only that clock, and it fills the window too
  return clockAt(location.pathname, location.search) ? { stage: 'clocksStage', from: 0, to: CLOCK_LIST.length, across: 0, part: -1, model: '' } : null;
})(new URLSearchParams(location.search));
/** The least width, in modules, of a module that fills its own window from side to side. */
const LEAST_WIDENED_UNITS = 2;
/** The model number on a module's face (the right end of its top strip). */
export const modelOf = (module: Element): string => (module.querySelector(':scope > .wbs-mod-top > span:last-child, :scope > .dv-m498-top > span:last-child')?.textContent ?? '').trim().toUpperCase();
/** Gives the place of the piece in `all` that holds the module of model `model`, and which part of it; null: none. */
function placeOfModel(all: Piece[][], model: string): { at: number; part: number } | null {
  let at = 0;
  for (const spot of all.flat()) {
    const parts = partsOf(spot.element);
    if (!parts.length && modelOf(spot.element) === model) return { at, part: -1 };
    const found = parts.findIndex((module) => modelOf(module) === model);
    if (found >= 0) return { at, part: parts.length > 1 ? found : -1 };
    at++;
  }
  return null;
}
/** Gives the modules in a piece of more modules; none for a piece that is one module. */
const partsOf = (piece: Element): HTMLElement[] => (piece.matches(MODULE_SELECTOR) ? [] : [...piece.querySelectorAll<HTMLElement>(MODULE_SELECTOR)].filter((module) => !module.classList.contains('rack-blank') && !module.parentElement!.closest(MODULE_SELECTOR)));
/**
 * Gives where the piece around `el` is: its place, the number of the module in it (-1: the piece is one module), the module's width, and its rack (first place, last place, width).
 * Null when `el` is not in a fitted rack. Why: module-pop.ts opens a window for it.
 */
export function placeOf(element: Element): { at: number; part: number; units: number; rack: [number, number, number] } | null {
  const placed = element.closest<HTMLElement>('[data-rack-at]'), stage = placed?.closest('.rack-fitted');
  if (!placed || !stage) return null;
  const [at, row, placedUnits] = placed.dataset.rackAt!.split(',').map(Number);
  const mates = [...stage.querySelectorAll<HTMLElement>('[data-rack-at]')].map((entry) => entry.dataset.rackAt!.split(',').map(Number)).filter((place) => place[1] === row);
  const parts = partsOf(placed), part = parts.length > 1 ? parts.findIndex((mate) => mate.contains(element)) : -1;
  return { at, part, units: part < 0 ? placedUnits : units(parts[part], getComputedStyle(parts[part])), rack: [Math.min(...mates.map((mate) => mate[0])), Math.max(...mates.map((mate) => mate[0])), mates.reduce((total, mate) => total + mate[2], 0)] };
}

/** The module of each stage whose circuit board is open (pinPiece). */
const pins = new WeakMap<HTMLElement, { at: number; part: number }>();
/**
 * Puts one piece of a stage alone in slot 1 of a bucket of ten, at the size of that bucket, and hides the others; null:
 * the bucket as it was. It fits at once.
 *
 * Why: the circuit board of a module (src/modules/module-board.ts): "the module goes to rack position 1, then the
 * extended panel gets the rest of the screen" (user, 2026-12-04). The place, not the element, is kept: a view that
 * draws its module again keeps it in slot 1.
 */
export function pinPiece(stage: HTMLElement, place: { at: number; part: number } | null): void {
  if (place) pins.set(stage, { at: place.at, part: place.part }); else pins.delete(stage);
  stage.querySelectorAll('.rack-one-part').forEach((element) => element.classList.remove('rack-one-part'));
  stage.classList.toggle('rack-pinned', !!place);
  changed(stage);
  fit(stage, true);
}

/** Gives the width of a piece in modules: data-rack-units or --rack-units (CSS (Cascading Style Sheets)), else 1. */
function units(element: Element, cs: CSSStyleDeclaration): number {
  return Math.max(1, Math.round(+(element.getAttribute('data-rack-units') || cs.getPropertyValue('--rack-units') || 1)));
}

/** Gives the pieces of a bay: modules, or groups that stay together (with their width in modules). */
function atoms(bay: Element): Piece[] {
  const out: Piece[] = [];
  // A display: contents wrapper with data-rack-break (the Monitoring rack's IFBs: "then IFB (Interruptible Foldback) as a whole page") gives
  // the break to its first piece.
  let carry = '';
  const push = (piece: Piece) => { if (carry) { piece.rackBreak = carry; carry = ''; } out.push(piece); };
  const walk = (element: Element) => {
    for (const child of Array.from(element.children)) {
      if (child.classList.contains('rack-blank') || child.hasAttribute('data-rack-spare')) continue; // A spare shows only in the space of blanks.
      const cs = getComputedStyle(child);
      if (cs.display === 'none') continue;
      if (cs.display === 'contents') { carry = child.getAttribute('data-rack-break') || carry; walk(child); continue; }
      if (child.matches(MODULE_SELECTOR) || child.hasAttribute('data-rack-units')) { push({ element: child, units: units(child, cs) }); continue; }
      if (child.classList.contains('wr-wire-wrap')) {
        // The crosspoint table: the input module and one module for each output column.
        const columns = Array.from(child.querySelectorAll('thead tr:last-child > *')).filter((th) => getComputedStyle(th).display !== 'none').length;
        if (columns) push({ element: child, units: columns });
        continue;
      }
      const moduleCount = Array.from(child.querySelectorAll(MODULE_SELECTOR)).filter((module) => getComputedStyle(module).display !== 'none').reduce((total, module) => total + units(module, getComputedStyle(module)), 0);
      if (moduleCount) push({ element: child, units: moduleCount });
    }
  };
  walk(bay);
  return out;
}

/** The pieces of each bay at its last fit, with the key of that fit and the direct children of the bay then. */
const atomCache = new WeakMap<Element, { key: string; kids: Element[]; looks: string; pieces: Piece[] }>();
/** Gives the direct children of a bay that are not blanks. Why: the cache checks them without reading a style. */
const kidsOf = (bay: Element) => Array.from(bay.children).filter((child) => !child.classList.contains('rack-blank'));
/**
 * Gives the classes and widths of the pieces and of the direct children of a bay, without the classes of this file.
 * Why: rack-patch.ts can change the classes of a module in place (a class can hide it), with no change of the children.
 */
const looksOf = (elements: Element[]) => elements.map((element) => `${element.className}`.replace(/\brack-\S+/g, '') + (element.getAttribute('data-rack-units') ?? '')).join('|');
/**
 * Gives the pieces of a bay from the cache when nothing that can change them changed since the last fit, else null.
 *
 * Why: atoms() reads the computed style of each child (#86, a trace 2026-12-12: 10 forced layouts, 1.35 s in view
 * switches). The key holds the change count of the pieces (not of their sizes: a piece that only changes its size is
 * the same piece, XTM.WBSps.ca#352), the classes of the stage, the page and the theme, and the window size (a media
 * query can hide a piece). The check is cheap: the same direct children, and each piece still in
 * the bay. A copy is given, because the fit changes the width of a piece that grows.
 */
function cachedAtoms(bay: Element, key: string): Piece[] | null {
  const cached = atomCache.get(bay);
  if (!cached || cached.key !== key) return null;
  const kids = kidsOf(bay);
  if (kids.length !== cached.kids.length || kids.some((childIndex, index) => childIndex !== cached.kids[index])) return null;
  if (cached.pieces.some((piece) => !bay.contains(piece.element)) || looksOf([...kids, ...cached.pieces.map((piece) => piece.element)]) !== cached.looks) return null;
  return cached.pieces.map((piece) => ({ ...piece }));
}
/** Keeps the pieces of a bay for cachedAtoms (a copy). */
function keepAtoms(bay: Element, key: string, pieces: Piece[]): void {
  const kids = kidsOf(bay);
  atomCache.set(bay, { key, kids, looks: looksOf([...kids, ...pieces.map((piece) => piece.element)]), pieces: pieces.map((piece) => ({ ...piece })) });
}
/**
 * The classes of the page (on <html> or <body>) that no piece of a rack changes its size or its showing by. Why: a fit
 * and the reading of the pieces are done again when the page's classes change, and these come and go during use (a drag
 * of the racks, a member's screen clearing, the notice of a new version): XTM.WBSps.ca#352.
 */
const CLASSES_THAT_FIT_NOTHING = /^(rack-panning|xtm-clean|xtm-place-demo|xtm-panel-boot|pep-.*|from-google|from-site|has-new-version|tap-has-keys|rel-needle-on)$/;
/** Gives the classes of the page that a fit can depend on. */
const pageClasses = (): string => [...document.body.classList, '|', ...document.documentElement.classList].filter((name) => !CLASSES_THAT_FIT_NOTHING.test(name)).join(' ');
/** Gives the key of the pieces of a stage (see cachedAtoms). */
function atomKey(stage: HTMLElement): string {
  const own = Array.from(stage.classList).filter((name) => !name.startsWith('rack-')).join(' ');
  return [structureRevision.get(stage) ?? 0, own, pageClasses(), innerWidth, innerHeight].join('|');
}

/**
 * Gives the partner rack: in quadrants, the rack next to this one (quad-a ↔ quad-b), when it shows; in APK.audio,
 * the rack above or below it. Else null.
 *
 * Why: user, 2026-12-06: "spacing is not proper". When each rack was fitted alone, the modules of the two racks had
 * different widths and their columns did not align.
 */
function quadPartner(stage: HTMLElement): HTMLElement | null {
  const html = document.documentElement.classList;
  if (!html.contains('xtm-quad') && !html.contains('xtm-apk')) return null;
  const other = stage.classList.contains('quad-a') ? 'quad-b' : stage.classList.contains('quad-b') ? 'quad-a' : '';
  const partner = other ? document.querySelector<HTMLElement>(`.meter-unit.routing-unit.${other}`) : null;
  return partner && partner !== stage && partner.clientWidth > 0 ? partner : null;
}

/** Fits a stage again after a short delay (set by initialiseRackRatio). Why: a change of a piece's size calls it. */
let refit: (stage: HTMLElement) => void = () => {};
/** The last size of each piece. The first report of a piece (when the watch starts) is its size, not a change. */
const pieceSize = new WeakMap<Element, string>();
/** Watches the size of each piece, and fits the rack again when a piece changes size. */
const pieceSizes = new ResizeObserver((es) => es.forEach((observed) => {
  // The pieces of a hidden tab report 0 × 0. This is not a size. (A tab that shows again is not a change of its
  // pieces. Before, each show caused a full fit, and one more at the end of each rack's reveal.)
  if (!observed.contentRect.width || !observed.contentRect.height) return;
  const was = pieceSize.get(observed.target), now = `${Math.round(observed.contentRect.width)}x${Math.round(observed.contentRect.height)}`;
  pieceSize.set(observed.target, now);
  if (was === undefined || was === now) return;
  // A module, or a piece that says its own width, has the same place in the rack at any size. A group of modules may
  // hold another number of them now: its pieces are read again.
  const onePiece = observed.target.matches(MODULE_SELECTOR) || observed.target.hasAttribute('data-rack-units');
  const target = (observed.target as Element).closest<HTMLElement>('.meter-unit.routing-unit');
  // During the reveal: a mask has the width of its module, but not always its height (the inside of a module can be
  // higher than its empty face). The fit uses widths, so only a new width fits the rack again, after all the masks lift.
  if (target?.classList.contains('rack-revealing')) { if (was.split('x')[0] !== now.split('x')[0]) { resized.add(target); if (!onePiece) changed(target); } return; }
  // A module that comes out from its mask is not a change. The rack is fitted one time when all of them are out.
  if (target?.classList.contains('rack-fitted') && !target.classList.contains('rack-revealing')) { changed(target, !onePiece); refit(target); }
}));

/**
 * The selector of the panels that get a loading mask.
 *
 * Why: the rack builds up one module at a time under a loading mask (user, 2026-12-11: "the racks render MANY MANY MANY
 * of the same elements … it could render one, copy it paste it render the others one at a lime lifting the loading
 * mask"; #66 #67: the first frame of a shown rack was one layout of all its modules, 0.3-2.6 s).
 * - While a stage is hidden, each of its modules except the first has .rack-mask (css/components/wbs-modules.css):
 *   content-visibility: hidden. Thus the browser styles and lays out only the empty panel at the module's size.
 * - When the stage shows, the rack is fitted on those panels at once (the rails, to scale). Then the masks lift in
 *   order, a few in each frame (1, then 2 × as many, up to 8, while the frames stay fast). The rack is fitted one
 *   more time at the end.
 * - Nothing is built again: each module keeps its elements, its listeners and its state under the mask.
 */
const PANEL_SELECTOR = '.wbs-mod, .dv-m498, [data-rack-units]';

/**
 * The nodes that swapPiece() put in or took out. Why: the mutation watch ignores them, so that no fit follows.
 */
const quiet = new WeakSet<Node>();
/** The selector of the elements that keep their fit state in a swap. */
const FIT_PIECES = '.wbs-mod, .dv-m498, [data-rack-units], .ir-slot';
/**
 * Replaces a module that was drawn again (src/modules/rack-patch.ts). The new module gets the place of the old one
 * as this file left it (its tab, spill, width, mask).
 *
 * Why: the swap is not a change of the rack's pieces, so no fit follows (#66: each TAP poll built a full rack again
 * and fitted it again, approximately 0.3 s). A new size still causes a fit (pieceSizes).
 */
export function swapPiece(old: Element, nu: Element): void {
  const oldParts = [old, ...old.querySelectorAll(FIT_PIECES)], freshParts = [nu, ...nu.querySelectorAll(FIT_PIECES)];
  if (oldParts.length === freshParts.length) oldParts.forEach((oldPart, index) => {
    const fresh = freshParts[index] as HTMLElement, oh = oldPart as HTMLElement;
    for (const name of ['rack-spill', 'rack-grown', 'rack-mask']) fresh.classList.toggle(name, oh.classList.contains(name));
    if (oh.dataset.rackPage !== undefined) fresh.dataset.rackPage = oh.dataset.rackPage;
    if (oh.dataset.rackSeen !== undefined) fresh.dataset.rackSeen = oh.dataset.rackSeen; // (no fit follows a swap to mark it again)
    if (oh.dataset.rackAt !== undefined) fresh.dataset.rackAt = oh.dataset.rackAt;
    if (oh.style.width && !fresh.style.width) { fresh.style.width = oh.style.width; fresh.style.minWidth = oh.style.minWidth; }
  });
  quiet.add(old); quiet.add(nu);
  // The cached pieces of its bays name the old element: they are read again at the next fit.
  for (let ancestor = old.parentElement?.closest(BAYS); ancestor; ancestor = ancestor.parentElement?.closest(BAYS)) atomCache.delete(ancestor);
  const was = pieceSize.get(old);
  if (was !== undefined) pieceSize.set(nu, was); // The same size: not a change.
  old.replaceWith(nu);
  if (nu.parentElement?.matches(BAYS)) pieceSizes.observe(nu);
  // Drawn again, its title is one plain line, and no fit follows that lays it out (VARIABLE F…): keep the old layout.
  if (!keepFootTitles(old, nu)) footTitlesSoon(nu as HTMLElement);
}
/** The frame request of the reveal of each stage. */
const reveals = new WeakMap<HTMLElement, number>();
/** The stages whose modules changed size during the reveal. They are fitted again at the end. */
const resized = new WeakSet<HTMLElement>();
/** Puts .rack-mask on each module of a hidden stage, except the first. Why: the next show is fast (see PANEL_SELECTOR). */
function maskPanels(stage: HTMLElement): void {
  const cancel = reveals.get(stage);
  if (cancel) { cancelAnimationFrame(cancel); reveals.delete(stage); }
  stage.classList.remove('rack-revealing');
  let first = true;
  for (const element of stage.querySelectorAll<HTMLElement>(PANEL_SELECTOR)) {
    // Only a whole module (not a part in a module). Never a blank, a spare or the router's crosspoint table.
    if (element.classList.contains('rack-blank') || element.hasAttribute('data-rack-spare') || element.parentElement?.closest('.wbs-mod, .dv-m498, [data-rack-units], .wr-wire-wrap')) continue;
    if (first) { first = false; element.classList.remove('rack-mask'); continue; } // The first module is drawn fully.
    element.classList.add('rack-mask');
  }
}
/** Removes the masks of a stage in order, a few in each frame, then fits again if needed. Why: see PANEL_SELECTOR. */
function liftMasks(stage: HTMLElement): void {
  if (reveals.has(stage) || !stage.querySelector('.rack-mask')) return;
  stage.classList.add('rack-revealing');
  resized.delete(stage);
  let batch = 1, last = performance.now();
  const step = () => {
    const now = performance.now();
    // A fast frame: 2 × as many the next time. A slow frame: half.
    batch = now - last < 24 ? Math.min(8, batch * 2) : Math.max(1, batch >> 1);
    last = now;
    const left = stage.querySelectorAll<HTMLElement>('.rack-mask');
    const out: HTMLElement[] = [];
    let moved = 0;
    for (const element of left) {
      element.classList.remove('rack-mask');
      out.push(element);
      // A module on another tab (display: none) costs nothing, so it is not counted.
      if (!element.closest('.rack-spill') && ++moved >= batch) break;
    }
    // A module comes out with its name whole, in the layout that this frame needs for it anyway (XTM (Ward-Beck XTM console) #163: the names
    // stood cut, "VARIABLE F…", until the last module was out).
    if (out.length) layoutFootTitles(...out);
    if (stage.querySelector('.rack-mask')) { reveals.set(stage, requestAnimationFrame(step)); return; }
    reveals.delete(stage);
    stage.classList.remove('rack-revealing');
    // The rack was fitted on the masks, each at its module's size. Fit again only if a module came out at another size
    // (#66: a full fit at the end was a 0.3 s frame).
    if (resized.has(stage)) { resized.delete(stage); changed(stage, false); fit(stage); }
    // The parts that measure their modules (insert-rack.ts fitVuMeters) measure them now.
    stage.dispatchEvent(new CustomEvent('rack-revealed'));
  };
  // Start one frame after the switch. The switch's own frame (the fit of the footer and side keys, the foot titles)
  // measures the rack on its masks, not while modules come out under it.
  reveals.set(stage, requestAnimationFrame(() => { last = performance.now(); reveals.set(stage, requestAnimationFrame(step)); }));
}

/**
 * The change count of the pieces of each stage. It goes up when a piece is added, removed or resized.
 */
const pieceRev = new WeakMap<HTMLElement, number>();
/** Gives the outer bays of a stage (a bay in a bay is a part of its piece). */
const baysOf = (stage: HTMLElement) => Array.from(stage.querySelectorAll(BAYS)).filter((ancestor) => !ancestor.parentElement?.closest(BAYS));
/** The signature of the last fit of each stage. */
const fitSignature = new WeakMap<HTMLElement, string>();
/** The change count of the pieces themselves (added, removed, pinned, a group resized, the theme): not of their sizes. */
const structureRevision = new WeakMap<HTMLElement, number>();
/** Increments the change count of a stage; `pieces` false: only a size changed, the pieces are the same. */
const changed = (stage: HTMLElement, pieces = true) => {
  pieceRev.set(stage, (pieceRev.get(stage) ?? 0) + 1);
  if (pieces) structureRevision.set(stage, (structureRevision.get(stage) ?? 0) + 1);
};
/**
 * Gives the signature of a fit: the size, the tab, the partner rack, the theme, the layout classes and the change count.
 *
 * Why: a fit with the same signature as the last one has nothing to do (#67, a trace 2026-12-11: each click fitted the
 * same rack again, and each fit caused some forced layouts of the full page).
 */
function signatureOf(stage: HTMLElement, width: number, height: number): string {
  const partner = quadPartner(stage);
  return [width, height, stage.dataset.rackPage ?? '', stage.dataset.rackSpan ?? '', stage.dataset.rackAlign ?? '', partner?.dataset.rackZn ?? '',
    pieceRev.get(stage) ?? 0, pageClasses()].join('|');
}

/** The stages (and the modules drawn again, swapPiece) that need their foot titles laid out in the next frame. */
const titlesDue = new Set<HTMLElement>();
let titlesFrame = 0;
/**
 * Lays out the foot titles of the modules on the line of the screw, one time in each frame for each stage, after
 * its layout (src/modules/foot-title.ts). A module under its mask gets its title as it comes out (liftMasks).
 */
function footTitlesSoon(stage: HTMLElement): void {
  titlesDue.add(stage);
  titlesFrame ||= requestAnimationFrame(() => { titlesFrame = 0; const ss = [...titlesDue]; titlesDue.clear(); layoutFootTitles(...ss); });
}

/**
 * Fits a stage: the zoom, the rows, the tabs, the spill, the grown pieces, the blanks and the reveal. It sends
 * 'rack-pages' when the number of tabs changes.
 *
 * Why: this is the layout of The Rack. `force` fits also when the signature is the same (the partner rack).
 */
/** The smallest size of the modules, against the largest, that a pop-out takes to fill its window with more rows. */
const POP_KEEP = 0.85;
/**
 * Gives the room of a stage for its racks: its size less the width kept free at its right (data-rack-reserve, pixels).
 *
 * Why: the pinned strips stand in that room, over the stage's right padding (src/app/switcher/pinned-dock.ts, XTM #441).
 */
function roomOf(stage: HTMLElement, size: readonly [number, number]): readonly [number, number] {
  const reserve = +(stage.dataset.rackReserve || 0);
  return reserve > 0 ? [Math.max(0, size[0] - reserve), size[1]] : size;
}

/**
 * Lays a bucket in a window of its own (?popout) in rows that fill the window, or null: the usual fit.
 *
 * Why: the user asked for it (user, 2026-12-19, LEITCH (Leitch Technology) CLOCKS popped out: "make the same bucket take up the screen space
 * in a pop out", "the desk clock should drop below and so should the timer", "the timer should be near the keyboard
 * right"). The widest pieces go first, in as many rows as keep the modules at POP_KEEP of their largest size; each row
 * keeps the bucket's order (the desk clock left of the timer), a shorter row to the right, without blanks. Only the
 * bucket on screen (`shown`) of one bay, without groups or breaks; never one module or a lone panel (`skip`).
 */
function popRows(bays: Element[], pieces: Piece[][], shown: (piece: Piece) => boolean, width: number, height: number, unitHeight: number, skip: boolean): { rows: number; zoom: number } | null {
  // what an earlier fit of this window set
  for (const bay of bays) { bay.classList.remove('rack-pop-rows'); (bay as HTMLElement).style.removeProperty('--rack-pop-w'); }
  for (const piece of pieces.flat()) { const element = piece.element as HTMLElement; if (element.dataset.popOrder) { element.style.order = ''; delete element.dataset.popOrder; } }
  const lit = pieces.map((ps, index) => [ps.filter(shown), index] as const).filter(([ps]) => ps.length);
  if (skip || lit.length !== 1 || !document.documentElement.classList.contains('xtm-popout')) return null;
  const [flat, bayAt] = lit[0];
  const total = flat.reduce((total, piece) => total + piece.units, 0);
  if (flat.length < 2 || total > PER_RACK || flat.some((piece) => piece.element.hasAttribute('data-rack-group') || (piece.rackBreak ?? piece.element.getAttribute('data-rack-break')))) return null;
  // widest first; the rows cut that list where the widest row is the narrowest
  const wide = flat.map((piece, index) => ({ p: piece, i: index })).sort((total, bay) => bay.p.units - total.p.units || total.i - bay.i);
  const cut = (rows: number) => {
    for (let cap = Math.max(...flat.map((piece) => piece.units)); ; cap++) {
      const rowOf: number[] = [];
      let row = 0, used = 0;
      for (const { p: piece } of wide) { if (used + piece.units > cap) { row++; used = 0; } used += piece.units; rowOf.push(row); }
      if (row < rows) return { rows: row + 1, cap, rowOf };
    }
  };
  const tries = Array.from({ length: Math.min(4, flat.length) }, (_, tryIndex) => {
    const next = cut(tryIndex + 1);
    return { ...next, z: Math.min(width / (next.cap * REFERENCE_WIDTH) * 0.999, height / (next.rows * unitHeight)) };
  });
  const top = Math.max(...tries.map((attempt) => attempt.z));
  const pick = tries.filter((picked) => picked.z >= top * POP_KEEP).reduce((total, picked) => (picked.rows > total.rows ? picked : total));
  if (pick.rows < 2) return null;
  wide.forEach(({ p: piece, i: index }, sortedIndex) => { const element = piece.element as HTMLElement; element.style.order = String(pick.rowOf[sortedIndex] * 100 + index); element.dataset.popOrder = '1'; });
  const bay = bays[bayAt] as HTMLElement;
  bay.classList.add('rack-pop-rows');
  bay.style.setProperty('--rack-pop-w', `${pick.cap * REFERENCE_WIDTH}px`);
  return { rows: pick.rows, zoom: pick.z };
}

function fit(stage: HTMLElement, force = false, size?: readonly [number, number]): void {
  const [width, height] = size ?? roomOf(stage, [stage.clientWidth, stage.clientHeight]);
  if (width && height) {
    const signature = signatureOf(stage, width, height);
    // It shows again as it was fitted (the same size, tab, theme and modules): lift the masks and measure nothing
    // (#66: each view that opened fitted its rack again, approximately 80 milliseconds of its first frame).
    if (!force && stage.classList.contains('rack-fitted') && fitSignature.get(stage) === signature) {
      if (stage.querySelector('.rack-mask')) liftMasks(stage);
      return;
    }
    fitSignature.set(stage, signature);
  }
  if (!width || !height) {
    maskPanels(stage);
    // Hidden: keep the fit (its blanks, tabs and sizes stay). Fit again on show only if the inputs of the fit changed
    // (signatureOf: a module that changed while hidden increments pieceRev). A stage that names its tabs puts them in the
    // menu now (user, 2026-12-05: CAPTURE "should be two tabs": SPROCKETS and `MAG` WRITER before the recorder opens).
    const named = stage.dataset.rackPageNames?.split('|').length ?? 0;
    if (named > 1 && !stage.dataset.rackPages) {
      stage.dataset.rackPages = String(named);
      stage.dispatchEvent(new CustomEvent('rack-pages', { bubbles: true, detail: { pages: named, shown: onShow.has(stage) } }));
    }
    return;
  }
  const bays = baysOf(stage);
  // The pieces of the last fit, when nothing changed that can change them (another tab, the partner rack, a new size of
  // the stage only). Else measure again what an earlier tab hid.
  const key = atomKey(stage);
  const kept = bays.map((bay) => cachedAtoms(bay, key));
  const fresh = kept.some((found) => !found);
  if (fresh) stage.querySelectorAll('.rack-spill').forEach((element) => element.classList.remove('rack-spill'));
  // A module with its RECEIVER under it (an insert rack, css/components/insert-rack.css --ir-hat) is not made smaller
  // for it: a row then has the height of a module plus the receiver.
  // A stage of shorter modules (data-rack-h: the Transmitters are half height, two rows) holds more rows.
  const unitHeight = REFERENCE_HEIGHT * (+(stage.dataset.rackH || 1) || 1) + (stage.querySelector('.ir-slot') ? HAT : 0);
  // A stage over two racks (data-rack-span="2", the two tabs of one view in APK.audio): lay it out for the height of
  // one rack, and show that many tabs one above the other.
  const span = Math.max(1, +(stage.dataset.rackSpan || 1) || 1);
  // Settings over both racks is one bay of rows: each row also gives up the metal rail over it (css/components/apk-layout.css)
  const Hr = height / span - (span > 1 && stage.id === 'settingsStage' ? 12 : 0);
  // Ten modules across (a very small amount less, so that ten always fit in one line). As many racks down as fit at
  // that size, and never higher than the stage.
  const across = (across: number) => rackLay(width, Hr, unitHeight, across);
  // A rack splits only at its centre (user, 2026-12-04: "5 and 5 split … always have a center split point"). In a
  // high, narrow window, a rack of ten shows as two rows of five when the halves are bigger. Never 6 + 4, and never a
  // very small row of ten. A tab then holds whole racks (rows in pairs).
  // A single panel at its own address (lower-unit-switcher.ts PANEL): a rack of one, as large as the window allows.
  const lone = document.documentElement.classList.contains('xtm-panel');
  let lay = across(lone ? +(stage.querySelector('[data-rack-units]')?.getAttribute('data-rack-units') ?? 1) || 1 : PER_RACK);
  const half = across(PER_RACK / 2);
  if (!lone && half.rows >= 2) {
    half.rows -= half.rows % 2;
    if (half.z > lay.z) lay = half;
  }
  // (a bucket with the pinned strips beside it keeps the modules across that it had: data-rack-least, pinned-dock.ts)
  lay = layWithLeast(lay, lone ? 0 : +(stage.dataset.rackLeast || 0), width, Hr, unitHeight);
  // Put each piece of the stage, in order, into rows of `lay.n` (racks of ten, or their halves). A tab holds `rows`.
  const all = fresh ? bays.map(atoms) : kept as Piece[][];
  if (fresh) bays.forEach((bay, index) => keepAtoms(bay, key, all[index]));
  // A window of its own (ONLY): only its pieces, all in one row as wide as they are; the others stay hidden.
  const pin = pins.get(stage);
  const byModel = !pin && ONLY?.model ? placeOfModel(all, ONLY.model) : null;
  const solo = pin ? { from: pin.at, to: pin.at, part: pin.part, across: 0 }
    : byModel ? { from: byModel.at, to: byModel.at, part: byModel.part, across: 0 }
    : ONLY?.model ? { from: -1, to: -1, part: -1, across: 0 } // a stage without that module shows none
    : ONLY?.stage === stage.id ? ONLY : null;
  let at = 0;
  const pieces = all.map((ps) => ps.filter((piece) => {
    const index = at++, mine = !solo || (index >= solo.from && index <= solo.to);
    if (!mine) piece.element.classList.add('rack-spill');
    if (pin) (piece.element as HTMLElement).dataset.rackAt ??= [index, 0, piece.units].join(); // a bucket drawn again while a board is open
    return mine;
  }));
  // One module of a piece: the other modules of the piece are hidden, and the piece is as wide as that module.
  const one = solo && solo.part >= 0 ? pieces.flat()[0] : undefined;
  if (one) {
    const parts = partsOf(one.element);
    parts.forEach((module, index) => module.classList.toggle('rack-spill', index !== solo!.part));
    one.element.classList.add('rack-one-part');
    if (parts[solo!.part]) one.units = units(parts[solo!.part], getComputedStyle(parts[solo!.part]));
  }
  if (pin) lay = { n: PER_RACK, rows: 1, z: Math.min(width / (PER_RACK * REFERENCE_WIDTH) * 0.999, Hr / unitHeight) };
  else if (solo) { const count = pieces.flat().reduce((total, piece) => total + piece.units, 0) || 1; lay = { n: count, rows: 1, z: Math.min(width / (count * REFERENCE_WIDTH) * 0.999, Hr / unitHeight) }; }
  let { rows, z: zoom } = lay;
  // A bank that is too low for its racks of ten to fill its width (the height sets the module size) is filled with
  // modules, not blanks: as many as fit across. Only what the full bank cannot hold goes to another tab
  // (user, 2026-12-04: "the bottom half of the screen should be modules in the whole bank … it could be everything at once").
  if (!solo) lay.n = Math.max(lay.n, Math.floor(width / (REFERENCE_WIDTH * zoom) + 0.01));
  // The modules across a rack, for a view that lays its pieces out by it (the CONSOLE's banks per rack, user,
  // 2026-12-14: "if there are this many module spaces... fill it with the others"): 'rack-across' when it changes.
  const wide = solo?.across ?? lay.n;
  if (!pin && stage.dataset.rackAcross !== String(wide)) {
    stage.dataset.rackAcross = String(wide);
    stage.dispatchEvent(new CustomEvent('rack-across', { bubbles: true, detail: { n: wide } }));
  }
  const pageOf = new Map<Piece, number>();
  const rowOf = new Map<Piece, number>();
  const rowUsed: number[] = [];
  let rack = 0, used = 0;
  // A group (data-rack-group, the groups of transmitters) fills the space that the group before it left (user,
  // 2026-12-06: "fill the empty space with the next group of transmitters"). It starts its own tab only when the rest
  // of this tab cannot hold all of it (and a full tab can).
  const flat = pieces.flat(), perPage = rows * lay.n;
  const groupUnits = (from: number) => {
    let used = flat[from].units;
    for (let nextIndex = from + 1; nextIndex < flat.length && !flat[nextIndex].element.hasAttribute('data-rack-group'); nextIndex++) used += flat[nextIndex].units;
    return used;
  };
  pieces.forEach((ps, index) => {
    // A bay with data-rack-break="page" starts its own tab (SPROCKETS: the M411s on `MAG` WRITER).
    if (bays[index].getAttribute('data-rack-break') === 'page' && ps.length && (used || rack % rows)) {
      rack = (Math.floor(rack / rows) + 1) * rows; used = 0;
    }
    for (const piece of ps) {
      // A piece with data-rack-break="page" also starts its own tab (DATA 2: the 4D, 5D and EXAMINER).
      if ((piece.rackBreak ?? piece.element.getAttribute('data-rack-break')) === 'page' && (used || rack % rows)) {
        rack = (Math.floor(rack / rows) + 1) * rows; used = 0;
      }
      if (piece.element.hasAttribute('data-rack-group') && (used || rack % rows)) {
        const groupSize = groupUnits(flat.indexOf(piece)), taken = (rack % rows) * lay.n + used;
        if (taken + groupSize > perPage && groupSize <= perPage) { rack = (Math.floor(rack / rows) + 1) * rows; used = 0; }
      }
      // data-rack-break="rack" starts its own rack (user, 2026-12-06: COMPRESSOR and FILTERS "2 racks of 4 …
      // 8 modules each rack"). The rest of the row is blanks.
      if (used && (used + piece.units > lay.n || (piece.rackBreak ?? piece.element.getAttribute('data-rack-break')) === 'rack')) { rack++; used = 0; }
      used += piece.units;
      pageOf.set(piece, Math.floor(rack / rows));
      rowOf.set(piece, rack);
      rowUsed[rack] = used;
    }
  });
  const pages = pieces.flat().length ? Math.floor(rack / rows) + 1 : 1;
  // The groups give the names of the tabs that they start on (TONES · SPITTERS …). The first group on a tab is its
  // source (lower-unit-switcher.ts txSource).
  const grouped = flat.filter((piece) => piece.element.hasAttribute('data-rack-group'));
  if (grouped.length && !pin) {
    const names: string[][] = Array.from({ length: pages }, () => []), keys: string[] = Array(pages).fill('');
    for (const piece of grouped) {
      const pageNumber = pageOf.get(piece)!;
      names[pageNumber].push(piece.element.getAttribute('data-rack-group-name') || piece.element.getAttribute('data-rack-group')!);
      keys[pageNumber] ||= piece.element.getAttribute('data-rack-group')!;
    }
    // A stage that numbers its tabs by range (data-rack-group-range="RECEIVERS"): each tab its first and last number,
    // RECEIVERS 1-2 · 3-4 …, the number keys (data-rack-page-nums) the ranges (user, 2026-12-13: "receivers 1-8 and 9-16")
    const prefix = stage.dataset.rackGroupRange;
    const range = (names: string[]) => (names.length > 1 ? `${names[0]}-${names[names.length - 1]}` : names[0] ?? '');
    // A name once a tab (two groups of one name on a tab: METERS · METERS), and a tab whose name an earlier tab has is
    // numbered (SETTINGS' chart rack run over: METERS, METERS 2; as a named tab run over, RAV2SAP 2; issue #148)
    const seen = new Map<string, number>();
    const own = (names: string[]) => {
      const text = [...new Set(names)].join(' · ');
      if (!text) return text;
      const seenCount = (seen.get(text) ?? 0) + 1;
      seen.set(text, seenCount);
      return seenCount > 1 ? `${text} ${seenCount}` : text;
    };
    const label = prefix ? names.map((names) => `${prefix} ${range(names)}`).join('|') : names.map(own).join('|');
    if (prefix) stage.dataset.rackPageNums = names.map(range).join('|');
    if (stage.dataset.rackPageNames !== label) { stage.dataset.rackPageNames = label; stage.dataset.rackPages = ''; }
    stage.dataset.rackPageGroups = keys.join('|');
  }
  // A short rack (less than ten modules, all in one row) has no blanks and grows into the height that it leaves empty
  // (user, 2026-12-05: "when zoomed out this far a blank space can be dropped so the vertical space is grown").
  // The same on each tab when each tab is one short row (DATA | DATA 2: a tab that breaks early is not a rack of blanks).
  const racksOn = new Map<number, Set<number>>(), widest = new Map<number, number>();
  pageOf.forEach((pageNumber, piece) => {
    if (!racksOn.has(pageNumber)) racksOn.set(pageNumber, new Set());
    racksOn.get(pageNumber)!.add(rowOf.get(piece)!);
    widest.set(pageNumber, (widest.get(pageNumber) ?? 0) + piece.units);
  });
  const longest = Math.max(0, ...widest.values());
  if (!pin && longest && longest < lay.n && [...racksOn.values()].every((rowSet) => rowSet.size === 1)) {
    const grown = Math.min(width / (longest * REFERENCE_WIDTH) * 0.999, Hr / unitHeight);
    if (grown > zoom) { zoom = grown; rows = 1; }
  }
  // Quadrants: the two racks side by side use one module height, the smaller of the two (user, 2026-12-05: "the
  // modules should be the same height"). Each keeps its own size in rackZn, and the other is fitted again to match.
  stage.dataset.rackZn = zoom.toFixed(4);
  const partner = quadPartner(stage);
  if (partner?.dataset.rackZn) zoom = Math.min(zoom, +partner.dataset.rackZn);
  const page = pin ? 0 : Math.min(Math.max(0, +(stage.dataset.rackPage || 0)), pages - 1);
  const showing = (pageNumber: number | undefined) => pageNumber !== undefined && pageNumber >= page && pageNumber < page + span;
  // a window of its own fills the window with the bucket that it shows
  const popped = popRows(bays, pieces, (piece) => showing(pageOf.get(piece)), width, Hr, unitHeight, !!pin || lone || span > 1 || (!!solo && solo.part >= 0));
  if (popped) { zoom = popped.zoom; rows = popped.rows; }
  // (toggle: with the pieces from the cache, a piece of the last tab still has its .rack-spill. A toggle to the same
  // state writes nothing.)
  pageOf.forEach((pageNumber, piece) => { piece.element.classList.toggle('rack-spill', !showing(pageNumber)); });
  // Each piece says that a fit has given it a tab. Why (XTM#170): a module with no .rack-spill is on the shown tab only
  // after a fit that had it; before that, FADER ROUTE took all 16 banks as shown and built them all (+45,000 elements).
  pageOf.forEach((_, piece) => { const element = piece.element as HTMLElement; if (!element.dataset.rackSeen) element.dataset.rackSeen = '1'; });
  // Each piece tells its tab (lower-unit-switcher.ts: the tabs of the announcers go to TURRETS).
  if (!pin) pageOf.forEach((pageNumber, piece) => { (piece.element as HTMLElement).dataset.rackPage = String(pageNumber); });
  // Each piece tells its place, its rack (two rows of five are one rack) and its width (placeOf).
  if (!solo) flat.forEach((piece, index) => { (piece.element as HTMLElement).dataset.rackAt = [index, lay === half ? rowOf.get(piece)! >> 1 : rowOf.get(piece)!, piece.units].join(); });
  // One module alone in a window of its own fills it from side to side (user, 2027-01-02: "any pop out should be huge").
  // A module one unit wide is a strip: it is as high as the window already, and a wide fader is no fader.
  if (ONLY && !pin && solo && flat.length === 1 && flat[0].units >= LEAST_WIDENED_UNITS) {
    const alone = (solo.part >= 0 ? partsOf(flat[0].element)[solo.part] : flat[0].element) as HTMLElement | undefined;
    alone?.classList.add('rack-alone');
    alone?.style.setProperty('--rack-alone', `${Math.floor(width / zoom)}px`);
  }
  // A piece that can grow (data-rack-grow="5": the screen of the MICROCOM III, user, 2026-12-05: "if the space allows,
  // make the terminal larger") takes the free whole modules of its row, up to that number.
  for (const piece of pieces.flat()) {
    const element = piece.element as HTMLElement, maximum = +(element.dataset.rackGrow || 0);
    if (!maximum) continue;
    const row = rowOf.get(piece)!;
    const extra = showing(pageOf.get(piece)) ? Math.max(0, Math.min(maximum - piece.units, lay.n - rowUsed[row])) : 0;
    rowUsed[row] += extra;
    piece.units += extra;
    const width = extra ? `${REFERENCE_WIDTH * piece.units}px` : '';
    element.style.width = width; element.style.minWidth = width;
    element.classList.toggle('rack-grown', !!extra);
  }
  const onPage = pieces.map((ps) => ps.filter((piece) => showing(pageOf.get(piece))));
  const shown = onPage.map((ps) => ps.map((piece) => piece.units));
  // A bay with nothing on this tab takes no space (SPROCKETS: the bay of the machine on `MAG` WRITER).
  bays.forEach((bay, index) => { bay.classList.toggle('rack-spill', !!all[index].length && !shown[index].length); });
  stage.style.setProperty('--rack-z', zoom.toFixed(4));
  stage.dataset.rackZ = zoom.toFixed(4);
  if (partner && Math.abs(+(partner.dataset.rackZ || 0) - zoom) > 1e-3) fit(partner, true);
  stage.style.setProperty('--rack-rows', String(rows * span));
  stage.classList.toggle('rack-cascade', rows * span > 1);
  // Over two racks, a bay fills only the tabs that it shows (SPROCKETS at the top, its blanks in the rows of one rack,
  // the bay of `MAG` WRITER under it). A single bay over both racks gets the rows of both.
  const lit = onPage.filter((ps) => ps.length).length;
  // …and each bay then has the height of one rack (css/components/wbs-modules.css .rack-span-bays).
  stage.classList.toggle('rack-span-bays', span > 1 && lit > 1);
  stage.style.setProperty('--rack-span', String(span));
  const bayRows = onPage.map((ps) => (span > 1 && lit > 1 ? rows * Math.max(1, new Set(ps.map((piece) => pageOf.get(piece))).size) : rows * span));
  // (a window of its own has no blanks: its modules stand in the middle, css/components/popout.css)
  const job: BlankJob = { bays, pieces: solo || popped ? onPage.map(() => []) : onPage, cap: Math.max(1, Math.floor(width / (REFERENCE_WIDTH * zoom) + 0.01)), rowsOf: bayRows, align: stage.dataset.rackAlign };
  // In a flush of many stages, the blanks of all the stages are put in together, then the rest of each fit (see batch).
  if (batch) batch.push({ stage, job, tail: () => fitTail(stage, bays, pages) });
  else { blanksAll([job]); fitTail(stage, bays, pages); }
}

/**
 * The end of a fit, after its blanks: the size watch, the foot titles, the reveal and the 'rack-pages' event.
 * Why: a separate function, so that flushDue can run it after the blanks of all the stages (see batch).
 */
function fitTail(stage: HTMLElement, bays: Element[], pages: number): void {
  // A piece that draws late (the lanes of the data tab) fits the rack again when its size is stable.
  bays.forEach((bay) => Array.from(bay.children).forEach((child) => { if (!child.classList.contains('rack-blank')) pieceSizes.observe(child); }));
  // The foot titles of the modules on the line of the screw, after this layout is drawn (src/modules/foot-title.ts).
  footTitlesSoon(stage);
  // The rails show already. Now show the inside of the rack, at its scale (css/components/wbs-modules.css).
  stage.classList.add('rack-fitted');
  // Then the modules come out from their masks.
  liftMasks(stage);
  // Show a single panel now, at its size (index.html hides it until its first fit).
  if (document.documentElement.classList.contains('xtm-panel-boot') && stage.offsetWidth) {
    requestAnimationFrame(() => document.documentElement.classList.remove('xtm-panel-boot'));
  }
  if (stage.dataset.rackPages !== String(pages) && !pins.has(stage)) {
    stage.dataset.rackPages = String(pages);
    stage.dispatchEvent(new CustomEvent('rack-pages', { bubbles: true, detail: { pages, shown: onShow.has(stage) } }));
  }
}

/**
 * While flushDue fits many stages: the blanks and the end of each fit, done after all the fits. Else null.
 *
 * Why: XTM.WBSps.ca#46 (perf-launch, 2026-12-13): each fit read styles and sizes after the fit before it wrote. Each
 * stage then cost one forced style recalc and layout of the whole page for its pieces (atoms) and one for its blanks:
 * 1.1-2.0 s at launch, the largest cost left. Now flushDue reads the pieces of all the stages first (primeAtoms), the
 * fits only write, and the blanks of all of them read in one layout (rack-blanks.ts blanksAll).
 */
let batch: { stage: HTMLElement; job: BlankJob; tail: () => void }[] | null = null;

/**
 * Reads the pieces of each stage that a fit will measure again, all together: first all the writes (each piece shows
 * again, as fit does before atoms), then all the reads (one style recalc). The fits then find them in the cache.
 * Why: see batch.
 */
function primeAtoms(ss: HTMLElement[], sizes: (readonly [number, number])[]): void {
  const todo: { bays: Element[]; key: string; stage: HTMLElement }[] = [];
  ss.forEach((stage, index) => {
    const [width, height] = sizes[index];
    if (!width || !height) return; // Hidden: fit measures nothing.
    if (stage.classList.contains('rack-fitted') && fitSignature.get(stage) === signatureOf(stage, width, height)) return; // Shown as fitted.
    const bays = baysOf(stage), key = atomKey(stage);
    if (bays.every((bay) => cachedAtoms(bay, key))) return;
    todo.push({ bays, key, stage });
  });
  todo.forEach(({ stage }) => stage.querySelectorAll('.rack-spill').forEach((element) => element.classList.remove('rack-spill')));
  todo.forEach(({ bays, key }) => bays.forEach((bay) => keepAtoms(bay, key, atoms(bay))));
}

/** The stages to fit after the next layout (fitSoon). */
const due = new Set<HTMLElement>();
/**
 * The stages that the switcher showed (showRackPage) and that are not fitted yet. Why: their 'rack-pages' event says
 * shown: true. Then lower-unit-switcher.ts knows that the tabs came from the show, as when the fit was inside setMode.
 */
const onShow = new WeakSet<HTMLElement>();
/** The ResizeObserver of the stages (set by initialiseRackRatio). Its callback comes after the layout, before the paint. */
let post: ResizeObserver | null = null;
/** True while flushDue fits. Why: a fit that a fit causes (a setMode from 'rack-pages') goes into the same loop. */
let flushing = false;
/** The frame request of the fall-back flush. */
let dueFrame = 0;
/**
 * Fits a stage after the next layout and before the paint, with the other stages of that frame.
 *
 * Why: #86 (a trace 2026-12-12): each view switch fitted its racks inside the click, at once after the switch wrote
 * its classes. Each read of a size then forced a style recalc and a layout of the full page (median 164 milliseconds a switch).
 * Now the switch only writes. The browser lays out one time, and the ResizeObserver callback (after the layout,
 * before the paint) fits all the stages: all the sizes are read first, then each fit writes. The rule "fit before the
 * paint" stays (user, 2026-12-04: "NO rendering or effects" between tabs): no frame shows the rack at its old fit.
 * - observe() again makes the observer report the stage after the next layout, also when its size is the same.
 * - A hidden stage (0 × 0) gets no report. The fall-back frame fits it (only its masks, see fit).
 */
function fitSoon(stage: HTMLElement): void {
  due.add(stage);
  if (flushing) return;
  if (!post) { flushDue(); return; }
  post.observe(stage);
  dueFrame ||= requestAnimationFrame(() => { dueFrame = 0; flushDue(); });
}
/**
 * Fits all the stages in `due`: first all the sizes (one layout), then the fits. A fit that asks for more fits
 * (a 'rack-pages' listener that sets the view again) adds to `due`, and the loop fits them too.
 *
 * Why: see fitSoon. Called from the ResizeObserver of the stages and from the fall-back frame.
 */
function flushDue(): void {
  if (flushing) return;
  flushing = true;
  try {
    for (let round = 0; due.size && round < 8; round++) {
      const ss = [...due];
      due.clear();
      const sizes = ss.map((shown) => roomOf(shown, [shown.clientWidth, shown.clientHeight]));
      primeAtoms(ss, sizes);
      const jobs: NonNullable<typeof batch> = [];
      batch = jobs;
      try { ss.forEach((stage, index) => fit(stage, false, sizes[index])); } finally { batch = null; }
      // A stage fitted two times in the flush (its partner rack fitted it again) gets the blanks of its last fit only:
      // one after the other, the second call took out the blanks of the first; together both would be put in.
      const lastJob = new Map(jobs.map((job) => [job.stage, job.job]));
      blanksAll([...lastJob.values()]);
      jobs.forEach((job) => job.tail());
      ss.forEach((stage) => onShow.delete(stage));
    }
  } finally {
    flushing = false;
    if (due.size) dueFrame ||= requestAnimationFrame(() => { dueFrame = 0; flushDue(); });
  }
}

/**
 * Shows tab `page` (0 = the first) of a stage's racks, and fits the rack at once, before the browser paints.
 *
 * Why: the switcher calls it for "routing 2" and the other tabs. The user asked for no visible change between tabs
 * (user, 2026-12-04: "when changing from tab to tab there should be NO rendering or effects … load the rails then the
 * inside of the rack … always to scale"). Thus no frame shows at the size of the last tab.
 */
export function showRackPage(stage: HTMLElement, page: number): void {
  stage.dataset.rackPage = String(page);
  onShow.add(stage);
  fitSoon(stage);
}

/**
 * Sets the class rack-has-bay on a stage when it holds a .wbs-bay at any depth, and takes it off when not.
 *
 * Why: css/components/wbs-modules.css used `.routing-unit:has(.wbs-bay)` for this. A :has() with a descendant
 * argument on a stage is checked again at each change anywhere in the stage, and the stages hold most of the page
 * (XTM.WBSps.ca#45). The stage's mutation watch (initialiseRackRatio) already sees each bay that comes or goes.
 */
function markBay(stage: HTMLElement): void {
  const mark = (element: Element, className: string, on: boolean) => { if (element.classList.contains(className) !== on) element.classList.toggle(className, on); };
  mark(stage, 'rack-has-bay', !!stage.querySelector('.wbs-bay'));
  // The old rack wrappers that hold a bay pass the height through (rack-bay-wrap, wbs-modules.css).
  stage.querySelectorAll('.routing-console-rack, .routing-aux-panels').forEach((wrap) => mark(wrap, 'rack-bay-wrap', !!wrap.querySelector('.wbs-bay')));
}

/**
 * Starts the fit of all the stages (.meter-unit.routing-unit): at once, at each resize, at each change of their
 * pieces, at each theme change, and when the router changes its columns.
 *
 * Why: src/app.ts calls it once at start-up.
 */
export function initialiseRackRatio(): void {
  const stages = Array.from(document.querySelectorAll<HTMLElement>('.meter-unit.routing-unit'));
  const timers = new Map<HTMLElement, number>();
  const later = (stage: HTMLElement) => {
    if (timers.has(stage)) return;
    timers.set(stage, window.setTimeout(() => { timers.delete(stage); changed(stage, false); fitSoon(stage); }, 120));
  };
  refit = later;
  // Fit a stage whose size changed at once, before the paint (user, 2026-12-05: "the filter always opens with more
  // models than displayed … then fits": the meters above were drawn after the rack showed, the rack became shorter,
  // and the old, bigger modules showed for 120 milliseconds before the new fit).
  // The same observer gives the fits of fitSoon after the layout (#86): all the stages of the frame in one flush.
  const observer = new ResizeObserver((es) => {
    es.forEach((observed) => {
      const stage = observed.target as HTMLElement;
      const timer = timers.get(stage);
      if (timer !== undefined) { clearTimeout(timer); timers.delete(stage); }
      due.add(stage);
    });
    flushDue();
  });
  post = observer;
  stages.forEach((stage) => {
    observer.observe(stage);
    // Modules mount late and tabs draw again: fit again when the modules of the stage change.
    // The blank panels of this file do not count, and nothing inside a module counts. Its screens draw again in each
    // frame and the fit itself splits its foot title. When they counted, the rack was fitted in each frame, more and
    // more often, until the LTC (Linear Timecode) rack was very slow (user, 2026-12-08: "starts fast then lags to nothing").
    const PIECE = '.wbs-mod, .dv-m498, .wbs-bay, [data-rack-units], .ir-slot';
    const real = (node: Node) => node instanceof Element && !quiet.has(node) && !node.classList.contains('rack-blank')
      && (node.matches(PIECE) || (!node.closest('.wbs-mod, .dv-m498') && !!node.querySelector(PIECE)));
    // Before the paint: a rack that is built again never shows the modules of its next tab.
    // (#86: after the next layout, with the other stages, not in the microtask: still before the paint.)
    // The swapped pieces (quiet) can hold a bay: they do not cause a fit, but the bay mark is read again.
    new MutationObserver((mutations) => {
      const nodes = mutations.flatMap((module) => module.type === 'childList' ? [...module.addedNodes, ...module.removedNodes] : []);
      if (nodes.some((node) => quiet.has(node) || real(node))) markBay(stage);
      if (nodes.some(real)) { changed(stage); fitSoon(stage); }
    }).observe(stage, { childList: true, subtree: true });
    markBay(stage);
    due.add(stage);
  });
  // All the stages at once, in one flush (#46: one read of all their pieces and blanks, not one forced layout each).
  flushDue();
  // A theme can show or hide a module (the PHASE module of the .ca themes). Fit each stage again on a change of the
  // theme only (not of each class of the page).
  const themeOf = () => Array.from(document.body.classList).filter((name) => name.startsWith('theme-')).sort().join(' ');
  let theme = themeOf();
  new MutationObserver(() => { const current = themeOf(); if (current !== theme) { theme = current; stages.forEach((stage) => { changed(stage); later(stage); }); } })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // The router removes its TAP-only columns when the TAP is off (a class on #routerStage).
  const rs = document.getElementById('routerStage');
  if (rs) new MutationObserver(() => { const stage = rs.closest<HTMLElement>('.routing-unit')!; changed(stage); later(stage); }).observe(rs, { attributes: true, attributeFilter: ['class'] });
}
