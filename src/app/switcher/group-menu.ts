/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: the group keys of the footer and their lists.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 * Acronyms: CBC (Canadian Broadcasting Corporation), URL (Uniform Resource Locator), RTC (Real-Time Communication), LEITCH (Leitch Technology), NMOS (Networked Media Open Specifications).
 */

import { domainSvg } from '../../core/domains';
import { clockListing } from '../../../SUB MODULE - Studio-Clock.WBSps.ca/web/clock-list';
import { GROUPS, ROW2, VENUES, SPORT_COLUMNS } from './view-groups';
import { MODES } from './view-table';
import { pickList, listing } from '../../modules/venue/pick-list';
import { NMOS_BUCKET, arrangeNmosList } from '../nmos-menu';

/** A group's key: its name, and under it, small, the view open in it (the key keeps its name: product review 2.3) */
// each bucket is a domain and wears its shape in place of its lamp (src/core/domains.ts; user, 2026-12-19: "I want the
// domains to look like the CBC logo"); a name that is no domain (FIND) keeps the lamp. The shape is the span's background
// (a data: URL), not inline SVG (Scalable Vector Graphics): one element per key in place of 16-odd, 362 at launch (perf-launch domElements over its limit)
const shapeStyle = (name: string) => `background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(domainSvg(name))}&quot;)`;
export const groupKey = (name: string, list = '') => `<button type="button" class="footer-view-btn fv-group-btn" role="menuitem" aria-haspopup="menu" aria-expanded="false">${domainSvg(name) ? `<span class="fv-shape" aria-hidden="true" style="${shapeStyle(name)}"></span>` : '<span class="footer-view-led"></span>'}<span class="fv-group-label"><span class="footer-view-name">${name}</span><span class="fv-group-now"></span></span></button><div class="fv-group-list" role="menu" aria-label="${name}">${list}</div>`;

/** The clocks that count (the up/down timer and the two parliamentary metric day clocks): their key is UP/DOWN TIMERS in
 *  TIMERS, not one of CLOCKS'. */
const TIMER_CLOCKS = ['m752c-t', 'm752c-p', 'm752c-pd'];
/** Gives the listing of CLOCKS: every clock that does not count. */
function clocksListing() {
  const listing = clockListing();
  return { ...listing, fields: listing.fields.filter((field) => !TIMER_CLOCKS.includes(field.key)) };
}

export function groupMenu(menu: HTMLElement): HTMLElement[] {
  const before = menu.querySelector('.footer-view-sep');
  return GROUPS.map(([name, views]) => {
    const group = document.createElement('div');
    group.className = 'fv-group';
    group.dataset.group = name;
    // the second row starts here when the keys wrap (a whole-width break before it, footer-bar.css)
    if (name === ROW2) menu.insertBefore(Object.assign(document.createElement('i'), { className: 'fv-row-break' }), before);
    group.innerHTML = groupKey(name);
    const list = group.querySelector('.fv-group-list')!;
    for (const view of views) {
      const key = menu.querySelector(`[data-view="${view}"]:not([data-page])`);
      // a view this build does not have (WEB RTC without its clone): its key goes
      if (key && !MODES.includes(view)) key.remove();
      else if (key) list.appendChild(key);
    }
    // DOCUMENTATION opposite SETTINGS, on the drop-up's last line, not among the pages (user, 2026-12-10)
    const settings = name === 'DOCUMENTATION' ? menu.querySelector<HTMLElement>('[data-view="settings"]') : null;
    if (settings) {
      const foot = document.createElement('div');
      foot.className = 'fv-foot';
      settings.before(foot);
      foot.append(settings, group);
      group.classList.add('fv-docs');
    } else menu.insertBefore(group, before);
    // the picked places' lists in columns (pick.ts)
    // the placement maps' list in columns (pick.ts): the venues, the places, then the sports
    if (name === 'PLACEMENT') {
      const at = (view: string) => list.querySelector<HTMLElement>(`[data-view="${view}"]`);
      pickList(list as HTMLElement, 'places', listing('places'), VENUES.map((view) => [at(view)!, 'VENUES'] as [HTMLElement, string]).filter(([key]) => key));
      pickList(list as HTMLElement, 'sports', listing('sports'), SPORT_COLUMNS.map(([view, column]) => [at(view)!, column] as [HTMLElement, string]).filter(([key]) => key));
    }
    // every LEITCH clock a key of its own in CLOCKS (user, 2026-12-17: "all the Leitch clocks should be pickable from
    // the buttons"): a click opens the bucket that holds it (ClocksView, the xtm-pick event)
    if (name === 'CLOCKS' && list.querySelector('[data-view="clocks"]')) pickList(list as HTMLElement, 'clocks', clocksListing(), [], false);
    // the NMOS bucket's sub-headings and order (nmos-menu.ts)
    if (name === NMOS_BUCKET) arrangeNmosList(list);
    // FIND still knows the old name of the two buckets
    if (name === 'FILTERS' || name === 'DYNAMICS') list.querySelectorAll<HTMLElement>('[data-view]').forEach((key) => { key.dataset.findMore = `${key.dataset.findMore ?? ''} PROCESSING PROCESSORS`; });
    return group;
  });
}
