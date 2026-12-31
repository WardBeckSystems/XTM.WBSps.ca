/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 9 of 16: the change of view: which view each rack shows and which stages show.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: XTM (Ward-Beck XTM console), APK (APK.audio (the two-rack APK.audio layout and site)), NMOS (Networked Media Open Specifications), URL (Uniform Resource Locator).
 */

import { type LowerUnitMode, mountView, FILLABLE, HOST_SKIN, MODES, STAGES, showStage, markBothFaders } from './view-table';
import { apkTheme, quadFits, tinyFits, smallFits, landFits, coarse, initialiseQuadSash, quadColumns } from './window-layout';
import { POPOUT, PLACE_WINDOW } from './panel-windows';
import { LAST_VIEW_KEY, PLACE_VIEWS, isDocumentation, PLACE_KEY } from './view-groups';
import { declaredPlaces } from '../../core/shows';
import { placementPicked } from '../../modules/venue/current';
import { monitorStarts } from '../monitor-seam';
import { transmitterSource, PARTNER, SELF_PAIR, STRIP_ORDER, CONSOLE_BANKED, pageBank, CONSOLE_PAIR, bankPage, banksOnScreenSoon } from './view-catalogue';
import { lookOf } from '../../core/looks';
import { mountNow } from '../lazy-mount';
import { showRackPage } from '../rack-ratio';
import { nameRacks } from '../page-headings';
import type { Switcher } from './context';

/** Makes the change of view: which view each rack shows and which stages show. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildSetMode(switcher: Switcher): void {
  const { menu, all, tabId, hashNow, fillSegments, extra, FILL, slotOf, setSlot, paintBanks, pageOf, tabPage, addressSoon, groups, remember, currentName, setOpen, trigger } = switcher;
  // The install choice (Ward-Beck-Audio-Tap#84, tap-modules.ts marks the keys): no rack shows a view that the Tap does
  // not carry. LOUDNESS and SETTINGS are the page's own and always stay.
  // METERS only with two racks on screen (quadrants or a double rack): with one, the panel it holds is already at the top
  // (user, 2026-12-25: "this meters bucket should only be usable when in double rack or qud mode")
  const leftOut = (view: LowerUnitMode) => view !== 'loudness' && view !== 'settings' && ((view === 'meterpanel' && !apkTheme() && !quadFits()) || !!menu?.querySelector(`[data-view="${view}"]:is([data-left-out], [data-unused])`));
  switcher.leftOut = leftOut;
  /** `view`, or when it is left out the first carried view that is not `taken`, or LOUDNESS with none. */
  const carried = (view: LowerUnitMode, taken?: LowerUnitMode): LowerUnitMode => (!leftOut(view) ? view
    : all().map((key) => key.dataset.view as LowerUnitMode).find((other) => other !== 'settings' && other !== taken) ?? 'loudness');
  switcher.setMode = (mode: LowerUnitMode, page = 0, asked = true) => {
    switcher.settingMode++;
    try { setModeIn(mode, page, asked); } finally { switcher.settingMode--; }
    keepLastView();
    // the view asked by the address is up: the loudness stage hidden at first paint (index.html) is the switcher's again
    document.documentElement.classList.remove('xtm-boot-view');
  };
  /** Keeps the view on screen for the next launch. SETTINGS, a single channel's path and the auxiliary sends bucket (#431: a new start
   *  never opens on the send faders) are steps aside, not places to come back to; a pop-out is a window of one view. */
  const keepLastView = (): void => {
    if (POPOUT || switcher.currentMode === 'settings' || switcher.currentMode === 'channelpath' || switcher.currentMode === 'auxiliarysends') return;
    const shown = `${switcher.currentMode}${switcher.currentPage ? `-${tabId(switcher.currentMode, switcher.currentPage)}` : ''}`;
    try { if (localStorage.getItem(LAST_VIEW_KEY) !== shown) localStorage.setItem(LAST_VIEW_KEY, shown); } catch { /* private window */ }
  };
  const setModeIn = (mode: LowerUnitMode, page = 0, asked = true) => {
    if (mode === 'settings' && switcher.currentMode !== 'settings') switcher.beforeSettings = [switcher.currentMode, switcher.currentPage];
    if (mode === 'settings') switcher.setTab = page;
    if (leftOut(mode)) { mode = PLACE_VIEWS.includes(mode) && declaredPlaces().length ? declaredPlaces()[0] as LowerUnitMode : carried(mode); page = 0; }
    // SCHEMATIC pressed in a rack: the sheet of what that rack showed (schematic-view.ts SHEET_OF)
    mountView(mode);
    if (mode === 'schematic' && !isDocumentation(switcher.currentMode)) window.dispatchEvent(new CustomEvent('xtm-schematic-for', { detail: switcher.currentMode }));
    if (PLACE_VIEWS.includes(mode)) { if (!PLACE_WINDOW) try { localStorage.setItem(PLACE_KEY, mode); } catch {} placementPicked(); }
    if (asked) switcher.wantPage = page;
    switcher.currentMode = mode;
    switcher.currentPage = page;
    // APK.audio (css/themes/apk.css): two racks, one over the other, and nothing else: no meters, no POD-22, no
    // loudness (user, 2026-12-06: "it is 2 racks tall no XTM 4 and No POD (Ward-Beck POD (the POD-22 / POD-33 consoles)) 22")
    const apk = apkTheme();
    document.documentElement.classList.toggle('xtm-apk', apk);
    // the loudness a rack like the others when asked for (user, 2026-12-06: "loudness should display in APK mode"); an
    // address naming no view opens the racks as they were
    if (apk && mode === 'loudness' && !hashNow().slice(1).split('/')[0].split('+')[0]) { mode = switcher.firstRack; page = switcher.firstPage; switcher.currentMode = mode; switcher.currentPage = page; }
    const tiny = !apk && tinyFits();
    document.documentElement.classList.toggle('xtm-tiny', tiny);
    const small = !apk && smallFits();
    document.documentElement.classList.toggle('xtm-small', small);
    document.documentElement.classList.toggle('xtm-land', small && landFits());
    // a phone with a rack picked (not the loudness): the meters, the POD-22 and that rack (css/components/small.css)
    // a short desktop window shows no rack at all: too small for one (user, 2026-12-09: "too small to start showing the racks")
    document.documentElement.classList.toggle('xtm-small-rack', small && coarse() && mode !== 'loudness');
    const quad = !apk && !tiny && !small && quadFits();
    document.documentElement.classList.toggle('xtm-quad', quad);
    if (quad) { initialiseQuadSash(); quadColumns(); }
    const two = quad || apk; // two racks: A and B
    // APK.audio four racks high (html.xtm-apk-quad, Control + its logo): the first monitor's second pair under its first;
    // three racks high (html.xtm-apk-three, Control + its logo, user 2026-12-14: "first 3 racks; then three racks with the
    // XTM meter and the POD-22 shown; then quad"): that pair's top rack only, and the meters over them (xtm-apk-meters)
    const apkQuad = apk && document.documentElement.classList.contains('xtm-apk-quad');
    const three = apk && !apkQuad && document.documentElement.classList.contains('xtm-apk-three');
    const monitorEdges = apk ? monitorStarts() : [0];
    const starts = apkQuad || three ? [0, 0] : monitorEdges; // (on the first monitor's width, one set of side panels a pair)
    switcher.segmentCount = starts.length;
    fillSegments(switcher.segmentCount);
    // Like.audio (html.xtm-apk-pod, its logo): the two racks with the POD-22 bars over them
    switcher.apkGrid(starts, three, three && document.documentElement.classList.contains('xtm-apk-meters'), apk && !apkQuad && !three && document.documentElement.classList.contains('xtm-apk-pod'));
    const picked = (mode !== 'loudness' || apk) && (mode !== switcher.firstRack || page !== switcher.firstPage);
    // Settings is over every rack (user, 2026-12-06: "settings should always be over all racks"): it never becomes rack
    // A or B, so leaving it gives back the racks as they were
    const allOver = mode === 'settings';
    // one rack under the meters: the same side panel at its right end (user, 2026-12-10: "when like this, the side
    // right menu should show up", "it should be the same flow as everything else")
    const side1 = !two && !tiny && !small && !allOver && !POPOUT; // the loudness too (user, 2026-12-11: "the loudness needs the side right menu")
    document.documentElement.classList.toggle('xtm-side1', side1);
    // a bucket already on another rack, picked for the first: the two racks trade places (user, 2026-12-23: "Swap the two
    // racks"; before, the other rack fell back to the router). APK.audio's two tabs of one view running on stay as they are
    if (asked && two && !allOver && mode !== 'loudness' && mode !== switcher.firstRack) {
      if (mode === switcher.secondRack && !(apk && Math.abs(switcher.secondPage - page) === 1)) [switcher.secondRack, switcher.secondPage] = [switcher.firstRack, switcher.firstPage];
      else if (quad && mode === switcher.topRightRack) switcher.setTopRight(switcher.firstRack, switcher.firstPage);
      else if (quad && mode === switcher.topLeftRack) switcher.setTopLeft(switcher.firstRack, switcher.firstPage);
    }
    if ((mode !== 'loudness' || apk) && !allOver) { if (mode !== switcher.firstRack && !(isDocumentation(mode) && isDocumentation(switcher.firstRack))) switcher.firstBefore = [switcher.firstRack, switcher.firstPage]; switcher.firstRack = mode; switcher.firstPage = page; }
    // quadrants: LOUDNESS asked for goes back to the top right; a view on a rack is not shown there as well
    if (quad && mode === 'loudness' && asked) switcher.setTopRight('loudness', 0);
    // APK.audio's two racks: a view picked up top that has a partner opens it underneath, once, and then lets it go,
    // the bottom rack free to be changed (user, 2026-12-06: "just in APK dual rack mode", "if the top pick a paired
    // module the other should open then left to be freely changed"): a transmitters page over what feeds it
    // (`"Transmitters ---- repeaters... tx --- tones --- tx LTC GENS"`), the faders over their routing and back
    if (apk && asked && picked && !switcher.secondFromAddress && !switcher.sideAlone && !switcher.banking) {
      const partnerView = mode === 'mxl' ? transmitterSource(switcher.firstPage) : PARTNER[mode] ?? null;
      if (partnerView && partnerView !== switcher.firstRack) { switcher.secondRack = partnerView; switcher.secondPage = 0; }
      // SPROCKETS up top, `MAG` WRITER below (the swap under puts the first tab up top whichever was picked)
      if (SELF_PAIR.includes(mode)) { switcher.secondRack = mode; switcher.secondPage = switcher.firstPage === 0 ? 1 : 0; }
    }
    // one view on both racks: two tabs of it running on, the stage over both racks (user, 2026-12-06: SPROCKETS and `MAG`
    // WRITER "both load when dropped up"); any other pairing of a view with itself gives the bottom another view
    if (apk && switcher.firstRack === switcher.secondRack && switcher.secondPage === switcher.firstPage - 1) [switcher.firstPage, switcher.secondPage] = [switcher.secondPage, switcher.firstPage];
    const spanned = apk && !allOver && switcher.firstRack === switcher.secondRack && switcher.firstRack !== 'routing' && switcher.secondPage === switcher.firstPage + 1;
    if (switcher.firstRack === switcher.secondRack && !spanned) { switcher.secondRack = switcher.firstRack === 'routing' ? 'monitoring' : 'routing'; switcher.secondPage = 0; }
    if (leftOut(switcher.firstRack)) { switcher.firstRack = carried(switcher.firstRack, switcher.secondRack); switcher.firstPage = 0; }
    if (leftOut(switcher.secondRack)) { switcher.secondRack = carried(switcher.secondRack, switcher.firstRack); switcher.secondPage = 0; }
    if (leftOut(switcher.topRightRack)) switcher.setTopRight('loudness', 0);
    for (const pair of extra) for (const row of ['a', 'b'] as const) if (leftOut(pair[row][0])) pair[row] = [carried(pair[row][0], switcher.firstRack), 0];
    if (quad && (switcher.topRightRack === switcher.firstRack || switcher.topRightRack === switcher.secondRack) && !allOver) switcher.setTopRight('loudness', 0);
    if (quad && !allOver) {
      const used: LowerUnitMode[] = [switcher.firstRack, switcher.secondRack, switcher.topRightRack];
      if (used.includes(switcher.topLeftRack) || leftOut(switcher.topLeftRack)) {
        switcher.setTopLeft((['meterpanel', 'loudness', ...FILLABLE] as LowerUnitMode[]).find((view) => view !== 'settings' && !used.includes(view) && !leftOut(view))!, 0);
      }
    }
    // a view picked on the first monitor that another monitor showed: that monitor takes one nobody shows
    if (apk) for (const pair of extra) for (const row of ['a', 'b'] as const) {
      const used = new Set<LowerUnitMode>([switcher.firstRack, switcher.secondRack, ...extra.flatMap((otherPair) => [otherPair.a, otherPair.b].filter((slot) => slot !== pair[row]).map((slot) => slot[0]))]);
      if (pair[row][0] === switcher.firstRack || pair[row][0] === switcher.secondRack || (row === 'b' && pair.b[0] === pair.a[0])) {
        const free = [...FILL.flat(), ...FILLABLE].find((freeMode) => freeMode !== 'loudness' && freeMode !== 'settings' && !used.has(freeMode));
        if (free) pair[row] = [free, 0];
      }
    }
    // the CONSOLE stacked as a console's strip runs, top to bottom (user, 2026-12-14: `"EQ, compression, routing, then faders"`): wherever two or more of these are on racks one over the other, they stand in that order
    if (apk && !allOver) {
      const columns: [number, 'a' | 'b'][][] = apkQuad || three
        ? [[[0, 'a'], [0, 'b'], [1, 'a'], ...(three ? [] : [[1, 'b']] as [number, 'a' | 'b'][])]]
        : Array.from({ length: switcher.segmentCount }, (_, segment) => [[segment, 'a'], [segment, 'b']] as [number, 'a' | 'b'][]);
      for (const column of columns) {
        const at = column.filter(([segment, row]) => STRIP_ORDER.includes(slotOf(segment, row)[0]));
        if (at.length < 2) continue;
        const ordered = at.map(([segment, row]) => slotOf(segment, row)).sort((upperSlot, lowerSlot) => STRIP_ORDER.indexOf(upperSlot[0]) - STRIP_ORDER.indexOf(lowerSlot[0]));
        at.forEach(([segment, row], slotIndex) => setSlot(segment, row, ordered[slotIndex]!));
      }
      if (mode !== switcher.firstRack && mode !== 'loudness' && STRIP_ORDER.includes(mode)) { mode = switcher.firstRack; page = switcher.firstPage; switcher.currentMode = mode; switcher.currentPage = page; }
    }
    // the CONSOLE's bank: the one just picked (a rack, a CHANNELS module, a bank key), else the console view asked for;
    // every rack showing FADER ROUTE or FADERS shows it, so the routing always stands over its own faders
    if (switcher.bankLead !== null) switcher.consoleBank = switcher.bankLead;
    else if (CONSOLE_BANKED.includes(mode) && !allOver) switcher.consoleBank = pageBank(mode, page);
    switcher.bankLead = null;
    const stacked = two && !allOver && CONSOLE_PAIR.includes(switcher.firstRack) && CONSOLE_PAIR.includes(switcher.secondRack) && switcher.firstRack !== switcher.secondRack;
    if (two && !allOver) {
      if (CONSOLE_BANKED.includes(switcher.firstRack)) switcher.firstPage = bankPage(switcher.firstRack, switcher.consoleBank);
      if (CONSOLE_BANKED.includes(switcher.secondRack)) switcher.secondPage = bankPage(switcher.secondRack, switcher.consoleBank);
      for (const pair of extra) for (const row of ['a', 'b'] as const) if (CONSOLE_BANKED.includes(pair[row][0])) pair[row] = [pair[row][0], bankPage(pair[row][0], switcher.consoleBank)];
      if (mode === switcher.firstRack) { page = switcher.firstPage; switcher.currentPage = page; }
    } else if (CONSOLE_BANKED.includes(mode) && !allOver) { page = bankPage(mode, switcher.consoleBank); switcher.currentPage = page; }
    if (CONSOLE_BANKED.includes(mode)) switcher.wantPage = page;
    paintBanks(stacked);
    // FADERS over FADER ROUTE: the route's meter is the channel's, so the fader's goes and the fader stands centred
    // (user, 2026-12-11: "the meter from the fader should hide and the fader should center on the module")
    document.documentElement.classList.toggle('xtm-console-stacked', stacked);
    const buttons = all();
    for (const key of buttons) {
      const on = key.dataset.view === mode && pageOf(key) === page;
      key.classList.toggle('active', on);
      key.classList.toggle('active-b', two && key.dataset.view === switcher.secondRack && pageOf(key) === switcher.secondPage);
      key.setAttribute('aria-checked', on ? 'true' : 'false');
      key.querySelector('.footer-view-led')?.classList.toggle('lit-green', on);
    }
    // a copy of a DISCOVERY tab's key (NMOS's IS-12 / IS-07, CONTROL's EMBER+ …) glows with the tab it opens
    const shownTab = mode === 'discovery' ? buttons.find((key) => key.classList.contains('active'))?.querySelector('.footer-view-name')?.textContent ?? '' : '';
    document.querySelectorAll<HTMLElement>('[data-nmos]').forEach((key) => {
      const on = !!shownTab && key.dataset.nmos === shownTab;
      key.classList.toggle('active', on);
      key.querySelector('.footer-view-led')?.classList.toggle('lit-green', on);
    });
    // Each view has its own address (#routing, #receivers …): a refresh or a shared link opens it
    // …followed by the skin (#routing/wbs-ca), so the link reproduces the console
    // …and what is open in it (#filters/mxl/m462: that module's deep settings), kept while the view stays
    const [was, ...parts] = hashNow().slice(1).split('/');
    const hashSkin = parts.map(lookOf).find(Boolean) ?? '';
    // right after the view, in the look's place: a SPORTS / PLACES field (#sports/Biathlon: pick.ts) or a module
    // (#filters/m462) is what is open; any other name is a look that does not exist, and goes (#153)
    const opens = (candidatePart: string) => mode === 'sports' || mode === 'places' || /^[a-z]+-?\d[\w.-]*$/i.test(candidatePart) || /^(sonic|remt)$/i.test(candidatePart);
    const open = parts.filter((part, partIndex) => part && !lookOf(part) && (partIndex > 0 || opens(part)));
    let skin = hashSkin;
    try { skin = skin || localStorage.getItem('xtm.mode') || ''; } catch {}
    // the skin the site already wears is not said again (user, 2026-12-12: "I'm already on .ca so that is redundant")
    if (skin === HOST_SKIN) skin = '';
    // …and, over two racks, what each shows (user, 2026-12-08: "this URL does not describe this view or bring me back
    // to it"): #loudness+b=data-3/wbs-ca; a= the first rack when the view asked is not it, l= the quadrants' top right
    const at = (slotView: LowerUnitMode, slotPage: number) => `${slotView}${slotPage ? `-${tabId(slotView, slotPage)}` : ''}`;
    const slots = two ? [...(switcher.firstRack !== mode ? [`a=${at(switcher.firstRack, switcher.firstPage)}`] : []), `b=${at(switcher.secondRack, switcher.secondPage)}`, ...(quad && switcher.topRightRack !== 'loudness' ? [`l=${at(switcher.topRightRack, switcher.topRightPage)}`] : []), ...(quad && switcher.topLeftRack !== 'meterpanel' ? [`m=${at(switcher.topLeftRack, switcher.topLeftPage)}`] : [])] : [];
    const view = [at(mode, page), ...slots].join('+');
    // (the same tab by its number or by its name: #data-5/…/cm444 keeps the module)
    const [wasView, wasTab = ''] = was.split('+')[0]!.split(/-(.*)/s);
    const rest = wasView === mode && (tabPage(mode, wasTab) ?? page) === page ? open : [];
    const compact = !skin && rest.length && (mode === 'sports' || mode === 'places');
    const want = compact ? `#${view}${rest.map((part) => `/${part}`).join('')}` : `#${view}${skin || rest.length ? `/${skin}` : ''}${rest.map((part) => `/${part}`).join('')}`;
    // …written once a burst of switches is over, when the page is idle (#86); xtm-address is sent then
    addressSoon(want);
    switcher.secondFromAddress = false;
    // the groups' keys: lit with the view they hold (blue: the right-hand rack in quadrants), closed again
    for (const group of groups) {
      const on = group.querySelector<HTMLElement>('.footer-view-btn.active[data-view]');
      group.classList.toggle('on', !!on);
      group.classList.toggle('on-b', !!group.querySelector('.footer-view-btn.active-b'));
      if (on) remember(group, on);
      // the key keeps the group's name; the view open in it on its second line, unless that says the same
      const now = group.querySelector('.fv-group-btn .fv-group-now');
      const says = on?.querySelector('.footer-view-name')?.textContent ?? '';
      if (now) now.textContent = says.toUpperCase() === (group.dataset.group ?? '').toUpperCase() ? '' : says;
      group.classList.remove('open');
    }
    if (currentName) currentName.textContent = buttons.find((key) => key.dataset.view === mode && pageOf(key) === page)?.querySelector('.footer-view-name')?.textContent ?? mode;
    setOpen(false);
    trigger?.classList.toggle('settings-on', mode === 'settings');
    // One page at a time
    document.body.classList.toggle('xtm-settings-page', mode === 'settings');
    // the Settings page opened: its FIND takes the typing (not on a touch screen: no keyboard popping up)
    if (mode === 'settings' && !coarse()) requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#settingsStage .settings-find .fv-find-box')?.focus());
    // APK.audio and Like.audio: Settings takes the upper and the lower bucket, a tab each, the side menus kept (user,
    // 2026-12-25: "it should take over the top and bottom buckets accordingly")
    const settingsBoth = apk && two && allOver && !apkQuad && !three;
    const shownRacks = new Map<LowerUnitMode, HTMLElement>(); // the racks on screen, for their headings (page-headings.ts)
    for (const stageMode of MODES) {
      for (const id of STAGES[stageMode].ids) {
        const stage = document.getElementById(id);
        if (!stage) continue;
        // quadrants: loudness always, rack A on the left, rack B on the right
        // a monitor after the first: its pair in its own grid areas (a1 / b1 …)
        // (three racks high: the second pair's bottom rack is not on screen)
        const on = allOver && !settingsBoth ? -1 : extra.findIndex((pair, pairIndex) => pair.a[0] === stageMode || (pair.b[0] === stageMode && !(three && pairIndex === 0)));
        const pairRow = on >= 0 ? (extra[on]!.a[0] === stageMode ? 'a' : 'b') : '';
        stage.style.gridArea = on >= 0 ? `${pairRow}${on + 1}` : '';
        stage.classList.toggle('apk-x-b', pairRow === 'b');
        stage.classList.toggle('apk-x-a', pairRow === 'a'); // its top rack: modules on the band (css/components/apk-layout.css)
        if (on >= 0) { mountNow(stage); delete stage.dataset.rackSlot; stage.classList.remove('quad-a', 'quad-b', 'quad-all'); showStage(stage, true, STAGES[stageMode].display); shownRacks.set(stageMode, shownRacks.get(stageMode) ?? stage); showRackPage(stage, extra[on]![pairRow as 'a' | 'b'][1]); continue; }
        const onFirst = two ? (allOver ? stageMode === mode : stageMode === switcher.firstRack) : stageMode === mode, onSecond = two && !allOver && stageMode === switcher.secondRack && !(spanned && stageMode === switcher.firstRack);
        const bothRacks = (spanned && stageMode === switcher.firstRack) || (settingsBoth && stageMode === mode);
        stage.classList.toggle('apk-span', !!bothRacks);
        if (bothRacks) stage.dataset.rackSpan = '2'; else delete stage.dataset.rackSpan;
        stage.classList.toggle('quad-a', two && onFirst && (!allOver || settingsBoth));
        stage.classList.toggle('side-a', side1 && onFirst);
        stage.classList.toggle('quad-b', onSecond);
        stage.classList.toggle('quad-all', two && onFirst && allOver && !settingsBoth);
        const onTopRight = quad && !allOver && !onFirst && !onSecond && stageMode === switcher.topRightRack;
        stage.classList.toggle('quad-l', onTopRight);
        // (METERS at the top left is the panel where it already is: its bucket is not shown)
        const onTopLeft = quad && !allOver && !onFirst && !onSecond && !onTopRight && stageMode === switcher.topLeftRack && stageMode !== 'meterpanel';
        stage.classList.toggle('quad-m', onTopLeft);
        const shown = onFirst || onSecond || onTopRight || onTopLeft;
        if (shown) mountNow(stage); // built before its first frame (lazy-mount.ts)
        showStage(stage, shown, STAGES[stageMode].display);
        if (shown && !shownRacks.has(stageMode)) shownRacks.set(stageMode, stage);
        // the slot of the rack on screen (A, B in quadrants): the rack report of the TAP counts only in it (#87)
        const slot = onFirst ? 'A' : onSecond ? 'B' : '';
        if (!slot) delete stage.dataset.rackSlot; else if (stage.dataset.rackSlot !== slot) stage.dataset.rackSlot = slot;
        if (onFirst) showRackPage(stage, two && !allOver ? switcher.firstPage : page);
        else if (onSecond) showRackPage(stage, switcher.secondPage);
        else if (onTopRight) showRackPage(stage, switcher.topRightPage);
        else if (onTopLeft) showRackPage(stage, switcher.topLeftPage);
      }
    }
    markBothFaders();
    nameRacks([...shownRacks].map(([view, element]) => ({ element, name: menu!.querySelector(`[data-view="${view}"]:not([data-page]) .footer-view-name`)?.textContent ?? view })));
    // another view at the top left, or the meters moved to a rack: the panel's place is that view's
    document.documentElement.classList.toggle('xtm-quad-m', quad && !allOver && switcher.topLeftRack !== 'meterpanel');

    // Routing and generators drive audio: make sure the context is running (only after the user has clicked or
    // pressed a key on the page: before that Chrome refuses and says so in the console).
    if (mode !== 'loudness' && (navigator as any).userActivation?.hasBeenActive !== false) {
      try {
        const audio = (window as any).xtmAudio;
        if (audio?.audioContext && audio.audioContext.state === 'suspended') audio.audioContext.resume().catch(() => {});
      } catch {}
    }

    if (apk || quad || side1) switcher.paintSides();
    // the banks on screen in their buckets' colours (user, 2026-12-20: "colour coded for what monitor bucket it is in")
    banksOnScreenSoon();
    // Inform layout and canvas elements
    window.dispatchEvent(new Event('resize'));
  };
}
