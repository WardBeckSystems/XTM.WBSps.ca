/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Builds a view the first time it shows, not at launch (#39).
 *
 * Why: the user asked for it (user, 2026-12-10: "never ever touching the front end until called for", "LAZY FAST
 * LOAD"). Before, src/app.ts built every view at launch: 91k elements, 5 s of long tasks, for views that nobody saw.
 *
 *   mountLater(el, build)   Keeps build(el) for el. It runs one time, when el is first shown.
 *   mountNow(el)            Runs the kept build of el now (the switcher calls it before it shows a stage).
 *   whenMounted(el, fn)     Calls fn when el is built: at once if el has no kept build, else after it runs.
 *
 * Two paths start a build:
 *   - The switcher (lower-unit-switcher.ts setMode) calls mountNow before it shows a stage. The view is built before
 *     its first frame, and it gets the events that setMode sends (the SCHEMATIC's 'xtm-schematic-for').
 *   - An IntersectionObserver (visible-loop.ts onShown) calls mountNow when el shows by any other path.
 * A built view that goes off screen keeps its DOM. Its loops stop (visible-loop.ts ShownTimer).
 *
 * Why a separate file: src/app.ts keeps the builds, the switcher starts them, data-stream-view.ts waits for them.
 */

import { onShown } from '../modules/visible-loop';

/** The kept build of each stage not built yet, and the unwatch of its observer. */
const pending = new Map<Element, { build: () => void; off: () => void }>();

/**
 * Keeps the build of a view until its stage shows. Does nothing when el is null.
 *
 * Why: src/app.ts calls it for each view in place of `new XView(el).build()`, so that launch builds only what shows.
 */
export function mountLater(el: HTMLElement | null, build: (el: HTMLElement) => void): void {
  if (!el || pending.has(el)) return;
  const job = { build: () => build(el), off: () => {} };
  pending.set(el, job);
  job.off = onShown(el, (shown) => { if (shown) queueMicrotask(() => mountNow(el)); });
}

/**
 * Runs the kept build of el, one time. Sends 'stage-mounted' on el after the build. Does nothing for a built el.
 *
 * Why: the switcher builds a stage before it shows it, so that no frame shows an empty rack.
 */
export function mountNow(el: Element | null): void {
  const job = el ? pending.get(el) : undefined;
  if (!el || !job) return;
  pending.delete(el);
  job.off();
  try {
    job.build();
  } finally {
    el.dispatchEvent(new CustomEvent('stage-mounted'));
  }
}

/** True when el has a kept build that has not run. Why: the test and the callers can ask. */
export const isPending = (el: Element | null): boolean => !!el && pending.has(el);

/**
 * Calls fn when el is built. Calls it at once when el has no kept build (built at launch, or built already).
 *
 * Why: some code puts a module into another view's bay (the data tab's CLOCK into TIMING, BPM into LOGGING). The bay
 * exists only after that view is built.
 */
export function whenMounted(el: Element | null, fn: () => void): void {
  if (!el || !pending.has(el)) { fn(); return; }
  el.addEventListener('stage-mounted', () => fn(), { once: true });
}
