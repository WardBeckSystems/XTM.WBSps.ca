/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the instruments of the LAB TEST BENCH tell the other windows of the console (user, 2027-01-02: "in the automation we
 * also need to be capturing the values from the lab, the recording, the readings, the button pushes, like every other
 * module. all the lab test equipment should be bound to the same contracts").
 *
 * The collector of the bench (SUB MODULE - Lab-Bench.WBSps.ca/web/lab-collect.ts) asks each instrument once and tells each
 * value that changed. The automation editor (SUB MODULE - AudioAutomation.WBSps.ca/web/sources/lab.ts) listens in its own
 * window, and asks no instrument. While it listens it says so again and again: a console window that has not opened the
 * bench then starts the collector, and one that is hidden goes on.
 */
export const LAB_CHANNEL = 'xtm.lab';
/** The automation says that it listens this often, and it counts as gone after the second time. */
export const LISTENING_EVERY_MILLISECONDS = 5000, LISTENER_GONE_MILLISECONDS = 15_000;

/** One value of an instrument. */
export interface LabValue {
  /** The question without its mark, as `CHANnel1:SCALe`, or the name of the value on the screen. */
  control: string;
  label: string;
  unit?: string;
  value: number | string | boolean;
  /** The instrument measured it: nobody set it, and nothing can. */
  isReading: boolean;
  /** A key or a knob of the panel set it. The host's setting request sets it again: its control, and the key that takes a
   *  number. None for a setting that asks a person to confirm: playback must not switch an output on by itself. */
  setter?: { control: string; key?: string };
  /** A press or a turn, and not an answer: it is recorded also when it is the first value of its control. */
  isPress?: boolean;
}
export type LabMessage =
  /** `all`: each value is wanted, and not only the ones that change from now on. */
  | { kind: 'listening'; all: boolean }
  | { kind: 'here' }
  | { kind: 'values'; instrument: string; name: string; values: LabValue[] };
