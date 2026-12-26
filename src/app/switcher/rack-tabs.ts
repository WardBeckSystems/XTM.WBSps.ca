/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 14 of 16: a key for each tab of a rack.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: NTP (Network Time Protocol), PTP (Precision Time Protocol), NMOS (Networked Media Open Specifications), APK (APK.audio (the two-rack APK.audio layout and site)).
 */

import { MODES, STAGES } from './view-table';
import { describeKey, describeKeys } from '../key-descriptions';
import { isNmosTab, NMOS_BUCKET, fileNmosKey } from '../nmos-menu';
import { titleDiscoveryTab } from './view-groups';
import { apkTheme, twoRacks } from './window-layout';
import type { Switcher } from './context';

/** Makes a key for each tab of a rack. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildRackTabs(switcher: Switcher): void {
  const { menu, pageOf, tabPending, tabPage, groups, showList, isOpen } = switcher;
  // A view's racks ran over (or back): a button for each of its tabs after the first, after its own
  switcher.tabWanted = '';
  const pagesSignature = new WeakMap<HTMLElement, string>();
  document.addEventListener('rack-pages', (pagesEvent) => {
    const stage = pagesEvent.target as HTMLElement;
    const mode = MODES.find((candidate) => STAGES[candidate].ids.includes(stage.id));
    const base = mode && menu?.querySelector<HTMLElement>(`[data-view="${mode}"]:not([data-page])`);
    if (!mode || !base) return;
    const pages = (pagesEvent as CustomEvent).detail.pages as number;
    // the same tabs as last time (a rack fitted again on its show, or a module redrawn): its keys stand as they are,
    // and the view is not set again (#66: it was setMode inside every fit, the loudness resized with it)
    const signature = [pages, stage.dataset.rackPageNames ?? '', mode === 'coms'
      ? [...stage.querySelectorAll<HTMLElement>('[data-rack-page] [data-coms^="M7886."], [data-rack-page] .coms-wide[data-coms^="M494."]')]
        .map((panelElement) => `${panelElement.closest<HTMLElement>('[data-rack-page]')!.dataset.rackPage}${panelElement.dataset.coms}`).join(',') : ''].join('|');
    if (!switcher.tabWanted && pagesSignature.get(stage) === signature && menu!.querySelectorAll(`[data-view="${mode}"][data-page]:not([data-announcer])`).length === pages - 1) return;
    pagesSignature.set(stage, signature);
    // the turrets are mounted: the stand-in keys go
    if (mode === 'coms' && stage.querySelector('[data-rack-page] [data-coms^="M7886."]')) {
      menu!.querySelectorAll('[data-announcer]').forEach((key) => key.remove());
    }
    // the tab on screen, by name: a tab ahead of it filling in later (RAV2SAP's streams) moves it to another page
    // number, and the view goes with it, not to whatever took its number
    const shownAs = mode === switcher.currentMode ? menu!.querySelector(`[data-view="${mode}"][data-page].active .footer-view-name`)?.textContent ?? '' : '';
    menu!.querySelectorAll(`[data-view="${mode}"][data-page]:not([data-announcer])`).forEach((key) => key.remove());
    base.classList.remove('fv-has-nums');
    // a stage that numbers its tabs by range names its first one too while it has more (RECEIVERS 1-2, then 3-4 … on
    // the bar, the side panels and the drop-up); one tab: the view's own name again
    const baseName = base.querySelector('.footer-view-name');
    // (SETTINGS too: its first tab CONSOLE while METERS stands beside it, issue #148; not TIMING, SPROCKETS, RAV2SAP
    // or RECEIVERS, whose first key keeps the view's name)
    if ((stage.dataset.rackPageNums || mode === 'settings') && baseName) {
      base.dataset.name0 ??= baseName.textContent ?? '';
      baseName.textContent = pages > 1 ? stage.dataset.rackPageNames?.split('|')[0] || base.dataset.name0 : base.dataset.name0;
    }
    let after = base;
    for (let tabIndex = 1; tabIndex < pages; tabIndex++) {
      const tabButton = base.cloneNode(true) as HTMLElement;
      tabButton.removeAttribute('id');
      tabButton.classList.remove('fv-has-nums');
      tabButton.dataset.page = String(tabIndex);
      delete tabButton.dataset.does;
      describeKey(tabButton);
      const name = tabButton.querySelector('.footer-view-name');
      // a stage may name its tabs (data-rack-page-names="SPROCKETS|`MAG` WRITER"), else "routing 2" …
      const named = stage.dataset.rackPageNames?.split('|')[tabIndex];
      // a named tab run over: its name again, numbered (RAV2SAP, RAV2SAP 2)
      const all = stage.dataset.rackPageNames?.split('|') ?? [];
      let lastNamed = tabIndex; while (lastNamed > 0 && !all[lastNamed]) lastNamed--;
      // (the first tab's name too: TIMING's NTP run over is NTP 2, its PTP tab PTP; user, 2026-12-09)
      const carried = !named && lastNamed >= 0 && all[lastNamed] ? `${all[lastNamed]} ${tabIndex - lastNamed + 1}` : '';
      if (name) name.textContent = named || carried || `${base.querySelector('.footer-view-name')?.textContent ?? mode} ${tabIndex + 1}`;
      // DATA 2 last in ANALYZERS, after MUSIC and SPECTRUM (user, 2026-12-05: "Data 2 should be the last in the analyzers")
      // an INTERCOM tab of announcer turrets: in TURRETS, named by the announcers on it
      // a tab of M7880 line panels: in KEY PANELS, named by the lines on it
      const on = (selector: string) => (mode === 'coms' ? [...stage.querySelectorAll<HTMLElement>(`[data-rack-page="${tabIndex}"] ${selector}`)].map((panelElement) => (panelElement.dataset.coms ?? '').replace(/^[^.]*\./, '')) : []);
      const stations = on('[data-coms^="M7886."]'), lines = on('.coms-wide[data-coms^="M494."]');
      const [group, ids, word] = stations.length ? ['TURRETS', stations, 'ANNOUNCER'] : lines.length ? ['KEY PANELS', lines, 'LINE'] : ['', [], ''];
      if (group) {
        if (switcher.tabWanted === group || (group === 'TURRETS' && ids.some((id) => switcher.tabWanted === `ANNOUNCER ${id}`))) { switcher.tabWanted = ''; switcher.wantPage = tabIndex; }
        // short, as every other tab (user, 2026-12-07: "weird this happens on the announcers only"): runs as ranges,
        // ANNOUNCER 3 · ANNOUNCERS 1-8 · ANNOUNCERS 1-4 · 7 (LINES 1 · 2 …)
        if (name) name.textContent = `${word}${ids.length > 1 ? 'S' : ''} ${runs(ids)}`;
        tabButton.dataset.does = group === 'TURRETS' ? 'The M7886 announcer turrets' : 'The M7880 line panels';
        menu!.querySelector(`.fv-group[data-group="${group}"] .fv-group-list`)?.append(tabButton);
        continue;
      }
      // a DISCOVERY tab of a protocol: its key in its place in the NMOS bucket, in place of its stand-in
      if (mode === 'discovery' && isNmosTab(name?.textContent ?? '')) {
        const tabName = name?.textContent ?? '';
        titleDiscoveryTab(tabButton, tabName);
        tabButton.dataset.nmosTab = tabName;
        delete tabButton.dataset.menuPlace;
        if (switcher.tabWanted === tabName) { switcher.tabWanted = ''; switcher.wantPage = tabIndex; }
        const list = menu!.querySelector(`.fv-group[data-group="${NMOS_BUCKET}"] .fv-group-list`);
        list?.querySelector(`[data-nmos="${tabName}"]`)?.remove();
        if (list) fileNmosKey(list, tabButton);
        continue;
      }
      // the INTERCOM's tab of M7887 line modules (the M7888 super panel took their place): MODULAR PANEL (user,
      // 2026-12-13: "put the M7887 as a side thing called Modular panel")
      if (name && on('[data-coms^="M494."]:not(.coms-wide)').length) name.textContent = 'MODULAR PANEL';
      // the C303 captioners of the panels and of the lines (a turret's own is in its announcer's bucket) are encoders:
      // their tabs are in CAPTIONING (user, 2026-12-24: "should be in the captioning they are encoders")
      const captioned = stations.length ? '' : on('[data-c303^="pnl"]').length ? 'CC PANELS' : on('[data-c303^="line"]').length ? 'CC LINES' : '';
      if (name && captioned) {
        name.textContent = captioned;
        if (switcher.tabWanted === 'CAPTIONING' || switcher.tabWanted === captioned) { switcher.tabWanted = ''; switcher.wantPage = tabIndex; }
        menu!.querySelector('.fv-group[data-group="CAPTIONING"] .fv-group-list')?.append(tabButton);
        continue;
      }
      // the tab after the MATRIX holds the Test Meters and the MICROCOM III: its own name, not MATRIX 2
      if (name && carried && on('[data-coms="MC3"]').length) name.textContent = 'MICROCOM';
      // a rack that is only numbered (FILTERS 2, COMPRESSOR 3): a small number key on its rack's line, the line itself
      // rack 1 (user, 2026-12-13: "make thes enumerated racks not just huge ones": FILTERS [1][2][3]). A named tab keeps
      // its own line. The key keeps its full name in the page (the APK side panels and the address read it).
      // (a tab renamed above, MODULAR PANEL or SUPER PANEL 2, keeps its line)
      // A stage may number its tabs itself (data-rack-page-nums, rack-ratio.ts data-rack-group-range): RECEIVERS 1-2 [3-4]
      // [5-6] …, each key still named in full (user, 2026-12-13: "change receivers into receivers 1-8 and 9-16").
      const rangeNumbers = stage.dataset.rackPageNums?.split('|');
      const numbered = mode !== 'data' && (!!rangeNumbers?.[tabIndex] || (!named && !carried && name?.textContent === `${base.querySelector('.footer-view-name')?.textContent ?? mode} ${tabIndex + 1}`));
      tabButton.classList.toggle('fv-num', numbered);
      if (numbered) {
        tabButton.dataset.num = rangeNumbers?.[tabIndex] || String(tabIndex + 1); tabButton.title = name?.textContent ?? '';
        base.classList.add('fv-has-nums'); base.parentElement?.classList.add('fv-rows');
      }
      // DATA 2 goes after the rest of ANALYZERS but before PRESENCE, which is last (user, 2026-12-13: "presence should be last")
      if (mode === 'data') {
        const last = base.parentElement!.querySelector(':scope > [data-view="presence"]');
        if (last) last.before(tabButton); else base.parentElement!.append(tabButton);
      } else after.after(tabButton);
      after = tabButton;
    }
    // CONSOLE: each bank's routing then its faders (ROUTE 1, FADERS 1, ROUTE 2, FADERS 2 …), SUMMING after
    if (mode === 'faders' || mode === 'fadersroute') {
      const list = menu!.querySelector<HTMLElement>('.fv-group[data-group="CONSOLE"] .fv-group-list');
      const ks = list ? [...list.querySelectorAll<HTMLElement>('[data-view="fadersroute"], [data-view="faders"]')] : [];
      const rest = list?.querySelector('[data-view="summing"]');
      ks.sort((earlier, later) => pageOf(earlier) - pageOf(later) || (earlier.dataset.view === 'fadersroute' ? -1 : 1) - (later.dataset.view === 'fadersroute' ? -1 : 1))
        .forEach((key) => (rest ? list!.insertBefore(key, rest) : list!.append(key)));
    }
    // the routing has as many banks as its faders (laid out only once shown): its keys made now, so the pairs line up
    if (mode === 'faders' && menu!.querySelectorAll('[data-view="fadersroute"]').length !== pages) {
      document.getElementById(STAGES.fadersroute.ids[0])?.dispatchEvent(new CustomEvent('rack-pages', { bubbles: true, detail: { pages } }));
    }
    if (shownAs && !switcher.tabWanted) {
      const key = [...menu!.querySelectorAll<HTMLElement>(`[data-view="${mode}"][data-page]`)].find((candidate) => candidate.querySelector('.footer-view-name')?.textContent === shownAs);
      if (key) switcher.wantPage = pageOf(key);
    }
    // a tab the address named before its key was made: now it is
    let slotMoved = false;
    for (const slot of ['main', 'a', 'b', 'l', 'm'] as const) {
      const [view, id] = tabPending[slot] ?? [];
      if (view !== mode) continue;
      const tabNumber = tabPage(mode, id!);
      if (tabNumber === null) continue;
      delete tabPending[slot];
      if (slot === 'main') switcher.wantPage = tabNumber;
      else { slotMoved = true; if (slot === 'a') switcher.firstPage = tabNumber; else if (slot === 'b') switcher.secondPage = tabNumber; else if (slot === 'l') switcher.topRightPage = tabNumber; else switcher.topLeftPage = tabNumber; }
    }
    // tabs that arrive after a press must not shut the list that the press opened (#314): setMode shuts the lists
    const listOpen = groups.find((group) => group.classList.contains('open'));
    const keepList = () => { if (listOpen) showList(listOpen); };
    if (slotMoved && mode !== switcher.currentMode) { switcher.setMode(switcher.currentMode, switcher.currentPage, false); keepList(); if (switcher.bar) switcher.fitSoon(); return; }
    const page = Math.min(switcher.wantPage, pages - 1);
    // told while its own first tab is being set (the rack fitted on its show): the tabs' new keys made unlit, and the
    // view not set a second time inside the first (#66: the loudness and every rack measured again in that frame);
    // the show's fit runs after the layout now, out of setMode (#86): its event says shown
    const onItsShow = switcher.settingMode > 0 || (pagesEvent as CustomEvent).detail.shown === true;
    if (mode === switcher.currentMode && onItsShow && page === 0 && switcher.currentPage === 0 && switcher.secondRack !== mode) {
      menu!.querySelectorAll<HTMLElement>(`[data-view="${mode}"][data-page]`).forEach((key) => {
        key.classList.remove('active', 'active-b');
        key.setAttribute('aria-checked', 'false');
        key.querySelector('.footer-view-led')?.classList.remove('lit-green');
      });
    } else if (mode === switcher.currentMode) { switcher.setMode(mode, page, false); keepList(); }
    else if (apkTheme() || twoRacks() || document.documentElement.classList.contains('xtm-side1')) switcher.paintSides(); // a side panel naming a tab that has its key only now
    // tabs that arrived with the cog's drop-up open say their lines too
    if (isOpen()) describeKeys(menu!);
    if (switcher.bar) switcher.fitSoon();
  });

  /** "1 2 3 4 5 7" → "1-5 · 7" (numbers in runs; anything else as it is) */
  function runs(ids: string[]): string {
    const out: string[] = [];
    for (let start = 0; start < ids.length; start++) {
      let end = start;
      while (end + 1 < ids.length && /^\d+$/.test(ids[end]) && +ids[end + 1] === +ids[end] + 1) end++;
      out.push(end > start + 1 ? `${ids[start]}-${ids[end]}` : end === start + 1 ? `${ids[start]} · ${ids[end]}` : ids[start]);
      start = end;
    }
    return out.join(' · ');
  }
}
