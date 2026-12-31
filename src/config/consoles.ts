/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The named consoles: the whole console (the TAP's saved state and every page setting, what a .WBS file holds) saved
 * under a name in the TAP's CONSOLES database (apps/setup consoles.rs, /api/consoles), like a project.
 *
 * Why: the user asked for it (user, 2026-12-17: after the coffee cup fills, "there is a thank you and ENTER CONSOLE
 * NAME", "this SHALL be a databased console", "something that can be saved under a name", "like a project"; the
 * database is in the Tap).
 * Two editors (WBSps.ca-Site-building-tools#152): this browser keeps the revision of the saved console that it opened or
 * saved last, and a save names it. When somebody saved the console again since then, the TAP refuses the save and gives
 * the newer console, and console-conflict.ts asks what to do. An older TAP knows no revisions: it replaces the console,
 * as before.
 *
 * Used by: src/views/donate-cup.ts (the first name, after the thanks), src/views/members, src/app/footer-buckets.ts.
 */

import { tapBase } from '../core/tap-base';
import { browserSettings, CONSOLE_BASE_KEY, tapSettings, type WholeBrowser, type WholeTap } from './config-whole';
import { configurationManager } from './config-manager';
import { settleConflict } from './console-conflict';

const TAP = tapBase();
/** The name of the console this browser works on. */
export const NAME_KEY = 'xtm.console.name';
/** The longest name (the TAP keeps 24). */
export const NAME_MAXIMUM = 16;

/** One console of the list. `who` saved it last (a window of the XTM (Ward-Beck XTM console), or an address); an older TAP does not say. */
export interface ConsoleRow { name: string; saved: number; who?: string }
/** A console as the TAP keeps it. A damaged file has a name and a revision only; an older TAP gives no revision. */
export interface SavedConsole { name: string; revision?: string; saved?: number; who?: string; console?: { tap?: WholeTap; browser?: WholeBrowser } }

/** The base when the browser keeps no storage: for this page only. */
let baseOfPage = '';

/** Gives the revision that this browser's console `name` came from, or null when it is not known. */
function baseRevision(name: string): string | null {
  let kept = baseOfPage;
  try { kept = localStorage.getItem(CONSOLE_BASE_KEY) ?? baseOfPage; } catch { /* the base of this page */ }
  try {
    const base = JSON.parse(kept) as { name?: string; revision?: string };
    return base.name === name.trim().toUpperCase() ? base.revision ?? null : null;
  } catch { return null; }
}

/** Keeps the saved console that this browser's settings came from. Without a revision (an older TAP) there is none. */
function keepBase(saved: SavedConsole): void {
  baseOfPage = saved.revision ? JSON.stringify({ name: saved.name, revision: saved.revision }) : '';
  try { localStorage.setItem(CONSOLE_BASE_KEY, baseOfPage); } catch { /* the base of this page */ }
}

/** Gives the name of the console in use ('' before the first). */
export function consoleName(): string {
  try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; }
}

/** Makes `name` the console in use. */
function keepName(name: string): void {
  try { localStorage.setItem(NAME_KEY, name); } catch { /* none */ }
}

/** Sends one save, made on `revision`. Gives the saved console, the newer one that stands in its way, or the error text. */
async function sendConsole(name: string, console: SavedConsole['console'], revision: string | null): Promise<{ saved?: SavedConsole; newer?: SavedConsole; error?: string }> {
  try {
    const response = await fetch(`${TAP}/api/consoles`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, console, revision }) });
    const answer = await response.json().catch(() => ({}));
    if (response.status === 409 && answer.newer?.revision) return { newer: answer.newer };
    if (!response.ok || answer.error) return { error: String(answer.error || response.status) };
    return { saved: { ...answer, name: answer.name ?? name } };
  } catch {
    return { error: 'NO TAP: the console was not saved' };
  }
}

/** Saves under `name`, and asks when a newer save stands in the way. `before` is the console that was in use. */
async function saveUnder(name: string, before: string): Promise<string> {
  const tap = await tapSettings();
  if (!tap) { keepName(name); return 'NO TAP: the console was not saved'; }
  keepName(name); // before the settings are read: the console holds its own name
  const console = { tap, browser: browserSettings(tap) };
  for (let revision = baseRevision(name); ;) {
    const { saved, newer, error } = await sendConsole(name, console, revision);
    if (saved) { keepName(saved.name); keepBase(saved); return ''; }
    if (!newer) return error!;
    const answer = await settleConflict(newer, revision !== null, NAME_MAXIMUM, listConsoles);
    if (answer.choice === 'overwrite') { revision = newer.revision!; continue; } // only the save that the user was told of
    keepName(before);
    if (answer.choice === 'rename') return saveUnder(answer.name, before);
    if (answer.choice === 'newer') return (await applyConsole(newer)) || `THE NEWER ${newer.name} IS OPEN, THIS ONE WAS NOT SAVED`;
    return `${newer.name} HAS A NEWER SAVE: NOTHING WAS CHANGED`;
  }
}

/** The save that runs. Why: a second press of SAVE must wait for the revision of the first, or it is refused by it. */
let running: Promise<unknown> = Promise.resolve();

/**
 * Saves the whole console under `name` in the TAP, and makes it the console in use. Gives '' or the error text.
 * The user can keep it under another name when a newer save stands in the way: consoleName() then gives that name.
 */
export function saveConsole(name: string): Promise<string> {
  const save = running.then(() => saveUnder(name, consoleName()));
  running = save.catch(() => {});
  return save;
}

/** Gives the saved consoles, newest first ([] when the TAP is off). */
export async function listConsoles(): Promise<ConsoleRow[]> {
  try {
    const response = await fetch(`${TAP}/api/consoles`, { cache: 'no-store' });
    return response.ok ? ((await response.json()).consoles ?? []) : [];
  } catch { return []; }
}

/** Puts a saved console in place: the TAP's files, then the page settings; the page reloads. Gives '' or the error text. */
async function applyConsole(saved: SavedConsole): Promise<string> {
  const { error, reload } = await configurationManager.applyWhole({ tap: saved.console?.tap, browser: saved.console?.browser } as never);
  keepName(saved.name);
  // what is in place only in part is not that console: the next save then asks
  keepBase(error ? { name: saved.name } : saved);
  if (reload) setTimeout(() => location.reload(), 1500);
  return error;
}

/** Opens a saved console. Gives '' or the error text. */
export async function openConsole(name: string): Promise<string> {
  try {
    const response = await fetch(`${TAP}/api/consoles?name=${encodeURIComponent(name)}`, { cache: 'no-store' });
    const answer = await response.json();
    if (!response.ok || answer.error) return String(answer.error || response.status);
    return await applyConsole({ ...answer, name: answer.name ?? name });
  } catch {
    return 'NO TAP: the console was not opened';
  }
}
