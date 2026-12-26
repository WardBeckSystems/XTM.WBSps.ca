/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 15 of 16: the view that the address names at launch and afterwards.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: LEITCH (Leitch Technology), LTC (Linear Timecode).
 */

import { type LowerUnitMode, MODES } from './view-table';
import { QUAD_SECOND_RACK_KEY, leitchSite, apkTheme } from './window-layout';
import { POPOUT } from './panel-windows';
import { LAST_VIEW_KEY } from './view-groups';
import { transmitterSource, PARTNER } from './view-catalogue';
import type { Switcher } from './context';

/** Makes the view that the address names at launch and afterwards. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildLaunchAddress(switcher: Switcher): void {
  const { tabPage, tabPending } = switcher;
  // The address names the view (#routing …); without one, the view last shown, else loudness.
  try {
    localStorage.removeItem('xtm.lower_unit_pref');
    localStorage.removeItem('xtm.lower_unit');
  } catch {}
  const head = () => location.hash.slice(1).split('/')[0].split('+');
  /** a view's tab in the address (view-3, view-ST2138): its page; a name not laid out yet waits in tabPending */
  const addressTab = (slot: 'main' | 'a' | 'b' | 'l' | 'm', part: string): [string, number] => {
    const dash = part.indexOf('-'), view = dash < 0 ? part : part.slice(0, dash), id = dash < 0 ? '' : part.slice(dash + 1);
    const page = tabPage(view, id);
    if (page === null) tabPending[slot] = [view, id]; else delete tabPending[slot];
    return [view, page ?? 0];
  };
  const hashPage = () => addressTab('main', head()[0])[1];
  /** the racks the address names besides the view (a= b= l=, written by setMode): set before the view opens */
  const hashSlots = (): boolean => {
    let changed = false;
    for (const pair of head().slice(1)) {
      const [slotName, value = ''] = pair.split('=');
      if (slotName !== 'a' && slotName !== 'b' && slotName !== 'l' && slotName !== 'm') continue;
      const [viewName, page] = addressTab(slotName, value), view = viewName as LowerUnitMode;
      if (!MODES.includes(view) || view === 'settings') continue;
      if (slotName === 'a' && (switcher.firstRack !== view || switcher.firstPage !== page)) { switcher.firstRack = view; switcher.firstPage = page; changed = true; }
      if (slotName === 'b' && (switcher.secondRack !== view || switcher.secondPage !== page)) { switcher.secondRack = view; switcher.secondPage = page; changed = switcher.secondFromAddress = true; try { localStorage.setItem(QUAD_SECOND_RACK_KEY, view); } catch {} }
      if (slotName === 'l' && (switcher.topRightRack !== view || switcher.topRightPage !== page)) { switcher.setTopRight(view, page); changed = true; }
      if (slotName === 'm' && (switcher.topLeftRack !== view || switcher.topLeftPage !== page)) { switcher.setTopLeft(view, page); changed = true; }
    }
    return changed;
  };
  const fromHash = (): LowerUnitMode => {
    let named = head()[0].split('-')[0] as LowerUnitMode;
    if ((named as string) === 'show1') named = 'show1'; // old links: each show has a bucket of its own now
    if ((named as string) === 'hardware') named = 'routing'; // old links: the hardware grid lives in routing now
    if ((named as string) === 'bluetooth') named = 'monitoring'; // old links: Bluetooth is in the Monitoring rack now
    // no view named: leitchclocks.com opens on its clocks (user, 2026-12-17), every other site on loudness
    return MODES.includes(named) ? named : leitchSite() ? 'clocks' : 'loudness';
  };
  switcher.fromHash = fromHash;
  // old links, #phase: the phase meter is in the NORCY rack now; on a rack of one row it has its own tab there, PHASE
  if (head()[0].split('-')[0] === 'phase') history.replaceState(null, '', `${location.pathname}${location.search}${location.hash.replace(/^#phase[^/+]*/, '#analyzer-PHASE')}`);
  // every LEITCH address lands on LEITCH CLOCKS over LEITCH CLOCKS' next bucket (user, 2026-12-19: both racks all
  // clocks; before: over the LTC bucket, "this should be the landing for
  // all the LEITCH URLS"): leitchclocks.com, leitchtechnology.com/.ca and #leitch, when no view is named
  if (leitchSite() && !MODES.includes(head()[0].split('-')[0] as LowerUnitMode)) {
    const look = location.hash.slice(1).split('/').filter((part, partIndex) => partIndex > 0 || !MODES.includes(part as LowerUnitMode));
    history.replaceState(null, '', `${location.pathname}${location.search}#clocks+b=clocks2-2/${look.filter(Boolean).join('/') || 'leitch'}`);
  }
  // an address that names no view and no rack opens the view last shown, under the address's own look (#326)
  if (!POPOUT && !leitchSite() && !apkTheme() && head().length === 1 && !MODES.includes(head()[0].split('-')[0] as LowerUnitMode)) {
    let last = '';
    try { last = localStorage.getItem(LAST_VIEW_KEY) ?? ''; } catch { /* private window */ }
    if (MODES.includes(last.split('-')[0] as LowerUnitMode)) history.replaceState(null, '', `${location.pathname}${location.search}#${[last, ...location.hash.slice(1).split('/').filter(Boolean)].join('/')}`);
  }
  hashSlots();
  switcher.setMode(fromHash(), hashPage());
  // an address typed or followed wins over one not written yet (writeAddress)
  // (and Back / Forward over the views the user picked, #171: popstate, and hashchange after it, the second a no-op)
  const followAddress = () => {
    switcher.addressDue = null;
    let moved = hashSlots();
    const mode = fromHash(), page = hashPage();
    // APK.audio, an address naming no bottom rack (#faders/apk): its partner under it, as a fresh load opens it, also when
    // the view is already up top (coordinator, 2026-12-13: "should switch both racks just as a fresh load does")
    const partnerView = apkTheme() && !head().slice(1).some((pair) => pair.startsWith('b=')) ? (mode === 'mxl' ? transmitterSource(page) : PARTNER[mode] ?? null) : null;
    if (partnerView && partnerView !== mode && (switcher.secondRack !== partnerView || switcher.secondPage !== 0)) { switcher.secondRack = partnerView; switcher.secondPage = 0; switcher.secondFromAddress = moved = true; }
    if (moved || mode !== switcher.currentMode || page !== switcher.currentPage) switcher.setMode(mode, page);
  };
  window.addEventListener('hashchange', followAddress);
  window.addEventListener('popstate', followAddress);
}
