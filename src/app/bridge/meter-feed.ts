/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The one meter reader of a window, for the meters of its bridges (XTM (Ward-Beck XTM console) issue 454).
 *
 * All the meters of a window share one read of GET /api/mxl/rings, ten times a second. The read runs while one or more
 * of the meters show, and stops while the window is hidden or none shows. One request is open at a time: a slow Tap
 * gets no second one.
 *
 * | Case                    | What a meter gets                               |
 * |-------------------------|-------------------------------------------------|
 * | The Tap answers         | Its flows, each with the level of each channel  |
 * | No Tap, or a bad answer | `null`: the meter rests and says NO TAP         |
 *
 * Why: `/api/mxl/rings` answers for all flows, so four meters with four requests would ask the same four times.
 * Used by: parts/meters-part.ts, src/views/members/bridge-live.ts. Checked by: tools/check-bridge-parts.mjs.
 */
import { tapBase } from '../../core/tap-base';
import { ShownTimer } from '../../modules/visible-loop';

/** One flow of GET /api/mxl/rings, as far as a meter reads it. The names are the Tap's own (its wire format, so they are not renamed); the level is in decibels relative to full scale. */
export interface RingFlow { flow_id: string; label: string; channel_count: number; channels: { 'rms_db': number }[] }
/** A listener: the flows, or null with no Tap. */
type RingListener = (flows: RingFlow[] | null) => void;

/** The time between two reads, in milliseconds. */
export const READ_EVERY_MILLISECONDS = 100;

/** The meters that listen. */
const listeners = new Set<RingListener>();
/** True while a request is open. */
let busy = false;
/** The last answer (undefined before the first). */
let last: RingFlow[] | null | undefined;

/** Reads the rings one time and tells each meter. */
function read(): void {
  if (busy || !listeners.size) return;
  busy = true;
  fetch(`${tapBase()}/api/mxl/rings`, { cache: 'no-store' })
    .then((response) => (response.ok ? response.json() as Promise<{ flows?: RingFlow[] }> : null))
    .then((reply) => { last = Array.isArray(reply?.flows) ? reply.flows : null; })
    .catch(() => { last = null; })
    .finally(() => { busy = false; listeners.forEach((listener) => listener(last ?? null)); });
}

/** The one timer of the window: it runs while one or more watched meters show. */
const timer = new ShownTimer(READ_EVERY_MILLISECONDS, read);

/**
 * Gives `listener` the flows ten times a second while `element` shows. Gives the function that stops it.
 */
export function watchRings(element: Element, listener: RingListener): () => void {
  listeners.add(listener);
  if (last !== undefined) listener(last);
  const unwatch = timer.watch(element);
  return () => { listeners.delete(listener); unwatch(); };
}

/** Finds a flow by its identifier or by its name (capitals do not count). Gives undefined when the Tap lists none. */
export function findFlow(flows: RingFlow[] | null, wanted: string): RingFlow | undefined {
  const name = wanted.trim().toLowerCase();
  if (!name || !flows) return undefined;
  return flows.find((flow) => flow.flow_id.toLowerCase() === name) ?? flows.find((flow) => (flow.label ?? '').toLowerCase() === name);
}
