/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 8 of 16: the write of the address and the switches that wait for a paint.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 */

import { afterPaint } from '../after-paint';
import type { Switcher } from './context';

/** Makes the write of the address and the switches that wait for a paint. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildAddressWriter(switcher: Switcher): void {
  // the tab asked for (a click, the address), kept while a rack still building has fewer tabs (user, 2026-12-05: "Data 1
  // should be a different page than data 2": #data-2 opened DATA, its rack had one tab until the visualizers mounted)
  switcher.wantPage = 0;
  /** the bottom rack named by the address (b=): a paired view does not replace it on the way in */
  switcher.secondFromAddress = false;
  /** the console being banked (a CHANNELS module, a bank key): its racks stay as they are, no partner opened under the
   *  one on top (the `CONSOLE EQ` under the FADER ROUTE keeps its place) */
  switcher.banking = false;
  /** setMode running (a fit inside it can tell of new tabs: rack-pages, below; the show's own fit says shown) */
  switcher.settingMode = 0;
  /** the address setMode wants, not written yet (writeAddress) */
  switcher.addressDue = null;
  let addressTimer = 0;
  /** the browser's address when the burst's write was asked for (writeAddress) */
  let addressFrom = '';
  /** a switch the user asked for is running (a footer key, a side panel's pick): its new view gets a history entry */
  switcher.userSwitch = 0;
  /** the burst's address names another view than the browser's, and the user picked it: pushState, not replaceState */
  let addressPush = false;
  /** the view an address names (#routing-2+b=…/wbs-ca: routing) */
  const viewOf = (hash: string) => hash.slice(1).split('/')[0]!.split('+')[0]!.split('-')[0]!;
  /** the browser has requestIdleCallback (Safari before 18 has not: a 250 millisecond timer then) */
  const idle = typeof requestIdleCallback === 'function';
  /** the address as the switcher has it: the one still to be written, else the browser's */
  const hashNow = () => switcher.addressDue ?? location.hash;
  switcher.hashNow = hashNow;
  /**
   * Writes the address that the switches of a burst asked for, one time, when the page is idle (at most 250 milliseconds after),
   * and then tells the modules that read it (xtm-address).
   *
   * Why: #86 (a trace 2026-12-12): history.replaceState in each switch was 781 milliseconds of self time in 68 seconds, a same-document
   * navigation each time. The last address of a burst is the only one that a refresh or a link needs.
   */
  const writeAddress = () => {
    if (addressTimer) { if (idle) cancelIdleCallback(addressTimer); else clearTimeout(addressTimer); addressTimer = 0; }
    const picked = addressPush;
    addressPush = false;
    if (switcher.addressDue === null) return;
    const want = switcher.addressDue;
    switcher.addressDue = null;
    // an address typed or followed since the burst began wins: its hashchange, still queued, opens it (#…/apk typed
    // while INTERCOM was building went back to INTERCOM, 2026-12-13)
    if (location.hash !== addressFrom) return;
    // a view the user picked is a step that Back returns from (#171); its pages and banks, and the switcher's own
    // writes (the launch, an address followed, a theme), replace
    const push = picked && viewOf(want) !== viewOf(location.hash);
    if (location.hash !== want) history[push ? 'pushState' : 'replaceState'](null, '', `${location.pathname}${location.search}${want}`);
    window.dispatchEvent(new Event('xtm-address'));
  };
  /** Keeps the address to write and asks for one idle write. Why: see writeAddress. */
  const addressSoon = (want: string) => {
    switcher.addressDue = want;
    if (switcher.userSwitch && viewOf(want) !== viewOf(addressTimer ? addressFrom : location.hash)) addressPush = true;
    if (addressTimer) return;
    addressFrom = location.hash;
    addressTimer = idle ? requestIdleCallback(writeAddress, { timeout: 250 }) : window.setTimeout(writeAddress, 250);
  };
  switcher.addressSoon = addressSoon;
  // a page that goes (a refresh, a closed tab) keeps the last view in its address
  window.addEventListener('pagehide', writeAddress);
  /** the switches that clicks asked for, by kind ('view', 'bank', 'then'), run after the click's paint (switchSoon) */
  const due = new Map<string, () => void>();
  let dueCancel: (() => void) | null = null;
  /** Runs the switches that clicks asked for, in the order asked. Why: see switchSoon. */
  const flushSwitch = () => {
    dueCancel?.(); dueCancel = null;
    const jobs = [...due.values()];
    due.clear();
    for (const job of jobs) job();
  };
  /**
   * Runs a click's switch after the click's key is painted lit.
   * Why: #75: Interaction to Next Paint 302 milliseconds, 289 milliseconds of it presentation delay: the rack switch ran in the click's frame.
   * A later click of the same kind before that paint replaces it (the last wins); 'then' jobs (a list kept open
   * after the switch) run after the switch.
   */
  switcher.switchSoon = (kind: string, job: () => void) => {
    // a view switch is the user's: its address is a history entry (#171)
    const go = kind === 'view' ? () => { switcher.userSwitch++; try { job(); } finally { switcher.userSwitch--; } } : job;
    if (kind === 'then') { if (!dueCancel) { go(); return; } const was = due.get('then'); due.delete('then'); due.set('then', was ? () => { was(); go(); } : go); }
    else { due.delete(kind); due.set(kind, go); const then = due.get('then'); if (then) { due.delete('then'); due.set('then', then); } }
    dueCancel ??= afterPaint(flushSwitch);
  };
  /**
   * Lights a footer key at once, as setMode will light it: the key and its LED, the others of its rack off.
   * Why: #75: the lit key is what the click paints first; setMode after the paint lights all keys again.
   */
  const lightNow = (key: HTMLElement, second: boolean) => {
    const activeClass = second ? 'active-b' : 'active';
    for (const otherKey of document.querySelectorAll<HTMLElement>(`#footerViewMenu [data-view].${activeClass}`)) {
      if (otherKey === key) continue;
      otherKey.classList.remove(activeClass);
      if (!second) { otherKey.setAttribute('aria-checked', 'false'); otherKey.querySelector('.footer-view-led')?.classList.remove('lit-green'); }
    }
    key.classList.add(activeClass);
    if (!second) { key.setAttribute('aria-checked', 'true'); key.querySelector('.footer-view-led')?.classList.add('lit-green'); }
    key.closest('.fv-group')?.classList.add(second ? 'on-b' : 'on');
  };
  switcher.lightNow = lightNow;
}
