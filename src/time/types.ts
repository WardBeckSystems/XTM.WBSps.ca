/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The types of the studio clock: themes, display options and the time values of one frame.
 *
 * Why: the clock files share these types. A separate file, so that each file can import the types without the code.
 *
 * Used by: clock-shell.ts, clock-hands.ts, clock-renderer.ts, clock-popup.ts.
 */

/** The clock's themes. Why: the dial and the hands change with the XTM (Ward-Beck XTM console) theme. */
export type ClockTheme = 'wbs-ca' | 'wbs-dark' | 'mxl' | 'mccurdy-dark' | 'mccurdy-light';

/** How the second hand moves: smooth sweep, or one tick each second. */
export type SweepMode = 'smooth' | 'tick';

/** The display options of the clock. Why: the user selects them in the clock window. */
export interface ClockOptions {
  theme: ClockTheme;
  mode: SweepMode;
  showCueSectors: boolean;
  showVfdDigital: boolean;
  use24Hour: boolean;
}

/** The time of one frame: the parts, the hand angles (degrees) and the text strings. Why: one computation feeds the hands and the text. */
export interface ClockTimeComponents {
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
  hourAngle: number;
  minuteAngle: number;
  secondAngle: number;
  timeString12: string;
  timeString24: string;
  utcTimeString: string;
  dateString: string;
  timeZoneString: string;
}
