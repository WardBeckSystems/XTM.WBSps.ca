/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The 5 × 7 dot-matrix font: Latin, digits, signs, pictographs and the Ukrainian capitals.
 *
 * Why: all red, green and yellow dot-matrix screens draw text with this one font. The other scripts are in
 * SUB MODULE - Rosetta.WBSps.ca/web/font-5x7-world.ts.
 * Used by: views/xtm/lib/dot-matrix.ts, views/xtm/lib/dot-keyboard.ts, and the COMS face.
 */
import { FONT_5X7_WORLD, DOT_SAME_WORLD } from '../../../../SUB MODULE - Rosetta.WBSps.ca/web/font-5x7-world';
/** The glyphs: 7 rows, 5 bits in each row (MSB (Most Significant Byte) = left column). Why: the dot screens draw each character from its glyph. */
export const FONT_5X7: Record<string, readonly number[]> = {
  // Special characters and pictographs, for names (user, 2026-12-04: "a few special characters … an extension that has emojis")
  '!': [4,4,4,4,4,0,4], '?': [14,17,1,2,4,0,4], '#': [10,10,31,10,31,10,10], '&': [12,18,20,8,21,18,13],
  '(': [2,4,8,8,8,4,2], ')': [8,4,2,2,2,4,8], "'": [12,4,8,0,0,0,0], '*': [0,4,21,14,21,4,0], '=': [0,0,31,0,31,0,0],
  '_': [0,0,0,0,0,0,31], '<': [2,4,8,16,8,4,2], '>': [8,4,2,1,2,4,8], '@': [14,17,1,13,21,21,14], ',': [0,0,0,0,12,4,8],
  '♥': [0,10,31,31,14,4,0], '★': [4,4,31,14,10,17,0], '♪': [4,6,5,4,12,28,24], '☺': [0,10,10,0,17,14,0],
  '✓': [0,1,1,2,18,12,4], '✕': [0,17,10,4,10,17,0], '→': [0,4,2,31,2,4,0], '←': [0,4,8,31,8,4,0],
  '↑': [4,14,21,4,4,4,4], '↓': [4,4,4,4,21,14,4], '●': [0,14,31,31,31,14,0], '☎': [31,17,4,14,31,31,0], '⚠': [4,4,10,10,21,17,31],
  // Broadcast pictographs (user, 2026-12-05: "more mono emojis... think audio broadcast camera `mic` speaker tally
  // lighting", "one symbol for LX", "`MIC`"): `MIC`, CAM, LX (a lamp), SPEAKER, TALLY, HEADPHONES, ON AIR (a tower),
  // AUDIO (a wave), FADER, MONITOR
  '⚲': [14,31,31,14,4,4,14], '◙': [12,31,27,17,27,31,0], '☼': [14,17,17,10,14,14,4], '◄': [2,6,30,31,30,6,2],
  '◎': [0,14,17,21,17,14,0], 'Ω': [14,17,17,17,27,27,0], 'Ψ': [21,21,14,4,4,10,17], '∿': [0,8,20,21,5,2,0],
  '╪': [4,4,31,31,4,4,4], '▣': [31,17,17,17,31,4,14],
  // People, places and things (user, 2026-12-05: "talent", "person", "place", "thing", "DANGER", "cool dot matrix
  // emojis"): PERSON, TALENT (arms up), PLACE (a pin), THING (a box), DANGER (a skull), HIGH VOLTAGE, CLOCK, ALERT
  // (a bell), LOCK, HOME
  '♙': [14,14,4,31,4,10,17], '♔': [14,14,21,14,4,10,17], '⌖': [14,17,21,17,10,4,0], '◫': [31,21,31,21,21,31,0],
  '☠': [14,31,21,31,14,10,0], '⚡': [3,6,12,31,6,12,24], '◷': [14,17,21,23,17,14,0], '⍾': [4,14,14,14,31,0,4],
  '⚿': [14,17,17,31,27,31,0], '⌂': [4,14,31,17,21,21,31],
  ' ': [0,0,0,0,0,0,0], '-': [0,0,0,31,0,0,0], '/': [0,1,2,4,8,16,0], '.': [0,0,0,0,0,12,12],
  // The bar of the year (YYYY|n, n = YYYY - 1967: the year form of the archive)
  '|': [4,4,4,4,4,4,4],
  ':': [0,12,12,0,12,12,0], ';': [0,12,12,0,12,4,8], '+': [0,4,4,31,4,4,0], '%': [24,25,2,4,8,19,3],
  '0': [14,17,19,21,25,17,14], '1': [4,12,4,4,4,4,14], '2': [14,17,1,2,4,8,31],
  '3': [31,2,4,2,1,17,14], '4': [2,6,10,18,31,2,2], '5': [31,16,30,1,1,17,14],
  '6': [6,8,16,30,17,17,14], '7': [31,1,2,4,8,8,8], '8': [14,17,17,14,17,17,14], '9': [14,17,17,15,1,2,12],
  A: [14,17,17,17,31,17,17], B: [30,17,17,30,17,17,30], C: [14,17,16,16,16,17,14], D: [28,18,17,17,17,18,28],
  E: [31,16,16,30,16,16,31], F: [31,16,16,30,16,16,16], G: [14,17,16,23,17,17,15], H: [17,17,17,31,17,17,17],
  I: [14,4,4,4,4,4,14], J: [7,2,2,2,2,18,12], K: [17,18,20,24,20,18,17], L: [16,16,16,16,16,16,31],
  M: [17,27,21,21,17,17,17], N: [17,17,25,21,19,17,17], O: [14,17,17,17,17,17,14], P: [30,17,17,30,16,16,16],
  Q: [14,17,17,17,21,18,13], R: [30,17,17,30,20,18,17], S: [15,16,16,14,1,1,30], T: [31,4,4,4,4,4,4],
  U: [17,17,17,17,17,17,14], V: [17,17,17,17,17,10,4], W: [17,17,17,21,21,21,10], X: [17,17,10,4,10,17,17],
  Y: [17,17,17,10,4,4,4], Z: [31,1,2,4,8,16,31],
  a: [0,0,14,1,15,17,15], b: [16,16,22,25,17,17,30], c: [0,0,14,16,16,17,14], d: [1,1,13,19,17,17,15],
  e: [0,0,14,17,31,16,14], f: [6,9,8,28,8,8,8], g: [0,15,17,17,15,1,14], h: [16,16,22,25,17,17,17],
  i: [4,0,12,4,4,4,14], j: [2,0,6,2,2,18,12], k: [16,16,18,20,24,20,18], l: [12,4,4,4,4,4,14], m: [0,0,26,21,21,17,17],
  n: [0,0,22,25,17,17,17], o: [0,0,14,17,17,17,14], p: [0,0,30,17,30,16,16], r: [0,0,22,25,16,16,16],
  q: [0,0,13,19,15,1,1],
  s: [0,0,14,16,14,1,30], t: [8,8,28,8,8,9,6], u: [0,0,17,17,17,19,13], v: [0,0,17,17,17,10,4],
  w: [0,0,17,17,21,21,10], x: [0,0,17,10,4,10,17], y: [0,0,17,17,15,1,14], z: [0,0,31,2,4,8,31],
  // The Ukrainian capitals (the Rosetta Stone, SUB MODULE - Rosetta.WBSps.ca/web/rosetta.ts). А В Е І К М Н О Р С Т Х use the Latin glyphs (DOT_SAME).
  'Б': [31,16,16,30,17,17,30], 'Г': [31,16,16,16,16,16,16], 'Ґ': [1,31,16,16,16,16,16], 'Д': [6,10,10,10,10,31,17],
  'Є': [14,17,16,28,16,17,14], 'Ж': [21,21,21,14,21,21,21], 'З': [14,17,1,6,1,17,14], 'И': [17,17,19,21,25,17,17],
  'Ї': [10,0,14,4,4,4,14], 'Й': [10,4,17,19,21,25,17], 'Л': [7,9,9,9,9,9,17], 'П': [31,17,17,17,17,17,17],
  'У': [17,17,17,15,1,17,14], 'Ф': [4,14,21,21,21,14,4], 'Ц': [18,18,18,18,18,31,1], 'Ч': [17,17,17,15,1,1,1],
  'Ш': [21,21,21,21,21,21,31], 'Щ': [21,21,21,21,21,31,1], 'Ь': [16,16,16,30,17,17,30], 'Ю': [18,21,21,29,21,21,18],
  'Я': [15,17,17,15,5,9,17]
};
/** The Cyrillic capitals that use the glyph of the same Latin letter. Why: the font holds each shape one time. */
export const DOT_SAME: Record<string, string> = { 'А': 'A', 'В': 'B', 'Е': 'E', 'І': 'I', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X' };
/**
 * Gives a character that the font has: the character, its Latin look-alike, or the letter without its accent
 * (É → E, Ü → U; ß → S). The other scripts of the Rosetta Stone (Greek, Armenian, Georgian, Hebrew, Arabic,
 * Tifinagh …) are in SUB MODULE - Rosetta.WBSps.ca/web/font-5x7-world.ts.
 * Why: a name in any language must show on a dot screen.
 */
export const dotChar = (character: string): string => {
  if (FONT_5X7[character] || FONT_5X7_WORLD[character]) return character;
  const same = DOT_SAME[character] ?? DOT_SAME_WORLD[character];
  if (same) return same;
  if (character === 'ß') return 'S';
  if (character === '’') return "'";
  const base = character.normalize('NFD').replace(/\p{M}/gu, '').charAt(0) || character; // Ά → Α, Ё → Е: look up again
  return base !== character ? dotChar(base) : character;
};
/** Gives the glyph for a character (a blank when the font has no similar glyph). Why: the dot screens draw it. */
export const dotGlyph = (character: string): readonly number[] => {
  const lookAlike = dotChar(character);
  return FONT_5X7[lookAlike] ?? FONT_5X7_WORLD[lookAlike] ?? FONT_5X7[' ']!;
};
