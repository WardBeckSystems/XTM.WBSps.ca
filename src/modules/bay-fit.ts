/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Fits each bay to one row pitch.
 *
 * Each choice line and each key row sits on --wbs-row (css/skins/data-themes.css). When a bay is too short for its
 * modules (the content of a module goes past its foot), the pitch gets smaller for the whole bay, to MIN_ROW minimum.
 * It never changes for one group only. When there is space again, the pitch goes back to the pitch of the theme.
 *
 * Why: the modules must fit the height of the rack (the module tops and bottoms always show). The document has one
 * watcher, so it also fits the bays of Generators and WebRouter, which cannot import this file.
 *
 * The cost (#85, a trace 2026-12-12: 56 fits in 2.2 s, maximum. 419 milliseconds, 98 forced layouts):
 * - Only the modules of the views on screen are measured (visible-loop.ts isShown). A view fits when it shows.
 * - The pitch comes from a calculation (bay-pitch.ts), not from a loop of one write and one layout for each pixel.
 *   All bays are read together and written together: maximum. 5 forced layouts for each fit, for all bays.
 * - A bay with the same signature (modules, size, theme) and no change in it is not measured again.
 * - A view that draws its bay again gives the new bay the pitch of the old one at once, before a frame is painted
 *   (carryPitch), so that the rows do not move with each change of a value. The next fit checks it.
 * - One ResizeObserver watches the bays, not document.body.
 *
 * Why a separate file: wbs-module.ts writes the module markup; this file fits the bays at run time. wbs-module.ts
 * re-exports fitBays and watchBays. Used by: src/app.ts (watchBays, through wbs-module.ts).
 */
import { MINIMUM_ROW, type Need, spillsBy, firstPitch, secondPitch } from './bay-pitch';
import { isShown, onShown } from './visible-loop';

/** The selector of the modules that a bay fits. */
const MODULES = '.wbs-mod, .dv-m498';
/** The selector of a view (a stage of The Rack, or a meter view). */
const VIEW = '.meter-unit';

/** Gives the element whose --wbs-row a module follows: its bay, or else its parent. */
const holder = (moduleElement: Element): HTMLElement | null => (moduleElement.closest('.wbs-bay') ?? moduleElement.parentElement) as HTMLElement | null;

/** Reads the heights of a module. Why: one place for the read that causes the layout. */
const measure = (moduleElement: HTMLElement): Need => ({ need: moduleElement.scrollHeight, have: moduleElement.clientHeight });

/** Gives the theme classes of the page. Why: a theme changes the full pitch, so it is a part of the signature. */
const themeOf = (): string => Array.from(document.body.classList).filter((className) => className.startsWith('theme-')).sort().join(' ');

/** The holders that changed since their last fit (a module or a row added or removed, a new size). */
const dirty = new Set<HTMLElement>();
/** The signature of the last fit of each holder. */
const signatures = new WeakMap<HTMLElement, string>();
/** The last size of each holder that the ResizeObserver gave (not 0 × 0: a hidden view keeps its last size). */
const sizes = new WeakMap<HTMLElement, string>();
/** Increments when a change cannot be put on one holder. It is a part of each signature, so all holders fit again. */
let generation = 0;
/** The fit for the next frame. Why: watchBays sets it; the observers of this file call it. */
let refit: () => void = () => {};

/** The one ResizeObserver of the holders. */
let resizeObserver: ResizeObserver | null = null;
/** The holders that the ResizeObserver watches. */
const observed = new WeakSet<HTMLElement>();
/**
 * Starts to watch the size of a holder. A new size (not 0 × 0) marks the holder dirty and fits again.
 *
 * Why: before, one ResizeObserver on document.body fitted all bays at each change of the page (#85).
 */
function watchSize(holderElement: HTMLElement): void {
  if (observed.has(holderElement) || typeof ResizeObserver === 'undefined') return;
  observed.add(holderElement);
  resizeObserver ??= new ResizeObserver((es) => {
    let any = false;
    for (const entry of es) {
      const target = entry.target as HTMLElement;
      const { width, height } = entry.contentRect;
      if (!width || !height) continue; // The view hides: keep the last size and the last fit.
      const size = `${Math.round(width)}x${Math.round(height)}`;
      const was = sizes.get(target);
      sizes.set(target, size);
      // The first entry comes when the watch starts. The fit that started the watch used this size.
      if (was !== undefined && was !== size) { dirty.add(target); any = true; }
    }
    if (any) refit();
  });
  resizeObserver.observe(holderElement);
}

/** The views that fit their bays when they come on screen. */
const views = new WeakSet<Element>();
/** Fits the bays of a view when it comes on screen. Why: fitBays skips a hidden view, so its bays fit on show. */
function watchView(view: Element): void {
  if (views.has(view)) return;
  views.add(view);
  onShown(view, (on) => { if (on) refit(); });
}

/** A bay that spills, or that has a smaller pitch and can perhaps grow again. */
interface Job { holder: HTMLElement; mods: HTMLElement[]; full: number; atFull: Need[]; row: number }

/**
 * Fits each bay of the views on screen to the common pitch, or to a smaller pitch if necessary.
 *
 * Why: watchBays calls it after each change that can change the height of a bay.
 */
export function fitBays(root: ParentNode = document): void {
  const byHolder = new Map<HTMLElement, HTMLElement[]>();
  root.querySelectorAll<HTMLElement>(MODULES).forEach((moduleElement) => {
    // Skip a module that is still under its loading mask (rack-ratio.ts): it fits when the mask lifts.
    if (moduleElement.classList.contains('rack-mask')) return;
    // Skip a hidden view without a read of the page (#85: before, each module of each view got getClientRects).
    const view = moduleElement.closest(VIEW);
    if (view) { watchView(view); if (!isShown(view)) return; }
    const holderElement = holder(moduleElement);
    if (!holderElement) return;
    (byHolder.get(holderElement) ?? byHolder.set(holderElement, []).get(holderElement)!).push(moduleElement);
  });
  const theme = themeOf();
  // Read 1, all bays (one layout). Skip a hidden sub tab, and a bay that did not change since its last fit.
  const jobs: Job[] = [];
  byHolder.forEach((all, holderElement) => {
    watchSize(holderElement);
    const mods = all.filter((moduleElement) => moduleElement.getClientRects().length);
    if (!mods.length) return;
    const signature = [mods.length, sizes.get(holderElement) ?? '?', theme, generation].join('|');
    if (!dirty.has(holderElement) && signatures.get(holderElement) === signature) return;
    dirty.delete(holderElement);
    signatures.set(holderElement, signature);
    if (holderElement.style.getPropertyValue('--wbs-row') || mods.some((moduleElement) => spillsBy(measure(moduleElement)))) jobs.push({ holder: holderElement, mods, full: 0, atFull: [], row: 0 });
  });
  if (!jobs.length) return;
  // Write 1: the pitch of the theme. Read 2: the heights at that pitch.
  jobs.forEach((job) => job.holder.style.removeProperty('--wbs-row'));
  const left = jobs.filter((job) => {
    job.full = parseFloat(getComputedStyle(job.holder).getPropertyValue('--wbs-row')) || 22;
    job.atFull = job.mods.map(measure);
    if (!job.atFull.some(spillsBy)) return false; // It fits at the pitch of the theme.
    job.row = firstPitch(job.full, job.atFull);
    return true;
  });
  // Write 2: the first pitch. Read 3: the heights at the first pitch, and the second pitch from the two measurements.
  left.forEach((job) => job.holder.style.setProperty('--wbs-row', `${job.row}px`));
  let more = left.filter((job) => {
    const at = job.mods.map(measure);
    if (!at.some(spillsBy) || job.row <= MINIMUM_ROW) return false;
    job.row = secondPitch(job.full, job.atFull, job.row, at);
    return true;
  });
  // Write 3, then maximum. 2 checks: 1 pixel smaller each time while a module still spills.
  for (let step = 0; more.length && step < 3; step++) {
    if (step) more.forEach((job) => { job.row--; });
    more.forEach((job) => job.holder.style.setProperty('--wbs-row', `${job.row}px`));
    if (step === 2) break;
    more = more.filter((job) => job.row > MINIMUM_ROW && job.mods.some((moduleElement) => spillsBy(measure(moduleElement))));
  }
}

/** Gives the bays in `nodes` (each node that is a bay, and the bays in it). */
const baysIn = (nodes: NodeList): HTMLElement[] => Array.from(nodes).flatMap((node) => {
  if (node.nodeType !== 1) return [];
  const element = node as HTMLElement;
  return element.matches('.wbs-bay') ? [element] : Array.from(element.querySelectorAll<HTMLElement>('.wbs-bay'));
});

/**
 * Gives each new bay of a redraw the pitch of the bay that it replaced (the same place in the order). Returns true when
 * it gave a pitch.
 *
 * Why: the new bay has no pitch of its own. Until the next fit it had the pitch of the theme, and a frame was painted
 * with taller rows: the M419 moved with every change (user, 2026-12-31: "The M419 shifts height with every change").
 * The MutationObserver runs before the paint, so the copy is never seen.
 */
function carryPitch(record: MutationRecord): boolean {
  const added = baysIn(record.addedNodes);
  if (!added.length) return false;
  let carried = false;
  baysIn(record.removedNodes).forEach((old, order) => {
    const pitch = old.style.getPropertyValue('--wbs-row');
    const next = added[order];
    if (!pitch || !next) return;
    next.style.setProperty('--wbs-row', pitch);
    dirty.add(next);
    carried = true;
  });
  return carried;
}

/** True after watchBays has started. */
let watching = false;
/**
 * Keeps each bay fitted: on a resize of a bay, on a change of theme, when a view shows, and when a view draws its
 * modules again.
 *
 * Why: src/app.ts calls it one time at start. After that, no view needs to fit its bays itself.
 */
export function watchBays(): void {
  if (watching) return;
  watching = true;
  let frameRequest = 0;
  refit = () => { cancelAnimationFrame(frameRequest); frameRequest = requestAnimationFrame(() => fitBays()); };
  // The window size changes the size of the views. The bays that did not change size are skipped (their signature).
  window.addEventListener('resize', refit);
  // The mask of a rack lifted (rack-ratio.ts liftMasks): fit now. The new modules change the signature of their bay.
  document.addEventListener('rack-revealed', refit, true);
  // A theme changes the full pitch: fit all bays again (the theme is in the signature).
  let theme = themeOf();
  new MutationObserver(() => { const now = themeOf(); if (now !== theme) { theme = now; refit(); } })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // Views draw their modules again (lists grow, the size of a tab changes). Watch only for elements added or removed
  // in a bay. Text readouts and the style writes of this file do not start it. Changes in a dot screen, in the screen
  // of a picker or in an svg do not change the rows of the bay, so they do not start it.
  const inBay = (node: Node) => !!(node as Element).closest?.('.wbs-bay, .wbs-mod, .dv-m498') && !(node as Element).closest('.dm-name, svg');
  const hasElement = (list: NodeList) => Array.prototype.some.call(list, (node: Node) => node.nodeType === 1);
  /** Marks dirty only the holder of the changed node; a node without a holder makes all holders fit again. */
  const mark = (node: Element) => {
    const moduleElement = node.closest(MODULES);
    const holderElement = moduleElement ? holder(moduleElement) : node.closest<HTMLElement>('.wbs-bay');
    if (holderElement) dirty.add(holderElement); else generation++;
  };
  new MutationObserver((records) => {
    let any = false;
    for (const record of records) {
      if (carryPitch(record)) any = true;
      if (inBay(record.target) && (hasElement(record.addedNodes) || hasElement(record.removedNodes))) { mark(record.target as Element); any = true; }
    }
    if (any) refit();
  }).observe(document.body, { childList: true, subtree: true });
  refit();
}
