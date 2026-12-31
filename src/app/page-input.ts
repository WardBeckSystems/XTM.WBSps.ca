/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the page tells the Tap about its own input: the source that the shown view picked, and whether signal is there.
 *
 * Why: the Tap cannot see the source that a page picked, and every control protocol lists each input and its state
 * (XTM (Ward-Beck XTM console) issue 260; the owner, 2026-12-30: "the page views may report"). Nothing is made up: with
 * no source the input is `null`, and a level is said only when the page measures signal. No imports that run, so that
 * Node can test it. Used by: page-input-report.ts. Test: tools/check-page-input.mjs.
 */

/** The views whose meters draw the page's own input (the Tap's crate wbs-plugin, inputs.rs, holds the same list). */
export const REPORTING_VIEWS = ['loudness', 'analyzer', 'data'];

/** What POST /api/inputs takes. */
export interface PageInput { view: string; source: string; state: 'null' | 'silent' | 'active'; 'level_db': number | null }

/**
 * Gives the report for `view`, or null when that view reports nothing. `connected`: the page has a source.
 * `hasSignal` and `peaks` are those of the meters (decibels of full scale, left and right).
 */
export function pageInput(view: string, source: string, connected: boolean, hasSignal: boolean, peaks: readonly number[]): PageInput | null {
  if (!REPORTING_VIEWS.includes(view)) return null;
  if (!connected) return { view, source: '', state: 'null', 'level_db': null };
  const measured = peaks.filter(Number.isFinite);
  const active = hasSignal && measured.length > 0;
  return { view, source, state: active ? 'active' : 'silent', 'level_db': active ? Math.round(Math.max(...measured)) : null };
}
