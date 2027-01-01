/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The part `timer` of a meter bridge: the count of Timer A or B (XTM (Ward-Beck XTM console) issue 454).
 *
 * | Setting | Meaning                 |
 * |---------|-------------------------|
 * | `timer` | `a` (or none) or `b` |
 *
 * The count is the timer's own screen text (src/app/timer-feed.ts). With no Tap the timer shows its rest count.
 * Why a file of its own: a member build that does not name the part leaves the Timer module's code out.
 */
import { timerCount, watchTimers } from '../../timer-feed';
import { mountReadout } from './clock-part';
import type { MountPart } from '../bridge-parts';

/** The part `timer`. */
export const mountTimer: MountPart = (host, context) => {
  const second = String(context.settings.timer ?? 'a').toLowerCase() === 'b';
  watchTimers(host);
  return mountReadout(host, second ? 'TIMER B' : 'TIMER A', second ? 'Timer B' : 'Timer A', () => timerCount(second ? 1 : 0));
};
