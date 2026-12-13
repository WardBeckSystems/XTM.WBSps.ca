/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * An MXL flow as a meter source: it gets the flow's samples from the host (/api/mxl/flow/<id>/pcm) and sends them
 * through the same block processor as a sound card.
 *
 * Why: the XTM-4 needles, the POD-22, the loudness (LUFS), the phase and the dBFS scope all follow the flow, not only
 * two level numbers. A separate file, because each source has its own file.
 *
 * Used by: src/audio/audio-engine.ts (connectMxlFlow).
 */

import { inserts } from '../inserts';
import { setFeedChannels, peakDb, fold51 } from '../surround';
import type { XtmAudioEngine } from '../../audio-engine';
import { syncMeterPause } from '../meter-port';
import { tuneMeterRate } from '../context';

/** The block size in frames. Why: the time constants of the loudness and the ballistics expect this size. */
const BLOCK = 1024;
/** The time between two reads of the flow (ms). */
const POLL_MS = 40;

/** The MXL feed that plays: its host, its flow and the function that stops it. */
export interface MxlFlowFeed {
  baseUrl: string;
  flowId: string;
  stop(): void;
}

/**
 * Makes the MXL flow `flowId` on `baseUrl` the meter source: it stops the source now and reads the flow each 40 ms.
 *
 * Why: the router's MTR feeds and the flow lists put a flow on the meters. A 5.1 flow folds to stereo for the needles.
 */
export async function connectMxlFlow(engine: XtmAudioEngine, baseUrl: string, flowId: string, label?: string): Promise<boolean> {
  await engine.ensureContext();
  engine.stopCurrentSource(); // one source at a time: this also stops an earlier feed

  let stopped = false;
  let busy = false;
  let cursor = -1;
  let rate = 48000;
  let pendL = new Float32Array(0);
  let pendR = new Float32Array(0);
  const url = `${baseUrl.replace(/\/$/, '')}/api/mxl/flow/${encodeURIComponent(flowId)}/pcm`;

  // Adds samples to the pending samples, and processes each full block.
  const push = (l: Float32Array, r: Float32Array) => {
    const nl = new Float32Array(pendL.length + l.length); nl.set(pendL); nl.set(l, pendL.length);
    const nr = new Float32Array(pendR.length + r.length); nr.set(pendR); nr.set(r, pendR.length);
    let o = 0;
    while (nl.length - o >= BLOCK) {
      // Run the FILTERS / COMPRESSOR modules of this input. An MXL feed reaches the meters without the graph.
      inserts.processBlock(nl.subarray(o, o + BLOCK), nr.subarray(o, o + BLOCK), rate);
      engine.processAudioBlockBuffers(nl.subarray(o, o + BLOCK), nr.subarray(o, o + BLOCK));
      o += BLOCK;
    }
    pendL = nl.slice(o);
    pendR = nr.slice(o);
  };

  // Reads the new samples since the cursor (max. 9600 frames).
  const tick = async () => {
    if (stopped || busy) return;
    busy = true;
    try {
      const res = await fetch(`${url}?since=${cursor}&max=9600`, { cache: 'no-store' });
      if (stopped) return;
      if (!res.ok) return;
      const next = Number(res.headers.get('X-Cursor'));
      const nch = Math.max(1, Number(res.headers.get('X-Channels')) || 2);
      rate = Number(res.headers.get('X-Sample-Rate')) || rate;
      if (rate !== engine.mxlRate) {
        engine.mxlRate = rate;
        tuneMeterRate(engine); // the ballistics and the loudness follow the flow's rate (#77)
      }
      const frames = Number(res.headers.get('X-Frames')) || 0;
      if (Number.isFinite(next)) cursor = next;
      if (frames > 0) {
        const all = new Float32Array(await res.arrayBuffer());
        const ch = (c: number) => all.subarray(c * frames, (c + 1) * frames);
        // Each channel goes to the 5.1 strip. A 5.1 flow folds to stereo for the needles (ITU). Other flows give L / R.
        setFeedChannels(Array.from({ length: Math.min(nch, 6) }, (_, c) => peakDb(ch(c))));
        let l: Float32Array = ch(0);
        let r: Float32Array = nch > 1 ? ch(1) : l;
        if (nch === 6) [l, r] = fold51(ch(0), ch(1), ch(2), ch(4), ch(5));
        if (!stopped) push(l, r);
      }
    } catch (_) {
      // The host is not reachable. Try again at the next tick. The meters show silence.
    } finally {
      busy = false;
    }
  };

  const timer = window.setInterval(tick, POLL_MS);
  tick();

  engine.mxlFeed = {
    baseUrl,
    flowId,
    stop() {
      stopped = true;
      window.clearInterval(timer);
    },
  };
  syncMeterPause(engine); // the worklet posts nothing while the flow feeds the meters (XTM#80)
  tuneMeterRate(engine); // the coefficients for the flow's rate, also while the context is suspended (#77)
  engine.sourceType = 'mxl';
  engine.activeDeviceId = null;
  if (engine.onStatusChange) engine.onStatusChange({ type: 'mxl', label: label || flowId, flowId });
  return true;
}
