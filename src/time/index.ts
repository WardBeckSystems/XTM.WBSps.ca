/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The public API (Application Programming Interface) of the TIME module: the studio clock window, the live time, the NTP (Network Time Protocol) check and the clock drawing.
 *
 * Why: callers import the TIME module from one path ('./time'). Each file of the folder has one job.
 *
 * Used by: src/app.ts (initialiseTimeModule).
 */

export * from './types';
export * from './ntp-types';
export * from './ntp-service';
export * from './clock-shell';
export * from './clock-hands';
export * from './clock-renderer';
export * from './clock-popup';
export * from './clock-window-template';
export * from './time-module';
