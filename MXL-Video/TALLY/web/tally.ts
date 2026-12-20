/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the Tap's TALLY (Ward-Beck-Audio-Tap apps/x-tally): GET / POST /api/tally.
 *
 * Why a separate file: the face (index.ts) draws; this file talks to the Tap. The Tap reads the VISION MIXER's
 * PGM / PVW from its IS-07 store, lights the lamps (IS-07) and sends TSL UMD v3.1 / v5 to each destination.
 */

import { tapBase } from '../../../src/core/tap-base';

export type Colour = 'off' | 'red' | 'green' | 'amber';
/** One destination of TSL OUT. */
export interface TlDest { n: number; name: string; host: string; port: number; proto: 'udp' | 'tcp'; version: '3.1' | '5'; address: number; screen: number; on: boolean; sent: number; error: string; ok: boolean }
/** The GET /api/tally reply (apps/x-tally/src/lib.rs `reply`). */
export interface TlState {
  mode: 'live' | 'reh'; test: boolean; map: number[]; vmix: boolean;
  /** lamp n → the PTZ camera it lights (0 none), kept in STATEBASE `tally.cams` (#203) */
  cams: number[];
  sources: { n: number; name: string }[];
  lamps: { n: number; source: number; camera: number; name: string; colour: Colour }[];
  dests: TlDest[];
}

const TAP = tapBase();

/** The state and the Tap's presence, shared by the face. */
export const tl = {
  s: null as TlState | null,
  tap: null as boolean | null,
  listeners: [] as (() => void)[],
  onChange(fn: () => void): void { this.listeners.push(fn); },
  take(s: TlState | null, tap: boolean): void { this.s = s; this.tap = tap; this.listeners.forEach((f) => f()); },
  /** Reads GET /api/tally. Why: the face polls it while it shows. */
  poll(): void {
    fetch(`${TAP}/api/tally`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((s: TlState) => this.take(s, true))
      .catch(() => this.take(null, false));
  },
  /** POSTs one body; the reply is the new state. Gives the error text, or ''. */
  async set(body: Record<string, unknown>): Promise<string> {
    try {
      const r = await fetch(`${TAP}/api/tally`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (!r.ok) return String(j?.error ?? `HTTP ${r.status}`);
      this.take(j as TlState, true);
      return '';
    } catch (e) {
      this.take(null, false);
      return String(e);
    }
  },
};
