/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The 5.1 strip (user, 2026-12-03: "extra 5.1 strip"): six bars, L R C LFE Ls Rs. It stands in the POD-22, right of
 * its PK LEDs (user, 2026-12-04: "skootch the 5.1 thing to THIS SPACE … to the right of the pod 22"), drawn in the
 * POD-22's own SVG units; each bar keeps its foot and travel on itself (data-y0, data-h) for the painter.
 */
import { NAMES_51 } from '../../../audio/engine/surround';

const W = 68, GAP = 2;
const BW = (W - GAP * 5) / 6;
/** dBFS -60 … 0 over the bar */
const frac = (db: number) => Math.max(0, Math.min(1, (db + 60) / 60));

/** The strip with its left edge at X, bars from Y down H tall (labels under them, "5.1" over them). */
export function renderSurroundStrip(X: number, Y: number, H: number): string {
  const bars = NAMES_51.map((n, c) => {
    const x = X + c * (BW + GAP);
    return `<rect x="${x.toFixed(1)}" y="${Y}" width="${BW.toFixed(1)}" height="${H}" fill="#121417"/>`
      + `<rect id="xtm_51_${c}" data-y0="${Y + H}" data-h="${H}" x="${x.toFixed(1)}" y="${Y + H}" width="${BW.toFixed(1)}" height="0" fill="#22c55e"/>`
      + `<text x="${(x + BW / 2).toFixed(1)}" y="${Y + H + 13}" font-size="${n.length > 2 ? 7 : 8.5}" font-weight="700" text-anchor="middle" fill="var(--xtm-51-ink, #8a919b)">${n}</text>`;
  }).join('');
  return `<g id="xtm_51_strip" class="xtm-51-strip" aria-label="5.1 meter: L R C LFE Ls Rs">
    <title>5.1: every channel of the TAP's meter tap (a stereo source on L / R)</title>
    <rect x="${X - 4}" y="${Y - 16}" width="${W + 8}" height="${H + 36}" rx="3" fill="#07080a" stroke="#000" stroke-width="1.5"/>
    <text x="${X + W / 2}" y="${Y - 5}" font-size="9" font-weight="800" text-anchor="middle" letter-spacing="1" fill="var(--xtm-51-ink, #8a919b)">5.1</text>
    ${bars}</g>`;
}

/** Paint the six bars (dBFS); green, yellow past -12, red past -3. */
export function paintSurroundStrip(els: (SVGRectElement | null)[], db: number[], on: boolean): void {
  els.forEach((el, c) => {
    if (!el) return;
    const y0 = +(el.dataset.y0 ?? 0), H = +(el.dataset.h ?? 0);
    const v = on ? db[c] ?? -120 : -120;
    const h = frac(v) * H;
    el.setAttribute('y', (y0 - h).toFixed(1));
    el.setAttribute('height', h.toFixed(1));
    el.setAttribute('fill', v > -3 ? '#ef4444' : v > -12 ? '#eab308' : '#22c55e');
  });
}
