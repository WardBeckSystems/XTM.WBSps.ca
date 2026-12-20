/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The wall of every event space: the time of day on a clock in the theme's look, and the two UP/DOWN timers (user,
 * 2026-12-17: "in the event spaces there needs to be time of day and clocks by theme", "and i want to see the up down
 * timers").
 *
 * - The clock: an analog face (hands, a sweep second) and the time in digits under it. Its colours, its brand and its
 *   digits come from the theme (venue.css --vn-clock-*; each theme file sets its own: LEITCH (Leitch Technology) black glass and red LEDs,
 *   MXL (Media eXchange Layer) blue …).
 * - UDT-A and UDT-B: what the TIMING ▸ TIMER module counts (Timer.WBSps.ca, the Tap's /api/timer), running on between
 *   the replies; a down count red in its last ten seconds. With no Tap they show dashes.
 *
 * Why a separate file: the wall is one job beside the set's canvas. Used by: faces.ts (the HTML (HyperText Markup Language)), view.ts (the run).
 */

import { ShownTimer } from '../visible-loop';
import { timer } from '../../../Timer.WBSps.ca/web/timer';

/** The ticks of the face: 60, the hours longer. */
const TICKS = Array.from({ length: 60 }, (_, i) => {
  const a = (i * Math.PI) / 30, h = i % 5 === 0, r1 = h ? 38 : 42;
  return `<line x1="${(Math.sin(a) * r1).toFixed(1)}" y1="${(-Math.cos(a) * r1).toFixed(1)}" x2="${(Math.sin(a) * 46).toFixed(1)}" y2="${(-Math.cos(a) * 46).toFixed(1)}"${h ? ' class="vn-ck-hr"' : ''}/>`;
}).join('');

/** Gives the HTML of the wall: the clock, its digits, the two timers. It stands over the set's top right corner. */
export const wallHtml = (): string => `<div class="vn-wall" aria-label="Time of day and the up / down timers">
  <div class="vn-ck">
    <svg class="vn-ck-face" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="49" class="vn-ck-rim"/><circle r="46" class="vn-ck-dial"/>
      <g class="vn-ck-ticks">${TICKS}</g><text class="vn-ck-brand" y="-18"></text><text class="vn-ck-brand vn-ck-sub" y="-12"></text>
      <line class="vn-ck-h" y1="6" y2="-24"/><line class="vn-ck-m" y1="8" y2="-36"/><line class="vn-ck-s" y1="12" y2="-42"/><circle r="3" class="vn-ck-pin"/></svg>
    <span class="vn-ck-tod">--:--:--</span>
  </div>
  <div class="vn-udt"><b>UDT-A</b><span data-udt="0">--:--:--</span></div>
  <div class="vn-udt"><b>UDT-B</b><span data-udt="1">--:--:--</span></div>
</div>`;

/** Moves the wall in `root` to now. */
function paint(root: Element): void {
  const w = root.querySelector('.vn-wall');
  if (!w) return;
  const d = new Date(), ms = d.getMilliseconds(), s = d.getSeconds() + ms / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
  const turn = (sel: string, deg: number) => w.querySelector(sel)?.setAttribute('transform', `rotate(${deg.toFixed(2)})`);
  turn('.vn-ck-h', h * 30); turn('.vn-ck-m', m * 6); turn('.vn-ck-s', s * 6);
  const brand = w.querySelector('.vn-ck-brand');
  const b = getComputedStyle(w).getPropertyValue('--mod-brand').trim().replace(/^['"]|['"]$/g, '') || 'WBS';
  if (brand && brand.textContent !== b) brand.textContent = b;
  // the line under it: the theme's --mod-brand-sub (LEITCH: CLOCKS AND TECHNOLOGIES), on one line here
  const sub = w.querySelector('.vn-ck-sub');
  const sb = getComputedStyle(w).getPropertyValue('--mod-brand-sub').trim().replace(/^['"]|['"]$/g, '').replace(/\\A\s*/g, ' ');
  if (sub && sub.textContent !== sb) sub.textContent = sb;
  const p = (n: number) => String(n).padStart(2, '0');
  const tod = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  const t = w.querySelector('.vn-ck-tod');
  if (t && t.textContent !== tod) t.textContent = tod;
  w.querySelectorAll<HTMLElement>('[data-udt]').forEach((el) => {
    const i = +el.dataset.udt!, c = timer.s.chans[i];
    const txt = timer.online && c ? timer.display(i) : '--:--:--';
    if (el.textContent !== txt) el.textContent = txt;
    el.classList.toggle('vn-udt-run', !!(timer.online && c?.running));
    el.classList.toggle('vn-udt-end', timer.online && timer.remaining(i) <= 10);
  });
}

/** Runs the wall in `root` while it shows: the hands 4 times a second, the timers' poll each second. Gives the stop. */
export function runWall(root: Element): () => void {
  const w = root.querySelector('.vn-wall');
  if (!w) return () => {};
  let n = 0;
  const t = new ShownTimer(250, () => { paint(root); if (n++ % 4 === 0) void timer.poll(); });
  return t.watch(w);
}
