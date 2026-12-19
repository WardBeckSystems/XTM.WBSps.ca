/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the Tap's VIDEO MEASURE bucket (Ward-Beck-Audio-Tap apps/x-vmeasure): GET / POST /api/vmeasure.
 *
 * Why a separate file: the face (index.ts) draws; this file talks to the Tap and holds the last answer. The Tap does
 * the work: it reads the mxl-scopes' Prometheus metrics, counts the edits, and routes and sets the scopes.
 */

import { tapBase } from '../../../src/core/tap-base';

/** One video flow of this machine's MXL domains: a SOURCE. */
export interface VmSource { flow_id: string; domain_id: string; label: string }
/** The X775 VIDEO INPUT METER part (apps/x-vmeasure/src/lib.rs `status_of`). Readouts are null without luma. */
export interface VmMeter {
  model: string; base: string; online: boolean; error: string;
  /** the scope's input: not_routed, waiting, running, holding, no_signal, format_mismatch */
  state: string; source: string; source_label: string; format: string;
  avg_luma: number | null; luma_min: number | null; luma_max: number | null; low: number | null; high: number | null;
  below_pct: number | null; above_pct: number | null; edits: number; edit_tempo: number;
  sens: number; sens_min: number; sens_max: number; rate_hz: number | null;
}
/** The X776 SCOPE SETUP part. */
export interface VmScope {
  model: string; base: string; online: boolean; error: string;
  state: string; source: string; source_label: string; format: string;
  mode: string; modes: string[]; layout: string; layouts: string[];
}
/** The whole GET /api/vmeasure reply; a POST adds `error`. */
export interface VmeasureState { sources: VmSource[]; meter: VmMeter; scope: VmScope; error?: string | null }

/** The Tap's address (the page's own origin when a Tap served it). */
const TAP = tapBase();

/** The state and the Tap's presence, shared by the face. */
export const vmeasure = {
  s: null as VmeasureState | null,
  /** null: not asked yet; false: no Tap */
  tap: null as boolean | null,
  listeners: [] as (() => void)[],
  busy: false,
  /** Calls `fn` after each new answer. */
  onChange(fn: () => void): void { this.listeners.push(fn); },
  /** Keeps an answer and tells the face. */
  take(s: VmeasureState | null, tap: boolean): void { this.s = s; this.tap = tap; this.listeners.forEach((f) => f()); },
  /** Reads GET /api/vmeasure. Why: the readouts move while the bucket shows (one request at a time). */
  poll(): void {
    if (this.busy) return;
    this.busy = true;
    fetch(`${TAP}/api/vmeasure`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((s: VmeasureState) => this.take(s, true))
      .catch(() => this.take(null, false))
      .finally(() => { this.busy = false; });
  },
  /** POSTs one body; the reply is the new state. Gives the error text ('' on success). */
  async set(body: Record<string, unknown>): Promise<string> {
    try {
      const r = await fetch(`${TAP}/api/vmeasure`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (!r.ok) return String(j?.error ?? `HTTP ${r.status}`);
      this.take(j as VmeasureState, true);
      return j?.error ? String(j.error) : '';
    } catch (e) {
      this.take(null, false);
      return String(e);
    }
  },
};
