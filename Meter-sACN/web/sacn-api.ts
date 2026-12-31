/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The METERS AS sACN (Streaming Architecture for Control Networks) plugin of the Tap as the faces see it: one poll of GET /api/meter-sacn shared by every key and
 * settings group on screen, and the writes.
 *
 * Why: the `SACN DMX OUTPUT` key (DMX (Digital Multiplex lighting control)) sits on the POD-22's deep settings, in SETTINGS ▸ METERS and on the Tap page at once;
 * they must agree and must not poll three times. The key writes through the Tap's parameter API (Application Programming Interface) (POST /api/params
 * {path: "meter-sacn/enabled", value}), so the change is logged (REWINDLE), and IS-07 / IS-12 see it the same way as
 * a LOGIC block would. The other settings go straight to POST /api/meter-sacn (checked whole by the plugin).
 */
import { tapBase } from '../../src/core/tap-base';
import type { StepOption } from '../../src/views/xtm/lib/dot-step';

/** One network interface of the Tap's machine with an IPv4 (Internet Protocol version 4) address. */
export interface SacnInterface { name: string; address: string }

/**
 * The NETWORK ring of an sACN face: SYSTEM, then each interface of the Tap's machine. A chosen interface that is not
 * there now (or is chosen by its address) stays on the ring, so the screen shows what is set.
 */
export function interfaceOptions(chosen: string, interfaces: readonly SacnInterface[]): StepOption[] {
  const options: StepOption[] = [['', 'SYSTEM', 'multicast goes out on the interface that the system picks', ['SYSTEM']],
    ...interfaces.map(({ name, address }) => [name, `${name} ${address}`, `multicast goes out on ${name} (${address}) only`, [name]] as const)];
  if (chosen && !options.some(([value]) => value === chosen)) options.push([chosen, chosen, `chosen: ${chosen}`, [chosen]]);
  return options;
}

/** GET /api/meter-sacn (apps/x-meter-sacn/src/lib.rs). */
export interface SacnState {
  enabled: boolean; universe: number; address: number; mode: string; scale: string; law: string; colours: string;
  unlit: number; level: number; priority: number; dest: string; meters: string[];
  /** with no list: every born flow, not only the default set; not there on an Audio Tap without the default set */
  every_flow?: boolean;
  /** the network interface of the multicast packets ('' = the system picks); not there on an Audio Tap without the choice */
  interface?: string; interfaces?: SacnInterface[]; max_universes: number; name: string;
  running: boolean; sent: number; packets_per_s: number; error: string; metered: number; does: string;
  map: { withheld?: number[]; universes: number[]; bars: { flow: string; label: string; ch: number; universe: number; address: number; last_address: number }[]; unpatched: string[]; fixtures_per_bar?: number; footprint?: number };
}

/** The last state read; null = no Tap (or no plugin). */
let state: SacnState | null = null;
/** Who wants the state: each redraws from it. */
const subscribers = new Set<(state: SacnState | null) => void>();
let timer = 0;

/** Reads the state now and tells every subscriber. */
export async function refresh(): Promise<void> {
  try {
    const response = await fetch(`${tapBase()}/api/meter-sacn`, { cache: 'no-store' });
    state = response.ok ? ((await response.json()) as SacnState) : null;
  } catch {
    state = null;
  }
  subscribers.forEach((subscriber) => subscriber(state));
}

/** Subscribes `f`; the poll runs (1 s) while anyone is subscribed. Gives the unsubscribe. */
export function watch(subscriber: (state: SacnState | null) => void): () => void {
  subscribers.add(subscriber);
  subscriber(state);
  if (!timer) {
    void refresh();
    timer = window.setInterval(() => void refresh(), 1000);
  }
  return () => {
    subscribers.delete(subscriber);
    if (!subscribers.size && timer) { clearInterval(timer); timer = 0; }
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

/** One flow the meter list can name (GET /api/meter-sacn/flows). */
export interface SacnFlow { flow: string; label: string; channels: number }

/** Reads every born audio flow of the Tap; null: no Tap, or a Tap with no list to pick from. */
export async function readFlows(): Promise<SacnFlow[] | null> {
  try {
    const response = await fetch(`${tapBase()}/api/meter-sacn/flows`, { cache: 'no-store' });
    return response.ok ? ((await response.json()) as { flows: SacnFlow[] }).flows : null;
  } catch {
    return null;
  }
}

/** Sets other settings (POST /api/meter-sacn); the plugin checks the body whole. */
export async function setSettings(body: Partial<Pick<SacnState, 'universe' | 'address' | 'mode' | 'scale' | 'law' | 'colours' | 'unlit' | 'level' | 'priority' | 'dest' | 'interface' | 'meters' | 'every_flow' | 'max_universes'>> & { readdress?: true }): Promise<void> {
  try {
    await fetch(`${tapBase()}/api/meter-sacn`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { /* no Tap */ }
  await refresh();
}

/** Gives the universes in use as short text: "U1-12", "U5", "" when none. */
export function universesText(state: SacnState | null): string {
  const universes = state?.map.universes ?? [];
  if (!universes.length) return '';
  return universes.length === 1 ? `U${universes[0]}` : `U${universes[0]}-${universes[universes.length - 1]}`;
}
