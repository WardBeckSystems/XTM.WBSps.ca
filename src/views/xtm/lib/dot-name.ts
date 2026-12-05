/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * A name on a little red dot-matrix screen (user, 2026-12-04: "red DOT MATRIX … 16 chars … scrolling once
 * selected"): the XTM's 5×7 font in red, `cols` characters wide. A longer name shows its start and scrolls
 * through once its strip is selected (css/components/dot-name.css: .selected / [data-on="1"] around it).
 */
import { renderDotMatrix } from './dot-matrix';

export const DM_RED = '#ff3b2f';
export const DM_RED_OFF = 'rgba(255, 59, 47, 0.08)';
const PITCH = 6.2;
const GAP = 3; // blank characters between the end of a scrolling name and its start again

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The screen's inside: an SVG `cols` characters wide, the name scrolling in it when it is longer. */
export function dotNameSvg(text: string, cols = 16): string {
  const t = text.replace(/\s+/g, ' ').trim();
  const w = cols * PITCH - 1.2 + 1.6;
  const vb = `-0.8 -0.8 ${w.toFixed(1)} 7.6`;
  if (t.length <= cols) {
    return `<svg viewBox="${vb}" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${renderDotMatrix(t.padEnd(cols), 0, 0, 1, DM_RED, DM_RED_OFF)}</svg>`;
  }
  // the off dots stay put (the screen), the lit ones run: name, gap, name again, so the loop is seamless
  const run = t + ' '.repeat(GAP) + t;
  const shift = (t.length + GAP) * PITCH;
  return `<svg viewBox="${vb}" preserveAspectRatio="xMinYMid meet" aria-hidden="true">`
    + renderDotMatrix(' '.repeat(cols), 0, 0, 1, DM_RED, DM_RED_OFF)
    + `<g class="dm-run" style="--dm-shift:${(-shift).toFixed(1)}px;--dm-dur:${((t.length + GAP) * 0.28).toFixed(2)}s">${renderDotMatrix(run, 0, 0, 1, DM_RED, 'transparent')}</g></svg>`;
}

/** A dot-matrix name as an element: the text stays readable to screen readers and as the tooltip. */
export function dotName(text: string, cols = 16, cls = ''): string {
  return `<span class="dm-name${cls ? ` ${cls}` : ''}" style="--dm-cols:${cols}" data-dm="${esc(text)}" title="${esc(text)}"><span class="dm-sr">${esc(text)}</span>${dotNameSvg(text, cols)}</span>`;
}

/** Put a name on an existing screen, redrawing only when it changed. */
export function setDotName(el: Element | null, text: string, cols = 16): void {
  if (!el || (el as HTMLElement).dataset.dm === text) return;
  const h = el as HTMLElement;
  h.dataset.dm = text;
  h.title = text;
  h.classList.add('dm-name');
  h.style.setProperty('--dm-cols', String(cols));
  h.innerHTML = `<span class="dm-sr">${esc(text)}</span>${dotNameSvg(text, cols)}`;
}
