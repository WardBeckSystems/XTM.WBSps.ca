/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 13 of 16: the keys and events that change a view: shows, the console, the channel path, pop-outs and placement.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 */

import { type ShowOnAir, makeShowCurrent, activeShows } from '../../core/shows';
import { PLACE_KEY, GROUPS } from './view-groups';
import { placementPicked } from '../../modules/venue/current';
import { type LowerUnitMode, STAGES, MODES } from './view-table';
import { installBucketTabKey } from './bucket-tab-key';
import { bankTo } from '../../../SUB MODULE - Channels.WBSps.ca/web/channels';
import { popOut, POPOUT } from './panel-windows';
import { twoRacks, QUAD_SECOND_RACK_KEY } from './window-layout';
import { CONSOLE_BANKED, bankPage, banksOnScreenSoon } from './view-catalogue';
import { PATH_CHANNEL_KEY } from '../../views/channel-path-key';
import { menuArrowKeys } from '../menu-arrow-keys';
import type { Switcher } from './context';

/** Makes the keys and events that change a view: shows, the console, the channel path, pop-outs and placement. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildViewEvents(switcher: Switcher): void {
  installBucketTabKey(switcher, MODES);
  const { tabPending, pageOf, lightNow, focusGroupKey, pageFor, menu, isOpen, groups, slotOf, setSlot, leftOut, extra } = switcher;
  // A show on the air is the whole console: each push of its menu key goes on to the next of its placement, its
  // channels on the console, its crew, its intercom and its own desk, and round (user, 2026-12-25: "i want to cycle the
  // Placement, the console, the crew, the intercom; everything should become the show that is declared ON AIR").
  // Only what is shown changes; no level, route or talk key is written.
  const SHOW_STEPS = ['placement', 'console', 'crew', 'intercom', 'desk'] as const;
  let showStep = { id: '', step: -1 };
  const cycleShow = (show: ShowOnAir) => {
    showStep = { id: show.id, step: showStep.id === show.id ? (showStep.step + 1) % SHOW_STEPS.length : 0 };
    const step = SHOW_STEPS[showStep.step]!;
    makeShowCurrent(show.id);
    try { localStorage.setItem(PLACE_KEY, show.place); } catch { /* a private window */ }
    placementPicked();
    if (step === 'placement') switcher.setMode(show.place as LowerUnitMode, 0);
    // (banked again once the rack is laid out: a rack built by this push has no tabs to turn to yet)
    else if (step === 'console') { switcher.setMode('faders', show.firstBank); bankTo(show.firstBank); window.setTimeout(() => bankTo(show.firstBank), 900); }
    else if (step === 'crew') switcher.setMode('crew', 0);
    else if (step === 'intercom') switcher.setMode('coms', 0);
    else switcher.setMode(show.view, 0);
  };
  const viewClick = (clickEvent: Event) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-view]');
    if (!key) return;
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    const view = key.dataset.view as LowerUnitMode;
    const mouseEvent = clickEvent as MouseEvent;
    for (const slotName of Object.keys(tabPending)) delete tabPending[slotName as keyof typeof tabPending]; // a key pressed: the address's wait is over
    // Control (⌘) + click: the rack pops out into its own window (user, 2026-12-04:
    // `"holding ctrl and clicking … should open the rack into another window … like a pop out"`); one window a rack, a second click brings it forward
    if (mouseEvent.ctrlKey || mouseEvent.metaKey) { popOut(view, pageOf(key), key.querySelector('.footer-view-name')?.textContent ?? ''); return; }
    // quadrants: Shift + click puts the view in the right-hand rack
    // the key lit at once, the switch after that paint (#75)
    if (mouseEvent.shiftKey && twoRacks() && view !== 'loudness') { lightNow(key, true); const page = pageOf(key); switcher.switchSoon('view', () => switcher.putSecond(view, page)); return; }
    const onAir = activeShows().find((show) => show.view === view);
    if (onAir) { focusGroupKey(mouseEvent, key); switcher.switchSoon('view', () => cycleShow(onAir)); return; }
    lightNow(key, false);
    const page = pageFor(view, pageOf(key));
    focusGroupKey(mouseEvent, key);
    switcher.switchSoon('view', () => switcher.setMode(view, page));
  };
  menu?.addEventListener('click', viewClick);

  // The CONSOLE banked (a CHANNELS module, a bank key on the bar): every rack showing FADER ROUTE, FADERS or the `CONSOLE EQ` to that bank
  window.addEventListener('xtm-console-bank', (bankEvent) => {
    const bank = +((bankEvent as CustomEvent).detail?.bank ?? 0);
    switcher.bankLead = bank;
    switcher.banking = true;
    try { switcher.setMode(switcher.currentMode, CONSOLE_BANKED.includes(switcher.currentMode) ? bankPage(switcher.currentMode, bank) : switcher.currentPage, CONSOLE_BANKED.includes(switcher.currentMode)); } finally { switcher.banking = false; }
  });

  // a rack laid out again (its tabs, the shown tab): the banks it shows now (user, 2026-12-20: "a group that is on
  // screen should be colour coded for what monitor bucket it is in")
  document.addEventListener('rack-pages', banksOnScreenSoon);

  // `CH PATH` (src/views/channel-path-view.ts): a channel number on the M526 glass opens that channel's whole path in a
  // bucket by itself (user, 2026-12-20: "clicking a single digit should bring up that channel in a bucket by itself");
  // BACK on it or Escape gives back the bucket that showed before it
  let beforePath: [LowerUnitMode, number] = ['faders', 0];
  window.addEventListener('xtm-channel-path', (pathEvent) => {
    const channel = Math.round(+((pathEvent as CustomEvent).detail?.channel ?? 0));
    if (!(channel >= 1)) return;
    try { localStorage.setItem(PATH_CHANNEL_KEY, String(channel)); } catch { /* private window */ }
    if (switcher.currentMode !== 'channelpath') beforePath = [switcher.currentMode, switcher.currentPage];
    switcher.setMode('channelpath', 0);
    window.dispatchEvent(new CustomEvent('xtm-channel-path-for', { detail: { channel } }));
  });
  const pathBack = () => { if (switcher.currentMode === 'channelpath') switcher.setMode(...beforePath); };
  window.addEventListener('xtm-channel-path-back', pathBack);
  // (captured, so that an Escape that only shuts an open drop-up does not also go back)
  document.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key !== 'Escape' || switcher.currentMode !== 'channelpath' || keyEvent.defaultPrevented || isOpen() || groups.some((group) => group.classList.contains('open'))) return;
    if ((keyEvent.target as HTMLElement).closest?.('input, textarea, select')) return;
    // an open circuit board (src/modules/module-board.ts) or dialog takes its own Escape: it shuts, the bucket stays
    if (document.querySelector('.pcb-host, dialog[open]')) return;
    pathBack();
  }, true);

  // a CHANNELS module's view keys (Channels.WBSps.ca: `ROUTE` / `EQ` on the FADER ROUTE rack, user 2026-12-10): the rack
  // showing `from` turns to `to` at `page` (in two racks only that rack; else the page)
  window.addEventListener('xtm-rack-swap', (swapEvent) => {
    const { from, to } = (swapEvent as CustomEvent).detail ?? {};
    let page = +((swapEvent as CustomEvent).detail?.page ?? 0);
    if (!(from in STAGES) || !(to in STAGES)) return;
    // the console's triangle (`ROUTE · EQ · FADER`, user 2026-12-10): a key names its channel's bank, so the rack it opens
    // shows that channel's eight
    const bank = (swapEvent as CustomEvent).detail?.bank;
    if (typeof bank === 'number' && CONSOLE_BANKED.includes(to as LowerUnitMode)) switcher.bankLead = bank;
    const pages = +(document.getElementById(STAGES[to as LowerUnitMode].ids[0]!)?.dataset.rackPages || 1);
    page = Math.max(0, Math.min(page, pages - 1));
    if (twoRacks()) {
      for (let segment = 0; segment < switcher.segmentCount; segment++) for (const row of ['a', 'b'] as const) {
        if (slotOf(segment, row)[0] !== from) continue;
        // the view asked for already on another rack: the two racks trade places (user, 2026-12-14: "pushing the fader
        // button where the eqs are should swap it around"), so a view never shows twice
        for (let otherSegment = 0; otherSegment < switcher.segmentCount; otherSegment++) for (const otherRow of ['a', 'b'] as const) {
          if ((otherSegment !== segment || otherRow !== row) && slotOf(otherSegment, otherRow)[0] === to) setSlot(otherSegment, otherRow, [from as LowerUnitMode, slotOf(segment, row)[1]]);
        }
        if (switcher.topRightRack === to && document.documentElement.classList.contains('xtm-quad')) switcher.setTopRight(from as LowerUnitMode, slotOf(segment, row)[1]);
        if (switcher.topLeftRack === to && document.documentElement.classList.contains('xtm-quad')) switcher.setTopLeft(from as LowerUnitMode, slotOf(segment, row)[1]);
        if (segment === 0 && row === 'a') switcher.setMode(to as LowerUnitMode, page);
        else { setSlot(segment, row, [to as LowerUnitMode, page]); switcher.setMode(switcher.currentMode, switcher.currentPage, false); }
        return;
      }
    }
    if (switcher.currentMode === from) switcher.setMode(to as LowerUnitMode, page);
  });

  /**
   * A view that went to a window of its own leaves this one: every rack that showed it goes to the top of its group
   * (AUTOMATION: SPROCKETS), or to the group's next view when another rack shows the top already. A window that is itself
   * a pop-out keeps what it was opened for. Closing the popped window changes nothing here.
   *
   * Why: user, 2026-12-25: "when the automation pops out it should return to the sprocket, the group top".
   */
  const leaveFor = (view: LowerUnitMode) => {
    const home = GROUPS.find(([, views]) => views.includes(view))?.[1] as LowerUnitMode[] | undefined;
    if (POPOUT || !home) return;
    const quad = document.documentElement.classList.contains('xtm-quad');
    const shown = new Set<LowerUnitMode>([switcher.currentMode]);
    if (twoRacks()) {
      for (let segment = 0; segment < switcher.segmentCount; segment++) for (const row of ['a', 'b'] as const) shown.add(slotOf(segment, row)[0]);
      if (quad) shown.add(switcher.topRightRack).add(switcher.topLeftRack);
    }
    const next = home.find((other) => other !== view && !shown.has(other) && !leftOut(other));
    if (!next) return;
    let changed = false;
    // the second rack also when it is hidden, so that two racks never bring the view back
    if (switcher.secondRack === view) { [switcher.secondRack, switcher.secondPage] = [next, 0]; changed = true; try { localStorage.setItem(QUAD_SECOND_RACK_KEY, next); } catch {} }
    for (const pair of extra) for (const row of ['a', 'b'] as const) if (pair[row][0] === view) { pair[row] = [next, 0]; changed = true; }
    if (quad && switcher.topRightRack === view) { switcher.setTopRight(next, 0); changed = true; }
    if (quad && switcher.topLeftRack === view) { switcher.setTopLeft(next, 0); changed = true; }
    if (switcher.currentMode === view) switcher.setMode(next, 0);
    else if (changed) switcher.setMode(switcher.currentMode, switcher.currentPage, false);
  };
  // after the click's paint, and a history entry of its own: the browser's Back gives the view again
  window.addEventListener('xtm-popped-out', (popEvent) => { const { view } = (popEvent as CustomEvent<{ view: LowerUnitMode }>).detail; switcher.switchSoon('view', () => leaveFor(view)); });

  /**
   * The placement maps' list, opened by the M456's top screw (user, 2026-12-09: "The user should select from the list
   * by touching the top screw"): the PLACEMENT group's columns lifted out beside the screw, put back when shut.
   */
  const placeGroup = groups.find((group) => group.dataset.group === 'PLACEMENT');
  const placeList = placeGroup?.querySelector<HTMLElement>('.fv-group-list');
  let pop: HTMLElement | null = null;
  const shutPlaces = () => {
    if (!pop || !placeGroup || !placeList) return;
    placeGroup.append(placeList);
    pop.remove();
    pop = null;
    document.querySelectorAll('.vn-screw-open').forEach((screwElement) => screwElement.classList.remove('vn-screw-open'));
  };
  const openPlaces = (screw: HTMLElement) => {
    if (!placeList) return;
    if (pop) { shutPlaces(); return; }
    groups.forEach((group) => group.classList.remove('open'));
    pop = document.createElement('div');
    pop.className = 'vn-pick-pop';
    pop.setAttribute('role', 'menu');
    pop.append(placeList);
    menuArrowKeys(pop, () => {});
    document.body.append(pop);
    screw.classList.add('vn-screw-open');
    const screwBox = screw.getBoundingClientRect(), popWidth = pop.offsetWidth, popHeight = pop.offsetHeight;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - popWidth - 8, screwBox.left + screwBox.width / 2 - popWidth / 2))}px`;
    pop.style.top = `${Math.max(8, Math.min(window.innerHeight - popHeight - 8, screwBox.bottom + 6))}px`;
    // a pick (pick.ts clicks the view's own key in the list): the view opens, the list shuts
    pop.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      if ((clickEvent.target as Element).closest('[data-view]')) { viewClick(clickEvent); shutPlaces(); }
    });
  };
  document.addEventListener('click', (clickEvent) => {
    const screw = (clickEvent.target as Element).closest<HTMLElement>('.vn-set > .wbs-mod-top > .wbs-screw, .st-set > .wbs-mod-top > .wbs-screw');
    if (screw) { clickEvent.stopPropagation(); openPlaces(screw); return; }
    if (pop && !pop.contains(clickEvent.target as Node)) shutPlaces();
  }, true);
  document.addEventListener('keydown', (keyEvent) => { if (keyEvent.key === 'Escape') shutPlaces(); });
}
