/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LISTEN: plays one MXL flow of the Tap on this computer's sound card, its first channel left, its second right.
 *
 * Why: the UDT-5701 has a LISTEN key for its LTC, counter A left and counter B right (user, 2026-12-19: "there should
 * be a button that allows the user to listen via a sound card to the LTC"). The shell holds it, so any module can have
 * a LISTEN key (a module does not import another module).
 *
 * How: it reads the flow's new samples every 40 ms (GET /api/mxl/flow/<id>/pcm?since=…, the read the meters use) and
 * plays them 150 ms behind, block after block, in its own AudioContext (apart from the meters' one). Its own watchdog:
 * a read that hangs is cut after 2.5 s, and 3 s with no samples starts again from the live end of the flow.
 *
 * Used by: Timer.WBSps.ca/web/index.ts (UDT-5701 LISTEN).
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
export function onListen(fn: () => void): () => void {
  change.add(fn);
  return () => change.delete(fn);
}

/** Stops LISTEN. */
export function stopListen(): void {
  now?.stop();
  now = null;
  change.forEach((f) => f());
}

/** Plays flow `flow` (stops any other). Must be called from a click: the browser lets sound start only on a gesture. */
export function listen(flow: string): void {
  stopListen();
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  void ctx.resume();
  const url = `${tapBase()}/api/mxl/flow/${encodeURIComponent(flow)}/pcm`;
  let cursor = -1, busy = false, stopped = false, at = 0, last = performance.now();
  const tick = async () => {
    if (stopped || busy) return;
    busy = true;
    if (performance.now() - last > 3000) { cursor = -1; last = performance.now(); }
    const ac = new AbortController(), cut = window.setTimeout(() => ac.abort(), 2500);
    try {
      const res = await fetch(`${url}?since=${cursor}&max=9600`, { cache: 'no-store', signal: ac.signal });
      if (stopped || !res.ok) return;
      const next = Number(res.headers.get('X-Cursor'));
      const nch = Math.max(1, Number(res.headers.get('X-Channels')) || 1);
      const rate = Number(res.headers.get('X-Sample-Rate')) || 48000;
      const frames = Number(res.headers.get('X-Frames')) || 0;
      if (Number.isFinite(next)) cursor = next;
      if (frames <= 0) return;
      last = performance.now();
      const all = new Float32Array(await res.arrayBuffer());
      if (stopped) return;
      const buf = ctx.createBuffer(2, frames, rate);
      buf.copyToChannel(all.subarray(0, frames), 0);
      buf.copyToChannel(all.subarray(nch > 1 ? frames : 0, (nch > 1 ? 2 : 1) * frames), 1);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      // 150 ms behind: blocks follow on; a gap (late read) starts again 150 ms ahead.
      if (at < ctx.currentTime + 0.02) at = ctx.currentTime + 0.15;
      src.start(at);
      at += frames / rate;
    } catch {
      // The Tap is not reachable now: the next tick tries again.
    } finally {
      window.clearTimeout(cut);
      busy = false;
    }
  };
  const timer = window.setInterval(tick, 40);
  now = { flow, stop() { stopped = true; window.clearInterval(timer); void ctx.close(); } };
  change.forEach((f) => f());
}
