/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PTP (Precision Time Protocol) − NTP (Network Time Protocol) plots of the Timing tab: the line of the last 10 minutes and the histogram, on a canvas.
 *
 * Why a separate file: the canvas drawing is a job of its own. timing-view.ts makes the modules, and this file
 * draws the plots at their foot. timing-view.ts uses it.
 */

/** Gives nanoseconds in the shortest readable unit, with a sign. Why: the offsets go from nanoseconds to s. */
export const formatNanoseconds = (nanoseconds: number) => {
  const magnitude = Math.abs(nanoseconds), sign = nanoseconds < 0 ? '−' : '+';
  if (magnitude < 1e3) return `${sign}${magnitude.toFixed(0)} ns`;
  if (magnitude < 1e6) return `${sign}${(magnitude / 1e3).toFixed(2)} µs`;
  if (magnitude < 1e9) return `${sign}${(magnitude / 1e6).toFixed(3)} ms`;
  return `${sign}${(magnitude / 1e9).toFixed(3)} s`;
};

/**
 * Draws the offsets as a histogram: 0 in the middle, negative values on the left, positive values on the right.
 *
 * Why: the user asked for it (user, 2026-12-05). The span is the 1-2-5 step that holds 95 % of the samples on each
 * side. The other samples go into the end bins. A leader that is not on the PTP timescale (a different epoch) shows
 * about its own mean.
 */
export function histogram(canvas: HTMLCanvasElement | null, history: { time: number; value: number }[], aboutMean: boolean): void {
  if (!canvas) return;
  const pixelRatio = devicePixelRatio;
  const width = (canvas.width = Math.max(120, Math.round(canvas.clientWidth * pixelRatio)));
  const height = (canvas.height = Math.round(64 * pixelRatio));
  const context = canvas.getContext('2d');
  if (!context) return;
  const css = getComputedStyle(canvas);
  const bar = css.getPropertyValue('--tm-c').trim() || css.getPropertyValue('--pg-clock').trim() || '#b45309';
  const grid = css.getPropertyValue('--pg-lane-line').trim() || '#8c897b';
  const ink = css.getPropertyValue('--pg-sub').trim() || '#8c897b';
  const mean = aboutMean ? history.reduce((total, point) => total + point.value, 0) / history.length : 0;
  const deviations = history.map((point) => point.value - mean);
  const magnitudes = deviations.map(Math.abs).sort((first, second) => first - second);
  const percentile95 = magnitudes[Math.min(magnitudes.length - 1, Math.floor(magnitudes.length * 0.95))] || 1;
  let span = 1;
  while (span < percentile95) span *= span.toString()[0] === '2' ? 2.5 : 2; // The steps are 1, 2, 5, 10, 20, 50 … nanoseconds.
  const BINS = 21; // An odd number, so that 0 has the middle bin.
  const binCounts = new Array<number>(BINS).fill(0);
  for (const deviation of deviations) binCounts[Math.max(0, Math.min(BINS - 1, Math.round((deviation / span) * ((BINS - 1) / 2)) + (BINS - 1) / 2))]++;
  const top = Math.max(...binCounts);
  const labelHeight = 11 * pixelRatio, base = height - labelHeight - 2 * pixelRatio, binWidth = width / BINS;
  context.clearRect(0, 0, width, height);
  context.fillStyle = bar;
  binCounts.forEach((binCount, binIndex) => {
    if (!binCount) return;
    const barHeight = Math.max(pixelRatio, (binCount / top) * (base - 2 * pixelRatio));
    context.fillRect(binIndex * binWidth + pixelRatio, base - barHeight, binWidth - 2 * pixelRatio, barHeight);
  });
  context.strokeStyle = grid; context.lineWidth = pixelRatio;
  context.beginPath(); context.moveTo(0, base + 0.5); context.lineTo(width, base + 0.5); context.stroke();
  context.setLineDash([3 * pixelRatio, 3 * pixelRatio]);
  context.beginPath(); context.moveTo(width / 2, 0); context.lineTo(width / 2, base); context.stroke(); context.setLineDash([]);
  context.fillStyle = ink; context.font = `${9 * pixelRatio}px monospace`; context.textBaseline = 'bottom';
  const end = (nanoseconds: number) => formatNanoseconds(nanoseconds).replace(/(\.\d*?)0+ /, '$1 ').replace('. ', ' '); // Show −200 milliseconds, not −200.000 milliseconds.
  context.textAlign = 'left'; context.fillText(end(-span), 0, height);
  context.textAlign = 'center'; context.fillText(aboutMean ? 'mean' : '0', width / 2, height);
  context.textAlign = 'right'; context.fillText(end(span), width, height);
}

/**
 * Draws the PTP − NTP of one clock as a line over the last 10 minutes, with a dashed line at 0.
 *
 * Why: the user must see how the offset of the clock moves in time.
 */
export function plot(canvas: HTMLCanvasElement | null, history: { time: number; value: number }[]): void {
  if (!canvas) return;
  const width = (canvas.width = Math.max(120, Math.round(canvas.clientWidth * devicePixelRatio)));
  const height = (canvas.height = Math.round(54 * devicePixelRatio));
  const context = canvas.getContext('2d');
  if (!context) return;
  const css = getComputedStyle(canvas);
  const line = css.getPropertyValue('--tm-c').trim() || css.getPropertyValue('--pg-clock').trim() || '#b45309';
  const grid = css.getPropertyValue('--pg-lane-line').trim() || '#8c897b';
  let low = Math.min(...history.map((point) => point.value)), high = Math.max(...history.map((point) => point.value));
  if (high - low < 1) { low -= 1; high += 1; }
  const pad = (high - low) * 0.1;
  low -= pad; high += pad;
  const firstTime = history[0].time, lastTime = Math.max(history[history.length - 1].time, firstTime + 1);
  const horizontalOf = (time: number) => ((time - firstTime) / (lastTime - firstTime)) * (width - 2) + 1;
  const verticalOf = (value: number) => height - 2 - ((value - low) / (high - low)) * (height - 4);
  context.clearRect(0, 0, width, height);
  if (low < 0 && high > 0) {
    context.strokeStyle = grid; context.lineWidth = 1; context.setLineDash([3, 3]);
    context.beginPath(); context.moveTo(0, verticalOf(0)); context.lineTo(width, verticalOf(0)); context.stroke(); context.setLineDash([]);
  }
  context.strokeStyle = line; context.lineWidth = 1.5 * devicePixelRatio;
  context.beginPath();
  history.forEach((point, pointIndex) => (pointIndex ? context.lineTo(horizontalOf(point.time), verticalOf(point.value)) : context.moveTo(horizontalOf(point.time), verticalOf(point.value))));
  context.stroke();
}
