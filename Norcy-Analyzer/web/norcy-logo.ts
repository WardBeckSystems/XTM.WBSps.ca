/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The NORCY logo, an original brand of our own: a small emblem (a red rounded square with a sine wave cut through it)
 * and a bold, wide 1970s instrument wordmark.
 *
 * The drawing's one source is the WBSps.ca workspace's 2027/Norcy/svg/generators/norcy.py (it writes
 * Norcy-logo-light.svg and Norcy-logo-dark.svg there); the letters and the emblem below are its LETTER_PATHS and its
 * emblem, copied: change them there first, then here. Each letter is 80 wide and 60 tall, 90 apart; the emblem is 60
 * square, the letters start 76 after it.
 *
 * Why a separate file: the face (face.ts) and the favicon (public/favicon-norcy.svg) use the same drawing.
 */

/** The five letters N O R C Y, each placed (their own fill is the caller's). */
export const NORCY_LETTERS = [
  'M0 60 V0 H19 L62 37 V0 H80 V60 H61 L18 23 V60 Z',
  'M24 0 H56 Q80 0 80 24 V36 Q80 60 56 60 H24 Q0 60 0 36 V24 Q0 0 24 0 Z M28 16 Q16 16 16 28 V32 Q16 44 28 44 H52 Q64 44 64 32 V28 Q64 16 52 16 Z',
  'M0 60 V0 H56 Q80 0 80 21 Q80 36 66 40 L80 60 H61 L49 42 H16 V60 Z M16 15 H55 Q64 15 64 21 Q64 28 55 28 H16 Z',
  'M80 0 V16 H30 Q16 16 16 30 Q16 44 30 44 H80 V60 H26 Q0 60 0 34 V26 Q0 0 26 0 Z',
  'M0 0 H20 L40 23 L60 0 H80 L48 36 V60 H32 V36 Z',
].map((path, letterIndex) => `<path transform="translate(${letterIndex * 90} 0)" d="${path}"/>`).join('');

/** Gives the emblem, 60 square at the origin, in `colour`; `maskId` must be unique in the page. */
export const NORCY_EMBLEM = (maskId: string, colour: string): string =>
  `<mask id="${maskId}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="80" height="80"><rect x="-10" y="-10" width="80" height="80" fill="#fff"/>`
  + '<path d="M8 30 C16 6 22 6 30 30 S44 54 52 30" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/><circle cx="52" cy="13" r="4.5" fill="#000"/></mask>'
  + `<rect x="0" y="0" width="60" height="60" rx="12" fill="${colour}" mask="url(#${maskId})"/>`;
