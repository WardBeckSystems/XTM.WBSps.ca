/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 7 of 16: the settings page.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: XTM (Ward-Beck XTM console).
 */

import { makeFind } from './find';
import type { Switcher } from './context';

/** Makes the settings page. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildSettingsPage(switcher: Switcher): void {
  const { trigger, menu, pageOf, isInline, setOpen, isOpen } = switcher;
  trigger?.addEventListener('click', (clickEvent) => {
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    // SETTINGS is racks of tabs (CONSOLE, TAP, METERS, MEMORY: src/app/settings-modules.ts): the gear opens it at the
    // tab last shown; pushed again, the next tab, round, as a group's key steps its views (user, 2026-12-13: only one
    // page could be reached). ✕ CLOSE or Escape goes back. Its tabs show on the bar while it shows (footer-bar.css).
    // (a bar of drop-ups: the drop-up stays open on the next tab, its tabs listed to pick any)
    const tabs = Array.from(menu?.querySelectorAll<HTMLElement>('[data-view="settings"]') ?? []);
    if (switcher.currentMode === 'settings') {
      if (tabs.length > 1) {
        const at = tabs.findIndex((key) => pageOf(key) === switcher.currentPage);
        switcher.setTab = pageOf(tabs[(at + 1) % tabs.length]!);
        switcher.setMode('settings', switcher.setTab);
      }
      if (!isInline()) requestAnimationFrame(() => setOpen(true));
    } else if (isInline()) switcher.setMode('settings', switcher.setTab < tabs.length ? switcher.setTab : 0);
    else setOpen(!isOpen());
  });
  // Settings is its own page: its cards leave the footer drawer for The Rack, so only
  // one page shows at a time and the footer bar stays put.
  const drawerElement = document.getElementById('auxDrawer') as HTMLElement | null;
  const settingsStage = document.getElementById('settingsStage');
  const drawerGrid = drawerElement?.querySelector(':scope > .drawer-grid');
  if (settingsStage && drawerGrid) settingsStage.appendChild(drawerGrid);
  // a close at its top right, and Escape (user, 2026-12-09: `"settings needs a close or esc in top right corner"`): back to
  // what showed before it
  if (settingsStage) {
    const closeKey = Object.assign(document.createElement('button'), { type: 'button', className: 'settings-close', title: 'Close (Esc)', textContent: '✕' });
    closeKey.setAttribute('aria-label', 'Close the settings');
    // in the FIND module of the settings racks when there is one; none now (user, 2026-12-13, on FIND: "this is not
    // needed"): then no key and no search here, Escape and the gear still close
    const findHome = settingsStage.querySelector<HTMLElement>('.set-find-home');
    if (findHome) findHome.prepend(closeKey);
    // FIND at the head of the page, always, whatever the footer's rows (product review S6, XTM#55: on two rows the
    // bar hides its FIND, the owner's rule): the same search over the same keys, a hit opens its view
    if (menu && findHome) {
      const settingsFind = makeFind(menu, () => {});
      settingsFind.className = 'settings-find';
      closeKey.after(settingsFind);
    }
    const shut = () => { if (switcher.currentMode === 'settings') switcher.setMode(...switcher.beforeSettings); };
    closeKey.addEventListener('click', shut);
    document.addEventListener('keydown', (keyEvent) => {
      if (keyEvent.key !== 'Escape' || switcher.currentMode !== 'settings' || keyEvent.defaultPrevented) return;
      // only a box that is typed in keeps Escape: a tick box, a slider or a list with focus still closes the settings
      // (user, 2026-12-24: Escape in the settings closes them)
      if ((keyEvent.target as HTMLElement).closest?.('textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="color"], [type="file"])')) return;
      shut();
    });
  }
  document.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as Node;
    if (isOpen() && !menu?.contains(target) && !trigger?.contains(target)) setOpen(false);
  });
  document.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key === 'Escape' && isOpen()) { setOpen(false); trigger?.focus(); }
  });
}
