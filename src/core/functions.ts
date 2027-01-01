/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The functions of the console, and the colour of each one (XTM (Ward-Beck XTM console) #428).
 *
 * Why: colour guides the eye. It says what a thing is (an input, an equalizer, a dynamics unit, an auxiliary send, a
 * group, a main output). It does not say how healthy the thing is: inverted dots say error or offline, and nothing else
 * (src/modules/module-behaviour.ts `signOf`).
 *
 * One table for every face. A stage, a face or one control declares its function with the attribute data-function. The
 * nearest declaration counts. The colour of each function is the token --function-<name> (css/base/tokens.css); a look
 * can give its own shade. The renderer is css/components/function-colours.css: it sets --function-ink, and the dot
 * screens, typed fields and lamps read it.
 *
 * The ON AIR light and the tally red are not in this table: practice outside the console sets them (XTM #450).
 *
 * Used by: src/app/switcher/launch-stages.ts (each stage), the module faces, tools/check-window-signs.mjs.
 */

/** Each function of the console, in the order of the signal path. */
export const CONSOLE_FUNCTIONS = ['input', 'equalizer', 'dynamics', 'effects', 'auxiliary', 'group', 'main', 'monitor', 'communication', 'system'] as const;

/** One function of the console. */
export type ConsoleFunction = (typeof CONSOLE_FUNCTIONS)[number];

/**
 * The three listen keys of a strip (XTM #398). They are not functions of the console: a key takes its colour from
 * --function-<name> and never from data-function.
 */
export const LISTEN_FUNCTIONS = ['pfl', 'afl', 'solo'] as const;

/** The function of each footer group (src/app/switcher/view-groups.ts). A group that is not here is `system`. */
export const FUNCTION_OF_GROUP: Readonly<Record<string, ConsoleFunction>> = {
  ANALYZERS: 'monitor',
  CONSOLE: 'input',
  DYNAMICS: 'dynamics',
  EFFECTS: 'effects',
  FILTERS: 'equalizer',
  INPUTS: 'input',
  INTERCOM: 'communication',
  'KEY PANELS': 'communication',
  MIXERS: 'main',
  MONITORING: 'monitor',
  OUTPUTS: 'main',
  PERFORMERS: 'input',
  PLAYOUT: 'input',
  SUMMING: 'group',
  TONES: 'input',
  TURRETS: 'communication',
};

/** The views that do another job than their footer group. */
export const FUNCTION_OF_VIEW: Readonly<Record<string, ConsoleFunction>> = {
  consoleeq: 'equalizer',
  snapshots: 'system',
  members: 'system',
  ifb: 'communication',
  crossover: 'equalizer',
  summingfx: 'auxiliary',
  changeover: 'system',
};

/**
 * Gives the function of the view `view` of the footer group `group`. A view of FUNCTION_OF_VIEW has its own; else the
 * group says it; else it is `system`.
 */
export function functionOfView(view: string, group = ''): ConsoleFunction {
  return FUNCTION_OF_VIEW[view] ?? FUNCTION_OF_GROUP[group.toUpperCase()] ?? 'system';
}

/** Gives the attribute that declares `name` in markup, or nothing when no function is given. */
export const functionAttribute = (name?: ConsoleFunction): string => (name ? ` data-function="${name}"` : '');
