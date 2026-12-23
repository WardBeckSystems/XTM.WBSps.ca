/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the Tap's GRAPHICS bucket (Ward-Beck-Audio-Tap apps/x-gfx): GET / POST /api/gfx.
 *
 * Why a separate file: the face (index.ts) draws; this file talks to the Tap and holds the last answer. The Tap does
 * the work: it drives three mxl-browser-sources (OGraf for the CG, the Tap's own pages for the clock and the
 * prompter) and keeps the prompter's read.
 */

import { tapBase } from '../../../src/core/tap-base';

/** The X770 CG part of the reply (apps/x-gfx/src/lib.rs `status_of`). */
export interface GfxCg {
  model: string; base: string; online: boolean; error: string; mode: string;
  layer: number; layers: number; template: string; field: string; name: string;
  fields: { key: string; label: string; value: string }[];
  graphics: { id: string; name: string; steps: number }[];
  /** empty, loading, ready, on, stopped, error (the layer's, from the browser source) */
  state: string; loaded: string; step: number | null; on_air: boolean;
}
/** The X771 CLOCK / TIMER GFX part. */
export interface GfxClock {
  model: string; base: string; online: boolean; error: string;
  face: string; zone: string; style: string; faces: string[]; zones: string[]; styles: string[];
  page_url: string; shows_page: boolean;
  /** running: null when the UP/DOWN TIMER is not in this Tap */
  timers: { id: 'A' | 'B'; running: boolean | null }[];
}
/** The X772 PROMPTER part. */
export interface GfxPrompter {
  model: string; base: string; online: boolean; error: string; page_url: string; shows_page: boolean;
  speed: number; speed_max: number; size: number; sizes: number[];
  playing: boolean; mirror: boolean; uppercase: boolean;
  script: string; scripts: string[]; rev: number; pos_px: number; line: number; lines: number;
}
/** The whole GET /api/gfx reply; a POST adds `did` and `error`. */
export interface GfxState { tap_url: string; cg: GfxCg; clock: GfxClock; prompter: GfxPrompter; did?: string[]; error?: string | null }

/** The Tap's address (the page's own origin when a Tap served it). */
const TAP = tapBase();

/** The state and the Tap's presence, shared by the face. */
export const gfx = {
  s: null as GfxState | null,
  /** null: not asked yet; false: no Tap */
  tap: null as boolean | null,
  listeners: [] as (() => void)[],
  busy: false,
  /** Calls `fn` after each new answer. */
  onChange(fn: () => void): void { this.listeners.push(fn); },
  /** Keeps an answer and tells the face. */
  take(s: GfxState | null, tap: boolean): void { this.s = s; this.tap = tap; this.listeners.forEach((f) => f()); },
  /** Reads GET /api/gfx. Why: the face polls it while it shows (one request at a time). */
  poll(): void {
    if (this.busy) return;
    this.busy = true;
    fetch(`${TAP}/api/gfx`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((s: GfxState) => this.take(s, true))
      .catch(() => this.take(null, false))
      .finally(() => { this.busy = false; });
  },
  /** Reads the text of the script picked (GET /api/gfx/script). Why: LOAD opens with what is there now. */
  async script(): Promise<string> {
    const response = await fetch(`${TAP}/api/gfx/script`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return String(((await response.json()) as { text?: string }).text ?? '');
  },
  /** POSTs one body; the reply is the new state. Gives the error text ('' on success). Why: every key and ring. */
  async set(body: Record<string, unknown>): Promise<string> {
    try {
      const r = await fetch(`${TAP}/api/gfx`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (!r.ok) return String(j?.error ?? `HTTP ${r.status}`);
      this.take(j as GfxState, true);
      return j?.error ? String(j.error) : '';
    } catch (e) {
      this.take(null, false);
      return String(e);
    }
  },
};
