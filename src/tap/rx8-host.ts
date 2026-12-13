/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The RX-8 on the Tap page: the WebRouter's RX-8 face with a small host that reads the streams and the receivers.
 *
 * Why: the RX-8 is the first module of the Tap page's rack (Ward-Beck-Audio-Tap docs/INSTALL-PROFILES.md § 3). In
 * the XTM, the full router is its host. The Tap page has no router, so this file gives the RX-8 the streams (SAP
 * sessions and MXL flows) and the state of its slots, the same reads as WebRouter/src/web-router.ts. Why a separate
 * file: the host and its poll are one job. Used by: src/tap/main.ts.
 * - The CH key of a line has no router here, so the page hides it (src/tap/tap.css).
 * - The reads run each 3 s, only while the RX-8 shows (lazy off screen).
 */
import { Rx8, rx8Module } from '../../WebRouter/src/rx8';
import type { RxStream } from '../../WebRouter/src/receiver';
import { RECEIVERS, TAB_FLOW } from '../../WebRouter/src/kit';
import { tapBase } from '../core/tap-base';
import { shownEvery } from '../modules/visible-loop';

/** The poll time of the RX-8, in ms. */
const POLL_MS = 3000;

/** Gives the stream list of an answer of GET /api/aoip/multicast: the SAP sessions, without this Tap's own. Why: the same filter as the router. */
export function sapStreams(d: any): RxStream[] {
  const sessions: any[] = d?.sap?.sessions ?? [];
  return sessions
    .filter((x) => x.multicast_ip && !x.deleted && !x.own) // never this Tap's own transmitters (a loop)
    .map((x) => ({ id: String(x.session_name || x.id), name: String(x.session_name || x.id), addr: `${x.multicast_ip}:${x.port}` }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Gives the audio flows of an answer of GET /api/mxl, from all domains, once each, without the router's own. Why: the RX-8 also receives MXL flows. */
export function mxlStreams(d: any): RxStream[] {
  // A receiver's own flow, or the tab's flow, would loop (the same rule as the router).
  const seen = new Set<string>([...Object.values(RECEIVERS).flatMap((r) => [r.flow, r.rx]), TAB_FLOW]), out: RxStream[] = [];
  for (const [label, dom] of Object.entries<any>(d?.domains ?? {})) {
    for (const f of dom?.flows ?? []) {
      const id = String(f?.flow_id ?? f?.id ?? '');
      if (!id || seen.has(id) || f.home === false || !/audio/.test(String(f?.format ?? f?.media_type ?? ''))) continue;
      seen.add(id);
      out.push({ id: `mxl:${id}`, name: String(f.label || id), addr: String(dom?.label || label), mxl: true, idle: f.active === false });
    }
  }
  return out;
}

/** Gives the body of POST /api/receiver for stream `ref` on `slot`. Why: the same body as the router's rxBody. */
export function receiverBody(slot: string, ref: string, label: string): Record<string, unknown> {
  if (!ref) return { slot, stop: true };
  const mxl = ref.startsWith('mxl:');
  return { slot, kind: mxl ? 'mxl' : 'aoip', ref: mxl ? ref.slice(4) : ref, label };
}

/**
 * Draws the RX-8 into `el` and feeds it from the Tap while it shows.
 *
 * Why: main.ts calls it for the first module of the rack.
 */
export function mountRx8(el: HTMLElement): void {
  el.insertAdjacentHTML('beforeend', rx8Module());
  const face = el.lastElementChild as HTMLElement;
  let streams: RxStream[] = [], mxl: RxStream[] = [];
  const rx8 = new Rx8(face, {
    daemonUrl: () => tapBase(),
    all: () => [...streams, ...mxl],
    streams: () => streams,
    mxl: () => mxl,
    body: (slot, ref, label) => receiverBody(slot, ref, label),
    changed: () => rx8.render(),
    channels: () => [],
    assign: () => {},
  });
  const get = (path: string) => fetch(`${tapBase()}${path}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
  shownEvery(face, POLL_MS, () => {
    get('/api/aoip/multicast').then((d) => { streams = sapStreams(d); rx8.render(); }).catch(() => {});
    get('/api/mxl').then((d) => { mxl = mxlStreams(d); rx8.render(); }).catch(() => {});
    get('/api/receiver').then((d) => rx8.status(d)).catch(() => {});
  });
  rx8.render();
}
