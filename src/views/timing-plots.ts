/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PTP − NTP plots of the Timing tab: the line of the last 10 min and the histogram, on a canvas.
 *
 * Why a separate file: the canvas drawing is a job of its own. timing-view.ts makes the modules, and this file
 * draws the plots at their foot. timing-view.ts uses it.
 */

/** Gives nanoseconds in the shortest readable unit, with a sign. Why: the offsets go from ns to s. */
export const fmtNs = (ns: number) => {
  const a = Math.abs(ns), sg = ns < 0 ? '−' : '+';
  if (a < 1e3) return `${sg}${a.toFixed(0)} ns`;
  if (a < 1e6) return `${sg}${(a / 1e3).toFixed(2)} µs`;
  if (a < 1e9) return `${sg}${(a / 1e6).toFixed(3)} ms`;
  return `${sg}${(a / 1e9).toFixed(3)} s`;
};

/**
 * Draws the offsets as a histogram: 0 in the middle, negative values on the left, positive values on the right.
 *
 * Why: the user asked for it (user, 2026-12-05). The span is the 1-2-5 step that holds 95 % of the samples on each
 * side. The other samples go into the end bins. A leader that is not on the PTP timescale (a different epoch) shows
 * about its own mean.
 */
export function histogram(cv: HTMLCanvasElement | null, h: { t: number; v: number }[], aboutMean: boolean): void {
  if (!cv) return;
  const dpr = devicePixelRatio;
  const w = (cv.width = Math.max(120, Math.round(cv.clientWidth * dpr)));
  const ht = (cv.height = Math.round(64 * dpr));
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const css = getComputedStyle(cv);
  const bar = css.getPropertyValue('--tm-c').trim() || css.getPropertyValue('--pg-clock').trim() || '#b45309';
  const grid = css.getPropertyValue('--pg-lane-line').trim() || '#8c897b';
  const ink = css.getPropertyValue('--pg-sub').trim() || '#8c897b';
  const mean = aboutMean ? h.reduce((a, p) => a + p.v, 0) / h.length : 0;
  const vs = h.map((p) => p.v - mean);
  const mags = vs.map(Math.abs).sort((a, b) => a - b);
  const p95 = mags[Math.min(mags.length - 1, Math.floor(mags.length * 0.95))] || 1;
  let span = 1;
  while (span < p95) span *= span.toString()[0] === '2' ? 2.5 : 2; // The steps are 1, 2, 5, 10, 20, 50 … ns.
  const BINS = 21; // An odd number, so that 0 has the middle bin.
  const n = new Array<number>(BINS).fill(0);
  for (const v of vs) n[Math.max(0, Math.min(BINS - 1, Math.round((v / span) * ((BINS - 1) / 2)) + (BINS - 1) / 2))]++;
  const top = Math.max(...n);
  const lab = 11 * dpr, base = ht - lab - 2 * dpr, bw = w / BINS;
  ctx.clearRect(0, 0, w, ht);
  ctx.fillStyle = bar;
  n.forEach((c, i) => {
    if (!c) return;
    const bh = Math.max(dpr, (c / top) * (base - 2 * dpr));
    ctx.fillRect(i * bw + dpr, base - bh, bw - 2 * dpr, bh);
  });
  ctx.strokeStyle = grid; ctx.lineWidth = dpr;
  ctx.beginPath(); ctx.moveTo(0, base + 0.5); ctx.lineTo(w, base + 0.5); ctx.stroke();
  ctx.setLineDash([3 * dpr, 3 * dpr]);
  ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, base); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = ink; ctx.font = `${9 * dpr}px monospace`; ctx.textBaseline = 'bottom';
  const end = (v: number) => fmtNs(v).replace(/(\.\d*?)0+ /, '$1 ').replace('. ', ' '); // Show −200 ms, not −200.000 ms.
  ctx.textAlign = 'left'; ctx.fillText(end(-span), 0, ht);
  ctx.textAlign = 'center'; ctx.fillText(aboutMean ? 'mean' : '0', w / 2, ht);
  ctx.textAlign = 'right'; ctx.fillText(end(span), w, ht);
}

/**
 * Draws the PTP − NTP of one clock as a line over the last 10 min, with a dashed line at 0.
 *
 * Why: the user must see how the offset of the clock moves in time.
 */
export function plot(cv: HTMLCanvasElement | null, h: { t: number; v: number }[]): void {
  if (!cv) return;
  const w = (cv.width = Math.max(120, Math.round(cv.clientWidth * devicePixelRatio)));
  const ht = (cv.height = Math.round(54 * devicePixelRatio));
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const css = getComputedStyle(cv);
  const line = css.getPropertyValue('--tm-c').trim() || css.getPropertyValue('--pg-clock').trim() || '#b45309';
  const grid = css.getPropertyValue('--pg-lane-line').trim() || '#8c897b';
  let lo = Math.min(...h.map((p) => p.v)), hi = Math.max(...h.map((p) => p.v));
  if (hi - lo < 1) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.1;
  lo -= pad; hi += pad;
  const t0 = h[0].t, t1 = Math.max(h[h.length - 1].t, t0 + 1);
  const x = (t: number) => ((t - t0) / (t1 - t0)) * (w - 2) + 1;
  const y = (v: number) => ht - 2 - ((v - lo) / (hi - lo)) * (ht - 4);
  ctx.clearRect(0, 0, w, ht);
  if (lo < 0 && hi > 0) {
    ctx.strokeStyle = grid; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(0, y(0)); ctx.lineTo(w, y(0)); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.strokeStyle = line; ctx.lineWidth = 1.5 * devicePixelRatio;
  ctx.beginPath();
  h.forEach((p, i) => (i ? ctx.lineTo(x(p.t), y(p.v)) : ctx.moveTo(x(p.t), y(p.v))));
  ctx.stroke();
}
