/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * CHECK: a lit mark in the footer while a listening check of the monitor is on (XTM (Ward-Beck XTM console) issue 436).
 *
 * Why: MONO, CUT L, CUT R and the polarity of right change what the operator hears. A check that is left on is a
 * fault that nobody sees from another view. The mark names the checks (`CHECK: CUT L`), and a press clears each of
 * them (POST /api/headphones {"normal": "all"}), as the NORMAL key of the control room module does.
 *
 * - The mark reads GET /api/headphones of the Audio Tap while the footer shows: Cue/HP, the control room and each
 *   output's M475A.
 * - No Tap, or a Tap from before the checks: no mark.
 * - The mark goes dark only from the Tap's answer. A press that the Tap did not take leaves it lit, and its tooltip
 *   says the reason.
 *
 * Used by: src/app.ts. Checked by: tools/check-monitor-checks.mjs.
 */
import { tapBase } from '../core/tap-base';
import { ShownTimer } from '../modules/visible-loop';

/** The time between two questions while the footer shows, in milliseconds. */
const AGAIN_MILLISECONDS = 2000;

/** The checks: the key of the Tap's answer and the words of the mark. */
const CHECK_WORDS: readonly (readonly [key: string, words: string])[] = [['mono', 'MONO'], ['cut_left', 'CUT L'], ['cut_right', 'CUT R'], ['invert_right', 'Ø R']];

/** A part of the Tap's answer that can have checks on: Cue/HP (the answer itself), the control room, an output. */
type CheckHolder = Record<string, unknown> | null | undefined;

/**
 * Gives the words of the mark for an answer of GET /api/headphones: `CHECK: CUT L · Ø R`, each check one time, in
 * the order of the keys. An empty text: no check is on, or the Tap is from before the checks (no `checks` key).
 */
export function checkMarkWords(reply: CheckHolder): string {
  if (!reply || typeof reply.checks !== 'boolean') return '';
  const holders: CheckHolder[] = [reply, reply.control_room as CheckHolder, ...(Array.isArray(reply.outputs) ? reply.outputs as CheckHolder[] : [])];
  const words = CHECK_WORDS.filter(([key]) => holders.some((holder) => holder?.[key] === true)).map(([, word]) => word);
  return words.length ? `CHECK: ${words.join(' · ')}` : '';
}

/** Shows the mark with `words`, or hides it when there are none. */
function paint(mark: HTMLElement, words: string): void {
  mark.hidden = !words;
  if (mark.textContent !== words) mark.textContent = words;
  if (words) mark.title = `${words}. A listening check of the monitor is on. Click to clear each check (NORMAL)`;
}

/** Asks the Tap and paints the mark. No answer: no mark. */
async function ask(mark: HTMLElement): Promise<void> {
  const reply = await fetch(`${tapBase()}/api/headphones`, { cache: 'no-store', signal: AbortSignal.timeout(3000) })
    .then((response) => (response.ok ? response.json() : null)).catch(() => null);
  paint(mark, checkMarkWords(reply));
}

/** Clears each check on the Tap. The mark is painted from the Tap's answer; a failure leaves it and says why. */
async function clear(mark: HTMLElement): Promise<void> {
  mark.setAttribute('aria-busy', 'true');
  try {
    const response = await fetch(`${tapBase()}/api/headphones`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ normal: 'all' }), signal: AbortSignal.timeout(3000) });
    const reply = await response.json().catch(() => null);
    if (!response.ok || !reply || reply.error) throw new Error(reply?.error ? `the TAP said ${reply.error}` : `the TAP answered ${response.status}`);
    paint(mark, checkMarkWords(reply));
  } catch (error) {
    mark.title = `NOT CLEARED: ${error instanceof Error && !/abort|fetch|network/i.test(error.message) ? error.message : 'TAP did not answer'}`;
  } finally {
    mark.removeAttribute('aria-busy');
  }
}

/**
 * Connects the footer mark (`#btnMonitorCheck`) and starts its poll while the footer shows. Gives the function that
 * stops it. No mark in the page: nothing happens.
 */
export function initialiseMonitorCheckMark(): () => void {
  const mark = document.getElementById('btnMonitorCheck');
  const footer = mark?.closest<HTMLElement>('.drawer-toggle') ?? mark?.parentElement;
  if (!mark || !footer) return () => {};
  mark.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); void clear(mark); });
  return new ShownTimer(AGAIN_MILLISECONDS, () => void ask(mark)).watch(footer);
}
