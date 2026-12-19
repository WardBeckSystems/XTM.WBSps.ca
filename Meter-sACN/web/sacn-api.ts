/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Tap's METERS AS sACN plugin as the faces see it: one poll of GET /api/meter-sacn shared by every key and
 * settings group on screen, and the writes.
 *
 * Why: the SACN DMX OUTPUT key sits on the POD-22's deep settings, in SETTINGS ▸ METERS and on the Tap page at once;
 * they must agree and must not poll three times. The key writes through the Tap's parameter API (POST /api/params
 * {path: "meter-sacn/enabled", value}), so the change is logged (REWINDLE), and IS-07 / IS-12 see it the same way as
 * a LOGIC block would. The other settings go straight to POST /api/meter-sacn (checked whole by the plugin).
 */
import { tapBase } from '../../src/core/tap-base';

/** GET /api/meter-sacn (apps/x-meter-sacn/src/lib.rs). */
export interface SacnState {
  enabled: boolean; universe: number; address: number; mode: string; scale: string; law: string; colours: string;
  unlit: number; level: number; priority: number; dest: string; meters: string[]; max_universes: number; name: string;
  running: boolean; sent: number; packets_per_s: number; error: string; metered: number; does: string;
  map: { universes: number[]; bars: { flow: string; label: string; ch: number; universe: number; address: number; last_address: number }[]; unpatched: string[]; fixtures_per_bar?: number; footprint?: number };
}

/** The last state read; null = no Tap (or no plugin). */
let state: SacnState | null = null;
/** Who wants the state: each redraws from it. */
const subs = new Set<(s: SacnState | null) => void>();
let timer = 0;

/** Reads the state now and tells every subscriber. */
export async function refresh(): Promise<void> {
  try {
    const r = await fetch(`${tapBase()}/api/meter-sacn`, { cache: 'no-store' });
    state = r.ok ? ((await r.json()) as SacnState) : null;
  } catch {
    state = null;
  }
  subs.forEach((f) => f(state));
}

/** Subscribes `f`; the poll runs (1 s) while anyone is subscribed. Gives the unsubscribe. */
export function watch(f: (s: SacnState | null) => void): () => void {
  subs.add(f);
  f(state);
  if (!timer) {
    void refresh();
    timer = window.setInterval(() => void refresh(), 1000);
  }
  return () => {
    subs.delete(f);
    if (!subs.size && timer) { clearInterval(timer); timer = 0; }
  };
}

/** Gives the last state read. */
export const sacnState = (): SacnState | null => state;

/** Turns the output on or off through the parameter API (the plugin's `meter-sacn/enabled` parameter). */
export async function setEnabled(on: boolean): Promise<void> {
  try {
    await fetch(`${tapBase()}/api/params`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'meter-sacn/enabled', value: on }),
    });
  } catch { /* no Tap: the key stays dark */ }
  await refresh();
}

/** Sets other settings (POST /api/meter-sacn); the plugin checks the body whole. */
export async function setSettings(body: Partial<Pick<SacnState, 'universe' | 'address' | 'mode' | 'scale' | 'law' | 'colours' | 'unlit' | 'level' | 'priority' | 'dest'>>): Promise<void> {
  try {
    await fetch(`${tapBase()}/api/meter-sacn`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { /* no Tap */ }
  await refresh();
}

/** Gives the universes in use as short text: "U1-12", "U5", "" when none. */
export function universesText(s: SacnState | null): string {
  const u = s?.map.universes ?? [];
  if (!u.length) return '';
  return u.length === 1 ? `U${u[0]}` : `U${u[0]}-${u[u.length - 1]}`;
}
