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
const TICKS = Array.from({ length: 60 }, (_, index) => {
  const angle = (index * Math.PI) / 30, isHour = index % 5 === 0, innerRadius = isHour ? 38 : 42;
  return `<line x1="${(Math.sin(angle) * innerRadius).toFixed(1)}" y1="${(-Math.cos(angle) * innerRadius).toFixed(1)}" x2="${(Math.sin(angle) * 46).toFixed(1)}" y2="${(-Math.cos(angle) * 46).toFixed(1)}"${isHour ? ' class="vn-ck-hr"' : ''}/>`;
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
  const wall = root.querySelector('.vn-wall');
  if (!wall) return;
  const now = new Date(), milliseconds = now.getMilliseconds(), seconds = now.getSeconds() + milliseconds / 1000, minutes = now.getMinutes() + seconds / 60, hours = (now.getHours() % 12) + minutes / 60;
  const turn = (selector: string, degrees: number) => wall.querySelector(selector)?.setAttribute('transform', `rotate(${degrees.toFixed(2)})`);
  turn('.vn-ck-h', hours * 30); turn('.vn-ck-m', minutes * 6); turn('.vn-ck-s', seconds * 6);
  const brand = wall.querySelector('.vn-ck-brand');
  const brandText = getComputedStyle(wall).getPropertyValue('--mod-brand').trim().replace(/^['"]|['"]$/g, '') || 'WBS';
  if (brand && brand.textContent !== brandText) brand.textContent = brandText;
  // the line under it: the theme's --mod-brand-sub (LEITCH: CLOCKS AND TECHNOLOGIES), on one line here
  const sub = wall.querySelector('.vn-ck-sub');
  const subText = getComputedStyle(wall).getPropertyValue('--mod-brand-sub').trim().replace(/^['"]|['"]$/g, '').replace(/\\A\s*/g, ' ');
  if (sub && sub.textContent !== subText) sub.textContent = subText;
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  const timeOfDay = `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}:${twoDigits(now.getSeconds())}`;
  const timeOfDayElement = wall.querySelector('.vn-ck-tod');
  if (timeOfDayElement && timeOfDayElement.textContent !== timeOfDay) timeOfDayElement.textContent = timeOfDay;
  wall.querySelectorAll<HTMLElement>('[data-udt]').forEach((element) => {
    const index = +element.dataset.udt!, channel = timer.s.chans[index];
    const text = timer.online && channel ? timer.display(index) : '--:--:--';
    if (element.textContent !== text) element.textContent = text;
    element.classList.toggle('vn-udt-run', !!(timer.online && channel?.running));
    element.classList.toggle('vn-udt-end', timer.online && timer.remaining(index) <= 10);
  });
}

/** Runs the wall in `root` while it shows: the hands 4 times a second, the timers' poll each second. Gives the stop. */
export function runWall(root: Element): () => void {
  const wall = root.querySelector('.vn-wall');
  if (!wall) return () => {};
  let count = 0;
  const shownTimer = new ShownTimer(250, () => { paint(root); if (count++ % 4 === 0) void timer.poll(); });
  return shownTimer.watch(wall);
}
