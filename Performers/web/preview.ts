/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What an import would do to the running list, before it does it: the state of each row of a file, the filter, and the
 * list as it will be. No markup here: ./import-face.ts draws it.
 * Why: user, 2027-01-02: "these file importers need to have displays of what to import and what to combine with the
 * running list of frequencies".
 */
import type { ImportRow } from './import';
import { combine, findPerformer, groupNameOf, type PerformerGroup } from './store';

/** NEW: not in the list. CHANGES: in the list, with other data. SAME: nothing to do. CLASH: a different name has this frequency. */
export type RowState = 'NEW' | 'CHANGES' | 'SAME' | 'CLASH';
export const ROW_STATES: RowState[] = ['NEW', 'CHANGES', 'SAME', 'CLASH'];

export interface PreviewRow {
  row: ImportRow;
  /** The group that the row goes to. */
  group: string;
  state: RowState;
  /** What the list has now: the old frequency, or the name that has this frequency. */
  listed: string;
}

/** One line of the running list: one frequency of one performer. */
export interface ListLine { frequency: string; name: string; group: string; ear: boolean }

/** Two texts of one frequency are equal: 500.5 and 500.500. */
const sameFrequency = (one: string, other: string): boolean => one === other || (one !== '' && other !== '' && Number(one) === Number(other));

/** Each frequency of the list, the lowest first. A performer with no frequency has one line, at the end. */
export function listLines(all: PerformerGroup[]): ListLine[] {
  const lines = all.flatMap((group) => group.performers.flatMap((performer) => {
    const common = { name: performer.name, group: group.name };
    const own: ListLine[] = [];
    if (performer.microphoneFrequency) own.push({ ...common, frequency: performer.microphoneFrequency, ear: false });
    if (performer.earFrequency) own.push({ ...common, frequency: performer.earFrequency, ear: true });
    return own.length ? own : [{ ...common, frequency: '', ear: false }];
  }));
  const order = (line: ListLine): number => Number.parseFloat(line.frequency) || Infinity;
  return lines.sort((one, other) => (order(one) === order(other) ? 0 : order(one) - order(other)));
}

/** Compares each row with the running list. `target` is a group for all rows, or '' for the group in the file. */
export function compare(rows: ImportRow[], all: PerformerGroup[], target: string): PreviewRow[] {
  const lines = listLines(all).filter((line) => line.frequency);
  return rows.map((row) => {
    const group = groupNameOf(row, target), known = findPerformer(all, group, row.name);
    const held = known?.[row.ear ? 'earFrequency' : 'microphoneFrequency'] ?? '';
    const moves = !!row.frequency && !sameFrequency(held, row.frequency);
    const other = moves ? lines.find((line) => sameFrequency(line.frequency, row.frequency) && !(line.group === group && line.name.toLowerCase() === row.name.toLowerCase())) : undefined;
    if (other) return { row, group, state: 'CLASH', listed: `${other.name} (${other.group})` };
    if (!known) return { row, group, state: 'NEW', listed: '' };
    const newCategory = Object.entries(row.categories).some(([name, value]) => known.categories?.[name] !== value);
    return { row, group, state: moves || newCategory ? 'CHANGES' : 'SAME', listed: held || 'no frequency' };
  });
}

export interface Filter { search: string; group: string; state: string; category: string }
export const NO_FILTER: Filter = { search: '', group: '', state: '', category: '' };

/** One category of a row, as the filter names it. */
export const categoryWords = (name: string, value: string): string => `${name}: ${value}`;

/** Tells if the filter shows a row. Each word of the search must be somewhere in the row. */
export function passes(preview: PreviewRow, filter: Filter): boolean {
  const { row, group, state, listed } = preview;
  const categories = Object.entries(row.categories).map(([name, value]) => categoryWords(name, value));
  if (filter.group && filter.group !== group) return false;
  if (filter.state && filter.state !== state) return false;
  if (filter.category && !categories.includes(filter.category)) return false;
  const words = [row.name, group, row.frequency, row.equipment, row.ear ? 'in-ear' : 'microphone', listed, ...categories].join(' ').toLowerCase();
  return filter.search.toLowerCase().split(/\s+/).every((word) => words.includes(word));
}

/** The running list as it will be with `rows`, each line with a mark when the push makes it. Nothing is kept. */
export function listAfter(rows: ImportRow[], all: PerformerGroup[], target: string): (ListLine & { added: boolean })[] {
  const key = (line: ListLine): string => JSON.stringify([line.group, line.name, line.ear, line.frequency]);
  const before = new Set(listLines(all).map(key));
  return listLines(combine(all, rows, target).all).map((line) => ({ ...line, added: !before.has(key(line)) }));
}
