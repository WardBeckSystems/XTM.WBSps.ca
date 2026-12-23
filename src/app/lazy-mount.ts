/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Builds a view the first time it shows, not at launch (#39). Loads its code then too (#100).
 *
 * Why: the user asked for it (user, 2026-12-10: "never ever touching the front end until called for", "LAZY FAST
 * LOAD"). Before, src/app.ts built every view at launch: 91k elements, 5 s of long tasks, for views that nobody saw.
 *
 *   mountLater(el, build)   Keeps build(el) for el. It runs one time, when el is first shown. build can give a
 *                           Promise: src/app.ts loads the view's code with import() in it (#100).
 *   mountLazy(el, load, make)  mountLater for a view whose code loads on its first show: load() is the import(),
 *                           make(module, el) builds the view (#100).
 *   warm(el)                Starts the code load of el's view, and builds nothing. The switcher calls it when the
 *                           pointer goes over a view key, so that the code is in before the click (#100).
 *   mountNow(el)            Runs the kept build of el now (the switcher calls it before it shows a stage).
 *   whenMounted(el, fn)     Calls fn when el is built: at once if el has no kept build, else after it runs.
 *
 * Two paths start a build:
 *   - The switcher (lower-unit-switcher.ts setMode) calls mountNow before it shows a stage. The view is built before
 *     its first frame, and it gets the events that setMode sends (the SCHEMATIC's 'xtm-schematic-for').
 *   - An IntersectionObserver (visible-loop.ts onShown) calls mountNow when el shows by any other path.
 * A built view that goes off screen keeps its DOM. Its loops stop (visible-loop.ts ShownTimer).
 * A build that loads its code (import()) ends after its first frame. 'stage-mounted' and whenMounted wait for its end.
 * The mark 'xtm-mounted' (performance) is put at each end: perf-launch times a first show to it.
 *
 * Why a separate file: src/app.ts keeps the builds, the switcher starts them, data-stream-view.ts waits for them.
 */

import { onShown } from '../modules/visible-loop';
import { sayFailed, sayLoading } from './view-wait';

/** A build: it makes the view in el. It gives a Promise when it loads the view's code first (import()); other values are not used. */
type Build = (el: HTMLElement) => unknown;

/** The kept build of each stage not built yet, and the unwatch of its observer. */
const pending = new Map<Element, { build: () => unknown; off: () => void; load?: () => Promise<unknown> }>();

/**
 * The stages whose build started and has not ended (a code load in progress).
 * Why: whenMounted must wait for the end of the build, not for its start.
 */
const loading = new Set<Element>();

/**
 * Keeps the build of a view until its stage shows. Does nothing when el is null.
 *
 * Why: src/app.ts calls it for each view in place of `new XView(el).build()`, so that launch builds only what shows.
 */
export function mountLater(el: HTMLElement | null, build: Build, load?: () => Promise<unknown>): void {
  if (!el || pending.has(el)) return;
  const job = { build: () => build(el), off: () => {}, load };
  pending.set(el, job);
  job.off = onShown(el, (shown) => { if (shown) queueMicrotask(() => mountNow(el)); });
}

/**
 * Runs the kept build of el, one time. Sends 'stage-mounted' on el after the build. Does nothing for a built el.
 * When the build gives a Promise, 'stage-mounted' is sent when the Promise ends. Until then the empty stage says
 * LOADING after 1 s (view-wait.ts). When the code does not load, the stage says so, with a key that tries again:
 * 'stage-mounted' then waits for the try that succeeds.
 *
 * Why: the switcher builds a stage before it shows it, so that no frame shows an empty rack. A view whose code is
 * loaded with import() (#100) shows its rack when the code is in (a local fetch from the Tap or the site).
 * Before the app's main stylesheet is in (#45, cssWait), every build waits for it in the same way.
 */
export function mountNow(el: Element | null): void {
  const job = el ? pending.get(el) : undefined;
  if (!el || !job) return;
  pending.delete(el);
  job.off();
  const end = () => {
    loading.delete(el);
    performance.mark('xtm-mounted', { detail: el.id });
    el.dispatchEvent(new CustomEvent('stage-mounted'));
  };
  const run = () => {
    const css = cssWait();
    let out: unknown;
    try {
      out = css ? css.then(() => job.build()) : job.build();
    } catch (e) {
      end();
      throw e;
    }
    if (!(out instanceof Promise)) { end(); return; }
    loading.add(el);
    const quiet = sayLoading(el as HTMLElement, css);
    out.then(() => { quiet(); end(); }, (e) => {
      quiet();
      console.error(`XTM: the view of #${el.id} did not load`, e);
      // the deploy replaced its file under a page left open: load the new build once (index.html xtmReloadForStaleImport)
      if ((window as unknown as { xtmReloadForStaleImport?: (reason: unknown) => boolean }).xtmReloadForStaleImport?.(e)) return;
      // A build that failed after it made modules: they stay, and a second build would make them twice.
      if (el.querySelector('.wbs-mod')) end();
      else sayFailed(el as HTMLElement, run);
    });
  };
  run();
}

/**
 * The wait for the app's main stylesheet, or null when it is in (or the page has no critical sheet: the dev server,
 * controls.html). index.html xtmCssSplit sets window.xtmCssIn and window.xtmCssReady.
 * Why: the first paint waits only for the critical sheet (#45), which does not style the stages. A view built
 * before the main sheet is in would measure an unstyled rack (rack-ratio.ts fits) and show half styled. Its build
 * waits, as a build that loads its code does: 'stage-mounted' and whenMounted wait for its end.
 */
function cssWait(): Promise<unknown> | null {
  const w = window as unknown as { xtmCssIn?: boolean; xtmCssReady?: Promise<unknown> };
  return w.xtmCssIn === false && w.xtmCssReady ? w.xtmCssReady : null;
}

/**
 * Keeps the build of a view whose code loads on its first show. Does nothing when el is null.
 * load is the import() of the view's module; make builds the view from that module.
 *
 * Why: #100: a view class imported at the top of src/app.ts puts its code into the launch bundle. With load kept
 * apart from make, warm(el) can fetch the code before the click, and the build runs only on the first show.
 */
export function mountLazy<M>(el: HTMLElement | null, load: () => Promise<M>, make: (m: M, el: HTMLElement) => unknown): void {
  mountLater(el, (e) => load().then((m) => make(m, e)), load);
}

/**
 * Starts the code load of el's view (its import()), one time, and builds nothing. Does nothing for a built el or an
 * el without a kept load. A failed load is quiet here: the build on the first show tries again and logs it.
 *
 * Why: #100 (Devon's amendment): the first show of a view must stay quick. The pointer goes over a key some 100 ms
 * or more before the click; the code is fetched and parsed then, so that the click waits only for the build.
 */
export function warm(el: Element | null): void {
  const job = el ? pending.get(el) : undefined;
  if (!job?.load) return;
  const load = job.load;
  job.load = undefined;
  load().catch(() => {});
}

/** True when el has a kept build that has not run. Why: the test and the callers can ask. */
export const isPending = (el: Element | null): boolean => !!el && pending.has(el);

/**
 * Calls fn when el is built. Calls it at once when el has no kept build (built at launch, or built already).
 * Waits when the build of el started and its code is still loading.
 *
 * Why: some code puts a module into another view's bay (the data tab's CLOCK into TIMING, BPM into LOGGING). The bay
 * exists only after that view is built.
 */
export function whenMounted(el: Element | null, fn: () => void): void {
  if (!el || (!pending.has(el) && !loading.has(el))) { fn(); return; }
  el.addEventListener('stage-mounted', () => fn(), { once: true });
}
