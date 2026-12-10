/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * TIME Module Types: Themes, display options, and runtime state
 * for the precision broadcast master studio clock.
 */

export type ClockTheme = 'wbs-ca' | 'wbs-dark' | 'mxl' | 'mccurdy-dark' | 'mccurdy-light';

export type SweepMode = 'smooth' | 'tick';

export interface ClockOptions {
  theme: ClockTheme;
  mode: SweepMode;
  showCueSectors: boolean;
  showVfdDigital: boolean;
  use24Hour: boolean;
}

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
