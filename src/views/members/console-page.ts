/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A member's published console at its own address: `ward-beck.ca/Pauline` opens the console named Pauline across every
 * monitor it needs, or, when the visitor has fewer monitors, all of it in the one window.
 *
 * Why: the user asked for it (user, 2026-12-22: "with the member consoles... I want to be able to go
 * https://ward-beck.ca/Pauline/ and there it is   there is pauline across all the n monitors needed for it", "if the
 * monitors are not all there, it should load the window to one window").
 * How: the member presses PUBLISH in the editor (members-view.ts), which gives `<Name>.json` (the layout: monitors, rows,
 * slots); that file stands in the site's consoles folder. The page reads it, keeps it as this browser's layout
 * (xtm.members.screens, the key that the editor and its monitor windows share) and opens the members view as a launcher.
 * Used by: src/app.ts (the start), members-view.ts (the launcher and the one window).
 */

/** The layout key that members-view.ts shares. */
const LAYOUT_KEY = 'xtm.members.screens';
/** Names with a language shape (fr-CA) are the console's languages, not consoles. */
const LANGUAGE_SHAPE = /^[a-z]{2,3}-[A-Za-z]{2}$/;

/** The name of the published console this page is, or '' (set by `loadPublishedConsole`). */
let publishedName = '';

/** Gives the published console's name ('' when this is the ordinary console). */
export const publishedConsoleName = (): string => publishedName;

/** Gives the URL-safe name of a console: letters, digits, _ and - only. */
export const consoleSlug = (name: string): string => name.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16);

/** Gives the name that the address asks for (the last part of the path), or '' when it cannot be a console. */
function nameInAddress(): string {
  const last = location.pathname.split('/').filter(Boolean).pop() ?? '';
  return /^[A-Za-z][A-Za-z0-9_-]{1,15}$/.test(last) && !LANGUAGE_SHAPE.test(last) ? last : '';
}

/**
 * Reads `consoles/<Name>.json` beside the page. When it is there: the layout is kept as this browser's, the page opens on
 * the members view, and the name is told to the view. Anything else (no such file, no name in the address) changes nothing.
 */
export async function loadPublishedConsole(): Promise<void> {
  const name = nameInAddress();
  if (!name) return;
  try {
    const folder = `${location.origin}${location.pathname.replace(/[^/]*\/?$/, '')}`;
    const response = await fetch(`${folder}consoles/${name}.json`, { cache: 'no-store' });
    if (!response.ok || !(response.headers.get('content-type') ?? '').includes('json')) return;
    const published = await response.json() as { name?: string; screens?: unknown };
    if (!Array.isArray(published.screens) || !published.screens.length) return;
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(published.screens));
    localStorage.setItem('xtm.console.name', String(published.name ?? name));
    publishedName = String(published.name ?? name);
    if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#members`);
  } catch { /* an ordinary page */ }
}
