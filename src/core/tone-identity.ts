/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * TONES THAT SAY WHICH CHANNEL THEY ARE: the stereo identity patterns of the POD-33 (XTM (Ward-Beck XTM console) issue 434).
 *
 * | Word         | Pattern                                                          | Repeats |
 * |--------------|------------------------------------------------------------------|---------|
 * | `ebu_stereo` | the left is off for 250 milliseconds                             | 3 s     |
 * | `glits`      | the left is off 0 to 250; the right 500 to 750 and 1000 to 1250  | 4 s     |
 *
 * `ebu_stereo` is the pattern of EBU (European Broadcasting Union) Tech 3304. GLITS is Graham's Line Identification
 * Tone System. The place in a pattern is the UTC (Coordinated Universal Time) time since 1970 modulo its length, as the
 * Tap counts it (Generators `rust/src/identity.rs`, `stereo_gate`), so the page's meters and scope have the Tap's gaps.
 *
 * Why one function: the meters, the scope and the browser player must not each have their own rule.
 * Used by: the Web Router's calculated POD-33 meter, the POD-33 panel's scope and knob.
 */

/** A stereo identity pattern, as `/api/test_tone` takes it in `identity`. */
export type StereoIdentity = 'none' | 'ebu_stereo' | 'glits';

/** The patterns, in the order of the BEEP knob. */
export const STEREO_IDENTITIES: StereoIdentity[] = ['none', 'ebu_stereo', 'glits'];

/** The length of each pattern in milliseconds (0: no pattern). */
export const IDENTITY_CYCLE_MILLISECONDS: Record<StereoIdentity, number> = { none: 0, ebu_stereo: 3000, glits: 4000 };

/** The gaps of each side in milliseconds from the start of the pattern: [from, until]. */
const GAPS: Record<StereoIdentity, { left: [number, number][]; right: [number, number][] }> = {
  none: { left: [], right: [] },
  ebu_stereo: { left: [[0, 250]], right: [] },
  glits: { left: [[0, 250]], right: [[500, 750], [1000, 1250]] },
};

/** Gives the pattern of a word of the Tap; an unknown or missing word is no pattern. */
export function identityOf(word: unknown): StereoIdentity {
  return STEREO_IDENTITIES.includes(word as StereoIdentity) ? (word as StereoIdentity) : 'none';
}

/**
 * Tells if the left and the right play at `secondsNow` (seconds since 1970, as `Date.now() / 1000`): `[left, right]`.
 *
 * The place is counted in whole microseconds, so an edge of the table is exact.
 */
export function identityGate(identity: StereoIdentity, secondsNow: number): [boolean, boolean] {
  const cycle = IDENTITY_CYCLE_MILLISECONDS[identity] ?? 0;
  if (!cycle) return [true, true];
  const place = (Math.round(secondsNow * 1e6) % (cycle * 1000)) / 1000;
  const inGap = (gaps: [number, number][]) => gaps.some(([from, until]) => place >= from && place < until);
  return [!inGap(GAPS[identity].left), !inGap(GAPS[identity].right)];
}
