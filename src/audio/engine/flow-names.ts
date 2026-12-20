/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The names of the TAP's flows (the Audio Tap, the DSP (Digital Signal Processing) host) as the user knows them.
 *
 * Why a separate file: the racks (racks.ts) and the NIELSEN decoders (src/modules/nielsen-sources.ts) name the same
 * list in the same way, and the decoders must not load the racks' state and DSP for it.
 * Used by: src/audio/engine/racks.ts, src/modules/nielsen-sources.ts.
 */

import type { RackFlow } from './racks';

/**
 * Gives the flows of GET /api/racks/flows with the names that the user knows: a router output gets the name of its POD (Ward-Beck
 * POD-22 console) and of what is routed into it, or the text of its masking tape.
 *
 * Why: the user asked for them in the list (user, 2026-12-09: "the outputs of these POD 22 should show up in the
 * list", "since they are a decision they generate something"). It is a function, because a picker that does not poll
 * the racks (the NIELSEN decoders, src/modules/nielsen-rack.ts) names its list in the same way.
 */
export function namedFlows(raw: RackFlow[]): RackFlow[] {
  const webRouter = (window as unknown as { xtmWebRouter?: { routerOutLabel?: (outputNumber: number) => string } }).xtmWebRouter;
  if (!webRouter?.routerOutLabel) return raw;
  return raw.map((flow) => { const outputMatch = /^wbs-router-out-(\d+)$/.exec(flow.id); return outputMatch ? { ...flow, label: webRouter.routerOutLabel!(+outputMatch[1]) } : flow; });
}
