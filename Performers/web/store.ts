/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The performers and their groups, kept in this browser.
 * A group is one bucket. A performer has a microphone (an input flow) and an in-ear (an auxiliary send of the console).
 * The auxiliary is a label here: it makes no audio route (the Audio Tap cannot yet send one to an in-ear).
 */
import type { ImportRow } from './import';

export interface Performer {
  name: string; microphone: string; auxiliary: number; microphoneFrequency: string; earFrequency: string;
  /** What the person does in the show: one of PERFORMER_ROLES. */
  role?: string;
  /** Where the person is in the venue. With none, the person is at the place of the group. */
  spot?: Spot;
  /** A small picture, as a data address. */
  picture?: string;
  /** The fields of an imported file that the console has no place for, by name. */
  categories?: Record<string, string>;
}
export const PERFORMER_ROLES = ['TEAM MEMBER', 'PRESENTER', 'PERFORMER', 'PARTICIPANT'];
export interface PerformerGroup { name: string; performers: Performer[]; /** Where the group is in the venue (AIR SPACE). */ spot?: Spot }
/** A place in the venue: a floor, and the point on it, each from -1 to 1 (left to right, near to far). */
export interface Spot { floor: string; across: number; ahead: number }

/** The number of group buckets that the footer holds. */
export const GROUP_SLOTS = 40;
export const CHANGED = 'xtm-performers-changed';
const KEY = 'xtm.performers.v1';

export function groups(): PerformerGroup[] {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(kept) ? kept.filter((group) => typeof group?.name === 'string' && Array.isArray(group.performers)).slice(0, GROUP_SLOTS) : [];
  } catch { return []; }
}

export function save(all: PerformerGroup[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { throw new Error('This browser has no more room for performers. Remove some pictures or groups.'); }
  window.dispatchEvent(new CustomEvent(CHANGED));
}

export const newPerformer = (name: string): Performer => ({ name, microphone: '', auxiliary: 0, microphoneFrequency: '', earFrequency: '' });

/** The group that a row goes to: `target`, or with no target the group in the file. */
export const groupNameOf = (row: ImportRow, target: string): string => target || (row.group || 'PERFORMERS').toUpperCase();

export const findPerformer = (all: PerformerGroup[], groupName: string, name: string): Performer | undefined =>
  all.find((group) => group.name === groupName)?.performers.find((performer) => performer.name.toLowerCase() === name.toLowerCase());

/**
 * Gives the list with the rows of a file added, and the number of rows taken. `all` stays as it is. A performer of the
 * same name in the same group keeps the microphone and auxiliary set here. A row for a group past the last slot is not taken.
 */
export function combine(all: PerformerGroup[], rows: ImportRow[], target = ''): { all: PerformerGroup[]; taken: number } {
  const combined = structuredClone(all);
  let taken = 0;
  for (const row of rows) {
    const groupName = groupNameOf(row, target);
    let group = combined.find((found) => found.name === groupName);
    if (!group) {
      if (combined.length >= GROUP_SLOTS) continue;
      combined.push(group = { name: groupName, performers: [] });
    }
    let performer = findPerformer([group], groupName, row.name);
    if (!performer) group.performers.push(performer = newPerformer(row.name));
    if (row.frequency) performer[row.ear ? 'earFrequency' : 'microphoneFrequency'] = row.frequency;
    if (Object.keys(row.categories).length) performer.categories = { ...performer.categories, ...row.categories };
    taken++;
  }
  return { all: combined, taken };
}

/** Adds the rows to the running list and keeps it. Gives the number of rows taken. */
export function merge(rows: ImportRow[], target = ''): number {
  const { all, taken } = combine(groups(), rows, target);
  save(all);
  return taken;
}

/** The performer whose microphone is `flow`, so that a face can name who it hears. */
export function performerOfMicrophone(flow: string): Performer | undefined {
  return flow ? groups().flatMap((group) => group.performers).find((performer) => performer.microphone === flow) : undefined;
}

/** The flow identifiers that performers use. The POOL MANAGER puts them in its PERFORMERS bubble. */
export function performerFlows(): Set<string> {
  return new Set(groups().flatMap((group) => group.performers.flatMap((performer) =>
    [performer.microphone, performer.auxiliary ? `wbs-faders-a${performer.auxiliary}` : ''].filter(Boolean))));
}
