/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The options of the red flow pickers: the MXL (Media eXchange Layer) flows of the TAP, without the picker's own flow.
 *
 * Why a separate file: many racks pick flows (insert racks, the console's channels and SUB GROUPs, INTERCOM
 * receivers, the positions of a place). This file builds each list one time. All pickers with the same `key`
 * share it (src/views/xtm/lib/lazy-options.ts, #65). A picker holds only its picked flow until it opens.
 *
 * A missing source is kept (XTM (Ward-Beck XTM console) issue 444): one rule for each flow picker.
 * - `presenceOf` says if a pick is there, gone, or not known yet (the list is not read).
 * - `pickWindow` gives what the window of a pick shows: the name, and GONE when the source is gone. Never an id.
 * - `heldPick` and `heldOption` keep a pick that the list does not have in the list, after NONE, so that opening
 *   the list and pressing Enter cannot erase it.
 * Nothing here sends a request: a source that goes or returns changes no pick. The rule itself is in
 * pick-presence.ts, which reads no list of its own, for the pickers that must stay small.
 *
 * Used by: src/modules/insert-rack.ts, src/modules/venue/faces.ts, and the faces of A566, Faders, COMS, P160,
 * PLACE.STAGE and PreMix. Checked by: tools/check-missing-source.mjs.
 */
import { racks, type RackFlow } from '../audio/engine/racks';
import { sharedOptions } from '../views/xtm/lib/lazy-options';
import { escapeMarkup } from '../core/escape-markup';
import type { DotChoice } from '../views/xtm/lib/dot-select';
import { heldIn, heldOptionIn, nameSeen, presenceIn, windowIn, type PickList, type PickPresence } from './pick-presence';

export { listOf, noteName, type PickList, type PickPresence } from './pick-presence';

/**
 * The flows of the TAP, the whole list. Why the whole list: a flow that a picker's filter hides (another rate) is
 * not gone. Pictures and network streams give their own list.
 */
export const rackFlowList: PickList = {
  get ready() { return racks.online && racks.flows.length > 0; },
  has: (value) => racks.flows.some((flow) => flow.id === value),
};

/** Gives where the pick `value` stands in `list`. */
export function presenceOf(value: string | undefined | null, list: PickList = rackFlowList): PickPresence {
  return presenceIn(value, list);
}

/**
 * Gives the name of the pick `value`: `name` (the last one that the module knew), else its label in the list of the
 * TAP, else a name seen in this session, else the name that the TAP kept of a flow that is away. Never the id: ''
 * when no name is known.
 */
export function pickName(value: string, name: string | undefined | null): string {
  return nameSeen(value, name || racks.flows.find((flow) => flow.id === value)?.label) || nameSeen(value, racks.away.get(value));
}

/**
 * Gives what the window of a pick shows, and its tooltip.
 * - Present, or the list is not read yet: the name (`…` with no name and no list).
 * - Gone: the name on line one and GONE on line two; on one line the name is cut so that GONE shows. With no known
 *   name: `SOURCE GONE`.
 * The id is only in the tooltip.
 */
export function pickWindow(value: string, name: string | undefined | null, columns: number, rows: 1 | 2, list: PickList = rackFlowList): { text: string; title: string } {
  return windowIn(value, value ? pickName(value, name) : '', columns, rows, list);
}

/**
 * Gives `choices` with the pick `current` in them: a pick that the choices do not have goes after NONE (the first
 * choice with an empty value), with its window text as its label. `picker` is the fixed name of the picker, such as
 * `ndi-out`.
 *
 * Why: a list without the pick let Enter take its first row, often NONE.
 */
export function heldPick(picker: string, choices: DotChoice[], current: string | undefined | null, name: string | undefined | null, list: PickList = rackFlowList): DotChoice[] {
  return heldIn(picker, choices, current, current ? pickName(current, name) : '', list);
}

/**
 * Gives the `<option>` of a pick that the list of the TAP does not have, for a `<select>` picker, and the tooltip
 * of the picker ('' and '' when nothing is picked or the list has it). Put the option after the NONE option.
 */
export function heldOption(picker: string, current: string | undefined | null, name: string | undefined | null, columns: number, rows: 1 | 2 = 2, list: PickList = rackFlowList): { option: string; title: string } {
  return heldOptionIn(picker, current, current ? pickName(current, name) : '', columns, rows, list);
}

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
  const shared = sharedOptions(key, () => all.filter((flow) => !skip(flow)).map((flow) => ({
    value: flow.id,
    html: `<option value="${escapeMarkup(flow.id)}" title="${escapeMarkup(title(flow))}">${escapeMarkup(look.prefix ?? '')}${escapeMarkup(flow.label)} (${Number(flow.channels)})</option>`,
  })), signature, current, not);
  // a picker of flows: its window shows whether the picked flow is there (editable-screens.ts)
  return { attribute: `${shared.attribute} data-flow-pick`, options: shared.options };
}
