/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The tempo feed from the Ward-Beck Audio Tap (GET/POST /api/bpm, app apps/bpm): the BPM of one flow, measured over
 * its last 5 s, and its history (one reading each 1 s).
 *
 * Why it is a separate file: two parts share one feed. The BPM module of the Logging rack selects the flow
 * (src/views/bpm-module.ts). The minute sparkles of the loudness scope burst on the beat of the tempo at their own
 * minute (SUB MODULE - Loudness.WBSps.ca/web/dbfs/minute-markers.ts, bpmAt).
 */

import { isShown } from '../modules/visible-loop';
import { tapAt } from '../core/tap-base';
import { lsGet, lsSet } from './lamp-mode';

/** The current reading: its time (Tap milliseconds), the BPM, the confidence and the time of the last beat (Tap milliseconds). */
export interface BpmNow { 'at_ms': number; bpm: number; confidence: number; 'beat_ms': number }

/** The poll interval, in milliseconds. */
const POLL_MILLISECONDS = 1000;
/** The poll interval while the Tap does not answer, in milliseconds. */
const OFFLINE_MILLISECONDS = 15000;
/** The number of readings to keep: 2 h, as the Tap keeps. */
const KEEP = 7200;
/** The time in milliseconds that a reading is valid around its time. Why: the window is 5 s, and a reading comes each 1 s. */
const HOLD_MILLISECONDS = 5000;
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
  /** The Tap clock minus the browser clock, in milliseconds. */
  skewMilliseconds = 0;
  /** [Tap milliseconds, bpm] of the selected flow, oldest first. */
  private history: [number, number][] = [];
  private since = 0;
  private timer: number | null = null;
  private listeners = new Set<() => void>();

  /** Gives the URL (Uniform Resource Locator) of /api/bpm with the query `q`. */
  private url(query = ''): string {
    return `${tapAt(this.port)}/api/bpm${query}`;
  }

  /**
   * The elements that show this feed. The feed polls only while one of them is on the screen (lazy flow, user
   * 2026-12-07: "no watermark visible... why call it?").
   */
  private shownBy: Element[] = [];

  /** Polls while `el` (an element that shows this feed) is on the screen. Why: each caller gives its own element. */
  start(element: Element): void {
    if (!this.shownBy.includes(element)) this.shownBy.push(element);
    if (this.timer !== null) return;
    const tick = () => {
      const wanted = this.shownBy.some((shownElement) => isShown(shownElement));
      (wanted ? this.poll() : Promise.resolve()).finally(() => { this.timer = window.setTimeout(tick, wanted && !this.online ? OFFLINE_MILLISECONDS : POLL_MILLISECONDS); });
    };
    tick();
  }

  /** Calls `fn` after each poll and change. It gives a function that removes `fn`. Why: the views draw again. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Calls each listener. An error in a listener does not stop the others. */
  private emit(): void {
    for (const listener of this.listeners) { try { listener(); } catch { /* An error of the listener itself. */ } }
  }

  /** Sends a POST to /api/bpm. It gives null when it is OK, or the error text. */
  private async post(body: object): Promise<string | null> {
    try {
      const response = await fetch(this.url(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => ({}));
      return response.ok ? null : String(reply.error ?? response.status);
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
      const response = await fetch(this.url(`?since=${this.since}`), { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      const reply = await response.json();
      this.online = true;
      if (typeof reply.now_ms === 'number') this.skewMilliseconds = reply.now_ms - Date.now();
      const watch = (reply.watches ?? []).find((candidate: any) => candidate.flow === this.flow);
      if (this.flow && !watch) {
        // The Tap restarted, or this browser selected the flow. Start the watch again.
        this.error = (await this.post({ flow: this.flow })) ?? '';
      }
      this.status = watch?.status ?? '';
      this.now = watch?.now ?? null;
      for (const [at, bpm] of (watch?.history ?? []) as [number, number, number][]) {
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
  bpmAt(milliseconds: number): number | null {
    const tapTime = milliseconds + this.skewMilliseconds;
    const history = this.history;
    let low = 0, high = history.length - 1, hit = -1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (history[mid][0] <= tapTime) { hit = mid; low = mid + 1; } else high = mid - 1;
    }
    // Before the first reading: use the first one, if it is near (the window goes back 5 s).
    if (hit < 0) return history.length && history[0][0] - tapTime <= HOLD_MILLISECONDS ? history[0][1] : null;
    return tapTime - history[hit][0] <= HOLD_MILLISECONDS || (hit + 1 < history.length && history[hit + 1][0] - tapTime <= HOLD_MILLISECONDS) ? history[hit][1] : null;
  }

  /** Gives the position in the beat now, 0 … 1 (null without a tempo). Why: the lamp of the BPM module flashes on the beat. */
  beatPhase(): number | null {
    const now = this.now;
    if (!now || !now.bpm) return null;
    const period = 60000 / now.bpm;
    const since = Date.now() + this.skewMilliseconds - now.beat_ms;
    return ((since % period) + period) % period / period;
  }
}

/** The one feed of the page. Why: all the views share it. */
export const bpmFeed = new BpmFeed();
