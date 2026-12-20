/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws a red 2-digit 7-segment display in SVG (the McCurdy RANGE readout).
 *
 * Why: the McCurdy skin shows its range on two red digits. The drawing is the same in the view, the skin and the
 * style guide.
 * Used by: views/xtm-view.ts, views/xtm/skins/mccurdy/range.ts, styleguide/controls.ts.
 */

/** The box of the display, in SVG (Scalable Vector Graphics) user units. */
export interface SegmentWindow { left: number; top: number; width: number; height: number }

/** The lit segments (a to g) of each character. '-1', '┫' and '=' are the "-1" in one digit. */
const SEGMENTS_OF_CHARACTER: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd',
  '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '',
  '-1': 'bcg', '┫': 'bcg', '=': 'bcg'
};

/**
 * Gives the 2 characters of the display for a text. For -10 to -19, the first digit is "-1" in one cell.
 * Why: two cells must show values from -19 to 99.
 */
export function parseTwoDigits(text: string): [string, string] {
  const trimmed = text.trim();
  // -10 to -19: the first digit is "-1" ('bcg'); the second digit is the units.
  const teenMatch = trimmed.match(/^-1(\d)$/);
  if (teenMatch) {
    return ['-1', teenMatch[1]!];
  }
  // -1 to -9: the first digit is '-'; the second digit is the units.
  const singleNegativeMatch = trimmed.match(/^-(\d)$/);
  if (singleNegativeMatch) {
    return ['-', singleNegativeMatch[1]!];
  }
  // All other text: the last two characters, padded at the left.
  const padded = text.padStart(2);
  const length = padded.length;
  return [padded[length - 2]!, padded[length - 1]!];
}

/** Gives the SVG of the 2 digits, centred in the box W. Why: off segments show dim red, as on the real display. */
export function renderSevenSegment(text: string, displayBox: SegmentWindow): string {
  const digitWidth = 34, digitHeight = 48, thickness = 6, gap = 14;
  const firstLeft = displayBox.left + (displayBox.width - (2 * digitWidth + gap)) / 2, firstTop = displayBox.top + (displayBox.height - digitHeight) / 2;
  const on = '#ff2d1f', off = 'rgba(255,45,31,0.09)';
  let out = '';
  parseTwoDigits(text).forEach((character, digitIndex) => {
    const left = firstLeft + digitIndex * (digitWidth + gap) + 3, top = firstTop, halfHeight = digitHeight / 2;
    const segments: Record<string, [number, number, number, number]> = {
      a: [left + thickness / 2, top, digitWidth - thickness, thickness], d: [left + thickness / 2, top + digitHeight - thickness, digitWidth - thickness, thickness], g: [left + thickness / 2, top + halfHeight - thickness / 2, digitWidth - thickness, thickness],
      f: [left - thickness / 2 + 1, top + thickness / 2, thickness, halfHeight - thickness], b: [left + digitWidth - thickness / 2 - 1, top + thickness / 2, thickness, halfHeight - thickness],
      e: [left - thickness / 2 + 1, top + halfHeight + thickness / 2, thickness, halfHeight - thickness], c: [left + digitWidth - thickness / 2 - 1, top + halfHeight + thickness / 2, thickness, halfHeight - thickness]
    };
    const lit = SEGMENTS_OF_CHARACTER[character] ?? '';
    for (const segmentLetter of 'abcdefg') {
      const rectangle = segments[segmentLetter]!;
      out += `<rect x="${rectangle[0].toFixed(1)}" y="${rectangle[1].toFixed(1)}" width="${rectangle[2]}" height="${rectangle[3]}" rx="2" fill="${lit.includes(segmentLetter) ? on : off}" transform="skewX(-6)" transform-origin="${(left + digitWidth / 2).toFixed(1)} ${(top + halfHeight).toFixed(1)}"/>`;
    }
  });
  return out;
}
