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
 * - In the set (user, 2026-12-20: "the clock and count up and count down timers should be a part of the set in 3d
 *   space"): drawWallOnSet paints the clock, its digits and the two timers on the set's canvas, at a point of the
 *   world that set.ts gives (past the R speaker), as large as the camera sees it there. The HTML wall stays, hidden
 *   (venue.css), only to keep the timers polled while the set shows.
 *
 * Why a separate file: the wall is one job beside the set's canvas. Used by: faces.ts (the HTML (HyperText Markup Language)), view.ts (the run), set.ts (the drawing).
 */

import { ShownTimer } from '../visible-loop';
import { timer } from '../../../SUB MODULE - Timer.WBSps.ca/web/timer';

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
    const index = +element.dataset.udt!, channel = timer.reply.chans[index];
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

/** The theme's colours of the wall (venue.css --vn-clock-*, the theme's --mod-brand), read once per theme. */
interface WallColours { rim: string; face: string; tick: string; hand: string; second: string; digit: string; window: string; ink: string; brand: string; sub: string }
let wallColours: { signature: string; colours: WallColours } | null = null;
function coloursOf(element: Element): WallColours {
  const signature = `${document.body.className}|${document.documentElement.className}`;
  if (wallColours?.signature === signature) return wallColours.colours;
  const style = getComputedStyle(element), read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  const unquote = (value: string) => value.replace(/^['"]|['"]$/g, '').replace(/\\A\s*/g, ' ');
  const colours: WallColours = {
    rim: read('--vn-clock-rim', '#9aa1a8'), face: read('--vn-clock-face', '#f4f2ea'), tick: read('--vn-clock-tick', '#1b1d21'),
    hand: read('--vn-clock-hand', '#111316'), second: read('--vn-clock-sec', '#d62a1f'), digit: read('--vn-clock-digit', '#ff3b2f'),
    window: read('--vn-clock-window', '#060606'), ink: read('--wbs-ink', '#eef2f6'),
    brand: unquote(read('--mod-brand', 'WBS')) || 'WBS', sub: unquote(read('--mod-brand-sub', '')),
  };
  wallColours = { signature, colours };
  return colours;
}

/**
 * Paints the wall on the set: the clock `diameter` pixels across with its top centre at (centreHorizontal, top), the
 * time in digits under it, then UDT-A and UDT-B. `themed`: an element that carries the theme (the set's canvas).
 * Gives the box it covers, so that no name of the set is written over it.
 */
export function drawWallOnSet(context: CanvasRenderingContext2D, themed: Element, centreHorizontal: number, top: number, diameter: number): [number, number, number, number] {
  const colours = coloursOf(themed), radius = diameter / 2, unit = radius / 50, centreVertical = top + radius;
  const now = new Date(), seconds = now.getSeconds() + now.getMilliseconds() / 1000, minutes = now.getMinutes() + seconds / 60, hours = (now.getHours() % 12) + minutes / 60;
  context.save();
  context.translate(centreHorizontal, centreVertical);
  context.fillStyle = colours.rim; context.beginPath(); context.arc(0, 0, 49 * unit, 0, Math.PI * 2); context.fill();
  context.fillStyle = colours.face; context.beginPath(); context.arc(0, 0, 46 * unit, 0, Math.PI * 2); context.fill();
  context.strokeStyle = colours.tick; context.lineCap = 'butt';
  for (let tick = 0; tick < 60; tick++) {
    const angle = (tick * Math.PI) / 30, isHour = tick % 5 === 0, inner = isHour ? 38 : 42;
    context.lineWidth = (isHour ? 3 : 1.2) * unit;
    context.beginPath(); context.moveTo(Math.sin(angle) * inner * unit, -Math.cos(angle) * inner * unit); context.lineTo(Math.sin(angle) * 46 * unit, -Math.cos(angle) * 46 * unit); context.stroke();
  }
  if (diameter > 40) {
    context.fillStyle = colours.tick; context.textAlign = 'center'; context.textBaseline = 'alphabetic';
    context.font = `900 ${(8 * unit).toFixed(1)}px Helvetica, Arial, sans-serif`; context.fillText(colours.brand, 0, -18 * unit);
    if (colours.sub) { context.font = `700 ${(3.2 * unit).toFixed(1)}px Helvetica, Arial, sans-serif`; context.fillText(colours.sub, 0, -12 * unit); }
  }
  const hand = (turns: number, back: number, length: number, width: number, colour: string) => {
    const angle = turns * Math.PI * 2;
    context.strokeStyle = colour; context.lineWidth = width * unit; context.lineCap = 'round';
    context.beginPath(); context.moveTo(-Math.sin(angle) * back * unit, Math.cos(angle) * back * unit); context.lineTo(Math.sin(angle) * length * unit, -Math.cos(angle) * length * unit); context.stroke();
  };
  hand(hours / 12, 6, 24, 4.5, colours.hand); hand(minutes / 60, 8, 36, 3, colours.hand); hand(seconds / 60, 12, 42, 1.3, colours.second);
  context.fillStyle = colours.second; context.beginPath(); context.arc(0, 0, 3 * unit, 0, Math.PI * 2); context.fill();
  context.restore();
  // the digits: the time of day, then the two timers, each in its dark window
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  const rows: [string, string, boolean, boolean][] = [['', `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}:${twoDigits(now.getSeconds())}`, true, false]];
  for (const index of [0, 1]) {
    const channel = timer.reply.chans[index], online = timer.online && !!channel;
    rows.push([index ? 'UDT-B' : 'UDT-A', online ? timer.display(index) : '--:--:--', online && !!channel?.running, online && timer.remaining(index) <= 10]);
  }
  const digitSize = Math.max(6, diameter * 0.17), rowHeight = digitSize * 1.5, labelWidth = digitSize * 3.2;
  context.font = `700 ${digitSize.toFixed(1)}px 'DSEG7 Classic', 'Courier New', monospace`;
  const digitsWidth = context.measureText('88:88:88').width + digitSize * 0.8;
  let rowTop = top + diameter + digitSize * 0.4, left = centreHorizontal - digitsWidth / 2, right = centreHorizontal + digitsWidth / 2;
  rows.forEach(([label, digits, running, ending], rowIndex) => {
    const windowLeft = label ? centreHorizontal - (digitsWidth + labelWidth) / 2 + labelWidth : centreHorizontal - digitsWidth / 2;
    if (label) {
      context.fillStyle = colours.ink; context.textAlign = 'right'; context.textBaseline = 'middle';
      context.font = `800 ${(digitSize * 0.75).toFixed(1)}px Helvetica, Arial, sans-serif`; context.fillText(label, windowLeft - digitSize * 0.3, rowTop + rowHeight / 2);
      left = Math.min(left, windowLeft - labelWidth);
    }
    right = Math.max(right, windowLeft + digitsWidth);
    context.fillStyle = colours.window; context.fillRect(windowLeft, rowTop, digitsWidth, rowHeight * 0.9);
    // a timer that stands is dim; a down count in its last ten seconds is red and blinks (as the HTML wall did)
    const blinkOff = ending && now.getMilliseconds() >= 500;
    context.globalAlpha = rowIndex === 0 || running ? (blinkOff ? 0.35 : 1) : 0.55;
    context.fillStyle = ending ? '#ff2a1f' : colours.digit; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.font = `700 ${digitSize.toFixed(1)}px 'DSEG7 Classic', 'Courier New', monospace`;
    context.fillText(digits, windowLeft + digitsWidth / 2, rowTop + rowHeight * 0.47);
    context.globalAlpha = 1;
    rowTop += rowHeight;
  });
  return [Math.min(left, centreHorizontal - radius), top, Math.max(right, centreHorizontal + radius), rowTop];
}
