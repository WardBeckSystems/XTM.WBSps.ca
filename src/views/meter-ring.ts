/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The 10 s ring of the VU (Volume Unit) meter, kept in the browser. It holds min/max bins of the audio that the meters read.
 *
 * Why a separate file: the Audio Flux Capacitor must draw the meter audio with or without the Tap. This file gives the
 * audio in the shape of a /api/mxl/rings flow. data-stream-view.ts uses it.
 * - The audio comes after the trim and the HPF (High-Pass Filter) (the sample tap, or the metered blocks).
 * - The write head is the audio clock (AudioContext.currentTime).
 * - The meter read head is behind the write head by the output latency.
 */

import { readSampleTap } from './dbfs/sample-tap';

/** The length of the ring, in s. */
const RING_SECONDS = 10;
/** The number of min/max bins in the ring. Why: the eye draws one bin for each degree. */
const BINS = 360;

/**
 * The browser ring of the VU meter audio.
 *
 * Why: the eye reads rings in the /api/mxl/rings shape. This class gives the VU meter audio in that shape.
 */
export class MeterRing {
  private maximumBins: Float32Array[] = [new Float32Array(BINS), new Float32Array(BINS)];
  private minimumBins: Float32Array[] = [new Float32Array(BINS), new Float32Array(BINS)];
  private lastFrame = -1;
  private context: AudioContext | null = null;
  private flow: any = null;

  /**
   * Writes the blocks that the meters measure (XtmAudioEngine.blockTaps) into the ring as they come.
   *
   * Why: the sample tap needs a running AudioContext, and the blocks do not (user, 2026-12-05: "why doesnt the eye
   * display it … but the sphere does").
   */
  private position = 0;
  private rate = 0;
  private pushedAt = 0;
  readonly push = (left: Float32Array, right: Float32Array, rate: number): void => {
    if (rate !== this.rate) { this.rate = rate; this.position = 0; this.clear(); }
    const ringLength = RING_SECONDS * rate, perBin = ringLength / BINS;
    for (let sampleIndex = 0; sampleIndex < left.length; sampleIndex++) {
      const position = this.position % ringLength, bin = Math.floor(position / perBin);
      if (position % perBin < 1) { this.maximumBins[0][bin] = this.maximumBins[1][bin] = this.minimumBins[0][bin] = this.minimumBins[1][bin] = 0; }
      const leftValue = left[sampleIndex], rightValue = right[sampleIndex];
      if (leftValue > this.maximumBins[0][bin]) this.maximumBins[0][bin] = leftValue; else if (leftValue < this.minimumBins[0][bin]) this.minimumBins[0][bin] = leftValue;
      if (rightValue > this.maximumBins[1][bin]) this.maximumBins[1][bin] = rightValue; else if (rightValue < this.minimumBins[1][bin]) this.minimumBins[1][bin] = rightValue;
      this.position++;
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
      const heldLength = RING_SECONDS * this.rate, head = this.position % heldLength;
      this.context = null;
      return (this.flow = {
        flow_id: 'xtm-vu-meter', kind: 'meter', label, sample_rate: this.rate, channel_count: 2, buffer_length: heldLength,
        write_head: head, meter_head: head, packet_frames: 128,
        channels: [0, 1].map((channel) => ({ max: this.maximumBins[channel], min: this.minimumBins[channel] })),
      });
    }
    const tap = readSampleTap(engine);
    const context: AudioContext | null = engine?.audioContext || null;
    if (!tap || !context || context.state !== 'running') return this.flow && this.context === context ? this.flow : null;
    if (context !== this.context) { this.context = context; this.lastFrame = -1; this.clear(); }

    const sampleRate = tap.rate;
    const ringLength = RING_SECONDS * sampleRate;
    const perBin = ringLength / BINS;
    const now = Math.floor(context.currentTime * sampleRate);
    const sampleCount = tap.left.length;
    // Only the newest samples are new. A long gap (for example, a hidden tab) starts the ring again.
    let fresh = this.lastFrame < 0 ? sampleCount : now - this.lastFrame;
    if (fresh > ringLength) { this.clear(); fresh = sampleCount; }
    fresh = Math.min(fresh, sampleCount);
    for (let sampleIndex = sampleCount - fresh; sampleIndex < sampleCount; sampleIndex++) {
      const position = (((now - (sampleCount - 1 - sampleIndex)) % ringLength) + ringLength) % ringLength;
      const bin = Math.floor(position / perBin);
      // The first frame of a bin clears the values of the last lap.
      if (position % perBin < 1) { this.maximumBins[0][bin] = this.maximumBins[1][bin] = this.minimumBins[0][bin] = this.minimumBins[1][bin] = 0; }
      const leftValue = tap.left[sampleIndex], rightValue = tap.right[sampleIndex];
      if (leftValue > this.maximumBins[0][bin]) this.maximumBins[0][bin] = leftValue; else if (leftValue < this.minimumBins[0][bin]) this.minimumBins[0][bin] = leftValue;
      if (rightValue > this.maximumBins[1][bin]) this.maximumBins[1][bin] = rightValue; else if (rightValue < this.minimumBins[1][bin]) this.minimumBins[1][bin] = rightValue;
    }
    this.lastFrame = now;

    const head = ((now % ringLength) + ringLength) % ringLength;
    const lag = Math.round(((context as any).outputLatency || context.baseLatency || 0) * sampleRate);
    this.flow = {
      flow_id: 'xtm-vu-meter',
      kind: 'meter',
      label,
      sample_rate: sampleRate,
      channel_count: 2,
      buffer_length: ringLength,
      write_head: head,
      meter_head: (head - lag + ringLength) % ringLength,
      packet_frames: 128, // The Web Audio render quantum.
      channels: [0, 1].map((channel) => ({ max: this.maximumBins[channel], min: this.minimumBins[channel] })),
    };
    return this.flow;
  }

  /** Sets all bins to 0. Why: a new rate or a new audio context makes the old bins wrong. */
  private clear(): void {
    for (const bins of [...this.maximumBins, ...this.minimumBins]) bins.fill(0);
  }
}
