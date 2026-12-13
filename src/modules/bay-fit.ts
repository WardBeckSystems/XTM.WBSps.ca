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
 * The cost (#85, a trace 2026-12-12: 56 fits in 2.2 s, max. 419 ms, 98 forced layouts):
 * - Only the modules of the views on screen are measured (visible-loop.ts isShown). A view fits when it shows.
 * - The pitch comes from a calculation (bay-pitch.ts), not from a loop of one write and one layout for each px.
 *   All bays are read together and written together: max. 5 forced layouts for each fit, for all bays.
 * - A bay with the same signature (modules, size, theme) and no change in it is not measured again.
 * - One ResizeObserver watches the bays, not document.body.
 *
 * Why a separate file: wbs-module.ts writes the module markup; this file fits the bays at run time. wbs-module.ts
 * re-exports fitBays and watchBays. Used by: src/app.ts (watchBays, through wbs-module.ts).
 */
import { MIN_ROW, type Need, spillsBy, firstPitch, secondPitch } from './bay-pitch';
import { isShown, onShown } from './visible-loop';

/** The selector of the modules that a bay fits. */
const MODULES = '.wbs-mod, .dv-m498';
/** The selector of a view (a stage of The Rack, or a meter view). */
const VIEW = '.meter-unit';

/** Gives the element whose --wbs-row a module follows: its bay, or else its parent. */
const holder = (m: Element): HTMLElement | null => (m.closest('.wbs-bay') ?? m.parentElement) as HTMLElement | null;

/** Reads the heights of a module. Why: one place for the read that causes the layout. */
const measure = (m: HTMLElement): Need => ({ need: m.scrollHeight, have: m.clientHeight });

/** Gives the theme classes of the page. Why: a theme changes the full pitch, so it is a part of the signature. */
const themeOf = (): string => Array.from(document.body.classList).filter((c) => c.startsWith('theme-')).sort().join(' ');

/** The holders that changed since their last fit (a module or a row added or removed, a new size). */
const dirty = new Set<HTMLElement>();
/** The signature of the last fit of each holder. */
const sigs = new WeakMap<HTMLElement, string>();
/** The last size of each holder that the ResizeObserver gave (not 0 × 0: a hidden view keeps its last size). */
const sizes = new WeakMap<HTMLElement, string>();
/** Increments when a change cannot be put on one holder. It is a part of each signature, so all holders fit again. */
let gen = 0;
/** The fit for the next frame. Why: watchBays sets it; the observers of this file call it. */
let refit: () => void = () => {};

/** The one ResizeObserver of the holders. */
let ro: ResizeObserver | null = null;
/** The holders that the ResizeObserver watches. */
const observed = new WeakSet<HTMLElement>();
/**
 * Starts to watch the size of a holder. A new size (not 0 × 0) marks the holder dirty and fits again.
 *
 * Why: before, one ResizeObserver on document.body fitted all bays at each change of the page (#85).
 */
function watchSize(h: HTMLElement): void {
  if (observed.has(h) || typeof ResizeObserver === 'undefined') return;
  observed.add(h);
  ro ??= new ResizeObserver((es) => {
    let any = false;
    for (const e of es) {
      const t = e.target as HTMLElement;
      const { width, height } = e.contentRect;
      if (!width || !height) continue; // The view hides: keep the last size and the last fit.
      const s = `${Math.round(width)}x${Math.round(height)}`;
      const was = sizes.get(t);
      sizes.set(t, s);
      // The first entry comes when the watch starts. The fit that started the watch used this size.
      if (was !== undefined && was !== s) { dirty.add(t); any = true; }
    }
    if (any) refit();
  });
  ro.observe(h);
}

/** The views that fit their bays when they come on screen. */
const views = new WeakSet<Element>();
/** Fits the bays of a view when it comes on screen. Why: fitBays skips a hidden view, so its bays fit on show. */
function watchView(v: Element): void {
  if (views.has(v)) return;
  views.add(v);
  onShown(v, (on) => { if (on) refit(); });
}

/** A bay that spills, or that has a smaller pitch and can perhaps grow again. */
interface Job { h: HTMLElement; mods: HTMLElement[]; full: number; atFull: Need[]; row: number }

/**
 * Fits each bay of the views on screen to the common pitch, or to a smaller pitch if necessary.
 *
 * Why: watchBays calls it after each change that can change the height of a bay.
 */
export function fitBays(root: ParentNode = document): void {
  const byHolder = new Map<HTMLElement, HTMLElement[]>();
  root.querySelectorAll<HTMLElement>(MODULES).forEach((m) => {
    // Skip a module that is still under its loading mask (rack-ratio.ts): it fits when the mask lifts.
    if (m.classList.contains('rack-mask')) return;
    // Skip a hidden view without a read of the page (#85: before, each module of each view got getClientRects).
    const v = m.closest(VIEW);
    if (v) { watchView(v); if (!isShown(v)) return; }
    const h = holder(m);
    if (!h) return;
    (byHolder.get(h) ?? byHolder.set(h, []).get(h)!).push(m);
  });
  const theme = themeOf();
  // Read 1, all bays (one layout). Skip a hidden sub tab, and a bay that did not change since its last fit.
  const jobs: Job[] = [];
  byHolder.forEach((all, h) => {
    watchSize(h);
    const mods = all.filter((m) => m.getClientRects().length);
    if (!mods.length) return;
    const sig = [mods.length, sizes.get(h) ?? '?', theme, gen].join('|');
    if (!dirty.has(h) && sigs.get(h) === sig) return;
    dirty.delete(h);
    sigs.set(h, sig);
    if (h.style.getPropertyValue('--wbs-row') || mods.some((m) => spillsBy(measure(m)))) jobs.push({ h, mods, full: 0, atFull: [], row: 0 });
  });
  if (!jobs.length) return;
  // Write 1: the pitch of the theme. Read 2: the heights at that pitch.
  jobs.forEach((j) => j.h.style.removeProperty('--wbs-row'));
  const left = jobs.filter((j) => {
    j.full = parseFloat(getComputedStyle(j.h).getPropertyValue('--wbs-row')) || 22;
    j.atFull = j.mods.map(measure);
    if (!j.atFull.some(spillsBy)) return false; // It fits at the pitch of the theme.
    j.row = firstPitch(j.full, j.atFull);
    return true;
  });
  // Write 2: the first pitch. Read 3: the heights at the first pitch, and the second pitch from the two measurements.
  left.forEach((j) => j.h.style.setProperty('--wbs-row', `${j.row}px`));
  let more = left.filter((j) => {
    const at = j.mods.map(measure);
    if (!at.some(spillsBy) || j.row <= MIN_ROW) return false;
    j.row = secondPitch(j.full, j.atFull, j.row, at);
    return true;
  });
  // Write 3, then max. 2 checks: 1 px smaller each time while a module still spills.
  for (let step = 0; more.length && step < 3; step++) {
    if (step) more.forEach((j) => { j.row--; });
    more.forEach((j) => j.h.style.setProperty('--wbs-row', `${j.row}px`));
    if (step === 2) break;
    more = more.filter((j) => j.row > MIN_ROW && j.mods.some((m) => spillsBy(measure(m))));
  }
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
  let raf = 0;
  refit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fitBays()); };
  // The window size changes the size of the views. The bays that did not change size are skipped (their signature).
  window.addEventListener('resize', refit);
  // The mask of a rack lifted (rack-ratio.ts liftMasks): fit now. The new modules change the signature of their bay.
  document.addEventListener('rack-revealed', refit, true);
  // A theme changes the full pitch: fit all bays again (the theme is in the signature).
  let theme = themeOf();
  new MutationObserver(() => { const t = themeOf(); if (t !== theme) { theme = t; refit(); } })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // Views draw their modules again (lists grow, the size of a tab changes). Watch only for elements added or removed
  // in a bay. Text readouts and the style writes of this file do not start it. Changes in a dot screen, in the screen
  // of a picker or in an svg do not change the rows of the bay, so they do not start it.
  const inBay = (n: Node) => !!(n as Element).closest?.('.wbs-bay, .wbs-mod, .dv-m498') && !(n as Element).closest('.dm-name, svg');
  const isEl = (l: NodeList) => Array.prototype.some.call(l, (n: Node) => n.nodeType === 1);
  /** Marks dirty only the holder of the changed node; a node without a holder makes all holders fit again. */
  const mark = (n: Element) => {
    const m = n.closest(MODULES);
    const h = m ? holder(m) : n.closest<HTMLElement>('.wbs-bay');
    if (h) dirty.add(h); else gen++;
  };
  new MutationObserver((recs) => {
    let any = false;
    for (const r of recs) if (inBay(r.target) && (isEl(r.addedNodes) || isEl(r.removedNodes))) { mark(r.target as Element); any = true; }
    if (any) refit();
  }).observe(document.body, { childList: true, subtree: true });
  refit();
}
