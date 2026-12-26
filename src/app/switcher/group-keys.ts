/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 5 of 16: a push of a group key of the footer.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: NMOS (Networked Media Open Specifications).
 */

import { twoRacks, apkTheme, QUAD_SECOND_RACK_KEY } from './window-layout';
import { placeNow, PLACE_VIEWS, placeNext } from './view-groups';
import type { LowerUnitMode } from './view-table';
import type { Switcher } from './context';

/** Makes a push of a group key of the footer. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildGroupKeys(switcher: Switcher): void {
  const { menu, focusGroupKey, openGroup, groups, showList, pageOf, lastKey } = switcher;
  menu?.querySelectorAll<HTMLElement>('[data-nmos]').forEach((nmosKey) => nmosKey.addEventListener('click', (clickEvent) => {
    clickEvent.preventDefault(); clickEvent.stopPropagation();
    focusGroupKey(clickEvent as MouseEvent, nmosKey);
    switcher.tabWanted = nmosKey.dataset.nmos!; openGroup(null); switcher.switchSoon('view', () => switcher.setMode('discovery', 0));
  }));
  groups.forEach((group) => group.querySelector('.fv-group-btn')?.addEventListener('click', (clickEvent) => {
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    // (the keys of DISCOVERY's tabs in NMOS, [data-nmos], are in its turn too: user, 2026-12-13: "when toggling this list it
    // skips all the nmos")
    const keys = Array.from(group.querySelectorAll<HTMLElement>('.fv-group-list :is([data-view], [data-nmos]):not([data-left-out]):not([data-unused])'));
    // TURRETS before the INTERCOM was ever laid out: open it, at its first tab of announcers once it has them (rack-pages)
    // (and KEY PANELS: its tab of M7880 line panels)
    if (!keys.length && (group.dataset.group === 'TURRETS' || group.dataset.group === 'KEY PANELS')) { switcher.tabWanted = group.dataset.group; switcher.switchSoon('view', () => switcher.setMode('coms', 0)); return; }
    if (!keys.length) { openGroup(group); return; } // KEY PANELS: windows, not views: the key opens its list
    // DOCUMENTATION: from another view its key opens the SCHEMATIC, its list open (#314); while one of its pages shows, the key opens the list,
    // so that the other page can be picked (user, 2026-12-24: "i cant seem to get to it or change to it while the schematic
    // is up"; before that each push turned the schematic's sheet)
    if (group.dataset.group === 'DOCUMENTATION') {
      const shows = (view: string) => switcher.currentMode === view || (twoRacks() && switcher.secondRack === view);
      if (shows('schematic') || shows('reference')) { openGroup(group); return; }
      openGroup(null);
      keys[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: (clickEvent as MouseEvent).shiftKey && twoRacks() }));
      // after the switch, which shuts the lists
      switcher.switchSoon('then', () => showList(group));
      return;
    }
    // PLACEMENT: one map at a time, the one last shown (its list is the M456's top screw: placeList)
    if (group.dataset.group === 'PLACEMENT') {
      const toSecond = (clickEvent as MouseEvent).shiftKey && twoRacks();
      // every entry of the drop-up in turn, column by column: the venues, then each picked place and sport (user,
      // 2026-12-09: "placement doesnt cover all the cycles of all the venues")
      const all = Array.from(group.querySelectorAll<HTMLElement>('.fv-cols [data-view], .fv-cols .fv-pick'));
      const showing = toSecond ? switcher.secondRack : switcher.currentMode;
      const picked = (view: string) => { try { return localStorage.getItem(`xtm.${view}.pick`) || ''; } catch { return ''; } };
      const at = all.findIndex((key) => (key.dataset.pickView ? key.dataset.pickView === showing && key.dataset.pick === picked(showing) : key.dataset.view === showing && pageOf(key) === (toSecond ? switcher.secondPage : switcher.currentPage)));
      const next = all.length ? all[at < 0 ? all.findIndex((key) => key.dataset.view === placeNow() || key.dataset.pickView === placeNow()) : (at + 1) % all.length] : undefined;
      if (next && at >= 0 || next && PLACE_VIEWS.includes(showing)) next.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: toSecond }));
      else if (toSecond) { const view = PLACE_VIEWS.includes(switcher.secondRack) ? placeNext(switcher.secondRack) : placeNow(); switcher.switchSoon('view', () => switcher.putSecond(view, 0)); } else { const view = placeNow(); switcher.switchSoon('view', () => switcher.setMode(view, 0)); }
      groups.forEach((other) => { other.classList.remove('open'); other.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', 'false'); });
      return;
    }
    // APK.audio's two racks: a group's key routes a pair, its first two views top and bottom; pushed again, the next
    // pair up (user, 2026-12-06: "the bottom buttons route a pair of racks", "push again pushes up to the next set of racks")
    if (apkTheme() && !(clickEvent as MouseEvent).shiftKey) {
      const at = (key: HTMLElement): [LowerUnitMode, number] => [key.dataset.view as LowerUnitMode, pageOf(key)];
      // (one view cannot be in both racks: the bottom is the next key of another view; past the end, the top steps on alone)
      const keyCount = keys.length, keyIndex = (view: string, page: number) => keys.findIndex((key) => key.dataset.view === view && pageOf(key) === page);
      const top = keyIndex(switcher.firstRack, switcher.firstPage), bottom = keyIndex(switcher.secondRack, switcher.secondPage);
      const nextIndex = top < 0 ? 0 : bottom > top ? (bottom + 1) % keyCount : (top + 1) % keyCount;
      const [topView, topPage] = at(keys[nextIndex]!);
      for (let step = 1; step < keyCount; step++) {
        const key = keys[(nextIndex + step) % keyCount]!;
        if (key.dataset.view === topView && pageOf(key) !== topPage + 1) continue; // the same view only as its next tab (both racks)
        [switcher.secondRack, switcher.secondPage] = at(key);
        try { localStorage.setItem(QUAD_SECOND_RACK_KEY, switcher.secondRack); } catch {}
        break;
      }
      switcher.wantPage = topPage;
      switcher.userSwitch++; try { switcher.setMode(topView, topPage, false); } finally { switcher.userSwitch--; }
      showList(group);
      return;
    }
    const toSecond = (clickEvent as MouseEvent).shiftKey && twoRacks();
    const on = group.querySelector<HTMLElement>(toSecond ? '.footer-view-btn.active-b[data-view]' : '.footer-view-btn.active[data-view], .fv-group-list .active[data-nmos]');
    const open = group.classList.contains('open');
    // another group's view showing: back to this group's last, its list open (also with one view so far: CLOCKS has
    // every clock in its list, and a view's tabs are listed only once it is laid out)
    if (!on) {
      (lastKey(group, keys) ?? keys[0]!).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: toSecond }));
      // after the switch, which shuts the lists (the switch runs after the click's paint, #75)
      switcher.switchSoon('then', () => showList(group));
      return;
    }
    // this group's view showing, its list shut (by a click elsewhere or Escape): its list opens
    // (user, 2026-12-22: "if I touch sprockets again it should go to the next page of sprockets"): a view with more pages steps to its next
    // page first; on its last page the list opens
    if (!open) {
      const showingPage = pageOf(on);
      const nextPage = keys.find((key) => key.dataset.view === on.dataset.view && pageOf(key) === showingPage + 1);
      if (nextPage) { nextPage.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: toSecond })); return; }
      if (keys.length > 1) openGroup(group);
      return;
    }
    keys[(keys.indexOf(on) + 1) % keys.length]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: toSecond }));
    // the list stays open: after the switch, which shuts the lists (the switch runs after the click's paint, #75)
    switcher.switchSoon('then', () => showList(group));
  }));
  document.addEventListener('click', (clickEvent) => { if (!groups.some((group) => group.contains(clickEvent.target as Node))) groups.forEach((group) => group.classList.remove('open')); });
  // Escape shuts the lists; focus in a list it shut (or lost to the page) goes back to that list's group key (#173)
  document.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key !== 'Escape') return;
    const at = document.activeElement;
    for (const group of groups) {
      if (!group.classList.contains('open')) continue;
      group.classList.remove('open');
      const key = group.querySelector<HTMLElement>('.fv-group-btn');
      key?.setAttribute('aria-expanded', 'false');
      if (key && (!at || at === document.body || (group.contains(at) && at !== key))) key.focus();
    }
  });
}
