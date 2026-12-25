/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A member's published console at its own address: `ward-beck.ca/Pauline` opens the console named Pauline across every
 * monitor it needs, or, when the visitor has fewer monitors, all of it in the one window.
 *
 * Why: the user asked for it (user, 2026-12-22: "with the member consoles... I want to be able to go
 * https://ward-beck.ca/Pauline/ and there it is   there is pauline across all the n monitors needed for it", "if the
 * monitors are not all there, it should load the window to one window").
 * How: the member presses PUBLISH in the editor (members-view.ts), which gives a link, `ward-beck.ca/<Name>#console=<layout>`:
 * the layout (monitors, rows, slots) is packed into the link itself, so it works at once with nothing put on the site
 * (user, 2026-12-24: "publish should make a pauline url to use"). The short `ward-beck.ca/<Name>` works once `<Name>.json`
 * (PUBLISH gives it too) stands in the site's consoles folder. The page reads either, keeps it for this tab alone
 * (sessionStorage, xtm.members.screens.published: the windows this page opens copy it) and opens the members view as a
 * launcher. The visitor's own layout (localStorage, xtm.members.screens) and console name are never written by a visit
 * (security M15: opening a link destroyed the saved layout).
 * Used by: src/app.ts (the start), members-view.ts (the launcher and the one window).
 */

/** The visitor's own layout, kept in this browser (localStorage). */
const LAYOUT_KEY = 'xtm.members.screens';
/** A published console's layout, kept for its tab and the windows that tab opens (sessionStorage). */
const PUBLISHED_LAYOUT_KEY = 'xtm.members.screens.published';
/** The published console's name, kept for the monitor windows this page opens (a window opened by script copies it). */
const PUBLISHED_KEY = 'xtm.console.published';
/** The longest packed layout read from a link, and the longest it may unpack to. */
const PACKED_LIMIT = 16_000;
const UNPACKED_LIMIT = 200_000;
/** Names with a language shape (fr-CA) are the console's languages, not consoles. */
const LANGUAGE_SHAPE = /^[a-z]{2,3}-[A-Za-z]{2}$/;

/** What a link or a console file holds. */
interface PublishedConsole { name?: string; screens?: unknown }

/** The name of the published console this page is, or '' (set by `loadPublishedConsole`). */
let publishedName = '';

/** Gives the published console's name ('' when this is the ordinary console). */
export const publishedConsoleName = (): string => publishedName;

/**
 * The layout as kept: the published console's on its page, else the visitor's own (`own`: always the visitor's own,
 * for ADD TO CONSOLE). Null before the first, or with storage blocked.
 */
export function readLayout(own = false): string | null {
  try {
    return own || !publishedName ? localStorage.getItem(LAYOUT_KEY) : sessionStorage.getItem(PUBLISHED_LAYOUT_KEY);
  } catch { return null; }
}

/** Keeps the layout where `readLayout` reads it. With storage blocked it lasts for this page only. */
export function writeLayout(layout: string, own = false): void {
  try {
    if (own || !publishedName) localStorage.setItem(LAYOUT_KEY, layout);
    else sessionStorage.setItem(PUBLISHED_LAYOUT_KEY, layout);
  } catch { /* storage blocked */ }
}

/** Gives the URL-safe name of a console: letters, digits, _ and - only. */
export const consoleSlug = (name: string): string => name.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16);

/** Gives the name that the address asks for (the last part of the path), or '' when it cannot be a console. */
function nameInAddress(): string {
  const last = location.pathname.split('/').filter(Boolean).pop() ?? '';
  return /^[A-Za-z][A-Za-z0-9_-]{1,15}$/.test(last) && !LANGUAGE_SHAPE.test(last) ? last : '';
}

/** The text through a compression stream, as bytes. */
const through = async (bytes: BlobPart, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** The link that opens a console: its name in the address, its layout packed after `#console=`. */
export async function consoleLink(name: string, screens: unknown): Promise<string> {
  const packed = await through(JSON.stringify({ name, screens }), new CompressionStream('deflate-raw'));
  const words = btoa(String.fromCharCode(...packed)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `https://ward-beck.ca/${consoleSlug(name)}#console=${words}`;
}

/** The console packed into this address, or null. */
async function consoleInLink(): Promise<PublishedConsole | null> {
  const words = /^#console=([A-Za-z0-9_-]+)$/.exec(location.hash)?.[1];
  if (!words || words.length > PACKED_LIMIT) return null;
  const packed = Uint8Array.from(atob(words.replace(/-/g, '+').replace(/_/g, '/')), (character) => character.charCodeAt(0));
  const unpacked = await through(packed, new DecompressionStream('deflate-raw'));
  return unpacked.length > UNPACKED_LIMIT ? null : JSON.parse(new TextDecoder().decode(unpacked)) as PublishedConsole;
}

/**
 * Reads the console in the link, else `consoles/<Name>.json` beside the page. When one is there: its layout is kept for
 * this tab, the page opens on the members view, and the name is told to the view. A reload of that tab keeps the
 * console. Anything else (no such file, no name in the address) is the ordinary page.
 */
export async function loadPublishedConsole(): Promise<void> {
  publishedName = '';
  const query = new URLSearchParams(location.search);
  // a monitor window of a published console: the same console, its layout copied from the page that opened it
  if (query.has('screen')) {
    try { publishedName = sessionStorage.getItem(PUBLISHED_KEY) ?? ''; } catch { /* none */ }
    return;
  }
  // a module alone (a live slot of a monitor window) shares its window's storage: it changes nothing there
  if (query.has('popout')) return;
  // the name is forgotten until a console is found again: the ordinary page's monitor windows show the visitor's own
  let before = '';
  try {
    before = sessionStorage.getItem(PUBLISHED_KEY) ?? '';
    sessionStorage.removeItem(PUBLISHED_KEY);
  } catch { /* none */ }
  const name = nameInAddress();
  try {
    let published = await consoleInLink();
    const linked = !!published;
    if (!published) {
      if (!name) return;
      const folder = `${location.origin}${location.pathname.replace(/[^/]*\/?$/, '')}`;
      const response = await fetch(`${folder}consoles/${name}.json`, { cache: 'no-store' });
      if (response.ok && (response.headers.get('content-type') ?? '').includes('json')) published = await response.json() as PublishedConsole;
    }
    if (published) {
      if (!Array.isArray(published.screens) || !published.screens.length) return;
      const found = String(published.name ?? name);
      sessionStorage.setItem(PUBLISHED_LAYOUT_KEY, JSON.stringify(published.screens));
      sessionStorage.setItem(PUBLISHED_KEY, found);
      publishedName = found;
    } else if (before && consoleSlug(before) === name && sessionStorage.getItem(PUBLISHED_LAYOUT_KEY)) {
      // reloaded: the link is gone from the address, the tab still holds its console
      sessionStorage.setItem(PUBLISHED_KEY, before);
      publishedName = before;
    } else return;
    if (linked || !location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#members`);
  } catch { /* an ordinary page */ }
}
