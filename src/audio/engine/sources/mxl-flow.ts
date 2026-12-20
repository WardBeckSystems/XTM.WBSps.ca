/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * An MXL (Media eXchange Layer) flow as a meter source: it gets the flow's samples from the host (/api/mxl/flow/<id>/pcm) and sends them
 * through the same block processor as a sound card.
 *
 * Why: the XTM-4 needles, the POD-22, the loudness (LUFS (Loudness Units relative to Full Scale)), the phase and the dBFS scope all follow the flow, not only
 * two level numbers. A separate file, because each source has its own file.
 *
 * Used by: src/audio/audio-engine.ts (connectMxlFlow).
 */

import { inserts } from '../inserts';
import { setFeedChannels, peakDecibels, fold51 } from '../surround';
import type { XtmAudioEngine } from '../../audio-engine';
import { syncMeterPause } from '../meter-port';
import { tuneMeterRate } from '../context';

/** The block size in frames. Why: the time constants of the loudness and the ballistics expect this size. */
const BLOCK = 1024;
/** The time between two reads of the flow (milliseconds). */
const POLL_MILLISECONDS = 40;
/** The longest one read may take (milliseconds): a read that never answers would hold the poller busy for good. */
const READ_MILLISECONDS = 2500;
/**
 * No samples for this long (milliseconds): start again from the live end of the flow. Why: after a Tap restart, or a flow that
 * was made again, the cursor can sit past the new ring's end and every read comes back empty; the meters froze until
 * the input was switched away and back (user, 2026-12-19: "it should be constantly looking at the selected meter
 * thing, it was frozen and switch away and back brought it back to life").
 */
const STALE_MILLISECONDS = 3000;

/** The MXL feed that plays: its host, its flow and the function that stops it. */
export interface MxlFlowFeed {
  baseUrl: string;
  flowId: string;
  stop(): void;
}

/**
 * Makes the MXL flow `flowId` on `baseUrl` the meter source: it stops the source now and reads the flow each 40 milliseconds.
 *
 * Why: the router's `MTR` (meter) feeds and the flow lists put a flow on the meters. A 5.1 flow folds to stereo for the needles.
 */
export async function connectMxlFlow(engine: XtmAudioEngine, baseUrl: string, flowId: string, label?: string): Promise<boolean> {
  await engine.ensureContext();
  engine.stopCurrentSource(); // one source at a time: this also stops an earlier feed

  let stopped = false;
  let busy = false;
  let cursor = -1;
  let lastData = performance.now();
  let rate = 48000;
  let pendingLeft = new Float32Array(0);
  let pendingRight = new Float32Array(0);
  const url = `${baseUrl.replace(/\/$/, '')}/api/mxl/flow/${encodeURIComponent(flowId)}/pcm`;

  // Adds samples to the pending samples, and processes each full block.
  const push = (left: Float32Array, right: Float32Array) => {
    const joinedLeft = new Float32Array(pendingLeft.length + left.length); joinedLeft.set(pendingLeft); joinedLeft.set(left, pendingLeft.length);
    const joinedRight = new Float32Array(pendingRight.length + right.length); joinedRight.set(pendingRight); joinedRight.set(right, pendingRight.length);
    let offset = 0;
    while (joinedLeft.length - offset >= BLOCK) {
      // Run the FILTERS / COMPRESSOR modules of this input. An MXL feed reaches the meters without the graph.
      inserts.processBlock(joinedLeft.subarray(offset, offset + BLOCK), joinedRight.subarray(offset, offset + BLOCK), rate);
      engine.processAudioBlockBuffers(joinedLeft.subarray(offset, offset + BLOCK), joinedRight.subarray(offset, offset + BLOCK));
      offset += BLOCK;
    }
    pendingLeft = joinedLeft.slice(offset);
    pendingRight = joinedRight.slice(offset);
  };

  // Reads the new samples since the cursor (at most 9600 frames).
  const tick = async () => {
    if (stopped || busy) return;
    busy = true;
    // the watchdog: no samples for STALE_MS → read from the live end again
    if (performance.now() - lastData > STALE_MILLISECONDS) { cursor = -1; lastData = performance.now(); }
    const ac = new AbortController();
    const cut = window.setTimeout(() => ac.abort(), READ_MILLISECONDS);
    try {
      const response = await fetch(`${url}?since=${cursor}&max=9600`, { cache: 'no-store', signal: ac.signal });
      if (stopped) return;
      if (!response.ok) return;
      const next = Number(response.headers.get('X-Cursor'));
      const channelCount = Math.max(1, Number(response.headers.get('X-Channels')) || 2);
      rate = Number(response.headers.get('X-Sample-Rate')) || rate;
      if (rate !== engine.mxlRate) {
        engine.mxlRate = rate;
        tuneMeterRate(engine); // the ballistics and the loudness follow the flow's rate (#77)
      }
      const frames = Number(response.headers.get('X-Frames')) || 0;
      if (Number.isFinite(next)) cursor = next;
      if (frames > 0) {
        lastData = performance.now();
        const all = new Float32Array(await response.arrayBuffer());
        const channelOf = (channel: number) => all.subarray(channel * frames, (channel + 1) * frames);
        // Each channel goes to the 5.1 strip. A 5.1 flow folds to stereo for the needles (ITU (International Telecommunication Union)). Other flows give L / R.
        setFeedChannels(Array.from({ length: Math.min(channelCount, 6) }, (_, channel) => peakDecibels(channelOf(channel))));
        let left: Float32Array = channelOf(0);
        let right: Float32Array = channelCount > 1 ? channelOf(1) : left;
        if (channelCount === 6) [left, right] = fold51(channelOf(0), channelOf(1), channelOf(2), channelOf(4), channelOf(5));
        if (!stopped) push(left, right);
      }
    } catch (_) {
      // The host is not reachable. Try again at the next tick. The meters show silence.
    } finally {
      window.clearTimeout(cut);
      busy = false;
    }
  };

  const timer = window.setInterval(tick, POLL_MILLISECONDS);
  tick();

  engine.mxlFeed = {
    baseUrl,
    flowId,
    stop() {
      stopped = true;
      window.clearInterval(timer);
    },
  };
  syncMeterPause(engine); // the worklet posts nothing while the flow feeds the meters (XTM (Ward-Beck XTM console)#80)
  tuneMeterRate(engine); // the coefficients for the flow's rate, also while the context is suspended (#77)
  engine.sourceType = 'mxl';
  engine.activeDeviceId = null;
  if (engine.onStatusChange) engine.onStatusChange({ type: 'mxl', label: label || flowId, flowId });
  return true;
}
