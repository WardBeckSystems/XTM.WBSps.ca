/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The console setup of each placement (user, 2026-12-25: "the console being seted is the venue", "yes, full setup"):
 * the strips, tapes and microphones kept in this browser, and, with the Audio Tap, one of its snapshots (faders, mutes,
 * routes, equalizers, buses and monitor).
 */

import { tapBase } from './tap-base';

/** The keys of this browser that are the console's. */
const PAGE_KEYS = ['xtm.faders', 'xtm.faders.names', 'xtm.faders.mics', 'xtm.faders.microphones.second', 'xtm.summing', 'xtm.summing.aux'];
const SETUPS_KEY = 'xtm.placement.console.v1';

interface ConsoleSetup { saved: number; keys: Record<string, string | null>; snapshot: number | null }

const setups = (): Record<string, ConsoleSetup> => {
  try { return JSON.parse(localStorage.getItem(SETUPS_KEY) ?? '{}') ?? {}; } catch { return {}; }
};

/** When the placement's console setup was saved (milliseconds since 1970), or 0: none yet. */
export const consoleSaved = (placement: string): number => setups()[placement]?.saved ?? 0;

/** Asks the Audio Tap's snapshots; null without a Tap. */
async function ask(body?: unknown): Promise<{ snapshots: { number: number; name: string }[] } | null> {
  try {
    const response = await fetch(`${tapBase()}/api/snapshot`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    return response.ok ? await response.json() : null;
  } catch { return null; }
}

/** Keeps the console as it is set now as the setup of `placement`. */
export async function saveConsole(placement: string): Promise<void> {
  const keys = Object.fromEntries(PAGE_KEYS.map((name) => [name, localStorage.getItem(name)]));
  const status = await ask();
  let snapshot: number | null = null;
  if (status?.snapshots) {
    const name = `PLACEMENT ${placement.toUpperCase()}`;
    const taken = new Set(status.snapshots.map((line) => line.number));
    snapshot = status.snapshots.find((line) => line.name === name)?.number ?? 1;
    while (!status.snapshots.some((line) => line.name === name) && taken.has(snapshot)) snapshot++;
    if (!await ask({ action: 'store', number: snapshot, name, page: { outputs: [] } })) snapshot = null;
  }
  const all = setups();
  all[placement] = { saved: Date.now(), keys, snapshot };
  try { localStorage.setItem(SETUPS_KEY, JSON.stringify(all)); } catch { /* a private window */ }
}

/** Sets the console as `placement` has it; does nothing when none was saved. Why: a show goes on the air. */
export async function loadConsole(placement: string): Promise<void> {
  const setup = setups()[placement];
  if (!setup) return;
  for (const [name, value] of Object.entries(setup.keys)) {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, value);
  }
  if (setup.snapshot !== null) await ask({ action: 'recall', number: setup.snapshot, parts: [], fade_seconds: 0, page: { outputs: [] } });
}
