/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/* The VU meter's own 10-second ring, kept in the browser: min/max bins of the audio the
 * meters read (post trim + HPF, via the sample tap), shaped like a /api/mxl/rings flow so the
 * Scanalyzer eye draws it with or without the Tap running. The write head is the audio
 * clock (AudioContext.currentTime); the meter read head trails it by the output latency. */

import { readSampleTap } from './dbfs/sample-tap';

const RING_S = 10;
const BINS = 360;

export class MeterRing {
  private max: Float32Array[] = [new Float32Array(BINS), new Float32Array(BINS)];
  private min: Float32Array[] = [new Float32Array(BINS), new Float32Array(BINS)];
  private lastFrame = -1;
  private ctx: AudioContext | null = null;
  private flow: any = null;

  /** Fold the samples written since the last call into the ring; null when no audio graph runs. */
  update(engine: any, label: string): any | null {
    const tap = readSampleTap(engine);
    const ctx: AudioContext | null = engine?.ctx || null;
    if (!tap || !ctx || ctx.state !== 'running') return this.flow && this.ctx === ctx ? this.flow : null;
    if (ctx !== this.ctx) { this.ctx = ctx; this.lastFrame = -1; this.clear(); }

    const sr = tap.rate;
    const len = RING_S * sr;
    const perBin = len / BINS;
    const now = Math.floor(ctx.currentTime * sr);
    const n = tap.l.length;
    // Only the newest samples are new; a long gap (tab hidden) starts the ring over.
    let fresh = this.lastFrame < 0 ? n : now - this.lastFrame;
    if (fresh > len) { this.clear(); fresh = n; }
    fresh = Math.min(fresh, n);
    for (let i = n - fresh; i < n; i++) {
      const pos = (((now - (n - 1 - i)) % len) + len) % len;
      const b = Math.floor(pos / perBin);
      // Entering a bin's first frame wipes what the last lap left there
      if (pos % perBin < 1) { this.max[0][b] = this.max[1][b] = this.min[0][b] = this.min[1][b] = 0; }
      const l = tap.l[i], r = tap.r[i];
      if (l > this.max[0][b]) this.max[0][b] = l; else if (l < this.min[0][b]) this.min[0][b] = l;
      if (r > this.max[1][b]) this.max[1][b] = r; else if (r < this.min[1][b]) this.min[1][b] = r;
    }
    this.lastFrame = now;

    const head = ((now % len) + len) % len;
    const lag = Math.round(((ctx as any).outputLatency || ctx.baseLatency || 0) * sr);
    this.flow = {
      flow_id: 'xtm-vu-meter',
      kind: 'meter',
      label,
      sample_rate: sr,
      channel_count: 2,
      buffer_length: len,
      write_head: head,
      meter_head: (head - lag + len) % len,
      packet_frames: 128, // Web Audio render quantum
      channels: [0, 1].map((c) => ({ max: this.max[c], min: this.min[c] })),
    };
    return this.flow;
  }

  private clear(): void {
    for (const a of [...this.max, ...this.min]) a.fill(0);
  }
}
