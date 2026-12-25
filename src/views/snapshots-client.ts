/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the SNAPSHOTS rack knows without the page: the shape of GET /api/snapshot (Audio Tap apps/snapshot) and the
 * part of a snapshot that the page keeps: its own monitor and meter routes, and which views and tabs stand in the
 * monitor buckets (XTM (Ward-Beck XTM console) issue 253).
 *
 * Why: the routes of the METERS, SPEAKERS and CUE columns live in the browser (WebRouter), not in the Tap, so the
 * page sends them with a store and sets them again after a recall. A separate file, so that a test can run it.
 */

/** The parts of the console that a recall scope and a recall safe name. */
export const PARTS = ['faders', 'mutes', 'routes', 'eq', 'buses', 'monitor'] as const;

/** One snapshot of the list. */
export interface SnapshotLine { number: number; name: string; saved_at: number; settings: number; parts: string[] }
/** One step of the cue list. */
export interface CueLine { snapshot: number; fade_seconds: number; name?: string }
/** What the last recall did; `page` is what this page kept in the snapshot. */
export interface Recall { sequence: number; number: number; parts: string[]; changed: number; missing: number; failures: string[]; page: PageState | null; undone?: boolean }
/** The answer of GET and POST /api/snapshot. */
export interface SnapshotStatus {
  snapshots: SnapshotLine[];
  safe: { parts: string[]; paths: string[] };
  cues: CueLine[];
  cue: number;
  recall: Recall | null;
  /** the number of the snapshot whose recall UNDO RECALL undoes; null or absent: none */
  undo?: number | null;
}

/** The page's own routes: for each output column of the router view, the input row on it, or -1. */
export interface PageRoutes { outputs: number[] }

/** What a page keeps in a snapshot: its routes, and the view part of its address (the buckets and their tabs). */
export interface PageState extends PageRoutes { layout?: string }

/** Gives the part of an address that names the views of the buckets: what stands before the look ("#faders+b=coms/mxl" → "faders+b=coms"). */
export function bucketsOf(hash: string): string {
  return hash.replace(/^#/, '').split('/')[0]!;
}

/** Gives the address with the buckets of `layout` and the look of `hash`; `hash` itself when nothing changes. */
export function withBuckets(hash: string, layout: string | undefined): string {
  if (!layout || layout === bucketsOf(hash)) return hash;
  const slash = hash.indexOf('/');
  return `#${layout}${slash < 0 ? '' : hash.slice(slash)}`;
}

/** The part of the router view that this file needs. */
export interface Crosspoints { matrix: boolean[][]; toggleCrosspoint(row: number, column: number): void }

/** Gives the page's routes now. `skip` marks the columns that the Tap keeps itself (the router's outputs). */
export function pageRoutes(router: Crosspoints, skip: (column: number) => boolean): PageRoutes {
  const columns = router.matrix[0]?.length ?? 0;
  return { outputs: Array.from({ length: columns }, (_, column) => (skip(column) ? -1 : router.matrix.findIndex((row) => row[column]))) };
}

/**
 * Sets the page's routes of a snapshot, one crosspoint at a time through the router, so that its own rules (no
 * feedback, no route with no Tap) stay in force. Gives the number of columns changed.
 */
export function restorePageRoutes(router: Crosspoints, routes: PageRoutes | null | undefined, skip: (column: number) => boolean): number {
  if (!routes || !Array.isArray(routes.outputs)) return 0;
  let changed = 0;
  const columns = Math.min(routes.outputs.length, router.matrix[0]?.length ?? 0);
  for (let column = 0; column < columns; column++) {
    if (skip(column)) continue;
    const wanted = routes.outputs[column]!;
    const now = router.matrix.findIndex((row) => row[column]);
    if (wanted === now || wanted >= router.matrix.length) continue;
    // a press on the lit crosspoint clears the output; a press on another replaces its source
    router.toggleCrosspoint(wanted < 0 ? now : wanted, column);
    changed++;
  }
  return changed;
}

/** Gives the cue list with the step at `index` moved `step` places (-1 up, 1 down); the same list at its ends. */
export function moved(cues: CueLine[], index: number, step: number): CueLine[] {
  const to = index + step;
  if (index < 0 || index >= cues.length || to < 0 || to >= cues.length) return cues;
  const list = cues.slice();
  [list[index], list[to]] = [list[to]!, list[index]!];
  return list;
}

/** Gives the lowest snapshot number that is free. */
export function freeNumber(snapshots: SnapshotLine[]): number {
  const taken = new Set(snapshots.map((snapshot) => snapshot.number));
  let number = 1;
  while (taken.has(number)) number++;
  return number;
}
