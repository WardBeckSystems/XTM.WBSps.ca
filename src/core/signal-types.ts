/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The types of signal that a dot-matrix screen can declare, and the colour of each one.
 *
 * Why: the user asked for it (user, 2026-12-31: "The signal that uses the dot matrix knows what sort of signal it is, so
 * when it sends it should also be sending the type of signal it is"). The source that knows the type declares it, with
 * the attribute data-signal-type on the screen or on an element that holds it. No code guesses it from the text of a
 * name. A screen with no type keeps its colour.
 *
 * The colour of each type is the token --signal-type-<type> (css/base/tokens.css; a theme can give its own shade). The
 * renderer is css/components/dot-name.css: it paints the lit dots of a red name screen. A screen that shows a status
 * (a window that the user can pick or edit; a green, yellow, blue or domain screen; NO TAP) keeps the status colour.
 *
 * Used by: src/views/xtm/lib/dot-name.ts, src/modules/insert-rack.ts, src/views/channel-path.ts and the faces of
 * module repositories.
 */

/** Each type of signal and the name of its colour. */
export const SIGNAL_TYPES = {
  // input controls and main output buses
  'input': 'red',
  'main': 'red',
  'vca-master': 'red',
  // equaliser and audio groups
  'equaliser': 'teal',
  'group': 'teal',
  // dynamics, AutoMixer and talkback
  'dynamics': 'purple',
  'automixer': 'purple',
  'talkback': 'purple',
  // `aux` buses and layer A
  'aux': 'green',
  'layer-a': 'green',
  'vca-slave': 'green',
  // track buses and the path that is assigned now
  'track': 'blue',
  'assign': 'blue',
  // layer B, fader touch, stereo, width and delay
  'layer-b': 'yellow',
  'fader-touch': 'yellow',
  'stereo-width': 'yellow',
  // monitor section and mix-minus
  'monitor': 'orange',
  'mix-minus': 'orange',
} as const;

/** One type of signal. */
export type SignalType = keyof typeof SIGNAL_TYPES;

/** Gives the attribute that declares `type` in markup, or nothing when the type is not known. */
export const signalTypeAttribute = (type?: SignalType): string => (type ? ` data-signal-type="${type}"` : '');

/** Gives `markup` with `type` declared on its first element. Why: a screen that a helper draws declares its type this way. */
export const withSignalType = (markup: string, type?: SignalType): string => markup.replace(/^(\s*<[a-z]+)/i, `$1${signalTypeAttribute(type)}`);
