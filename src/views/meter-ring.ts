/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The 10 s ring of the VU meter, kept in the browser. It holds min/max bins of the audio that the meters read.
 *
 * Why a separate file: the Audio Flux Capacitor must draw the meter audio with or without the Tap. This file gives the
 * audio in the shape of a /api/mxl/rings flow. data-stream-view.ts uses it.
 * - The audio comes after the trim and the HPF (the sample tap, or the metered blocks).
 * - The write head is the audio clock (AudioContext.currentTime).
 * - The meter read head is behind the write head by the output latency.
 */

import { readSampleTap } from './dbfs/sample-tap';

/** The length of the ring, in s. */
const RING_S = 10;
/** The number of min/max bins in the ring. Why: the eye draws one bin for each degree. */
const BINS = 360;

/**
 * The browser ring of the VU meter audio.
 *
 * Why: the eye reads rings in the /api/mxl/rings shape. This class gives the VU meter audio in that shape.
 */
export class MeterRing {
  private max: Float32Array[] = [new Float32Array(BINS), new Float32Array(BINS)];
  private min: Float32Array[] = [new Float32Array(BINS), new Float32Array(BINS)];
  private lastFrame = -1;
  private ctx: AudioContext | null = null;
  private flow: any = null;

  /**
   * Writes the blocks that the meters measure (XtmAudioEngine.blockTaps) into the ring as they come.
   *
   * Why: the sample tap needs a running AudioContext, and the blocks do not (user, 2026-12-05: "why doesnt the eye
   * display it … but the sphere does").
   */
  private pos = 0;
  private rate = 0;
  private pushedAt = 0;
  readonly push = (l: Float32Array, r: Float32Array, rate: number): void => {
    if (rate !== this.rate) { this.rate = rate; this.pos = 0; this.clear(); }
    const len = RING_S * rate, perBin = len / BINS;
    for (let i = 0; i < l.length; i++) {
      const p = this.pos % len, b = Math.floor(p / perBin);
      if (p % perBin < 1) { this.max[0][b] = this.max[1][b] = this.min[0][b] = this.min[1][b] = 0; }
      const lv = l[i], rv = r[i];
      if (lv > this.max[0][b]) this.max[0][b] = lv; else if (lv < this.min[0][b]) this.min[0][b] = lv;
      if (rv > this.max[1][b]) this.max[1][b] = rv; else if (rv < this.min[1][b]) this.min[1][b] = rv;
      this.pos++;
    }
    this.pushedAt = performance.now();
  };

  /**
   * Adds the new samples into the ring and gives the ring as a flow. Gives null when no audio graph runs.
   *
   * Why: the eye calls it each frame. The metered blocks have priority while they come (less than 1 s old).
   */
  update(engine: any, label: string): any | null {
    // Use the metered blocks while they come.
    if (this.pushedAt && performance.now() - this.pushedAt < 1000) {
      const len = RING_S * this.rate, head = this.pos % len;
      this.ctx = null;
      return (this.flow = {
        flow_id: 'xtm-vu-meter', kind: 'meter', label, sample_rate: this.rate, channel_count: 2, buffer_length: len,
        write_head: head, meter_head: head, packet_frames: 128,
        channels: [0, 1].map((c) => ({ max: this.max[c], min: this.min[c] })),
      });
    }
    const tap = readSampleTap(engine);
    const ctx: AudioContext | null = engine?.ctx || null;
    if (!tap || !ctx || ctx.state !== 'running') return this.flow && this.ctx === ctx ? this.flow : null;
    if (ctx !== this.ctx) { this.ctx = ctx; this.lastFrame = -1; this.clear(); }

    const sr = tap.rate;
    const len = RING_S * sr;
    const perBin = len / BINS;
    const now = Math.floor(ctx.currentTime * sr);
    const n = tap.l.length;
    // Only the newest samples are new. A long gap (for example, a hidden tab) starts the ring again.
    let fresh = this.lastFrame < 0 ? n : now - this.lastFrame;
    if (fresh > len) { this.clear(); fresh = n; }
    fresh = Math.min(fresh, n);
    for (let i = n - fresh; i < n; i++) {
      const pos = (((now - (n - 1 - i)) % len) + len) % len;
      const b = Math.floor(pos / perBin);
      // The first frame of a bin clears the values of the last lap.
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
      packet_frames: 128, // The Web Audio render quantum.
      channels: [0, 1].map((c) => ({ max: this.max[c], min: this.min[c] })),
    };
    return this.flow;
  }

  /** Sets all bins to 0. Why: a new rate or a new audio context makes the old bins wrong. */
  private clear(): void {
    for (const a of [...this.max, ...this.min]) a.fill(0);
  }
}
