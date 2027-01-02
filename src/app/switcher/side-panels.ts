/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 11 of 16: the side panels at the right end of each rack.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: APK (APK.audio (the two-rack APK.audio layout and site)), XTM (Ward-Beck XTM console).
 */

import type { LowerUnitMode } from './view-table';
import { twoRacks } from './window-layout';
import { afterPaint } from '../after-paint';
import { GROUPS, placeNext, PLACE_VIEWS } from './view-groups';
import { sidePanelSizes, fitSideKeys, forgetSideKeys } from './side-fit';
import { headingOfKey } from '../nmos-menu';
import { sideKeyMarkup } from './side-key';
import { placeLike } from '../menu-folds';
import type { Switcher, Row } from './context';

/** Makes the side panels at the right end of each rack. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildSidePanels(switcher: Switcher): void {
  const { slotOf, pageFor, putCorner, place, leadIf, menu, pageOf } = switcher;
  /**
   * APK.audio: a panel at the right end of each rack row says what view is on that row, and carries the footer's
   * groups, their lists dropping out to the left (user, 2026-12-06: "this panel should become what view is on the
   * rack row" … "this right space … should turn into the drop left menus from the right side here on this panel").
   * A view picked there goes on that row.
   */
  const sides: HTMLElement[] = [];
  switcher.sides = sides;
  // a side panel's key changes its own rack only, never opens a partner in the other (user, 2026-12-09: "these right
  // side selectors may only impact ONE rack in APK mode")
  const alone = (job: () => void) => { switcher.sideAlone = true; try { job(); } finally { switcher.sideAlone = false; } };
  /** what every other rack shows: a side panel never takes it from them (user, 2026-12-09: "nothing in the side right
   *  menu should impact both top and bottom", "one menu one scope of control"); a view showing elsewhere is passed over */
  const elsewhere = (segment: number, row: Row): Set<LowerUnitMode> => {
    const out = new Set<LowerUnitMode>();
    // one rack on screen (the side panel beside it): no other rack holds a view, the hidden second rack's last view is
    // not taken (user, 2026-12-12: "pushing analyserz does not rotate the racks … only some get previewed")
    if (!twoRacks()) return out;
    for (let otherSegment = 0; otherSegment < switcher.segmentCount; otherSegment++) for (const otherRow of ['a', 'b', 'l', 'm'] as Row[]) {
      if (otherSegment === segment && otherRow === row) continue;
      if ((otherRow === 'l' || otherRow === 'm') && (otherSegment !== 0 || !document.documentElement.classList.contains('xtm-quad'))) continue;
      out.add(slotOf(otherSegment, otherRow)[0]);
    }
    return out;
  };
  /**
   * A side panel's pick shows on the next frame, and picks before it only move where it goes (#66, a trace 2026-12-11:
   * 154 clicks cost 35 s, quick clicks queued into 5-9 s freezes, each switch laid out for nothing): one switch a frame
   * per panel, the last pick wins; a group key pushed again cycles on from the pick still to come.
   */
  let pending: { segment: number; row: Row; view: LowerUnitMode; page: number; go: () => void } | null = null;
  let pendingCancel: (() => void) | null = null;
  const flushPick = () => { pendingCancel?.(); pendingCancel = null; const pick = pending; pending = null; if (pick) alone(pick.go); };
  // after the frame that paints the pushed key (#75: in a requestAnimationFrame the switch held that paint back)
  const pickSoon = (segment: number, row: Row, view: LowerUnitMode, page: number, go: () => void) => {
    if (pending && (pending.segment !== segment || pending.row !== row)) flushPick();
    pending = { segment: segment, row, view: view, page: page, go: () => { switcher.userSwitch++; try { go(); } finally { switcher.userSwitch--; } } };
    pendingCancel ??= afterPaint(flushPick);
  };
  // one rack on screen: what it shows now (rackA keeps its last view under the LOUDNESS, a stale place to cycle on from)
  const slotNow = (segment: number, row: Row): [LowerUnitMode, number] => (pending && pending.segment === segment && pending.row === row ? [pending.view, pending.page]
    : !twoRacks() && segment === 0 && row === 'a' ? [switcher.currentMode, switcher.currentPage] : slotOf(segment, row));
  const makeSide = (row: Row, segment: number) => {
    const panel = document.createElement('div');
    panel.className = `apk-side apk-side-${row}`;
    panel.dataset.row = row;
    panel.dataset.seg = String(segment);
    if (segment) panel.style.gridArea = `s${row}${segment}`;
    // a mouse's shortcut: out of the Tab order and the accessibility tree, the footer's keys the one keyboard way to the
    // views (#180: INPUTS, OUTPUTS … three times over, 132 Tab stops before the first footer key)
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `<div class="apk-side-now"></div>` + GROUPS.map(([name]) =>
      `<div class="apk-side-group" data-group="${name}"><button type="button" class="apk-side-key" tabindex="-1"><span>${name}</span></button><div class="apk-side-list" role="menu"></div></div>`).join('');
    // (a click does not leave focus inside the hidden panel)
    panel.addEventListener('mousedown', (mouseEvent) => { if ((mouseEvent.target as Element).closest('button')) mouseEvent.preventDefault(); });
    document.querySelector('.meter-stack')?.appendChild(panel);
    sidePanelSizes?.observe(panel);
    panel.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      // another panel's pick still to come goes first (what the racks show is then as this one sees it)
      if (pending && (pending.segment !== segment || pending.row !== row)) flushPick();
      const target = clickEvent.target as Element;
      if (target.closest('.menu-fold > summary')) return; // it opens or closes its fold, and picks no view
      const item = target.closest<HTMLElement>('.apk-side-list [data-view]');
      if (item) {
        panel.querySelectorAll('.apk-side-group.open').forEach((group) => group.classList.remove('open'));
        const view = item.dataset.view as LowerUnitMode, page = pageFor(view, +(item.dataset.page || 0));
        // the item lit at once (#75); the panel is painted again after the switch
        item.closest('.apk-side-list')?.querySelectorAll<HTMLElement>('.apk-side-item').forEach((sideItem) => { const on = sideItem === item; sideItem.classList.toggle('on', on); sideItem.querySelector('.footer-view-led')?.classList.toggle('lit-green', on); });
        pickSoon(segment, row, view, page, () => { if (row === 'l' || row === 'm') putCorner(row, view, page); else if (segment) { place(segment, row, [view, page]); leadIf(view, page); switcher.setMode(switcher.currentMode, switcher.currentPage, false); } else if (row === 'a') switcher.setMode(view, page); else switcher.putSecond(view, page); });
        return;
      }
      const group = target.closest<HTMLElement>('.apk-side-group');
      if (!group) return;
      document.querySelectorAll('.apk-side-group.open').forEach((other) => { if (other !== group) other.classList.remove('open'); });
      // the group's views and their tabs, as the footer has them now: the first push shows the group's first rack, each
      // push after the next one round (user, 2026-12-06: "clicking the first should display the first rack in the pile",
      // "then clicking again cycles the racks"); the list stays open with the one showing lit
      // PLACEMENT: one map, the one last shown (its list is the M456's top screw)
      if (group.dataset.group === 'PLACEMENT') {
        const taken = elsewhere(segment, row);
        let view = placeNext(slotNow(segment, row)[0]);
        for (let attempt = 0; attempt < PLACE_VIEWS.length && taken.has(view); attempt++) view = placeNext(view);
        if (taken.has(view)) return;
        pickSoon(segment, row, view, 0, () => { if (row === 'l' || row === 'm') putCorner(row, view, 0); else if (segment) { place(segment, row, [view, 0]); switcher.setMode(switcher.currentMode, switcher.currentPage, false); } else if (row === 'a') switcher.setMode(view, 0); else switcher.putSecond(view, 0); });
        return;
      }
      const taken = elsewhere(segment, row);
      // the list is the same in every side menu: all of the bucket's pages, one on another rack too (user, 2026-12-23:
      // "the menues should be the smae eact same"); picked there, the two racks trade places. The push goes round the free ones
      const listed = menu ? Array.from(menu.querySelectorAll<HTMLElement>(`.fv-group[data-group="${group.dataset.group}"] .fv-group-list [data-view]:not([data-left-out]):not([data-unused])`)) : [];
      if (!listed.length) return;
      const keys = listed.filter((key) => !taken.has(key.dataset.view as LowerUnitMode));
      const [shownView, shownPage] = slotNow(segment, row);
      const at = keys.findIndex((key) => key.dataset.view === shownView && pageOf(key) === shownPage);
      const next = keys[at < 0 ? 0 : (at + 1) % keys.length];
      const nextView = next ? next.dataset.view as LowerUnitMode : shownView, nextPage = next ? pageOf(next) : shownPage;
      if (next) pickSoon(segment, row, nextView, nextPage, () => { if (row === 'l' || row === 'm') putCorner(row, nextView, nextPage); else if (segment) { place(segment, row, [nextView, nextPage]); leadIf(nextView, nextPage); switcher.setMode(switcher.currentMode, switcher.currentPage, false); } else if (row === 'a') switcher.setMode(nextView, nextPage); else switcher.putSecond(nextView, nextPage); });
      const list = group.querySelector('.apk-side-list')!;
      list.innerHTML = '';
      const [litView, litPage] = [nextView, nextPage];
      let heading = '';
      for (const key of listed) {
        // the footer's sub-headings, before the first key under each
        const over = headingOfKey(key);
        if (over !== heading) list.appendChild(Object.assign(document.createElement('div'), { className: 'apk-side-heading', textContent: over }));
        heading = over;
        const listItem = document.createElement('button');
        listItem.type = 'button';
        listItem.className = 'apk-side-item';
        listItem.tabIndex = -1;
        listItem.dataset.view = key.dataset.view!;
        if (key.dataset.page) listItem.dataset.page = key.dataset.page;
        const on = key.dataset.view === litView && pageOf(key) === litPage;
        listItem.classList.toggle('on', on);
        listItem.innerHTML = sideKeyMarkup(key.querySelector('.footer-view-name')?.textContent ?? key.dataset.view!, on);
        placeLike(key, list, on).appendChild(listItem);
      }
      group.classList.add('open');
    });
    sides.push(panel);
    return panel;
  };
  switcher.makeSide = makeSide;
  makeSide('a', 0); makeSide('b', 0); makeSide('l', 0); makeSide('m', 0); requestAnimationFrame(fitSideKeys); document.fonts?.ready.then(() => { forgetSideKeys(); fitSideKeys(); }).catch(() => {});
    // the same when the main stylesheet is in (index.html xtmCssSplit): the rows' heights measured before it kept a side
    // menu that runs over from closing its rows until something else changed (XTM#178)
    (window as { xtmCssReady?: Promise<void> }).xtmCssReady?.then(() => { forgetSideKeys(); requestAnimationFrame(fitSideKeys); });
}
