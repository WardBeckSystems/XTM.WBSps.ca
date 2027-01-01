/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The sources of the NIELSEN decoders: any audio of the system (user, 2026-12-13: "i should be able to route any audio
 * into a neilsen").
 *
 * Why a separate file: the list of sources is one job, apart from the drawing of the rack. Before, the INPUT list of
 * an ND held only the flows of GET /api/mxl (the master, the POD-33 tones, the Bit Spitter, the 8-channel ID). Now it holds
 * the list that every other source picker of the XTM (Ward-Beck XTM console) shows: GET /api/racks/flows (src/modules/flow-options.ts), with
 * the same names (namedFlows: a router output by its POD-22 or its masking tape). That is each MXL (Media eXchange Layer) flow of every
 * domain: the router outputs and insert returns, the console's MASTER / AUXILIARY / SUB / A566 / PRE MIX outputs, the
 * INTERCOM lines, panels and IFBs, the places, the generators and test tones, LTC (Linear Timecode), the CLD (Crazy Long Delay) and cart players, NDI (Network Device Interface) RECEIVE,
 * the AES67 receivers (RECEIVE 1 … 16), the WEB BROWSER RECEIVER (wbs-flow-browser-tab) and the WEB BROWSER MICROPHONE
 * (wbs-flow-browser-mic, which carries any sound-card input of the browser). The Tap decodes channels 1 and 2 of the
 * flow (Ward-Beck-Audio-Tap apps/watermark/src/flow.rs).
 *
 * The list opens as the STREAM MANAGER (dot-select.ts): its families are the groups (ROUTER OUT, RECEIVE, NDI RECEIVE, COMS …),
 * and typing finds a source. It is built only when a decoder's INPUT opens (lazy).
 * Used by: src/modules/nielsen-rack.ts, tools/check-nielsen-sources.mjs.
 */

import type { RackFlow } from '../audio/engine/racks';
import { namedFlows } from '../audio/engine/flow-names';
import { heldIn, listOf, nameSeen, noteName, windowIn } from './pick-presence';
import type { DotChoice } from '../views/xtm/lib/dot-select';
import { tapBase } from '../core/tap-base';

/** The longest name on the INPUT screen of a decoder. */
const NAME = 16;

/** Gets the sources from the TAP, with their known names. Gives null when the TAP does not answer. Why: the rack polls it each 5 s while it shows. */
export async function fetchSources(): Promise<RackFlow[] | null> {
  try {
    const flowList = await (await fetch(`${tapBase()}/api/racks/flows`, { cache: 'no-store' })).json();
    return namedFlows(Array.isArray(flowList.flows) ? flowList.flows : []);
  } catch { return null; }
}

/**
 * Gives the choices of the INPUT list: NONE, then each source as "<name> (<channels>)", the form of the other flow
 * pickers, so the STREAM MANAGER groups it in the same way. Why: the rack calls it when an INPUT opens.
 */
export function sourceChoices(flows: RackFlow[], current = ''): DotChoice[] {
  flows.forEach((flow) => noteName(flow.id, flow.label));
  // a source that is gone stays in the list after NONE (pick-presence.ts, XTM issue 444)
  return heldIn('nielsen', choicesOf(flows), current, nameSeen(current, ''), listOf(flows.map((flow) => flow.id)));
}

/** Gives NONE and one choice for each flow. */
function choicesOf(flows: RackFlow[]): DotChoice[] {
  return [{ value: '', label: 'NONE' }, ...flows.map((flow) => ({
    value: flow.id,
    label: `${flow.label} (${flow.channels})`,
    title: `${flow.domain} · ${flow.channels} ch · decodes ch ${flow.channels > 1 ? '1-2' : '1'}`,
  }))];
}

/** Gives the name of source `id` for the INPUT screen. Why: the screen shows the name that the list shows. */
export function sourceName(flows: RackFlow[], id: string): string {
  const found = flows.find((flow) => flow.id === id);
  if (found) return found.label.toUpperCase().slice(0, NAME);
  // gone, or the list is not read yet: the name and GONE, never the id (XTM issue 444)
  return windowIn(id, nameSeen(id, ''), NAME, 1, listOf(flows.map((flow) => flow.id))).text.toUpperCase();
}
