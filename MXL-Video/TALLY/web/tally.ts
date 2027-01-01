/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the TALLY of the Tap (Ward-Beck-Audio-Tap apps/x-tally): GET / POST /api/tally.
 *
 * Why a separate file: the face (index.ts) draws; this file talks to the Tap. The Tap reads the VISION MIXER's
 * programme and preview from its IS-07 store, lights the lamps (IS-07) and sends TSL (Television Systems Limited tally
 * protocol) UMD (Under-Monitor Display) v3.1 / v5 to each destination.
 */

import { tapBase } from '../../../src/core/tap-base';

export type Colour = 'off' | 'red' | 'green' | 'amber';
/** One destination of TSL OUT. */
export interface TallyDestination { 'n': number; name: string; host: string; port: number; 'proto': 'udp' | 'tcp'; version: '3.1' | '5'; address: number; screen: number; on: boolean; sent: number; error: string; ok: boolean }
/** The GET /api/tally reply (apps/x-tally/src/lib.rs `reply`). */
export interface TallyState {
  mode: 'live' | 'reh'; test: boolean; map: number[]; vmix: boolean;
  /** lamp number → the PTZ (Pan-Tilt-Zoom) camera it lights (0 none), kept in STATEBASE `tally.cams` (#203) */
  cams: number[];
  /** lamp number → the show that it follows (its slot, 0: the console state), XTM (Ward-Beck XTM console) issue 399; missing in an older Tap */
  shows?: number[];
  sources: { 'n': number; name: string }[];
  /** `test`: the lamp is under a held TEST (XTM issue 449); missing in an older Tap, which has no TEST of one lamp */
  lamps: { 'n': number; source: number; camera: number; name: string; colour: Colour; test?: boolean }[];
  'dests': TallyDestination[];
}

const TAP = tapBase();

/** The state and the Tap's presence, shared by the face. */
export const tally = {
  state: null as TallyState | null,
  tap: null as boolean | null,
  listeners: [] as (() => void)[],
  onChange(listener: () => void): void { this.listeners.push(listener); },
  take(state: TallyState | null, tap: boolean): void { this.state = state; this.tap = tap; this.listeners.forEach((listener) => listener()); },
  /** Reads GET /api/tally. Why: the face polls it while it shows. */
  poll(): void {
    fetch(`${TAP}/api/tally`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: TallyState) => this.take(state, true))
      .catch(() => this.take(null, false));
  },
  /** POSTs one body; the reply is the new state. Gives the error text, or ''. */
  async set(body: Record<string, unknown>): Promise<string> {
    try {
      const response = await fetch(`${TAP}/api/tally`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => null);
      if (!response.ok) return String(reply?.error ?? `HTTP ${response.status}`);
      this.take(reply as TallyState, true);
      return '';
    } catch (error) {
      this.take(null, false);
      return String(error);
    }
  },
};
