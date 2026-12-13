/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads live data from a found instance: the waveform of a flow, and the meter stream (SSE).
 *
 * Why: the data tab shows the waveform and the meters of the selected instance. A separate file, because reading
 * live data is a different job from finding instances.
 *
 * Used by: xmxl-discovery.ts (it re-exports both functions for src/views/data-stream-view.ts).
 */

import type { XmxlInstance } from './xmxl-types';
import { fetchWithTimeout } from './xmxl-probe';

/** The meter stream that is open now. Why: only one stream is open at a time. */
let activeEventSource: EventSource | null = null;

/** Gets the 720-bin radar waveform of a flow from a TAP instance (port 8467 only). Gives null on an error. Why: the data tab's radar. */
export async function fetchMxlWaveform(instance: XmxlInstance, flowId?: string): Promise<any | null> {
  if (instance.port !== 8467) return null;
  const targetFlow = flowId || instance.selectedFlowId || 'wbs-flow-master-stereo';
  const url = `${instance.baseUrl}/api/mxl/flow/${targetFlow}/waveform`;
  try {
    const res = await fetchWithTimeout(url, { method: 'GET' }, 350);
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}
/**
 * Opens the meter stream (SSE, 60 FPS) of a TAP instance and calls `onUpdate` with each message. Closes the stream
 * that was open. Gives the function that closes it.
 *
 * Why: the data tab shows the instance's live meters.
 */
export function connectXmxlStream(instance: XmxlInstance, onUpdate: (data: any) => void): () => void {
  if (activeEventSource) {
    activeEventSource.close();
    activeEventSource = null;
  }

  if (instance.port !== 8467) {
    return () => {};
  }

  try {
    const sse = new EventSource(`${instance.baseUrl}/api/stream/meters`);
    activeEventSource = sse;

    sse.onmessage = (ev) => {
      try {
        const d = JSON.parse(ev.data);
        onUpdate(d);
      } catch (_) {}
    };

    // The browser opens a lost stream again each approx. 3 s. Log once for each outage, not for each retry.
    let down = false;
    sse.onopen = () => { if (down) console.info('XMXL SSE stream back'); down = false; };
    sse.onerror = () => {
      if (down) return;
      down = true;
      console.warn(`XMXL SSE stream lost (${instance.baseUrl}): the Audio Tap is not answering; retrying quietly`);
    };

    return () => {
      sse.close();
      if (activeEventSource === sse) activeEventSource = null;
    };
  } catch (err) {
    console.warn('Could not initialize XMXL SSE stream:', err);
    return () => {};
  }
}
