/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 4 of 16: the keys of the shows, of the DISCOVERY tabs and of the announcers.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: NMOS (Networked Media Open Specifications).
 */

import { SHOW_VIEWS, showLabels, type ShowView, activeShows, declaredPlaces, SHOWS_EVENT } from '../../core/shows';
import { groupMenu } from './group-menu';
import { setKeyName } from '../menu-key-name';
import { findGroup } from './find';
import { NMOS_BUCKET, NMOS_TABS, fileNmosKey } from '../nmos-menu';
import { titleDiscoveryTab } from './view-groups';
import { describeKeys } from '../key-descriptions';
import { menuArrowKeys } from '../menu-arrow-keys';
import type { Switcher } from './context';

/** Makes the keys of the shows, of the DISCOVERY tabs and of the announcers. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildMenuKeys(switcher: Switcher): void {
  const { menu, pageOf } = switcher;
  // a menu item for each show's bucket (shown while a show is declared there), named by its type and title
  const showKeys = SHOW_VIEWS.map((view) => {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'footer-view-btn';
    key.dataset.view = view;
    key.setAttribute('role', 'menuitemradio');
    key.setAttribute('aria-checked', 'false');
    menu?.insertBefore(key, menu.querySelector('.footer-view-sep'));
    return key;
  });
  const groups = menu ? groupMenu(menu) : [];
  switcher.groups = groups;
  const nameShows = () => {
    const labels = showLabels();
    for (const key of showKeys) {
      const label = labels.get(key.dataset.view as ShowView);
      key.toggleAttribute('data-unused', !label);
      setKeyName(key, label ?? '');
      key.title = label ? `${label}: the bucket of this show` : '';
      key.dataset.does = label ? 'The bucket of this show' : '';
    }
    // alphabetical after the CONTROLLER (user, 2026-12-25: "alpha betical sorting always")
    showKeys.filter((key) => labels.has(key.dataset.view as ShowView))
      .sort((first, second) => labels.get(first.dataset.view as ShowView)!.localeCompare(labels.get(second.dataset.view as ShowView)!, 'en'))
      .forEach((key) => key.parentElement?.append(key));
    // on the air: marked, and at the top of its menu (user, 2026-12-25: "they should be at the TOP of every menu if they are on air")
    // a show in REHEARSE is at the top too, and says so (data-show-state): only ON AIR has the on-air mark
    const aired = activeShows();
    const onTop = (key: HTMLElement, on: boolean, onAir = on) => { key.toggleAttribute('data-on-air', onAir); key.style.order = on ? '-1' : ''; };
    for (const key of showKeys) {
      const show = aired.find((candidate) => candidate.view === key.dataset.view);
      onTop(key, !!show, show?.state === 'on_air');
      if (show) key.dataset.showState = show.state; else delete key.dataset.showState;
    }
    menu?.querySelectorAll<HTMLElement>('.fv-group[data-group="PLACEMENT"] :is([data-view], .fv-pick)')
      .forEach((key) => onTop(key, aired.some((show) => show.place === key.dataset.view), aired.some((show) => show.place === key.dataset.view && show.state === 'on_air')));
  };
  // a declared show drives the PLACEMENT (user, 2026-12-25: "so if there is a show declared, the palcement is there",
  // "not all at once"): only the maps of the declared shows are offered; with no show declared, every map
  const placeShows = () => {
    const places = declaredPlaces();
    menu?.querySelectorAll<HTMLElement>('.fv-group[data-group="PLACEMENT"] :is([data-view], .fv-pick)')
      .forEach((key) => key.toggleAttribute('data-unused', !!places.length && !places.includes(key.dataset.view ?? '')));
  };
  nameShows();
  placeShows();
  window.addEventListener(SHOWS_EVENT, placeShows);
  window.addEventListener(SHOWS_EVENT, nameShows);
  if (menu) groups.push(findGroup(menu));
  // the NMOS bucket's tab keys there from the start (the DISCOVERY bay lays its tabs out only once shown): each as the
  // discovery key's look, opening the bay at its tab; the bay's own keys take their place (rack-pages)
  const discoveryKey = menu?.querySelector<HTMLElement>('[data-view="discovery"]:not([data-page])');
  const nmosList = menu?.querySelector<HTMLElement>(`.fv-group[data-group="${NMOS_BUCKET}"] .fv-group-list`);
  if (discoveryKey && nmosList) for (const tab of NMOS_TABS) {
    const copy = discoveryKey.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id'); delete copy.dataset.view; delete copy.dataset.menuPlace; copy.dataset.nmos = tab; copy.classList.remove('active', 'on');
    const nameElement = copy.querySelector('.footer-view-name'); if (nameElement) nameElement.textContent = tab;
    titleDiscoveryTab(copy, tab);
    fileNmosKey(nmosList, copy);
  }
  const openGroup = (group: HTMLElement | null) => groups.forEach((candidate) => {
    const on = candidate === group && !candidate.classList.contains('open');
    candidate.classList.toggle('open', on);
    candidate.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) describeKeys(candidate);
  });
  switcher.openGroup = openGroup;
  // a group's key (product review 2.3, Maya and Elena: a key that renamed itself and moved on under them): the first
  // press after another group returns to the view last open in this one (kept per browser) with the group's list open,
  // so that the other views are seen before going on (#314: looking inside a group cost the current screen, the list
  // shut); only a press while the list shows steps on to the next view or tab, round (user, 2026-12-05:
  // "pushing these footer buttons over and over should cycle"), the list staying open with it lit (Shift: the
  // right-hand rack in quadrants)
  const LAST_KEY = 'xtm.group.last.v1';
  const lastIn: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(LAST_KEY) || '{}'); } catch { return {}; } })();
  const remember = (group: HTMLElement, key: HTMLElement) => {
    const groupName = group.dataset.group ?? '', value = `${key.dataset.view}:${pageOf(key)}`;
    if (!groupName || lastIn[groupName] === value) return;
    lastIn[groupName] = value;
    try { localStorage.setItem(LAST_KEY, JSON.stringify(lastIn)); } catch {}
  };
  switcher.remember = remember;
  /** the key of the view last open in a group (its tab, else the view's first tab), if it is still in the group */
  const lastKey = (group: HTMLElement, keys: HTMLElement[]) => {
    // FILTERS and DYNAMICS take over what a browser kept for PROCESSING, the bucket they were
    const name = group.dataset.group ?? '';
    const [view, page = '0'] = (lastIn[name] ?? (name === 'FILTERS' || name === 'DYNAMICS' ? lastIn.PROCESSING : '') ?? '').split(':');
    return keys.find((key) => key.dataset.view === view && pageOf(key) === +page) ?? keys.find((key) => key.dataset.view === view);
  };
  switcher.lastKey = lastKey;
  /** `group`'s list open and every other list shut; unlike openGroup, never a toggle. */
  const showList = (group: HTMLElement) => groups.forEach((other) => {
    other.classList.toggle('open', other === group);
    other.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', other === group ? 'true' : 'false');
    if (other === group) describeKeys(other);
  });
  switcher.showList = showList;
  // the arrow, Home and End keys in the menu and its lists (#336)
  if (menu) menuArrowKeys(menu, (group) => (group ? showList(group) : openGroup(null)));
  /** A view picked from a list by keyboard (a click with no pointer presses): focus goes to the list's group key, as
   *  Escape does, not to the page body when the list shuts (#250). */
  const focusGroupKey = (clickEvent: MouseEvent, key: HTMLElement) => {
    if (clickEvent.detail !== 0 || document.activeElement !== key || !key.closest('.fv-group-list')) return;
    const groupButton = key.closest('.fv-group')?.querySelector<HTMLElement>('.fv-group-btn');
    groupButton?.setAttribute('aria-expanded', 'false');
    groupButton?.focus();
  };
  switcher.focusGroupKey = focusGroupKey;
  /** A stand-in announcer key picked: notes the announcer wanted and gives the INTERCOM's first tab, so the rack lays
   *  out as from its own key; any other key keeps its page. */
  const pageFor = (view: string, page: number): number => {
    if (view !== 'coms' || !menu?.querySelector(`[data-announcer="${page}"]`)) return page;
    switcher.tabWanted = `ANNOUNCER ${page}`;
    return 0;
  };
  switcher.pageFor = pageFor;
  // TURRETS lists its announcers from the start (user, 2026-12-24: "this one sometimes is empty"): the INTERCOM rack
  // names its tabs only once it is laid out, so until then each announcer has a stand-in key, its page number the
  // announcer's number (pageFor). The first 'rack-pages' of the INTERCOM with its turrets mounted takes them out and puts the real tabs in.
  const intercomKey = menu?.querySelector<HTMLElement>('[data-view="coms"]:not([data-page])');
  const turretList = menu?.querySelector<HTMLElement>('.fv-group[data-group="TURRETS"] .fv-group-list');
  for (let announcer = 1; intercomKey && turretList && announcer <= 8; announcer++) {
    const standIn = intercomKey.cloneNode(true) as HTMLElement;
    standIn.removeAttribute('id');
    standIn.classList.remove('active', 'active-b', 'on');
    standIn.dataset.page = String(announcer);
    standIn.dataset.announcer = String(announcer);
    standIn.title = `ANNOUNCER ${announcer}: the M7886 announcer turret`;
    standIn.dataset.does = 'The M7886 announcer turret';
    const name = standIn.querySelector('.footer-view-name');
    if (name) name.textContent = `ANNOUNCER ${announcer}`;
    turretList.append(standIn);
  }
}
