/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The rule of a missing source, for each picker (XTM (Ward-Beck XTM console) issue 444): a pick that is not in its
 * list is kept. Its window shows the name and GONE, never the id, and its list keeps it after NONE.
 *
 * Why a separate file: this file reads no list and asks nothing. A picker with its own list (NIELSEN, BPM, the
 * BUNCH OF METERS) uses it without the list of the racks. flow-options.ts adds the flows of the TAP.
 *
 * Used by: src/modules/flow-options.ts, src/modules/nielsen-sources.ts, src/views/bpm-module.ts,
 * src/views/meter-bunch.ts, src/views/watermark-box.ts. Checked by: tools/check-missing-source.mjs.
 */
import type { DotChoice } from '../views/xtm/lib/dot-select';
import { escapeMarkup } from '../core/escape-markup';

/** Where a pick stands: nothing picked, in the list, not in the list, or the list is not read yet. */
export type PickPresence = 'none' | 'present' | 'gone' | 'unknown';
/** A whole list of sources: `ready` when it was read, and `has` for one value. */
export interface PickList { ready: boolean; has(value: string): boolean }

/** Gives a whole list for a picker with its own sources (`ready`: the list was read and is not empty). */
export function listOf(values: readonly string[], ready = values.length > 0): PickList {
  return { ready, has: (value) => values.includes(value) };
}

/** The names that the lists showed in this session, by id. Why: some pickers keep only the id of their pick. */
const seenNames = new Map<string, string>();

/** Keeps the name of a source that a list shows now, for the time when it is gone. */
export function noteName(value: string, name: string | undefined | null): void {
  if (value && name && name !== value) seenNames.set(value, name);
}

/** Gives `name`, else the name seen in this session. Never the id: '' when no name is known. */
export function nameSeen(value: string, name: string | undefined | null): string {
  const known = name || seenNames.get(value) || '';
  return known === value ? '' : known;
}

/** Gives where the pick `value` stands in `list`. */
export function presenceIn(value: string | undefined | null, list: PickList): PickPresence {
  if (!value) return 'none';
  if (list.has(value)) return 'present';
  return list.ready ? 'gone' : 'unknown';
}

/** Gives the window text and the tooltip of the pick `value` with the known name `known` ('' when none). */
export function windowIn(value: string, known: string, columns: number, rows: 1 | 2, list: PickList): { text: string; title: string } {
  const presence = presenceIn(value, list);
  if (presence === 'none') return { text: '', title: '' };
  const title = [known, value].filter(Boolean).join(' · ');
  if (presence !== 'gone') return { text: known || '…', title };
  if (!known) return { text: 'SOURCE GONE', title: `${title} · gone` };
  const room = rows === 2 ? columns : Math.max(1, columns - ' GONE'.length);
  return { text: `${known.slice(0, room).trim()} GONE`, title: `${title} · gone` };
}

/** Gives `choices` with the pick `current` after NONE when they do not have it. */
export function heldIn(picker: string, choices: DotChoice[], current: string | undefined | null, known: string, list: PickList): DotChoice[] {
  if (!current || choices.some((choice) => choice.value === current)) return choices;
  const shown = windowIn(current, known, 24, 1, list);
  const held: DotChoice = { value: current, label: shown.text, title: `${shown.title} (${picker})` };
  const none = choices.findIndex((choice) => choice.value === '');
  return [...choices.slice(0, none + 1), held, ...choices.slice(none + 1)];
}

/**
 * Gives the `<option>` of a pick that `list` does not have, for a `<select>` picker with its own list, and the
 * tooltip of the picker ('' and '' when nothing is picked or the list has it). `name` is the last known name, when
 * the picker keeps one; else the name seen in this session is used. Put the option after the first option.
 */
export function heldOptionIn(picker: string, current: string | undefined | null, name: string | undefined | null, columns: number, rows: 1 | 2, list: PickList): { option: string; title: string } {
  if (!current || list.has(current)) return { option: '', title: '' };
  const shown = windowIn(current, nameSeen(current, name), columns, rows, list);
  return { option: `<option value="${escapeMarkup(current)}" data-held-pick="${escapeMarkup(picker)}" selected>${escapeMarkup(shown.text)}</option>`, title: shown.title };
}
