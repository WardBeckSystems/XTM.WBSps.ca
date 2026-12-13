/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The tempo feed from the Ward-Beck Audio Tap (GET/POST /api/bpm, app apps/bpm): the BPM of one flow, measured over
 * its last 5 s, and its history (one reading each 1 s).
 *
 * Why it is a separate file: two parts share one feed. The BPM module of the Logging rack selects the flow
 * (src/views/bpm-module.ts). The minute sparkles of the loudness scope burst on the beat of the tempo at their own
 * minute (Loudness.WBSps.ca/web/dbfs/minute-markers.ts, bpmAt).
 */

import { isShown } from '../modules/visible-loop';
import { tapAt } from '../core/tap-base';
import { lsGet, lsSet } from './lamp-mode';

/** The current reading: its time (Tap ms), the BPM, the confidence and the time of the last beat (Tap ms). */
export interface BpmNow { at_ms: number; bpm: number; confidence: number; beat_ms: number }

/** The poll interval, in ms. */
const POLL_MS = 1000;
/** The poll interval while the Tap does not answer, in ms. */
const OFFLINE_MS = 15000;
/** The number of readings to keep: 2 h, as the Tap keeps. */
const KEEP = 7200;
/** The time in ms that a reading is valid around its time. Why: the window is 5 s, and a reading comes each 1 s. */
const HOLD_MS = 5000;
/** The localStorage key of the selected flow. */
const STORE = 'xtm.bpm.flow';

/**
 * The feed: the selected flow, the current reading and the history.
 *
 * Why: one object polls the Tap for all the parts that show the tempo.
 */
class BpmFeed {
  port = 8467;
  /** The selected flow ('' = none). */
  flow = lsGet(STORE) ?? '';
  status = '';
  now: BpmNow | null = null;
  online = false;
  error = '';
  /** The Tap clock minus the browser clock, in ms. */
  skewMs = 0;
  /** [Tap ms, bpm] of the selected flow, oldest first. */
  private history: [number, number][] = [];
  private since = 0;
  private timer: number | null = null;
  private listeners = new Set<() => void>();

  /** Gives the URL of /api/bpm with the query `q`. */
  private url(q = ''): string {
    return `${tapAt(this.port)}/api/bpm${q}`;
  }

  /**
   * The elements that show this feed. The feed polls only while one of them is on the screen (lazy flow, user
   * 2026-12-07: "no watermark visible... why call it?").
   */
  private shownBy: Element[] = [];

  /** Polls while `el` (an element that shows this feed) is on the screen. Why: each caller gives its own element. */
  start(el: Element): void {
    if (!this.shownBy.includes(el)) this.shownBy.push(el);
    if (this.timer !== null) return;
    const tick = () => {
      const wanted = this.shownBy.some((e) => isShown(e));
      (wanted ? this.poll() : Promise.resolve()).finally(() => { this.timer = window.setTimeout(tick, wanted && !this.online ? OFFLINE_MS : POLL_MS); });
    };
    tick();
  }

  /** Calls `fn` after each poll and change. It gives a function that removes `fn`. Why: the views draw again. */
  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Calls each listener. An error in a listener does not stop the others. */
  private emit(): void {
    for (const fn of this.listeners) { try { fn(); } catch { /* An error of the listener itself. */ } }
  }

  /** Sends a POST to /api/bpm. It gives null when it is OK, or the error text. */
  private async post(body: object): Promise<string | null> {
    try {
      const r = await fetch(this.url(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      return r.ok ? null : String(j.error ?? r.status);
    } catch {
      return 'Tap not answering';
    }
  }

  /**
   * Selects `flow` ('' = stop). The Tap stops its watch of the old flow.
   *
   * Why: the BPM module calls it when the user selects a flow. The history starts again.
   */
  async listen(flow: string): Promise<void> {
    const old = this.flow;
    if (old === flow) return;
    this.flow = flow;
    lsSet(STORE, flow);
    this.history = [];
    this.since = 0;
    this.now = null;
    if (old) await this.post({ stop: old });
    this.error = flow ? (await this.post({ flow })) ?? '' : '';
    this.emit();
    this.poll();
  }

  /** Reads the readings since the last poll, and the clock skew. Why: the timer and listen() call it. */
  async poll(): Promise<void> {
    try {
      const r = await fetch(this.url(`?since=${this.since}`), { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      this.online = true;
      if (typeof j.now_ms === 'number') this.skewMs = j.now_ms - Date.now();
      const w = (j.watches ?? []).find((x: any) => x.flow === this.flow);
      if (this.flow && !w) {
        // The Tap restarted, or this browser selected the flow. Start the watch again.
        this.error = (await this.post({ flow: this.flow })) ?? '';
      }
      this.status = w?.status ?? '';
      this.now = w?.now ?? null;
      for (const [at, bpm] of (w?.history ?? []) as [number, number, number][]) {
        if (at > this.since) { this.history.push([at, bpm]); this.since = at; }
      }
      if (this.history.length > KEEP) this.history.splice(0, this.history.length - KEEP);
    } catch {
      this.online = false;
      this.now = null;
    }
    this.emit();
  }

  /**
   * Gives the tempo at the browser time `ms` (the newest reading at or before it), or null.
   *
   * Why: the minute sparkles of the loudness scope burst on the beat of their own minute.
   */
  bpmAt(ms: number): number | null {
    const t = ms + this.skewMs;
    const h = this.history;
    let lo = 0, hi = h.length - 1, hit = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (h[mid][0] <= t) { hit = mid; lo = mid + 1; } else hi = mid - 1;
    }
    // Before the first reading: use the first one, if it is near (the window goes back 5 s).
    if (hit < 0) return h.length && h[0][0] - t <= HOLD_MS ? h[0][1] : null;
    return t - h[hit][0] <= HOLD_MS || (hit + 1 < h.length && h[hit + 1][0] - t <= HOLD_MS) ? h[hit][1] : null;
  }

  /** Gives the position in the beat now, 0 … 1 (null without a tempo). Why: the lamp of the BPM module flashes on the beat. */
  beatPhase(): number | null {
    const n = this.now;
    if (!n || !n.bpm) return null;
    const period = 60000 / n.bpm;
    const since = Date.now() + this.skewMs - n.beat_ms;
    return ((since % period) + period) % period / period;
  }
}

/** The one feed of the page. Why: all the views share it. */
export const bpmFeed = new BpmFeed();
