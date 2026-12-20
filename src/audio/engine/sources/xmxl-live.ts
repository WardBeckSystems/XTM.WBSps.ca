/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads live data from a found instance: the waveform of a flow, and the meter stream (SSE (Server-Sent Events)).
 *
 * Why: the data tab shows the waveform and the meters of the selected instance. A separate file, because reading
 * live data is a different job from finding instances.
 *
 * Used by: xmxl-discovery.ts (it re-exports both functions for src/views/data-stream-view.ts).
 */

import type { XmxlInstance } from './xmxl-types';
import { fetchWithTimeout } from './xmxl-probe';
import { PAGE_ID } from '../../../core/page-id';

/** Closes the meter connection that is open now (stream and its visibility listener). Why: only one is open at a time. */
let activeClose: (() => void) | null = null;

/** Gets the 720-bin radar waveform of a flow from a TAP instance (port 8467 only). Gives null on an error. Why: the data tab's radar. */
export async function fetchMxlWaveform(instance: XmxlInstance, flowId?: string): Promise<any | null> {
  if (instance.port !== 8467) return null;
  const targetFlow = flowId || instance.selectedFlowId || 'wbs-flow-master-stereo';
  const url = `${instance.baseUrl}/api/mxl/flow/${targetFlow}/waveform`;
  try {
    const response = await fetchWithTimeout(url, { method: 'GET' }, 350);
    if (!response.ok) return null;
    return await response.json();
  } catch (_) {
    return null;
  }
}
/**
 * Opens the meter stream (SSE, 60 FPS (frames per second)) of a TAP instance and calls `onUpdate` with each message. Closes the stream
 * that was open. Gives the function that closes it.
 *
 * While the browser tab is hidden the stream is closed; when the tab shows again it opens again with the same
 * callback.
 *
 * Why: the data tab shows the instance's live meters. Why close when hidden: the Tap calls demand::want() on each
 * meter frame (host/src/stream.rs), so a forgotten background tab kept the whole Tap awake while the page's own
 * loops were already stopped (src/modules/visible-loop.ts). Same rule: off screen, no work (XTM (Ward-Beck XTM console) #104).
 */
export function connectXmxlStream(instance: XmxlInstance, onUpdate: (data: any) => void): () => void {
  if (activeClose) activeClose();

  if (instance.port !== 8467) {
    return () => {};
  }

  /** The stream of this connection, or null while the tab is hidden. */
  let sse: EventSource | null = null;
  /** True after the caller closed this connection. Why: a late visibilitychange must not open it again. */
  let closed = false;
  // The browser opens a lost stream again each about 3 s. Log once for each outage, not for each retry.
  let down = false;

  /** Opens the stream. Why: called at the start and each time the tab shows again. */
  const open = (): void => {
    if (sse || closed) return;
    try {
      // page=: the Tap counts this stream as part of this tab on the CM444 COMPUTER (page-id.ts, #102).
      const es = new EventSource(`${instance.baseUrl}/api/stream/meters?page=${PAGE_ID}`);
      sse = es;
      es.onmessage = (messageEvent) => {
        try {
          onUpdate(JSON.parse(messageEvent.data));
        } catch (_) {}
      };
      es.onopen = () => { if (down) console.info('XMXL SSE stream back'); down = false; };
      es.onerror = () => {
        if (down) return;
        down = true;
        console.warn(`XMXL SSE stream lost (${instance.baseUrl}): the Audio Tap is not answering; retrying quietly`);
      };
    } catch (parseError) {
      console.warn('Could not initialize XMXL SSE stream:', parseError);
    }
  };

  /** Closes the stream (the connection stays, so it can open again). */
  const shut = (): void => {
    if (!sse) return;
    sse.close();
    sse = null;
  };

  /** Closes on hide, opens on show. */
  const onVisibility = (): void => {
    if (document.hidden) shut();
    else open();
  };

  if (!document.hidden) open();
  document.addEventListener('visibilitychange', onVisibility);

  const close = (): void => {
    closed = true;
    document.removeEventListener('visibilitychange', onVisibility);
    shut();
    if (activeClose === close) activeClose = null;
  };
  activeClose = close;
  return close;
}
