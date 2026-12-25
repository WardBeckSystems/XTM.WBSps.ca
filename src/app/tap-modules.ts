/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The install choice on the page (Ward-Beck-Audio-Tap#84): a Tap installed with some of its modules says which views
 * have nothing behind them (GET /api/version `modules.hidden_views`, the Tap's linux/tap-modules.tsv), and their keys
 * leave the footer and the side menus, a bucket with no key left with them.
 *
 * Why the keys and not the page's own list: the Tap is the one that knows what it carries. A Tap with every module
 * answers `modules: null`, and nothing here runs.
 *
 * A hidden key carries `data-left-out`; the switcher's own walks over the keys pass those over, and its racks show
 * no such view (lower-unit-switcher.ts). `tab:NAME` is a tab of the DISCOVERY bay that has its key in PROTOCOLS or LOGIC.
 *
 * Used by: core/tap-version.ts (each read of /api/version).
 */

/** The `modules` of GET /api/version. */
export interface TapModules { hidden_views?: string[] }

/** The views and tabs to hide now. */
let hidden = new Set<string>();
/** Watches the bars for keys drawn later (the DISCOVERY bay's tabs, the placement lists). */
let watcher: MutationObserver | null = null;

/** Tells if this key's view is left out. */
function leftOut(key: HTMLElement): boolean {
  const view = key.dataset.view;
  const tab = key.dataset.nmos ?? (view === 'discovery' && key.dataset.page !== undefined
    && key.closest<HTMLElement>('[data-group]')?.dataset.group?.match(/^(PROTOCOLS|LOGIC)$/)
    ? key.querySelector('.footer-view-name, span:last-child')?.textContent ?? '' : undefined);
  if (tab !== undefined) return [...hidden].some((entry) => entry.startsWith('tab:') && tab.startsWith(entry.slice(4)));
  return !!view && hidden.has(view);
}

/** Sets `data-left-out` on each key and on each bucket that has no key left. */
function mark(): void {
  const set = (element: Element, on: boolean) => { if (element.hasAttribute('data-left-out') !== on) element.toggleAttribute('data-left-out', on); };
  document.querySelectorAll<HTMLElement>('#footerViewMenu [data-view], #footerViewMenu [data-nmos], .apk-side-item').forEach((key) => set(key, leftOut(key)));
  document.querySelectorAll<HTMLElement>('#footerViewMenu .fv-group:not(.fv-find)').forEach((group) => {
    const keys = [...group.querySelectorAll('.fv-group-list [data-view], .fv-group-list [data-nmos]')];
    const out = hidden.size > 0 && keys.every((key) => key.hasAttribute('data-left-out'));
    set(group, out);
    document.querySelectorAll(`.apk-side-group[data-group="${group.dataset.group}"]`).forEach((side) => set(side, out));
  });
}

/** Takes the Tap's answer: null or nothing hidden puts every key back. */
export function applyTapModules(modules: TapModules | null | undefined): void {
  const next = new Set(modules?.hidden_views ?? []);
  if (!next.size && !hidden.size) return;
  hidden = next;
  if (!document.getElementById('xtm-tap-modules')) {
    document.head.append(Object.assign(document.createElement('style'), { id: 'xtm-tap-modules', textContent: '#footerViewMenu [data-left-out], .apk-side [data-left-out] { display: none !important; }' }));
  }
  watcher?.disconnect();
  mark();
  if (hidden.size) {
    watcher = new MutationObserver(mark);
    for (const bar of document.querySelectorAll('#footerViewMenu, .meter-stack')) watcher.observe(bar, { childList: true, subtree: true });
  }
  // a rack on a left-out view goes to one that the Tap carries (lower-unit-switcher.ts)
  dispatchEvent(new Event('xtm-tap-modules'));
  // the footer fits its rows again (lower-unit-switcher's fit listens to the window's size)
  dispatchEvent(new Event('resize'));
}
