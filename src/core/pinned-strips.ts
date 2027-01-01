/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The pinned strips of this window: one to four channels that stay beside the console bucket while the banks change.
 *
 * Why: the presenter's microphone stays under the hand (XTM (Ward-Beck XTM console) #441). A pin is a view, like the
 * bank: no parameter and no route of the Audio Tap. Each window has its own list, kept over a reload (sessionStorage);
 * the last list of a main window is the start of a new one (localStorage). Wrong or double numbers are dropped, and with
 * blocked storage the list lives in memory. The session key stays out of the console file (config-whole.ts).
 *
 * This file touches no page: tools/check-pinned-strips.mjs runs it with pretend stores.
 * Used by: src/app/switcher/pinned-dock.ts, the Faders module (pinned-strips.ts, pin-menu.ts).
 */

/** The most strips a window pins. */
export const PINNED_LIMIT = 4;
/** The event of this window when its list changed. */
export const PINNED_STRIPS_EVENT = 'xtm-pinned-strips';
/** The key of this window's list (sessionStorage): `{"channels":[1,25]}`. */
export const PINNED_WINDOW_KEY = 'xtm.window.pinned.v1';
/** The key of the start list (localStorage), the same shape: the last list of a main window. */
export const PINNED_START_KEY = 'xtm.pinned.start.v1';
/** The highest channel number a list keeps. The console has 128 channels (Faders `CHANNELS`); a console of another width drops what it lacks when it draws. */
const HIGHEST_CHANNEL = 128;

/** The list in memory: what the stores gave at the first read, then every change. Null before the first read. */
let list: number[] | null = null;
const listeners = new Set<() => void>();

/** Gives the store, or null where the browser blocks it. */
function store(kind: 'sessionStorage' | 'localStorage'): Storage | null {
  try { return globalThis[kind] ?? null; } catch { return null; }
}

/** Reads a stored list: whole channel numbers in range, each one time, at most PINNED_LIMIT. Anything else gives null (no list stored) or drops the entry. */
export function readPinnedList(text: string | null | undefined): number[] | null {
  if (!text) return null;
  try {
    const stored = JSON.parse(text)?.channels;
    if (!Array.isArray(stored)) return null;
    const channels: number[] = [];
    for (const entry of stored) if (Number.isInteger(entry) && entry >= 1 && entry <= HIGHEST_CHANNEL && !channels.includes(entry) && channels.length < PINNED_LIMIT) channels.push(entry);
    return channels;
  } catch { return null; }
}

/** Reads a key of a store; blocked or missing gives null. */
function readKey(kind: 'sessionStorage' | 'localStorage', key: string): string | null {
  try { return store(kind)?.getItem(key) ?? null; } catch { return null; }
}

/** Says whether this is a main window: not a pop-out of one bucket or one module. Why: only a main window sets the start list. */
function mainWindow(): boolean {
  try { return typeof document === 'undefined' || !/\bxtm-(popout|panel)\b/.test(document.documentElement.className); } catch { return true; }
}

/** Loads the list one time: this window's own, else the start list, else none. */
function load(): number[] {
  list ??= readPinnedList(readKey('sessionStorage', PINNED_WINDOW_KEY)) ?? readPinnedList(readKey('localStorage', PINNED_START_KEY)) ?? [];
  return list;
}

/** Writes the list to this window's store, and to the start list from a main window. A blocked store: the list stays in memory. */
function save(channels: readonly number[]): void {
  const text = JSON.stringify({ channels });
  try { store('sessionStorage')?.setItem(PINNED_WINDOW_KEY, text); } catch { /* blocked: kept in memory */ }
  if (mainWindow()) try { store('localStorage')?.setItem(PINNED_START_KEY, text); } catch { /* blocked: kept in memory */ }
}

/** Gives the pinned channels of this window, in the order they were pinned. */
export function pinnedChannels(): readonly number[] {
  return load();
}

/** Says whether a channel is pinned in this window. */
export function isPinned(channel: number): boolean {
  return load().includes(channel);
}

/**
 * Pins a channel, or lets it go. Gives false when nothing changed because the list is full or the number is no channel.
 * Letting go of a channel that is not pinned, and pinning one that is, give true and change nothing.
 */
export function setPinned(channel: number, pinned: boolean): boolean {
  const now = load();
  if (!Number.isInteger(channel) || channel < 1 || channel > HIGHEST_CHANNEL) return false;
  if (pinned === now.includes(channel)) return true;
  if (pinned && now.length >= PINNED_LIMIT) return false;
  list = pinned ? [...now, channel] : now.filter((entry) => entry !== channel);
  save(list);
  listeners.forEach((listener) => listener());
  try { globalThis.dispatchEvent?.(new CustomEvent(PINNED_STRIPS_EVENT, { detail: { channels: [...list] } })); } catch { /* no window (a test) */ }
  return true;
}

/** Calls `listener` at each change of this window's list. Gives the function that stops it. */
export function onPinnedStrips(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Forgets the list in memory, so that the next read takes the stores again. Why: the tests start each case fresh. */
export function forgetPinnedStrips(): void {
  list = null;
}
