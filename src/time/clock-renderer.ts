/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Assembles the clock's SVG (Scalable Vector Graphics), computes the time of a frame and turns the hands.
 *
 * Why: the clock window draws the clock once and turns the hands in each frame (60 FPS (frames per second)). A separate file, because it
 * joins the dial (clock-shell.ts) and the hands (clock-hands.ts) and has no window logic.
 *
 * Used by: clock-popup.ts.
 */

import type { ClockOptions, ClockTimeComponents, ClockTheme } from './types';
import { renderClockDefs, renderClockDialFace } from './clock-shell';
import { renderClockHands } from './clock-hands';

/** Gives the whole clock SVG (defs, dial, hands) in a 480 × 480 box with 0,0 at the centre. Why: the window draws the clock with it. */
export function renderCompleteClockSvg(options: ClockOptions): string {
  return `<svg id="clockMasterSvg" viewBox="-240 -240 480 480" width="100%" height="100%" class="clock-svg-root theme-${options.theme}" xmlns="http://www.w3.org/2000/svg">
    ${renderClockDefs()}
    ${renderClockDialFace(options.theme)}
    ${renderClockHands(options.theme)}
  </svg>`;
}

/** Gives the time parts, the hand angles and the time strings of `now`. With `smoothSweep`, the hands include the milliseconds. Why: one computation feeds the hands and the text. */
export function computeClockTime(now: Date = new Date(), smoothSweep: boolean = true): ClockTimeComponents {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const milliseconds = now.getMilliseconds();

  const fracSec = smoothSweep ? (seconds + milliseconds / 1000) : seconds;
  const fracMin = minutes + fracSec / 60;
  const fracHour = (hours % 12) + fracMin / 60;

  const hourAngle = fracHour * 30; // 360 / 12
  const minuteAngle = fracMin * 6; // 360 / 60
  const secondAngle = fracSec * 6; // 360 / 60

  const hh24 = String(hours).padStart(2, '0');
  const hh12 = String(hours % 12 || 12).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';

  const timeString24 = `${hh24}:${mm}:${ss}`;
  const timeString12 = `${hh12}:${mm}:${ss} ${ampm}`;

  const utcHH = String(now.getUTCHours()).padStart(2, '0');
  const utcMM = String(now.getUTCMinutes()).padStart(2, '0');
  const utcSS = String(now.getUTCSeconds()).padStart(2, '0');
  const utcTimeString = `${utcHH}:${utcMM}:${utcSS} UTC`;

  const dateString = now.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  const timeZoneString = Intl.DateTimeFormat().resolvedOptions().timeZone || 'LOCAL';

  return {
    hours,
    minutes,
    seconds,
    milliseconds,
    hourAngle,
    minuteAngle,
    secondAngle,
    timeString12,
    timeString24,
    utcTimeString,
    dateString,
    timeZoneString
  };
}

/** Turns the hour, minute and second hands in `container` to the angles of `time`. Why: each frame moves only the hands. */
export function updateClockHandsDom(container: Element, time: ClockTimeComponents): void {
  const hourEl = container.querySelector('#clockHourHand');
  const minEl = container.querySelector('#clockMinuteHand');
  const secEl = container.querySelector('#clockSecondHand');

  if (hourEl) hourEl.setAttribute('transform', `rotate(${time.hourAngle.toFixed(2)} 0 0)`);
  if (minEl) minEl.setAttribute('transform', `rotate(${time.minuteAngle.toFixed(2)} 0 0)`);
  if (secEl) secEl.setAttribute('transform', `rotate(${time.secondAngle.toFixed(2)} 0 0)`);
}
