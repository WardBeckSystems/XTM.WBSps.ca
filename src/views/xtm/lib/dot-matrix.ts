/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** 5x7 dot-matrix SVG renderer (VFD display). */
import { dotGlyph } from './font-5x7';
import { rosettaDots, onLanguage } from '../../../../Rosetta.WBSps.ca/web/rosetta';

/**
 * The dots of one colour are one <path> (each dot a zero-length round-capped stroke), not a <circle> each: a screen of
 * eight characters was 280 elements, and the console's screens came to 250 000 (1.5 GB a tab, 2026-12-05). The path
 * keeps fill="<colour>" so the themes' [fill="…"] selectors still match it (they set stroke and stroke-width).
 */
export function renderDotMatrix(text: string, x: number, y: number, pitch: number, onColor: string, offColor: string): string {
  // in a group that keeps its English and its place, so a language change draws it again where it is (below)
  const at = JSON.stringify([text, x, y, pitch, onColor, offColor]).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<g class="dm-text" data-dm="${at}">${dotsOf(text, x, y, pitch, onColor, offColor)}</g>`;
}

/** each line of dots drawn once (#66: a TAP poll drew the same screens' dots as text again, hundreds a poll); keyed by
 *  the text as shown (after the language), so a language change draws anew */
const dotsDrawn = new Map<string, string>();
function dotsOf(text: string, x: number, y: number, pitch: number, onColor: string, offColor: string): string {
  const key = `${rosettaDots(text)}|${text.length}|${x}|${y}|${pitch}|${onColor}|${offColor}`;
  let s = dotsDrawn.get(key);
  if (s === undefined) {
    if (dotsDrawn.size > 4000) dotsDrawn.clear();
    s = drawDots(text, x, y, pitch, onColor, offColor);
    dotsDrawn.set(key, s);
  }
  return s;
}
function drawDots(text: string, x: number, y: number, pitch: number, onColor: string, offColor: string): string {
  const d: Record<string, string> = {};
  // the language shown (MXL logo): a translation longer than the screen's cells is drawn whole, its dots smaller so
  // it fills the same width, centred on the line (never cut short)
  const cells = text.length;
  text = rosettaDots(text);
  if (cells && text.length > cells) {
    const p2 = (pitch * cells) / text.length;
    y += ((pitch - p2) * 7) / 2;
    pitch = p2;
  }
  for (let ci = 0; ci < text.length; ci++) {
    const char = text[ci] ?? ' ';
    const g = dotGlyph(char);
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

/** The language changed (Rosetta.WBSps.ca/web/rosetta.ts): every screen on the page drawn again in it, in place. */
onLanguage(() => {
  document.querySelectorAll<SVGGElement>('g.dm-text[data-dm]').forEach((g) => {
    try {
      const [t, x, y, p, on, off] = JSON.parse(g.dataset.dm!) as [string, number, number, number, string, string];
      g.innerHTML = dotsOf(t, x, y, p, on, off);
    } catch { /* not one of ours */ }
  });
});
