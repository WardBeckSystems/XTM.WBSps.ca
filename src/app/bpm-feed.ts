/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */

import { isShown } from '../modules/visible-loop';
/**
 * Tempo feed from the Ward-Beck Audio Tap (GET/POST /api/bpm, app apps/bpm): the BPM of one flow,
 * measured over its last 5 seconds, and the history of it (one reading a second).
 *
 * The BPM module in the Logging rack picks the flow (views/bpm-module.ts); the loudness scope's minute
 * sparkles burst on the beat of the tempo heard at their own minute (dbfs/minute-markers.ts, bpmAt).
 */

export interface BpmNow { at_ms: number; bpm: number; confidence: number; beat_ms: number }

const POLL_MS = 1000;
const OFFLINE_MS = 15000;
/** Two hours of readings, as the Tap keeps. */
const KEEP = 7200;
/** A reading stands for this long around its moment (the window is 5 s, read every second). */
const HOLD_MS = 5000;
const STORE = 'xtm.bpm.flow';

class BpmFeed {
  port = 8467;
  /** The flow listened to ('' = none). */
  flow = localStorage.getItem(STORE) ?? '';
  status = '';
  now: BpmNow | null = null;
  online = false;
  error = '';
  /** Tap clock minus browser clock (ms). */
  skewMs = 0;
  /** [Tap ms, bpm] of the flow listened to, oldest first. */
  private history: [number, number][] = [];
  private since = 0;
  private timer: number | null = null;
  private listeners = new Set<() => void>();

  private url(q = ''): string {
    return `http://localhost:${this.port}/api/bpm${q}`;
  }

  /** what shows this feed: it is asked for only while one of them is on screen (lazy flow, user 2026-12-07: "no
   *  watermark visible... why call it?") */
  private shownBy: Element[] = [];

  /** Poll while `el` (what draws this feed) is on screen; each caller passes its own. */
  start(el: Element): void {
    if (!this.shownBy.includes(el)) this.shownBy.push(el);
    if (this.timer !== null) return;
    const tick = () => {
      const wanted = this.shownBy.some((e) => isShown(e));
      (wanted ? this.poll() : Promise.resolve()).finally(() => { this.timer = window.setTimeout(tick, wanted && !this.online ? OFFLINE_MS : POLL_MS); });
    };
    tick();
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) { try { fn(); } catch { /* a listener's own fault */ } }
  }

  private async post(body: object): Promise<string | null> {
    try {
      const r = await fetch(this.url(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      return r.ok ? null : String(j.error ?? r.status);
    } catch {
      return 'Tap not answering';
    }
  }

  /** Listen to `flow` ('' = stop): the Tap's watch of the old one ends. */
  async listen(flow: string): Promise<void> {
    const old = this.flow;
    if (old === flow) return;
    this.flow = flow;
    localStorage.setItem(STORE, flow);
    this.history = [];
    this.since = 0;
    this.now = null;
    if (old) await this.post({ stop: old });
    this.error = flow ? (await this.post({ flow })) ?? '' : '';
    this.emit();
    this.poll();
  }

  async poll(): Promise<void> {
    try {
      const r = await fetch(this.url(`?since=${this.since}`), { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      this.online = true;
      if (typeof j.now_ms === 'number') this.skewMs = j.now_ms - Date.now();
      const w = (j.watches ?? []).find((x: any) => x.flow === this.flow);
      if (this.flow && !w) {
        // the Tap restarted, or this browser chose the flow: watch it again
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

  /** The tempo heard at browser time `ms` (the newest reading at or before it), or null. */
  bpmAt(ms: number): number | null {
    const t = ms + this.skewMs;
    const h = this.history;
    let lo = 0, hi = h.length - 1, hit = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (h[mid][0] <= t) { hit = mid; lo = mid + 1; } else hi = mid - 1;
    }
    // before the first reading: the first one, if it is close (the window reaches back 5 s)
    if (hit < 0) return h.length && h[0][0] - t <= HOLD_MS ? h[0][1] : null;
    return t - h[hit][0] <= HOLD_MS || (hit + 1 < h.length && h[hit + 1][0] - t <= HOLD_MS) ? h[hit][1] : null;
  }

  /** 0 … 1 since the last beat, now (null without a tempo): the module's lamp. */
  beatPhase(): number | null {
    const n = this.now;
    if (!n || !n.bpm) return null;
    const period = 60000 / n.bpm;
    const since = Date.now() + this.skewMs - n.beat_ms;
    return ((since % period) + period) % period / period;
  }
}

export const bpmFeed = new BpmFeed();
