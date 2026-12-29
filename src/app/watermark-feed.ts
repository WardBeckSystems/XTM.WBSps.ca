/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Nielsen watermark feed from the Ward-Beck Audio Tap (GET/POST /api/watermark, app apps/watermark, decoders in
 * WardBeckSystems/Ward-Beck-Watermark).
 *
 * Why it is a separate file: more than one part shares one feed. A watch is one input to the decoder:
 * - an MXL (Media eXchange Layer) or receiver flow (with Nielsen's licensed PCM (Pulse-Code Modulation) decoder, when it is installed beside the Tap), or
 * - an HLS (HTTP (HyperText Transfer Protocol) Live Streaming) stream (Nielsen ID3 tags).
 * The detections show as markers on the loudness scope (SUB MODULE - Loudness.WBSps.ca/web/dbfs/watermark-marks.ts). The data tab
 * selects the inputs (src/views/watermark-box.ts). src/modules/nielsen-rack.ts also uses it.
 */

import { isShown } from '../modules/visible-loop';
import { tapAt } from '../core/tap-base';

/** One detection, as the Tap sends it. `at_ms` is on the Tap clock. */
export interface WatermarkDetection {
  kind: 'id3' | 'pcm' | string;
  system: string;
  code: string;
  fields: string[];
  'offset_s': number | null;
  confidence: number | null;
  'at_ms': number;
  watch: string;
}

/** One watch (one input to the decoder), as the Tap sends it. */
export interface WatermarkWatch {
  id: string;
  kind: 'flow' | 'hls' | string;
  source: string;
  status: string;
  found: number;
}

/** The state of the PCM decoder: found or not, and where the Tap looked for it. */
export interface WatermarkDecoder {
  pcm: boolean;
  name?: string;
  path?: string;
  why?: string;
  search?: string[];
}

/** The poll interval, in milliseconds. */
const POLL_MILLISECONDS = 2000;
/** The poll interval while the Tap does not answer, in milliseconds. */
const OFFLINE_MILLISECONDS = 15000;
/** The number of detections to keep. */
const KEEP = 500;

/**
 * The feed: the decoder, the watches and the detections.
 *
 * Why: one object polls the Tap for all the parts that show the watermarks.
 */
class WatermarkFeed {
  port = 8467;
  decoder: WatermarkDecoder | null = null;
  watches: WatermarkWatch[] = [];
  found: WatermarkDetection[] = [];
  /** True while the Tap answers /api/watermark. */
  online = false;
  /** The Tap clock minus the browser clock, in milliseconds. Why: the markers show at the time when the Tap found them. */
  skewMilliseconds = 0;
  private since = 0;
  private timer: number | null = null;
  private listeners = new Set<() => void>();

  /** Gives the URL (Uniform Resource Locator) of /api/watermark with `path`. */
  private url(path = ''): string {
    return `${tapAt(this.port)}/api/watermark${path}`;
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

  /** Calls `fn` after each poll. It gives a function that removes `fn`. Why: the views draw again. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Calls each listener. An error in a listener does not stop the others. */
  private emit(): void {
    for (const listener of this.listeners) { try { listener(); } catch { /* An error of the listener itself. */ } }
  }

  /** Reads the decoder, the watches and the new detections, and the clock skew. Why: the timer and watch() call it. */
  async poll(): Promise<void> {
    try {
      const response = await fetch(this.url(`?since=${this.since}`), { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      const reply = await response.json();
      this.online = true;
      this.decoder = reply.decoder ?? null;
      this.watches = Array.isArray(reply.watches) ? reply.watches : [];
      if (typeof reply.now_ms === 'number') this.skewMilliseconds = reply.now_ms - Date.now();
      const fresh: WatermarkDetection[] = Array.isArray(reply.found) ? reply.found : [];
      if (fresh.length) {
        this.found.push(...fresh);
        if (this.found.length > KEEP) this.found.splice(0, this.found.length - KEEP);
        this.since = Math.max(this.since, ...fresh.map((detection) => detection.at_ms));
      }
    } catch {
      this.online = false;
    }
    this.emit();
  }

  /** Gives the detections of the last `spanMs`, on the browser clock. Why: the scope shows only its time span. */
  recent(spanMilliseconds: number): WatermarkDetection[] {
    const cut = Date.now() + this.skewMilliseconds - spanMilliseconds;
    return this.found.filter((detection) => detection.at_ms >= cut);
  }

  /** Gives the time of a detection on the browser clock. Why: the scope places the marker with it. */
  localMilliseconds(detection: WatermarkDetection): number {
    return detection.at_ms - this.skewMilliseconds;
  }

  /**
   * Starts or stops a watch (POST: `flow`, `hls` or `stop`). It gives null when it is OK, or the error text.
   *
   * Why: the data tab adds and removes the inputs of the decoder.
   */
  async watch(body: { flow?: string; hls?: string; stop?: string }): Promise<string | null> {
    try {
      const response = await fetch(this.url(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => ({}));
      await this.poll();
      return response.ok ? null : String(reply.error || response.status);
    } catch (failure) {
      return 'Tap not answering on :' + this.port;
    }
  }

  /** Gives a short name of a watch's source (the flow id, or the host and file of the playlist). Why: the markers show it. */
  sourceName(watchId: string): string {
    const watch = this.watches.find((candidate) => candidate.id === watchId);
    const source = watch?.source ?? watchId.replace(/^\w+:/, '');
    if (/^https?:\/\//.test(source)) {
      try { const address = new URL(source); return `${address.host}${address.pathname.split('/').slice(-1)[0] ? '/' + address.pathname.split('/').slice(-1)[0] : ''}`; } catch { return source; }
    }
    return source;
  }
}

/** The one feed of the page. Why: all the views share it. */
export const watermarkFeed = new WatermarkFeed();
