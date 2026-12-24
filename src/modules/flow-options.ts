/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The options of the red flow pickers: the MXL (Media eXchange Layer) flows of the TAP, without the picker's own flow.
 *
 * Why a separate file: many racks pick flows (insert racks, the console's channels and SUB GROUPs, INTERCOM
 * receivers, the positions of a place). This file builds each list one time. All pickers with the same `key`
 * share it (src/views/xtm/lib/lazy-options.ts, #65). A picker holds only its picked flow until it opens.
 *
 * Used by: src/modules/insert-rack.ts, src/modules/venue/faces.ts, and the faces of A566, Faders, COMS, P160,
 * PLACE.STAGE and PreMix.
 */
import { racks, type RackFlow } from '../audio/engine/racks';
import { sharedOptions } from '../views/xtm/lib/lazy-options';

/** Escapes text for HTML (HyperText Markup Language). Why: flow names come from the network and go into the option HTML. */
const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** How a picker shows each flow. Why: some pickers need their own tooltip or a prefix on each label. */
export interface FlowPickLook {
  /** Gives the tooltip of the option. The default is `domain · channels ch`. */
  title?: (flow: RackFlow) => string;
  /** Text in front of the label. Example: the KEY picker of the gate uses "KEY ". */
  prefix?: string;
}

/**
 * Gives `{ attribute, options }` for a picker of the flows of the TAP. It removes the flows that `skip` matches and marks `current`
 * as picked (see sharedOptions).
 *
 * Why: each rack face calls it to draw its flow pickers. The list is built again only when the flows change.
 */
export function flowOptions(key: string, skip: (flow: RackFlow) => boolean, current: string | undefined, look: FlowPickLook = {}, not = ''): { attribute: string; options: string } {
  const all = racks.flows;
  const title = look.title ?? ((flow: RackFlow) => `${flow.domain} · ${flow.channels} ch`);
  const signature = all.map((flow) => `${flow.id}\u0001${flow.label}\u0001${flow.channels}\u0001${flow.domain}\u0001${flow.rate}`).join('\u0002');
  return sharedOptions(key, () => all.filter((flow) => !skip(flow)).map((flow) => ({
    value: flow.id,
    html: `<option value="${escapeHtml(flow.id)}" title="${escapeHtml(title(flow))}">${escapeHtml(look.prefix ?? '')}${escapeHtml(flow.label)} (${flow.channels})</option>`,
  })), signature, current, not);
}
