/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The response curve of an equaliser: the bands' analogue prototypes summed in decibels (the same formulas as
 * Variable-Filter.WBSps.ca rust/src/rbj.rs `analogue_db`; the DSP (Digital Signal Processing) is held to them within 0.3 decibels), drawn as an SVG (Scalable Vector Graphics).
 *
 * Why: a 32-band setting is read from its curve, not from 32 sets of numbers (less is more: the art over readouts).
 * Why in the shell: two modules draw it (M462P, M402G), and a module repository may not import another
 * (tools/modular-check.mjs); moved here from Parametric-EQ.WBSps.ca web/curve.ts on 2026-12-13.
 * Used by: Parametric-EQ.WBSps.ca web/M462P.ts, Graphic-EQ.WBSps.ca web/M402G.ts.
 */

/** One band as the curve needs it: shape (`bell`, `ls`, `hs`, `notch`, `flat`), frequency, Q, gain. */
export interface CurveBand { on?: boolean; shape?: string; hz?: number; q?: number; gain_db?: number }

/** Gives |c2 (jw)² + c1 jw + c0|². Why: every prototype is a ratio of two of them. */
const m2 = (w: number, c2: number, c1: number, c0: number) => (c0 - c2 * w * w) ** 2 + (c1 * w) ** 2;

/** Gives one section's analogue magnitude in decibels at w = f / f0. Why: the prototypes of rbj.rs. */
export function sectionDb(shape: string, w: number, q: number, g: number): number {
  const a = 10 ** (g / 40);
  let r: number;
  switch (shape) {
    case 'ls': r = (a * a * m2(w, 1, Math.sqrt(a) / q, a)) / m2(w, a, Math.sqrt(a) / q, 1); break;
    case 'hs': r = (a * a * m2(w, a, Math.sqrt(a) / q, 1)) / m2(w, 1, Math.sqrt(a) / q, a); break;
    case 'notch': r = m2(w, 1, 0, 1) / m2(w, 1, 1 / q, 1); break;
    default: r = m2(w, 1, a / q, 1) / m2(w, 1, 1 / (a * q), 1);
  }
  return 10 * Math.log10(Math.max(r, 1e-30));
}

/** Gives a band's analogue magnitude in decibels at `f` Hertz (a flat-top: two high shelves at its edges). Why: the curve. */
export function bandDb(b: CurveBand, f: number): number {
  if (b.on === false) return 0;
  const hz = b.hz ?? 1000, q = b.q ?? 1.41, g = b.gain_db ?? 0, shape = b.shape ?? 'bell';
  if (shape !== 'notch' && Math.abs(g) < 1e-6) return 0;
  if (shape === 'flat') {
    const k = 2 ** (Math.asinh(1 / (2 * q)) / Math.LN2);
    return sectionDb('hs', (f * k) / hz, Math.SQRT1_2, g) + sectionDb('hs', f / (hz * k), Math.SQRT1_2, -g);
  }
  return sectionDb(shape, f / hz, q, g);
}

/**
 * Draws the summed response of `bands` from 20 Hertz to 20 kHz, ±`range` decibels, with the 0 decibels line, the decade lines and a
 * marker on band `sel` (1-based; 0: none). Why: the M462P's and the M402G's screen.
 */
export function curveSvg(bands: CurveBand[], range: number, sel = 0, cls = ''): string {
  const W = 200, H = 64, N = 160;
  const x = (f: number) => (Math.log10(f / 20) / 3) * W;
  const y = (db: number) => H / 2 - (Math.max(-range, Math.min(range, db)) / range) * (H / 2 - 2);
  let d = '';
  for (let i = 0; i <= N; i++) {
    const f = 20 * 1000 ** (i / N);
    const db = bands.reduce((s, b) => s + bandDb(b, f), 0);
    d += `${i ? 'L' : 'M'}${x(f).toFixed(1)},${y(db).toFixed(1)}`;
  }
  const grid = [100, 1000, 10000].map((f) => `<line class="eqc-grid" x1="${x(f).toFixed(1)}" y1="0" x2="${x(f).toFixed(1)}" y2="${H}"/>`).join('');
  const b = sel > 0 ? bands[sel - 1] : undefined;
  const mark = b && b.on !== false ? `<circle class="eqc-sel" cx="${x(Math.min(20000, Math.max(20, b.hz ?? 1000))).toFixed(1)}" cy="${y(b.shape === 'notch' ? -range : b.gain_db ?? 0).toFixed(1)}" r="2.6"/>` : '';
  return `<svg class="eqc${cls ? ` ${cls}` : ''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${grid}<line class="eqc-zero" x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}"/><path class="eqc-line" d="${d}"/>${mark}</svg>`;
}
