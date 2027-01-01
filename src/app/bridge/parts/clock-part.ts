/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The part `clock` of a meter bridge: the time of day of this computer, hours, minutes and seconds (XTM (Ward-Beck
 * XTM console) issue 454). `mountReadout` is also the readout of the part `timer` (timer-part.ts).
 *
 * A readout writes its text four times a second while it shows, and only when it changed.
 */
import { putText, shownEvery } from '../../../modules/visible-loop';
import type { MountPart } from '../bridge-parts';

/** The time between two looks at the clock, in milliseconds. */
const LOOK_EVERY_MILLISECONDS = 250;

/** Two digits. */
const twoDigits = (value: number): string => String(value).padStart(2, '0');
/** The time of day as 14:05:09. */
export const timeOfDay = (now: Date): string => `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}:${twoDigits(now.getSeconds())}`;

/** Draws a readout with a legend under it, and keeps it up to date with `read`. */
export function mountReadout(host: HTMLElement, legend: string, label: string, read: () => string): () => void {
  host.classList.add('bridge-readout');
  host.innerHTML = '<b class="bridge-readout-digits notranslate" role="timer"></b><span class="bridge-legend"></span>';
  const digits = host.querySelector<HTMLElement>('.bridge-readout-digits')!;
  digits.setAttribute('aria-label', label);
  host.querySelector('.bridge-legend')!.textContent = legend;
  const stop = shownEvery(host, LOOK_EVERY_MILLISECONDS, () => putText(digits, read()));
  return () => { stop(); host.innerHTML = ''; host.classList.remove('bridge-readout'); };
}

/** The part `clock`. */
export const mountClock: MountPart = (host) => mountReadout(host, 'TIME', 'Time of day', () => timeOfDay(new Date()));
