/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 2 of 16: the names of the tabs in the address.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: URL (Uniform Resource Locator), NMOS (Networked Media Open Specifications), NTP (Network Time Protocol).
 */

import type { LowerUnitMode } from './view-table';
import type { Switcher } from './context';

/** Makes the names of the tabs in the address. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildTabAddresses(switcher: Switcher): void {
  const { menu } = switcher;
  const pageOf = (key: HTMLElement) => +(key.dataset.page || 0);
  switcher.pageOf = pageOf;
  /** the SETTINGS tab last shown: the gear opens it there */
  switcher.setTab = 0;
  // a tab's address is its name (user, 2026-12-12: "discovery 11 should be ST2138 in the URL"): the first group on it,
  // its standards body dropped, a number joined on (SMPTE (Society of Motion Picture and Television Engineers) ST 2138 → ST2138, NMOS IS-12 → IS-12, NTP 2 → NTP2); a tab
  // with no name of its own keeps its number (#routing-2)
  const tabSlug = (name: string) => (name.split(' · ')[0] ?? '').trim().replace(/^(SMPTE|NMOS)\s+/i, '').replace(/\s+(?=\d)/g, '')
    .replace(/\s+/g, '-').replace(/[^A-Za-z0-9.-]/g, '');
  const tabKey = (view: string, page: number) => menu?.querySelector<HTMLElement>(`[data-view="${view}"][data-page="${page}"]`) ?? null;
  const tabId = (view: LowerUnitMode, page: number): string => {
    const name = tabKey(view, page)?.querySelector('.footer-view-name')?.textContent ?? '';
    const base = menu?.querySelector(`[data-view="${view}"]:not([data-page]) .footer-view-name`)?.textContent ?? view;
    const slug = tabSlug(name);
    return slug && !/^\d/.test(slug) && slug.toUpperCase() !== tabSlug(`${base} ${page + 1}`).toUpperCase() ? slug : String(page + 1);
  };
  switcher.tabId = tabId;
  /** an address's tab (a number, or a name as tabId writes it): its page, or null while the view's tabs are not laid out */
  const tabPage = (view: string, id: string): number | null => {
    if (!id) return 0;
    if (/^\d+$/.test(id)) return Math.max(0, +id - 1);
    const key = [...(menu?.querySelectorAll<HTMLElement>(`[data-view="${view}"][data-page]`) ?? [])]
      .find((candidate) => tabSlug(candidate.querySelector('.footer-view-name')?.textContent ?? '').toUpperCase() === id.toUpperCase());
    return key ? pageOf(key) : null;
  };
  switcher.tabPage = tabPage;
  /** tabs the address names that have no key yet (the view lays its tabs out once shown): found in rack-pages */
  const tabPending: Partial<Record<'main' | 'a' | 'b' | 'l' | 'm', [string, string]>> = {};
  switcher.tabPending = tabPending;
}
