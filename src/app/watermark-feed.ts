/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */

import { isShown } from '../modules/visible-loop';
/**
 * Nielsen watermark feed from the Ward-Beck Audio Tap (GET/POST /api/watermark, app
 * apps/watermark, decoders in WardBeckSystems/Ward-Beck-Watermark).
 *
 * A watch is one input to the decoder: any MXL / receiver flow (Nielsen's licensed PCM decoder,
 * when installed beside the Tap) or an HLS stream (Nielsen ID3 tags). What it finds lands on the
 * loudness scope as markers (dbfs/watermark-marks.ts); the data tab chooses the inputs
 * (views/watermark-box.ts).
 */

export interface WatermarkDetection {
  kind: 'id3' | 'pcm' | string;
  system: string;
  code: string;
  fields: string[];
  offset_s: number | null;
  confidence: number | null;
  at_ms: number;
  watch: string;
}

export interface WatermarkWatch {
  id: string;
  kind: 'flow' | 'hls' | string;
  source: string;
  status: string;
  found: number;
}

export interface WatermarkDecoder {
  pcm: boolean;
  name?: string;
  path?: string;
  why?: string;
  search?: string[];
}

const POLL_MS = 2000;
/** While the Tap is not answering. */
const OFFLINE_MS = 15000;
const KEEP = 500;

class WatermarkFeed {
  port = 8467;
  decoder: WatermarkDecoder | null = null;
  watches: WatermarkWatch[] = [];
  found: WatermarkDetection[] = [];
  /** Is the Tap answering /api/watermark? */
  online = false;
  /** Tap clock minus browser clock (ms), so markers sit where the Tap found them. */
  skewMs = 0;
  private since = 0;
  private timer: number | null = null;
  private listeners = new Set<() => void>();

  private url(path = ''): string {
    return `http://localhost:${this.port}/api/watermark${path}`;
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

  async poll(): Promise<void> {
    try {
      const r = await fetch(this.url(`?since=${this.since}`), { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      this.online = true;
      this.decoder = j.decoder ?? null;
      this.watches = Array.isArray(j.watches) ? j.watches : [];
      if (typeof j.now_ms === 'number') this.skewMs = j.now_ms - Date.now();
      const fresh: WatermarkDetection[] = Array.isArray(j.found) ? j.found : [];
      if (fresh.length) {
        this.found.push(...fresh);
        if (this.found.length > KEEP) this.found.splice(0, this.found.length - KEEP);
        this.since = Math.max(this.since, ...fresh.map((d) => d.at_ms));
      }
    } catch {
      this.online = false;
    }
    this.emit();
  }

  /** Detections found within the last `spanMs`, on the browser's clock. */
  recent(spanMs: number): WatermarkDetection[] {
    const cut = Date.now() + this.skewMs - spanMs;
    return this.found.filter((d) => d.at_ms >= cut);
  }

  /** Browser-clock time of a detection. */
  localMs(d: WatermarkDetection): number {
    return d.at_ms - this.skewMs;
  }

  async watch(body: { flow?: string; hls?: string; stop?: string }): Promise<string | null> {
    try {
      const r = await fetch(this.url(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      await this.poll();
      return r.ok ? null : String(j.error || r.status);
    } catch (e) {
      return 'Tap not answering on :' + this.port;
    }
  }

  /** Short name of a watch's source (flow id, or the playlist's host and file). */
  sourceName(watchId: string): string {
    const w = this.watches.find((x) => x.id === watchId);
    const src = w?.source ?? watchId.replace(/^\w+:/, '');
    if (/^https?:\/\//.test(src)) {
      try { const u = new URL(src); return `${u.host}${u.pathname.split('/').slice(-1)[0] ? '/' + u.pathname.split('/').slice(-1)[0] : ''}`; } catch { return src; }
    }
    return src;
  }
}

export const watermarkFeed = new WatermarkFeed();
