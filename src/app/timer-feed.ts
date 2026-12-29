/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the counts of the two main timers (SUB MODULE - Timer.WBSps.ca/web/timer.ts), each sent as LTC (Linear
 * Timecode): wbs-ltc-timer-a and wbs-ltc-timer-b.
 *
 * Why: each announcer turret shows TIMER A and TIMER B (user, 2026-12-21), and a module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the repository is.
 *
 * Used by: SUB MODULE - COMS.WBSps.ca/web/index.ts.
 */
import { timer } from '../../SUB MODULE - Timer.WBSps.ca/web/timer';

/** The count of timer `channelIndex` (0: A, 1: B) as its own screen shows it. */
export const timerCount = (channelIndex: number): string => timer.display(channelIndex);
/** Polls the timers while `element` shows. */
export const watchTimers = (element: Element): void => timer.watch(element);
