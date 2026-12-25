/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The named consoles: the whole console (the TAP's saved state and every page setting, what a .WBS file holds) saved
 * under a name in the TAP's CONSOLES database (apps/setup consoles.rs, /api/consoles), like a project.
 *
 * Why: the user asked for it (user, 2026-12-17: after the coffee cup fills, "there is a thank you and ENTER CONSOLE
 * NAME", "this SHALL be a databased console", "something that can be saved under a name", "like a project"; the
 * database is in the Tap).
 * Used by: src/views/donate-cup.ts (the first name, after the thanks).
 */

import { tapBase } from '../core/tap-base';
import { browserSettings, tapSettings, type WholeBrowser, type WholeTap } from './config-whole';
import { configurationManager } from './config-manager';

const TAP = tapBase();
/** The name of the console this browser works on. */
export const NAME_KEY = 'xtm.console.name';
/** The longest name (the TAP keeps 24). */
export const NAME_MAXIMUM = 16;

/** One console of the list. */
export interface ConsoleRow { name: string; saved: number }

/** Gives the name of the console in use ('' before the first). */
export function consoleName(): string {
  try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; }
}

/** Saves the whole console under `name` in the TAP, and makes it the console in use. Gives '' or the error text. */
export async function saveConsole(name: string): Promise<string> {
  const tap = await tapSettings();
  if (!tap) return 'NO TAP: the console was not saved';
  try { localStorage.setItem(NAME_KEY, name); } catch { /* none */ }
  const console = { tap, browser: browserSettings(tap) };
  try {
    const response = await fetch(`${TAP}/api/consoles`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, console }) });
    const answer = await response.json().catch(() => ({}));
    if (!response.ok || answer.error) return String(answer.error || response.status);
    try { localStorage.setItem(NAME_KEY, answer.name ?? name); } catch { /* none */ }
    return '';
  } catch {
    return 'NO TAP: the console was not saved';
  }
}

/** Gives the saved consoles, newest first ([] when the TAP is off). */
export async function listConsoles(): Promise<ConsoleRow[]> {
  try {
    const response = await fetch(`${TAP}/api/consoles`, { cache: 'no-store' });
    return response.ok ? ((await response.json()).consoles ?? []) : [];
  } catch { return []; }
}

/** Opens a saved console: the TAP's files, then the page settings; the page reloads. Gives '' or the error text. */
export async function openConsole(name: string): Promise<string> {
  try {
    const response = await fetch(`${TAP}/api/consoles?name=${encodeURIComponent(name)}`, { cache: 'no-store' });
    const answer = await response.json();
    if (!response.ok || answer.error) return String(answer.error || response.status);
    const saved = answer.console as { tap?: WholeTap; browser?: WholeBrowser };
    const { error, reload } = await configurationManager.applyWhole({ tap: saved.tap, browser: saved.browser } as never);
    try { localStorage.setItem(NAME_KEY, answer.name ?? name); } catch { /* none */ }
    if (reload) setTimeout(() => location.reload(), 1500);
    return error;
  } catch {
    return 'NO TAP: the console was not opened';
  }
}
