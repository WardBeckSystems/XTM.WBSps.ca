/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The install choice as a checklist (Ward-Beck-Audio-Tap#84): what is ticked, what is ticked because something needs
 * it, what it costs, and the names that go back to the Tap. The catalogue is the Tap's (GET /api/modules,
 * linux/tap-modules.tsv).
 *
 * Why a separate file: these are rules with no page, so tools/check-tap-choice.mjs can try them. The face that draws
 * them is tap-choice-face.ts.
 */

/** One row of the Tap's catalogue: `process` "-" is a set of views with no process of their own. */
export interface CatalogueRow { process: string; bucket: string; views: string[]; needs: string[] }
/** The measured cost of one process at rest. */
export interface Cost { awake_percent: number; asleep_percent: number; megabytes: number }

/** The bucket that every Tap runs. */
const CORE = 'CORE';

/** The buckets a person chooses from, in the order of the table. */
export function bucketsOf(catalogue: CatalogueRow[]): string[] {
  return [...new Set(catalogue.map((row) => row.bucket))].filter((bucket) => bucket !== CORE);
}

/**
 * The names that can be ticked in a bucket: its processes, or the bucket itself when none of its views has a process
 * (DOCUMENTATION).
 */
export function namesIn(catalogue: CatalogueRow[], bucket: string): string[] {
  const processes = [...new Set(catalogue.filter((row) => row.bucket === bucket && row.process !== '-').map((row) => row.process))];
  return processes.length ? processes : [bucket];
}

/** The ticks of a saved choice. `asked` empty, or `all`: everything is ticked. */
export function pickedFrom(catalogue: CatalogueRow[], asked: string[]): Set<string> {
  // PROCESSING, saved before 2026-12-25, is the two buckets it became
  const wanted = asked.map((name) => name.toLowerCase()).flatMap((name) => (name === 'processing' ? ['filters', 'dynamics'] : [name]));
  const everything = !wanted.length || wanted.includes('all');
  const picked = new Set<string>();
  for (const bucket of bucketsOf(catalogue)) {
    for (const name of namesIn(catalogue, bucket)) {
      if (everything || wanted.includes(name.toLowerCase()) || wanted.includes(bucket.toLowerCase())) picked.add(name);
    }
  }
  return picked;
}

/** The processes that run because of the ticks but are not ticked: {process: the first that needs it}. */
export function neededBy(catalogue: CatalogueRow[], picked: Set<string>): Map<string, string> {
  const needed = new Map<string, string>();
  const queue = [...picked];
  for (let position = 0; position < queue.length; position++) {
    const name = queue[position];
    for (const need of catalogue.filter((row) => row.process === name).flatMap((row) => row.needs)) {
      if (picked.has(need) || needed.has(need)) continue;
      needed.set(need, name);
      queue.push(need);
    }
  }
  return needed;
}

/** The names to save: [] for everything, a bucket's name when all of it is ticked, else its ticked modules. */
export function namesToSave(catalogue: CatalogueRow[], picked: Set<string>): string[] {
  const buckets = bucketsOf(catalogue);
  const whole = buckets.filter((bucket) => namesIn(catalogue, bucket).every((name) => picked.has(name)));
  if (whole.length === buckets.length) return [];
  const covered = new Set(whole.flatMap((bucket) => namesIn(catalogue, bucket)));
  return [...whole, ...[...picked].filter((name) => !covered.has(name))];
}

/** The processes of a choice (the core, the ticked and the needed) and the sum of their measured cost. */
export function costOf(catalogue: CatalogueRow[], costs: Record<string, Cost>, picked: Set<string>): Cost & { processes: number } {
  const processes = new Set([
    ...catalogue.filter((row) => row.bucket === CORE).map((row) => row.process),
    ...[...picked, ...neededBy(catalogue, picked).keys()].filter((name) => catalogue.some((row) => row.process === name)),
  ]);
  const total = { processes: processes.size, awake_percent: 0, asleep_percent: 0, megabytes: 0 };
  for (const name of processes) {
    total.awake_percent += costs[name]?.awake_percent ?? 0;
    total.asleep_percent += costs[name]?.asleep_percent ?? 0;
    total.megabytes += costs[name]?.megabytes ?? 0;
  }
  return total;
}
