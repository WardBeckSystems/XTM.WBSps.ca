/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The list of what this browser keeps for the XTM (Ward-Beck XTM console): each store, what it holds, and whether it can
 * be made again (WardBeckSystems/WBSps.ca-Site-building-tools#141).
 *
 * Why: no index knew these stores. A store that cannot be made again is lost when the browser clears its data, so the
 * MEMORY module shows it with its size (browser-store-sizes.ts). No page and no storage here: a tool can read the list.
 *
 * tools/check-browser-stores.mjs fails when the code opens a database that is not in the list.
 */

export interface BrowserStore {
  /** `database`: IndexedDB, by its name. `settings`: keys of localStorage or sessionStorage. `files`: the Cache storage. */
  kind: 'database' | 'settings' | 'files';
  /** The name on the MEMORY module. */
  title: string;
  /** The name of the database or of the cache, or what the keys start with. */
  names: string[];
  holds: string;
  /** Where it comes from again. Null: from nowhere, so the browser has the only copy. */
  madeAgainFrom: string | null;
  /** Why the .WBS console file does not have it. Null: it has it. */
  notInConsoleFile: string | null;
  /** The setting with the entries that the Audio Tap has too: an object by the key of the entry. */
  keptList?: string;
}

/** For settings, the first entry with a fitting start counts. The last one takes every other key. */
export const BROWSER_STORES: BrowserStore[] = [
  { kind: 'database', title: 'CAROUSEL SOUNDS', names: ['wbs-carousel'], keptList: 'xtm.carousel.kept.v1',
    holds: 'the sound files that were dropped on the carousels', madeAgainFrom: null, notInConsoleFile: 'it is too large' },
  { kind: 'database', title: 'AUTOMATION TAKES', names: ['wbs-automation-takes'],
    holds: 'the saved versions of the automation takes, with their markers and comments', madeAgainFrom: null, notInConsoleFile: 'it can be large, and comments can have names of people' },
  { kind: 'database', title: 'AUTOMATION NOW', names: ['wbs-automation'],
    holds: 'the automation take that is being written', madeAgainFrom: null, notInConsoleFile: 'it can be large, and comments can have names of people' },
  { kind: 'database', title: 'MICROCOM', names: ['mcom-engine'],
    holds: 'the state of the intercom simulator, and the secret of its panel link', madeAgainFrom: null, notInConsoleFile: 'it has a secret' },
  { kind: 'database', title: 'MICROCOM DRIVE C', names: ['mcom-emu'],
    holds: 'the files of the user on drive C: of the intercom emulator', madeAgainFrom: null, notInConsoleFile: 'it has program files of the user' },
  { kind: 'settings', title: 'PERFORMERS AND CREW', names: ['xtm.performers.', 'xtm.crew.'],
    holds: 'names of people, with their microphones and jobs', madeAgainFrom: null, notInConsoleFile: null },
  { kind: 'settings', title: 'CAROUSEL LISTS', names: ['xtm.carousel.'],
    holds: 'play orders, labels, playlists, and the references to the sounds in the Audio Tap', madeAgainFrom: null, notInConsoleFile: null },
  { kind: 'settings', title: 'LOGIC PROGRAMS', names: ['xtm.logic.'],
    holds: 'a copy of the programs in logic.json of the Audio Tap', madeAgainFrom: 'the Audio Tap, when it has them', notInConsoleFile: null },
  { kind: 'settings', title: 'PLACEMENTS KEY', names: ['placements.token'],
    holds: 'the access token of the placements editor, until the tab closes', madeAgainFrom: null, notInConsoleFile: 'it is a secret' },
  { kind: 'settings', title: 'PAGE SETTINGS', names: [''],
    holds: 'names on tape, routes, looks, layouts, meters and all other settings of the page', madeAgainFrom: null, notInConsoleFile: null },
  { kind: 'files', title: 'PAGE FILES', names: ['wbs-xtm-app'],
    holds: 'the files of the page, for a start without a network', madeAgainFrom: 'the web site', notInConsoleFile: 'it comes from the web site' },
];
