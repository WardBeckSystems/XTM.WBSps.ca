/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 6 of 16: the drop-up of the cog and the fit of the keys on the bar.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: XTM (Ward-Beck XTM console).
 */

import { describeKeys } from '../key-descriptions';
import { coarse } from './window-layout';
import { keyWidthCache, sizeKeys } from './key-widths';
import type { Switcher } from './context';

/** Makes the drop-up of the cog and the fit of the keys on the bar. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildFooterFit(switcher: Switcher): void {
  const { menu, trigger, groups } = switcher;
  // Settings cog opens a drop-up menu: The Rack's views, then Settings.
  const isOpen = () => !!menu?.classList.contains('open');
  switcher.isOpen = isOpen;
  const setOpen = (open: boolean) => {
    // a page above the footer bar (footer-bar.css)
    // (read only to open: each switch closes the menu, and a read there was a forced layout in each switch, #86)
    const footTop = open ? document.getElementById('drawerToggleLeft')?.parentElement?.getBoundingClientRect().top : undefined;
    // the box round the menu is the page's scroller: columns held to a height ran off sideways (#332, footer-bar.css)
    const scroller = menu?.parentElement;
    if (open && footTop) scroller?.style.setProperty('--fv-page-bottom', `${Math.max(0, window.innerHeight - footTop)}px`);
    scroller?.classList.toggle('fv-page', open && !menu!.classList.contains('inline'));
    menu?.classList.toggle('open', open);
    // each key's line, before the columns are measured
    if (open && menu) describeKeys(menu);
    // four columns; five when four stand more than half the room above the bar (user, 2026-12-10: "should be 4
    // columns", "5 if needed", "shorter")
    if (open && menu && !menu.classList.contains('inline')) {
      menu.classList.remove('fv-5');
      if (menu.scrollHeight > (footTop ?? window.innerHeight) * 0.5) menu.classList.add('fv-5');
    }
    // the cog's page opened: FIND takes the typing (not on a touch screen: no keyboard popping up unasked)
    if (open && !coarse()) requestAnimationFrame(() => menu?.querySelector<HTMLInputElement>('.fv-find-box')?.focus());
    trigger?.classList.toggle('menu-open', open);
    trigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  switcher.setOpen = setOpen;
  // Room on the bar: the views sit in it as a row (and the cog is Settings); otherwise the
  // cog opens them as a drop-up.
  const left = document.getElementById('drawerToggleLeft');
  switcher.bar = left?.parentElement as HTMLElement | null;
  const isInline = () => !!menu?.classList.contains('inline');
  switcher.isInline = isInline;
  // what the bar's fit depends on: the same as last time, nothing to do (#66, a trace 2026-12-11: fitted again on every
  // view switch and every rack's tab count, each fit a few layouts of the whole page)
  switcher.barSignature = '';
  switcher.barWidth = -1;
  // how the last fit came out, and the names the keys could say then
  let barHow: 'inline' | 'wrap' | 'drop' = 'drop', barNames = new Set<string>();
  const fit = () => {
    if (!menu || !left || !switcher.bar) return;
    const documentRoot = document.documentElement;
    // the bar's own keys (not the view each says it has open: the keys are one fixed width, sizeKeys) …
    const signature = [switcher.barWidth, innerWidth, innerHeight, devicePixelRatio, document.body.className, documentRoot.className, documentRoot.lang,
      ...Array.from(menu.querySelectorAll(':scope > .fv-group > .fv-group-btn .footer-view-name, :scope > :not(.fv-group)'), (nameElement) => nameElement.textContent)].join('|');
    // … and every name a key can say (its width: the widest, capped)
    const names = new Set(Array.from(menu.querySelectorAll('.fv-group-list [data-view] .footer-view-name'), (nameElement) => nameElement.textContent ?? ''));
    // the same bar, its lists only gaining tabs (a view's first opening: FADERS 2 …): the keys can only be as wide or
    // wider, so a bar that did not hold them on one row still does not; one at the widths' cap stays as it is
    // (#66: the bar fitted again was five layouts of the page in a view's first frame)
    const gained = [...barNames].every((barName) => names.has(barName));
    if (signature === switcher.barSignature && (names.size === barNames.size ? gained : gained && (barHow !== 'inline' || keyWidthCache.width >= 108))) { barNames = names; return; }
    switcher.barSignature = signature; barNames = names; barHow = 'inline';
    setOpen(false);
    left.classList.add('views-fitted');
    // measured from one row every time (a wrap left from the last fit would hide the overflow)
    menu.classList.remove('wrap');
    left.classList.remove('views-wrap');
    menu.classList.add('inline');
    left.classList.add('views-inline');
    sizeKeys(groups);
    switcher.bar.classList.add('fit-measure');
    // the bar, or the row of views inside it, running over, or a key under the logos (user, 2026-12-07: SCIENCE under
    // Ward-Beck.ca: "science should carriage return this")
    const logos = switcher.bar.querySelector<HTMLElement>('.drawer-toggle-right');
    const under = () => {
      // the first logo's own edge, not its box's (a squeezed box let them spill out to its left). Not on the turning loop
      // (logo-loop.ts): its logos move all the time, so the fit came out different from one moment to the next, and the
      // keys went tight or into the drop-up by chance (XTM#254, #178); the box of the loop is what the keys keep clear of
      const turning = logos?.classList.contains('logo-loop');
      const edge = Math.min(logos?.getBoundingClientRect().left ?? Infinity, ...[...(turning ? [] : logos?.children ?? [])].map((child) => child.getBoundingClientRect().left));
      return groups.some((group) => group.offsetParent && group.getBoundingClientRect().right > edge - 4);
    };
    const over = () => switcher.bar!.scrollWidth > switcher.bar!.clientWidth + 1 || menu.scrollWidth > menu.clientWidth + 1 || under();
    let tight = over();
    switcher.bar.classList.remove('fit-measure');
    tight ||= over(); // and as the bar lays it out (its neighbours may squeeze the row)
    if (!tight) return;
    barHow = 'wrap';
    // too many for one row: spill them out over two rows on the bar (user, 2026-12-04: "spill this out"), the
    // drop-up only when two rows will not hold them
    menu.classList.add('wrap');
    left.classList.add('views-wrap');
    // two rows: the top-level names only, no line under them (user, 2026-12-10: "double rows... just the top level
    // stuff", "no subs"), so the keys are as narrow as their names; FIND an icon down the left edge (XTM#169)
    sizeKeys(groups, true, true);
    const rowKey = menu.querySelector<HTMLElement>('.fv-group:not(.fv-find) > .fv-group-btn'); // a key of a row (FIND spans both)
    const rows = () => (rowKey ? Math.round(menu.offsetHeight / (rowKey.offsetHeight + 2)) : 99);
    // still over two rows: the keys' letters tighter before they go into the drop-up
    menu.classList.remove('tight');
    if (rows() > 2 || over()) menu.classList.add('tight');
    if (rows() > 2 || over()) {
      barHow = 'drop';
      menu.classList.remove('tight');
      menu.classList.remove('inline', 'wrap');
      left.classList.remove('views-inline', 'views-wrap');
      sizeKeys(groups, false);
    }
  };
  // one fit a frame, however many asked for it (every view's rack-pages at launch asked one each)
  let fitFrame = 0;
  switcher.fitSoon = () => { if (!fitFrame) fitFrame = requestAnimationFrame(() => { fitFrame = 0; fit(); }); };
}
