/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 16 of 16: the changes of the window and the hooks of the rest of the console.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: XTM (Ward-Beck XTM console), API (Application Programming Interface).
 */

import { apkTheme, quadColumns, tinyFits, smallFits, landFits, quadFits, twoRacks } from './window-layout';
import { watchMonitorSeam } from '../monitor-seam';
import { fitSideKeys } from './side-fit';
import { STAGES, type LowerUnitMode, MODES, mountView } from './view-table';
import { PLACE_VIEWS, placeNow, GROUPS, PLACE_KEY, isDocumentation } from './view-groups';
import { benchShown } from '../bench-buckets';
import { PARTNER } from './view-catalogue';
import { onPlaceNeeded, placementPicked } from '../../modules/venue/current';
import { PLACE_WINDOW } from './panel-windows';
import { onState } from '../../state/statebase';
import type { Switcher } from './context';

/** Makes the changes of the window and the hooks of the rest of the console. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildWindowHooks(switcher: Switcher): void {
  const { slotOf, setSlot, leadIf, fromHash } = switcher;
  // the Tap said what it carries (tap-modules.ts): the racks show again, a left-out view giving its place
  window.addEventListener('xtm-tap-modules', () => switcher.setMode(switcher.currentMode, switcher.currentPage, false));

  if (switcher.bar) {
    let refitFrame = 0;
    const refit = () => { cancelAnimationFrame(refitFrame); refitFrame = 0; switcher.fitSoon(); };
    // only a change of width refits: the fit itself changes the bar's height (one row or two), and a refit on that
    // flipped it back and forth for ever (user, 2026-12-04: "the bottom bar is just jiggling all over")
    let lastWidth = -1;
    const onWidth = () => { const now = Math.round(switcher.bar!.clientWidth); if (now !== lastWidth) { lastWidth = switcher.barWidth = now; refit(); } };
    // (the ResizeObserver only, after the layout: the window 'resize' that each switch sends forced a layout here, #86)
    new ResizeObserver(onWidth).observe(switcher.bar);
    document.fonts?.ready.then(() => { switcher.barSignature = ''; refit(); }).catch(() => {});
    // and when the main stylesheet is in (index.html xtmCssSplit: until then only the critical rules dress the keys). A fit
    // made before it found the keys wider than they are, and kept them tight by chance (XTM#254, #178)
    (window as { xtmCssReady?: Promise<void> }).xtmCssReady?.then(() => { switcher.barSignature = ''; refit(); });
    // a theme changes the keys' lettering, not the bar's width: fit them again
    const theme = () => [...document.body.classList].filter((bodyClass) => bodyClass.startsWith('theme-')).join(' ');
    let was = theme();
    new MutationObserver(() => { const current = theme(); if (current !== was) { was = current; refit(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    refit();
  }

  // APK.audio switched on or off, or to four racks (index.html setApkLayout): lay the racks out again; leaving it, the
  // meters with the LOUDNESS (user, 2026-12-14: "in apk mode, clicking wbs logos and mccurdy should go back to the
  // meters with the loudness view")
  let wasApk = apkTheme();
  window.addEventListener('xtm-apk-layout', () => {
    const now = apkTheme();
    if (wasApk && !now) switcher.setMode('loudness', 0);
    // coming from the meters and the LOUDNESS, the two buckets are the racks as they were, not the loudness over one
    // bucket (user, 2026-12-17: "i press the APK.audio button and it's still 1 bucket")
    else if (!wasApk && now && switcher.currentMode === 'loudness') switcher.setMode(switcher.firstRack, switcher.firstPage, false);
    else switcher.setMode(switcher.currentMode, switcher.currentPage);
    wasApk = now;
  });
  // the quadrants come and go with the window's size and the monitors it is on
  let quadFrame = 0;
  watchMonitorSeam(() => switcher.setMode(switcher.currentMode, switcher.currentPage));
  // the meters are drawn after the first layout: their real height sets the columns
  window.setTimeout(() => { if (document.documentElement.classList.contains('xtm-quad')) quadColumns(); }, 1500);
  window.addEventListener('resize', () => {
    cancelAnimationFrame(quadFrame);
    quadFrame = requestAnimationFrame(() => {
      const classes = document.documentElement.classList;
      if (apkTheme() !== classes.contains('xtm-apk') || (!apkTheme() && tinyFits() !== classes.contains('xtm-tiny')) || (!apkTheme() && (smallFits() !== classes.contains('xtm-small') || (smallFits() && landFits()) !== classes.contains('xtm-land')))
        || (!apkTheme() && !classes.contains('xtm-tiny') && !classes.contains('xtm-small') && quadFits() !== classes.contains('xtm-quad'))) switcher.setMode(switcher.currentMode, switcher.currentPage);
      else if (document.documentElement.classList.contains('xtm-quad')) quadColumns();
      fitSideKeys();
    });
  });

  // a view's own key to another of its tabs (the INTERCOM's MATRIX / PANELS): in two racks, the rack it is on turns
  window.addEventListener('xtm-view-page', (pageEvent) => {
    const { view } = (pageEvent as CustomEvent).detail ?? {};
    let { page } = (pageEvent as CustomEvent).detail ?? {};
    if (!twoRacks() || typeof page !== 'number' || !(view in STAGES)) return;
    // a rack holding the whole view on one tab has no other tab to turn to
    const pages = +(document.getElementById(STAGES[view as LowerUnitMode].ids[0]!)?.dataset.rackPages || 1);
    page = Math.min(page, pages - 1);
    for (let segment = 0; segment < switcher.segmentCount; segment++) for (const row of ['a', 'b'] as const) {
      if (slotOf(segment, row)[0] !== view) continue;
      pageEvent.preventDefault();
      if (segment === 0 && row === 'a') switcher.setMode(view, page);
      else { setSlot(segment, row, [view, page]); leadIf(view, page); switcher.setMode(switcher.currentMode, switcher.currentPage, false); }
      return;
    }
  });
  (window as any).setLowerUnitMode = (mode: LowerUnitMode) => { if (MODES.includes(mode)) switcher.setMode(mode); };
  switcher.stepRackNow = (direction) => {
    // MODE and the AC lamp jump from bucket to bucket, to the first page of each (user, 2026-12-23: "should jump only
    // the first page of the groups of buckets"); the placement maps count as one: the one showing, else the one last shown
    const one = PLACE_VIEWS.includes(switcher.currentMode) ? switcher.currentMode : placeNow();
    const shown = (view: LowerUnitMode) => !!document.querySelector(`.footer-view-btn[data-view="${view}"]:not([data-left-out]):not([data-unused])`) && (!PLACE_VIEWS.includes(view) || view === one)
      && (!/^(bench|performer)/.test(view) || benchShown());
    const buckets = GROUPS.map(([, views]) => ({ views, first: views.find(shown) })).filter((bucket) => bucket.first);
    if (!buckets.length) return;
    const place = buckets.findIndex((bucket) => bucket.views.includes(switcher.currentMode));
    const next = place < 0 ? 0 : (place + direction + buckets.length) % buckets.length;
    switcher.setMode(buckets[next]!.first!, 0);
  };
  // a view opened in the other rack, beside the one showing `beside` (the FADERS ROUTE rack over or under the faders);
  // false when there are not two racks or `beside` is not in either
  const before = new Map<LowerUnitMode, [LowerUnitMode, number]>();
  (window as any).xtmBeside = (view: LowerUnitMode, beside: LowerUnitMode): boolean => {
    if (!twoRacks() || !MODES.includes(view)) return false;
    if (switcher.firstRack === beside) { before.set(view, [switcher.secondRack, switcher.secondPage]); switcher.putSecond(view, 0); return true; }
    if (switcher.secondRack === beside) { before.set(view, [switcher.firstRack, switcher.firstPage]); switcher.setMode(view, 0); return true; }
    return false;
  };
  // and back: the rack holding `v` shows what it had before
  (window as any).xtmRackBack = (view: LowerUnitMode): void => {
    // nothing before it (opened from the menu or an address): its partner, the FADER ROUTE's faders, never the router
    // (user, 2026-12-09: "pushing the fader button goes to the router for some reason")
    const [previousView, previousPage] = before.get(view) ?? [PARTNER[view] ?? 'routing', 0];
    before.delete(view);
    if (switcher.firstRack === view) switcher.setMode(previousView === switcher.secondRack && twoRacks() ? (PARTNER[view] && PARTNER[view] !== switcher.secondRack ? PARTNER[view]! : 'routing') : previousView, previousPage);
    else if (switcher.secondRack === view) switcher.putSecond(previousView === switcher.firstRack ? 'monitoring' : previousView, previousPage);
  };
  // a view closed (user, 2026-12-09: `"the schematic view needs a close and should close on esc key"`): its rack shows
  // what it had before
  // the placement picked in another window (one copy, the statebase): the map shown here follows
  // …but a map named in the address (#places/Arctic-Moose, a link) is the one shown: the copy the statebase sends back
  // while it loads is the older one, and the address's is said to it again
  // the picked place is built (hidden) in every window, so the faders here move the place the core is on, not the STAGE
  onPlaceNeeded((id) => { if (!PLACE_VIEWS.includes(id as LowerUnitMode)) return false; mountView(id as LowerUnitMode); return true; });
  const linked = PLACE_VIEWS.includes(fromHash()) ? fromHash() : null, loadedAt = performance.now();
  if (!PLACE_WINDOW) onState((key) => key === PLACE_KEY, () => {
    if (linked && performance.now() - loadedAt < 10000 && placeNow() !== linked) { try { localStorage.setItem(PLACE_KEY, linked); } catch {} return; }
    const view = placeNow();
    placementPicked();
    if (PLACE_VIEWS.includes(switcher.firstRack) && switcher.firstRack !== view) switcher.setMode(view, 0, false);
    else if (PLACE_VIEWS.includes(switcher.secondRack) && switcher.secondRack !== view) switcher.putSecond(view, 0);
  });
  (window as any).xtmCloseView = (view: LowerUnitMode): void => {
    if (switcher.firstRack === view) switcher.setMode(switcher.firstBefore[0] === view ? 'routing' : switcher.firstBefore[0], switcher.firstBefore[1]);
    else if (switcher.secondRack === view) switcher.putSecond(switcher.secondBefore[0] === view || switcher.secondBefore[0] === switcher.firstRack ? 'monitoring' : switcher.secondBefore[0], switcher.secondBefore[1]);
  };
  // the SCHEMATIC's API REFERENCE key and the reference's SCHEMATIC link (views/documentation-pages.ts): the other page
  // in the rack that holds this one
  (window as any).xtmShowDocumentation = (view: LowerUnitMode): void => {
    if (twoRacks() && isDocumentation(switcher.secondRack) && !isDocumentation(switcher.firstRack)) switcher.putSecond(view, 0); else switcher.setMode(view, 0);
  };
  (window as any).cycleLowerUnitMode = () => switcher.setMode(MODES[(MODES.indexOf(switcher.currentMode) + 1) % MODES.length]);
}
