/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Which clock the computer follows: the answer of GET /api/clock-source of the Audio Tap, and its words for the
 * footer and for the M319 (XTM (Ward-Beck XTM console) issue 447).
 *
 * Why: the M319 named PTP (Precision Time Protocol) as the master as soon as a grandmaster was heard, also when the
 * computer did not follow it. The Tap now works out which clock is in use; this file only asks and words the answer.
 *
 * - An answer: the source in use, the first source, the fall and the list in order.
 * - 404: a Tap from before the clock source ('older'). No footer readout; the M319 says "PTP heard", not "master".
 * - No answer: the Tap is gone ('gone'). The footer shows `CLOCK -`.
 *
 * Used by: src/app/clock-line.ts, src/views/clock-sources-box.ts, src/views/data-stream-view.ts.
 * Checked by: tools/check-clock-source.mjs.
 */
import { tapBase } from './tap-base';

/** One source of the list, in order. */
export interface ClockSourceRow {
  name: string;
  words: string;
  /** 'in_use', 'lost', 'ready' or 'not_used'. */
  state: string;
  held: boolean;
}

/** The answer of the Tap. */
export interface ClockSource {
  /** 'ptp', 'reference_clock', 'network_time', 'internal' or 'unknown'. */
  in_use: string;
  words: string;
  first: string | null;
  chosen: boolean;
  fallen: boolean;
  /** When the fall started, in seconds of the calendar; 0 when not fallen. */
  since: number;
  reason: string;
  /** The words of the one alarm, empty when not fallen. */
  alarm: string;
  service: string;
  /** The root job of the clock list is installed: the Tap holds a lost source until RETURN. */
  controls: boolean;
  sources: ClockSourceRow[];
}

/** What a question gave: the answer, a Tap from before the clock source, or no Tap. */
export type ClockAnswer = ClockSource | 'older' | 'gone';

/** The PTP leader that the AES67 streams name (GET /api/aes67). */
export interface PtpLeader { domain: number | string; identity: string }

/** Tells if a value is an answer of the Tap, and not one of the two words. */
export const isClockSource = (answer: ClockAnswer | null): answer is ClockSource => !!answer && typeof answer === 'object';

/** Reads a body as a clock source; a body without `in_use` is from another program. */
function read(body: unknown): ClockAnswer {
  const found = body as Partial<ClockSource> | null;
  if (!found || typeof found.in_use !== 'string') return 'older';
  return { ...found, words: found.words ?? '-', first: found.first ?? null, sources: Array.isArray(found.sources) ? found.sources : [] } as ClockSource;
}

/** Asks the Tap which clock is in use. */
export async function askClockSource(): Promise<ClockAnswer> {
  try {
    const response = await fetch(`${tapBase()}/api/clock-source`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (!response.ok) return 'older';
    return read(await response.json().catch(() => null));
  } catch {
    return 'gone';
  }
}

/** Sends FIRST or RETURN. Gives the new answer, or the words of the refusal. */
export async function sendClockSource(body: { first: string } | { return: true }): Promise<ClockSource | string> {
  try {
    const response = await fetch(`${tapBase()}/api/clock-source`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(3000) });
    const reply = await response.json().catch(() => null) as { refused?: string; error?: string } | null;
    if (!response.ok) return String(reply?.refused ?? reply?.error ?? `the TAP answered ${response.status}`);
    const answer = read(reply);
    return isClockSource(answer) ? answer : 'the TAP gave no clock source';
  } catch {
    return 'TAP did not answer';
  }
}

/** The words of the footer: `CLOCK PTP`, `CLOCK NETWORK TIME`, `CLOCK INTERNAL`, `CLOCK -`; none with an older Tap. */
export function clockLineWords(answer: ClockAnswer): string {
  if (answer === 'older') return '';
  return `CLOCK ${answer === 'gone' ? '-' : answer.words || '-'}`;
}

/** What the footer line tells a pointer that rests on it. */
export function clockLineTitle(answer: ClockAnswer): string {
  if (!isClockSource(answer)) return 'The Audio Tap does not answer: the clock in use is not known. Click to open TIMING';
  const fall = answer.fallen ? `${answer.alarm}${answer.reason ? ` (${answer.reason})` : ''}. ` : '';
  return `${fall}The computer follows ${answer.words === '-' ? 'a clock that the Tap cannot read' : answer.words}. Click to open TIMING`;
}

/**
 * The words of CLOCK MASTER on the M319. PTP is named as the master only when the computer follows it. With an
 * older Tap the screen says "PTP heard", because nobody knows if it is followed.
 */
export function clockMasterWords(answer: ClockAnswer | null, leader: PtpLeader | null | undefined): string {
  const grandmaster = leader ? `domain ${leader.domain} GM ${leader.identity}` : '';
  if (!isClockSource(answer)) return grandmaster ? `PTP heard: ${grandmaster}` : 'system clock (NTP)';
  const heard = grandmaster ? ' · PTP heard, not followed' : '';
  switch (answer.in_use) {
    case 'ptp': return grandmaster ? `PTP ${grandmaster}` : 'PTP';
    case 'reference_clock': return 'REFERENCE CLOCK';
    case 'network_time': return `system clock (NTP)${heard}`;
    case 'internal': return `INTERNAL, no reference${heard}`;
    default: return `not known${heard}`;
  }
}

/** The words of a state on the M319. */
export const CLOCK_STATE_WORDS: Record<string, string> = { in_use: 'IN USE', lost: 'LOST', ready: 'READY', not_used: 'NOT USED' };
