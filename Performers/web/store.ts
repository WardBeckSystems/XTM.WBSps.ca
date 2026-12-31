/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The performers and their groups, kept in this browser.
 * A group is one bucket. A performer has a microphone (an input flow) and an in-ear (an auxiliary send of the console).
 * The auxiliary is a label here: it makes no audio route (the Audio Tap cannot yet send one to an in-ear).
 */
import type { ImportRow } from './import';

export interface Performer { name: string; microphone: string; auxiliary: number; microphoneFrequency: string; earFrequency: string; declare?: boolean }
export interface PerformerGroup { name: string; performers: Performer[] }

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
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent(CHANGED));
}

export const newPerformer = (name: string): Performer => ({ name, microphone: '', auxiliary: 0, microphoneFrequency: '', earFrequency: '' });

/**
 * Adds the rows of a list. A performer of the same name in the same group keeps the microphone and auxiliary set here.
 * Gives the number of rows taken; a row for a group past the last slot is not taken.
 */
export function merge(rows: ImportRow[]): number {
  const all = groups();
  let taken = 0;
  for (const row of rows) {
    const groupName = (row.group || 'PERFORMERS').toUpperCase();
    let group = all.find((found) => found.name === groupName);
    if (!group) {
      if (all.length >= GROUP_SLOTS) continue;
      all.push(group = { name: groupName, performers: [] });
    }
    let performer = group.performers.find((found) => found.name.toLowerCase() === row.name.toLowerCase());
    if (!performer) group.performers.push(performer = newPerformer(row.name));
    if (row.frequency) performer[row.ear ? 'earFrequency' : 'microphoneFrequency'] = row.frequency;
    taken++;
  }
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
