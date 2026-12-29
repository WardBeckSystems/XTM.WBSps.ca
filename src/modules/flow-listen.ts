/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LISTEN: plays one MXL (Media eXchange Layer) flow of the Tap on this computer's sound card, its first channel left, its second right.
 *
 * Why: the UDT-5701 has a LISTEN key for its LTC (Linear Timecode), counter A left and counter B right (user, 2026-12-19: "there should
 * be a button that allows the user to listen via a sound card to the LTC"). The shell holds it, so any module can have
 * a LISTEN key (a module does not import another module).
 *
 * How: it reads the flow's new samples every 40 milliseconds (GET /api/mxl/flow/<id>/pcm?since=…, the read the meters use) and
 * plays them 150 milliseconds behind, block after block, in its own AudioContext (apart from the meters' one). Its own watchdog:
 * a read that hangs is cut after 2.5 s, and 3 s with no samples starts again from the live end of the flow.
 *
 * Used by: SUB MODULE - Timer.WBSps.ca/web/index.ts (UDT-5701 LISTEN).
 */

import { tapBase } from '../core/tap-base';

/** The flow that plays now, or null. */
let now: { flow: string; stop(): void } | null = null;
const change = new Set<() => void>();

/** Gives the flow that LISTEN plays now ('' for none). */
export function listening(): string {
  return now?.flow ?? '';
}

/** Calls `fn` when LISTEN starts or stops. */
export function onListen(listener: () => void): () => void {
  change.add(listener);
  return () => change.delete(listener);
}

/** Stops LISTEN. */
export function stopListen(): void {
  now?.stop();
  now = null;
  change.forEach((listener) => listener());
}

/** Plays flow `flow` (stops any other). Must be called from a click: the browser lets sound start only on a gesture. */
export function listen(flow: string): void {
  stopListen();
  const audioContext = new AudioContext({ latencyHint: 'interactive' });
  void audioContext.resume();
  const url = `${tapBase()}/api/mxl/flow/${encodeURIComponent(flow)}/pcm`;
  let cursor = -1, busy = false, stopped = false, at = 0, last = performance.now();
  const tick = async () => {
    if (stopped || busy) return;
    busy = true;
    if (performance.now() - last > 3000) { cursor = -1; last = performance.now(); }
    const ac = new AbortController(), cut = window.setTimeout(() => ac.abort(), 2500);
    try {
      const response = await fetch(`${url}?since=${cursor}&max=9600`, { cache: 'no-store', signal: ac.signal });
      if (stopped || !response.ok) return;
      const next = Number(response.headers.get('X-Cursor'));
      const channelCount = Math.max(1, Number(response.headers.get('X-Channels')) || 1);
      const rate = Number(response.headers.get('X-Sample-Rate')) || 48000;
      const frames = Number(response.headers.get('X-Frames')) || 0;
      if (Number.isFinite(next)) cursor = next;
      if (frames <= 0) return;
      last = performance.now();
      const all = new Float32Array(await response.arrayBuffer());
      if (stopped) return;
      const audioBuffer = audioContext.createBuffer(2, frames, rate);
      audioBuffer.copyToChannel(all.subarray(0, frames), 0);
      audioBuffer.copyToChannel(all.subarray(channelCount > 1 ? frames : 0, (channelCount > 1 ? 2 : 1) * frames), 1);
      const bufferSource = audioContext.createBufferSource();
      bufferSource.buffer = audioBuffer;
      bufferSource.connect(audioContext.destination);
      // 150 milliseconds behind: blocks follow on; a gap (late read) starts again 150 milliseconds ahead.
      if (at < audioContext.currentTime + 0.02) at = audioContext.currentTime + 0.15;
      bufferSource.start(at);
      at += frames / rate;
    } catch {
      // The Tap is not reachable now: the next tick tries again.
    } finally {
      window.clearTimeout(cut);
      busy = false;
    }
  };
  const timer = window.setInterval(tick, 40);
  now = { flow, stop() { stopped = true; window.clearInterval(timer); void audioContext.close(); } };
  change.forEach((listener) => listener());
}
