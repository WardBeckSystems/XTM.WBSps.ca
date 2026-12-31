/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * THE KEPT CHANGES: where the list of recent changes is stored, how much of it, and how it is cleared (XTM (Ward-Beck XTM
 * console) issue 304).
 *
 * Why: the operator could not find a change made yesterday. The list was kept for one window only.
 *
 * - Memory allowed: the browser's localStorage keeps the last 200 changes, at most 7 days old, for every window.
 * - Memory not allowed (not asked, or SESSION ONLY): sessionStorage keeps the last ten, for this window only. The storage
 *   guard first in index.html sends localStorage there too. This file also asks for the consent itself, because the
 *   guard of an open window does not hear that another window took the permission back.
 * - Storage full or refused: the list stays in this window, and `storageRefused` lets the list say so.
 *
 * Why it is a separate file: it is one job (the storage). recent-changes.ts reads the sources and draws the list.
 */

import { readConsent } from '../config/consent';
import { clientName } from './rewindle';

/** The storage key of the list. */
const STORAGE_KEY = 'xtm.recent.changes';
/** The storage key of the time up to which the changes of the Tap were cleared. */
const CLEARED_KEY = 'xtm.recent.cleared';
/** The number of changes kept while memory is allowed. Why: a busy day must not push yesterday out; about 40 kilobytes. */
export const KEPT_COUNT = 200;
/** The age, in days, at which a change goes while memory is allowed. */
export const KEPT_DAYS = 7;
/** The number of changes kept while memory is not allowed. */
const SESSION_COUNT = 10;
const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

/** One line of the list. */
export interface RecentChange {
  /** unix time in milliseconds */
  at: number;
  /** what changed */
  label: string;
  /** the value before and after, in the words of the console */
  from: string;
  to: string;
  /** who made it: the name of a window (rewindle.ts clientName), or another client of the Tap */
  who: string;
  /** the revision in the log of the Tap; none for a route made by hand */
  revision?: number;
  undone?: boolean;
}

/** The kept changes, newest first. */
let kept: RecentChange[] = [];
/** True when the browser did not take the last write. */
let refused = false;
/** The time, on the clock of the Tap, up to which its changes were cleared; for a browser that stores nothing. */
let clearedHere = 0;

/** Tells if the list is kept after this window closes. */
export const keptBetweenVisits = (): boolean => readConsent() === 'allowed';
/** Tells if the browser did not take the last write: its storage is full or blocked. */
export const storageRefused = (): boolean => refused;
/** Gives the kept changes, newest first. */
export const keptChanges = (): readonly RecentChange[] => kept;

/** Tells if a stored value is a change that can be shown. Why: a damaged value must not stop the list. */
function isChange(value: unknown): value is RecentChange {
  if (typeof value !== 'object' || value === null) return false;
  const change = value as Record<string, unknown>;
  return typeof change.at === 'number' && Number.isFinite(new Date(change.at).getTime())
    && ['label', 'from', 'to', 'who'].every((field) => typeof change[field] === 'string');
}

/** Gives the changes in one store; none when it is blocked or its value is damaged. */
function readStore(store: () => Storage): RecentChange[] {
  try {
    const stored: unknown = JSON.parse(store().getItem(STORAGE_KEY) ?? '[]');
    // Until 26.12.30-8 the list held the words THIS WINDOW, which are false in the next window.
    return Array.isArray(stored) ? stored.filter(isChange).map((change) => ({ ...change, who: change.who.replace('THIS WINDOW', clientName()) })) : [];
  } catch { return []; }
}

/** Orders `changes` newest first, each one time (the first of two stays), and takes away what is too many or too old. */
function bounded(changes: RecentChange[]): RecentChange[] {
  const allowed = keptBetweenVisits();
  const single = new Map<string, RecentChange>();
  for (const change of changes) {
    const identity = JSON.stringify([change.revision ?? null, change.at, change.label, change.to]);
    // A time far in the future (a wrong clock) goes too: it would stay on top and never grow old.
    if (!single.has(identity) && (!allowed || Math.abs(Date.now() - change.at) <= KEPT_DAYS * DAY_MILLISECONDS)) single.set(identity, change);
  }
  return [...single.values()].sort((first, second) => second.at - first.at).slice(0, allowed ? KEPT_COUNT : SESSION_COUNT);
}

/** Writes `text`, when it is new. Gives false when the browser refuses it. */
function writeStore(store: () => Storage, text: string): boolean {
  try {
    // No write without a change: each write wakes every other window.
    if ((store().getItem(STORAGE_KEY) ?? '[]') !== text) store().setItem(STORAGE_KEY, text);
    return true;
  } catch { return false; }
}

/** Takes the list of this window's session away once localStorage holds it. */
function dropSessionCopy(text: string): void {
  try {
    // While the storage guard is on, the two stores are one, and the texts are equal: then it must stay.
    if (sessionStorage.getItem(STORAGE_KEY) !== text) sessionStorage.removeItem(STORAGE_KEY);
  } catch { /* blocked: there is no copy */ }
}

/** Keeps `changes`: in the browser when memory is allowed, else for this window. */
export function keepChanges(changes: RecentChange[]): void {
  kept = bounded(changes);
  const text = JSON.stringify(kept);
  if (!keptBetweenVisits()) { refused = !writeStore(() => sessionStorage, text); return; }
  refused = !writeStore(() => localStorage, text);
  if (refused) writeStore(() => sessionStorage, text); // a reload of this window still keeps it
  else dropSessionCopy(text);
}

/**
 * Reads the list again and gives it. Call it before each change of the list.
 *
 * Why: another window can have written since. A list that the browser refused is only here, so it is added.
 */
export function readChanges(): RecentChange[] {
  kept = bounded([...(refused ? kept : []), ...readStore(() => localStorage), ...readStore(() => sessionStorage)]);
  return kept;
}

/** Keeps the list by the new answer to the memory question. Why: ALLOW MEMORY must keep what this window already lists. */
export function followConsent(): void {
  const listed = kept;
  keepChanges([...listed, ...readChanges()]);
}

/** Removes `key` from the session and from the disk, also from under the storage guard. */
function forget(key: string): void {
  const guarded = (window as { wbsForget?: (key: string) => void }).wbsForget;
  if (guarded) { guarded(key); return; }
  for (const store of [() => localStorage, () => sessionStorage]) {
    try { store().removeItem(key); } catch { /* blocked: nothing is stored */ }
  }
}

/**
 * Clears the list in every window. `newestTapTime`: the time of the newest change that the log of the Tap gave.
 *
 * Why the time: the Tap keeps its log for 5 minutes, and the next read would bring the cleared changes back. It is the
 * clock of the Tap, which can be another computer.
 */
export function clearChanges(newestTapTime: number): void {
  // Another window can have read a newer change of the Tap into the list.
  clearedHere = Math.max(clearedHere, newestTapTime, ...kept.map((change) => (change.revision === undefined ? 0 : change.at)));
  kept = [];
  refused = false;
  forget(STORAGE_KEY);
  if (!clearedHere) return;
  try { localStorage.setItem(CLEARED_KEY, String(clearedHere)); } catch { /* refused: known in this window only */ }
}

/** Gives the time, on the clock of the Tap, up to which its changes were cleared. */
export function clearedUntil(): number {
  try { return Math.max(clearedHere, Number(localStorage.getItem(CLEARED_KEY)) || 0); } catch { return clearedHere; }
}

/** Calls `listener` after another window changed or cleared the list. */
export function onOtherWindow(listener: () => void): void {
  window.addEventListener('storage', (storageEvent) => {
    if (storageEvent.key !== null && storageEvent.key !== STORAGE_KEY) return;
    if (!keptBetweenVisits()) return; // this window has its own list
    if (storageEvent.newValue === null) { // cleared there
      kept = [];
      refused = false;
      forget(STORAGE_KEY);
    } else readChanges();
    listener();
  });
}
