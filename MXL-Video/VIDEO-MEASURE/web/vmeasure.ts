/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the Tap's VIDEO MEASURE bucket (Ward-Beck-Audio-Tap apps/x-vmeasure): GET / POST /api/vmeasure.
 *
 * Why a separate file: the face (index.ts) draws; this file talks to the Tap and holds the last answer. The Tap does
 * the work: it reads the mxl-scopes' Prometheus metrics, counts the edits, and routes and sets the scopes.
 */

import { tapBase } from '../../../src/core/tap-base';

/** One video flow of this machine's MXL (Media eXchange Layer) domains: a SOURCE. */
export interface VideoMeasureSource { flow_id: string; domain_id: string; label: string }
/** The X775 VIDEO INPUT METER part (apps/x-vmeasure/src/lib.rs `status_of`). Readouts are null without luma. */
export interface VideoMeasureMeter {
  model: string; base: string; online: boolean; error: string;
  /** the scope's input: not_routed, waiting, running, holding, no_signal, format_mismatch */
  state: string; source: string; source_label: string; format: string;
  'avg_luma': number | null; 'luma_min': number | null; 'luma_max': number | null; low: number | null; high: number | null;
  'below_pct': number | null; 'above_pct': number | null; edits: number; edit_tempo: number;
  sens: number; 'sens_min': number; 'sens_max': number; 'rate_hz': number | null;
}
/** The X776 SCOPE SETUP part. */
export interface VideoMeasureScope {
  model: string; base: string; online: boolean; error: string;
  state: string; source: string; source_label: string; format: string;
  mode: string; modes: string[]; layout: string; layouts: string[];
}
/** One condition of the X777: its alarm, what the last read said (null: nothing can tell) and its hold time. */
export interface VideoProbeCondition { alarm: boolean; input: boolean | null; 'hold_seconds': number }
/** The X777 VIDEO SIGNAL PROBE part (apps/x-vmeasure/src/probe.rs `status`). */
export interface VideoMeasureProbe {
  model: string; source: string; 'source_label': string; 'black_percent': number; 'return_seconds': number; multiviewer: boolean;
  black: VideoProbeCondition; freeze: VideoProbeCondition; loss: VideoProbeCondition;
  'alarm_count': number; alarms: { medium: 'video' | 'audio'; source: string; condition: string }[];
}
/** The whole GET /api/vmeasure reply; a POST adds `error`. A Tap older than the X777 sends no `probe`. */
export interface VmeasureState { sources: VideoMeasureSource[]; meter: VideoMeasureMeter; scope: VideoMeasureScope; probe?: VideoMeasureProbe; error?: string | null }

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
  onChange(listener: () => void): void { this.listeners.push(listener); },
  /** Keeps an answer and tells the face. */
  take(state: VmeasureState | null, tap: boolean): void { this.s = state; this.tap = tap; this.listeners.forEach((listener) => listener()); },
  /** Reads GET /api/vmeasure. Why: the readouts move while the bucket shows (one request at a time). */
  poll(): void {
    if (this.busy) return;
    this.busy = true;
    fetch(`${TAP}/api/vmeasure`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: VmeasureState) => this.take(state, true))
      .catch(() => this.take(null, false))
      .finally(() => { this.busy = false; });
  },
  /** POSTs one body; the reply is the new state. Gives the error text ('' on success). */
  async set(body: Record<string, unknown>): Promise<string> {
    try {
      const response = await fetch(`${TAP}/api/vmeasure`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => null);
      if (!response.ok) return String(reply?.error ?? `HTTP ${response.status}`);
      this.take(reply as VmeasureState, true);
      return reply?.error ? String(reply.error) : '';
    } catch (failure) {
      this.take(null, false);
      return String(failure);
    }
  },
};
