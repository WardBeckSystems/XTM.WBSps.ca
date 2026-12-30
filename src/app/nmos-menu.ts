/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The NMOS (Networked Media Open Specifications) bucket of the menus: NMOS discovery and the protocols, under sub-headings.
 *
 * Why: user, 2026-12-26: "all things NMOS should have their own group. NMOS should be a main menu item. All the discovery
 * and all the protocols should be within that group." It took the place of the PROTOCOLS bucket. The DISCOVERY view
 * (SAP (Session Announcement Protocol) and RAVENNA) is in MOIP (Media over Internet Protocol) again (user, 2026-12-29).
 *
 * The keys of this bucket are of two kinds: the keys of views (the explorer, RPC (Remote Procedure Call), the
 * remotes) and the keys of the tabs of the discovery view, which are made and remade as that view lays itself out. So
 * each key is given a place in the order below, and goes there however late it is made. Its keys: MIDI (Musical
 * Instrument Digital Interface), OSC (Open Sound Control), MOS (Media Object Server), SNMP (Simple Network Management
 * Protocol), SMPTE (Society of Motion Picture and Television Engineers) ST 2138, VLC (VideoLAN Client) remote.
 *
 * Used by: lower-unit-switcher.ts (the footer and the side menus), footer-buckets.ts and views/members/member-build.ts
 * (the old bucket name kept in a browser).
 */

export const NMOS_BUCKET = 'NMOS';

/** A tab of the discovery view, by its name; its key is in this bucket. */
interface TabEntry { tab: string }
/** A view, by its mode. */
interface ViewEntry { view: string }
type Entry = TabEntry | ViewEntry;

/** The sub-headings and what stands under each, in the order shown. */
const SECTIONS: readonly [string, readonly Entry[]][] = [
  ['DISCOVERY', [{ tab: 'NMOS IS-04' }, { view: 'nmosexplorer' }]],
  ['STANDARDS', [{ tab: 'NMOS IS-05' }, { tab: 'NMOS IS-07' }, { tab: 'NMOS IS-12' }, { tab: 'NMOS BCP-008' }]],
  ['CONTROL', [{ tab: 'EMBER+' }, { tab: 'SNMP' }, { tab: 'SMPTE ST 2138' }, { tab: 'AES70' }, { tab: 'OSC' }, { tab: 'MOS' }, { tab: 'MIDI' }, { view: 'rpc' }]],
  ['SOFTWARE', [{ view: 'vbvlc' }, { view: 'vbcompanions' }]],
];

/** Every heading and entry in one line: its index is its place. */
const ORDER: readonly (Entry | { heading: string })[] = SECTIONS.flatMap(([heading, entries]) => [{ heading }, ...entries]);

/** The names of the discovery view's tabs that have their key in this bucket, in order. */
export const NMOS_TABS: readonly string[] = ORDER.flatMap((entry) => ('tab' in entry ? [entry.tab] : []));

/** Tells if the discovery tab of this name has its key in this bucket (a tab that runs over is numbered: MOS 2). */
export const isNmosTab = (name: string): boolean => NMOS_TABS.some((tab) => name === tab || name.startsWith(`${tab} `));

/** A browser and a saved build recipe may still hold the name of a bucket that is this one now. */
export const currentBucketNames = (names: string[]): string[] => [...new Set(names.map((name) => (name === 'PROTOCOLS' ? NMOS_BUCKET : name === 'TIMING' ? 'TIMERS' : name)))];

/** The place of a key: by its tab's name, else by its view; -1 for a key with no place of its own (RAV2SAP). */
function placeOfKey(key: HTMLElement): number {
  const tab = key.dataset.nmosTab ?? key.dataset.nmos;
  const view = key.dataset.page === undefined ? key.dataset.view : undefined;
  return ORDER.findIndex((entry) => ('tab' in entry ? !!tab && (tab === entry.tab || tab.startsWith(`${entry.tab} `)) : 'view' in entry && entry.view === view));
}

/** Puts `element` in the list at `place`: before the first element whose place is later. */
function fileAt(list: Element, element: HTMLElement, place: number): void {
  element.dataset.menuPlace = String(place);
  const later = [...list.children].find((child) => child !== element && Number((child as HTMLElement).dataset.menuPlace) > place);
  list.insertBefore(element, later ?? null);
}

/** Files a key of the bucket in its place. */
export function fileNmosKey(list: Element, key: HTMLElement): void {
  const place = placeOfKey(key);
  if (place < 0) list.append(key);
  else fileAt(list, key, place);
}

/** Puts the sub-headings in the bucket's list and its keys in their order. */
export function arrangeNmosList(list: Element): void {
  const keys = [...list.children] as HTMLElement[];
  ORDER.forEach((entry, place) => {
    if (!('heading' in entry)) return;
    const heading = Object.assign(document.createElement('div'), { className: 'fv-heading', textContent: entry.heading });
    heading.setAttribute('role', 'presentation');
    fileAt(list, heading, place);
  });
  keys.forEach((key) => fileNmosKey(list, key));
}

/** The sub-heading over a key of the footer's list, or '' (a side menu says it before the first key under it). */
export function headingOfKey(key: HTMLElement): string {
  for (let element = key.previousElementSibling; element; element = element.previousElementSibling) {
    if (element.classList.contains('fv-heading')) return element.textContent ?? '';
  }
  return '';
}

/** A sub-heading with no key shown under it (a Tap installed without those modules) is left out too. */
export function markEmptyHeadings(): void {
  document.querySelectorAll<HTMLElement>('#footerViewMenu .fv-heading').forEach((heading) => {
    let shown = false;
    for (let key = heading.nextElementSibling; key && !key.classList.contains('fv-heading'); key = key.nextElementSibling) {
      if (!key.hasAttribute('data-left-out')) { shown = true; break; }
    }
    if (heading.hasAttribute('data-left-out') === shown) heading.toggleAttribute('data-left-out', !shown);
  });
}
