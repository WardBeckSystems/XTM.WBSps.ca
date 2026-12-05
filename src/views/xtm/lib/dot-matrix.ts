/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/** 5x7 dot-matrix SVG renderer (VFD display). */
import { FONT_5X7 } from './font-5x7';

/**
 * The dots of one colour are one <path> (each dot a zero-length round-capped stroke), not a <circle> each: a screen of
 * eight characters was 280 elements, and the console's screens came to 250 000 (1.5 GB a tab, 2026-12-05). The path
 * keeps fill="<colour>" so the themes' [fill="…"] selectors still match it (they set stroke and stroke-width).
 */
export function renderDotMatrix(text: string, x: number, y: number, pitch: number, onColor: string, offColor: string): string {
  const d: Record<string, string> = {};
  for (let ci = 0; ci < text.length; ci++) {
    const char = text[ci] ?? ' ';
    const g = FONT_5X7[char] ?? FONT_5X7[' ']!;
    const cx = x + ci * pitch * 6.2;
    for (let row = 0; row < 7; row++) {
      const rowBits = g[row] ?? 0;
      for (let col = 0; col < 5; col++) {
        const c = (rowBits >> (4 - col)) & 1 ? onColor : offColor;
        d[c] = (d[c] ?? '') + `M${(cx + col * pitch).toFixed(1)} ${(y + row * pitch).toFixed(1)}h0`;
      }
    }
  }
  return dotPaths(d, pitch * 0.38);
}

/** One path per colour, dots of radius r (zero-length strokes with round caps); transparent dots are left out */
export function dotPaths(d: Record<string, string>, r: number): string {
  let s = '';
  for (const c in d) if (c !== 'transparent' && c !== 'none') s += `<path class="dm-dots" fill="${c}" stroke="${c}" stroke-width="${(2 * r).toFixed(2)}" stroke-linecap="round" d="${d[c]}"/>`;
  return s;
}
