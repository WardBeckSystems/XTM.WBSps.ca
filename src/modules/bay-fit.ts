/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Fits each bay to one row pitch.
 *
 * Each choice line and each key row sits on --wbs-row (css/skins/data-themes.css). When a bay is too short for its
 * modules (the content of a module goes past its foot), the pitch gets smaller for the whole bay. It goes down one
 * pixel at a time, to MIN_ROW minimum. It never changes for one group only. When there is space again, the pitch goes
 * back to the pitch of the theme.
 *
 * Why: the modules must fit the height of the rack (the module tops and bottoms always show). The document has one
 * watcher, so it also fits the bays of Generators and WebRouter, which cannot import this file.
 *
 * Why a separate file: wbs-module.ts writes the module markup; this file fits the bays at run time. wbs-module.ts
 * re-exports fitBays and watchBays. Used by: src/app.ts (watchBays, through wbs-module.ts).
 */

/** The smallest row pitch in px. */
const MIN_ROW = 15;
/** The selector of the modules that a bay fits. */
const MODULES = '.wbs-mod, .dv-m498';

/** Gives the element whose --wbs-row a module follows: its bay, or else its parent. */
const holder = (m: Element): HTMLElement | null => (m.closest('.wbs-bay') ?? m.parentElement) as HTMLElement | null;

/** Returns true when the content of one or more modules goes past their height. */
const spills = (mods: HTMLElement[]): boolean => mods.some((m) => m.scrollHeight > m.clientHeight + 1);

/**
 * Fits each visible bay under `root` to the common pitch, or to a smaller pitch if necessary.
 *
 * Why: watchBays calls it after each change that can change the height of a bay.
 */
export function fitBays(root: ParentNode = document): void {
  const byHolder = new Map<HTMLElement, HTMLElement[]>();
  root.querySelectorAll<HTMLElement>(MODULES).forEach((m) => {
    // Skip a hidden tab. Skip a module that is still under its loading mask (rack-ratio.ts): it fits when the mask lifts.
    if (m.classList.contains('rack-mask') || !m.getClientRects().length) return;
    const h = holder(m);
    if (!h) return;
    (byHolder.get(h) ?? byHolder.set(h, []).get(h)!).push(m);
  });
  // Read all bays first (one layout). Work only on a bay that spills, or on a bay that is smaller and can grow again.
  // (#66, a trace 2026-12-11: before, the code wrote and then read each bay in turn, one layout of the page per bay.)
  const todo = [...byHolder].filter(([h, mods]) => h.style.getPropertyValue('--wbs-row') || spills(mods));
  todo.forEach(([h, mods]) => {
    const was = h.style.getPropertyValue('--wbs-row');
    h.style.removeProperty('--wbs-row');
    const full = parseFloat(getComputedStyle(h).getPropertyValue('--wbs-row')) || 22;
    let row = full;
    while (row > MIN_ROW && spills(mods)) h.style.setProperty('--wbs-row', `${--row}px`);
    if (!spills(mods) && row === full && was) h.style.removeProperty('--wbs-row');
  });
}

/** True after watchBays has started. */
let watching = false;
/**
 * Keeps each bay fitted: on a resize, on a change of tab, and when a view draws its modules again.
 *
 * Why: src/app.ts calls it one time at start. After that, no view needs to fit its bays itself.
 */
export function watchBays(): void {
  if (watching) return;
  watching = true;
  let raf = 0;
  const refit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fitBays()); };
  window.addEventListener('resize', refit);
  // The mask of a rack lifted (rack-ratio.ts liftMasks): fit now.
  document.addEventListener('rack-revealed', refit, true);
  new ResizeObserver(refit).observe(document.body);
  // Views draw their modules again (lists grow, the size of a tab changes). Watch only for elements added or removed
  // in a bay. Text readouts and the style writes of this file do not start it. Changes in a dot screen, in the screen
  // of a picker or in an svg do not change the rows of the bay, so they do not start it.
  const inBay = (n: Node) => !!(n as Element).closest?.('.wbs-bay, .wbs-mod, .dv-m498') && !(n as Element).closest('.dm-name, svg');
  const isEl = (l: NodeList) => Array.prototype.some.call(l, (n: Node) => n.nodeType === 1);
  new MutationObserver((recs) => { if (recs.some((r) => inBay(r.target) && (isEl(r.addedNodes) || isEl(r.removedNodes)))) refit(); })
    .observe(document.body, { childList: true, subtree: true });
  refit();
}
