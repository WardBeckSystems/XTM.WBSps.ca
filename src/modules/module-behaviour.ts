/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The behaviour contract of a module: states, states of states, lists and lists of lists (docs/MASTER-GUIDE.md).
 *
 * Why: each face chose its own colour for each state and its own way to nest a list (user, 2026-12-29: "creates a contract
 * with the modules to explain that there are states and states of states to interface with the lists and lists of lists").
 * This file imports only types, so that a test and a module in its own repository can use it.
 */
import type { DotColour } from '../views/xtm/lib/dot-name';
import type { DotChoice } from '../views/xtm/lib/dot-select';

/** How healthy a thing is. It gives the sign (signOf), not the colour: colour says the function (src/core/functions.ts, XTM (Ward-Beck XTM console) #428). `off` is a thing that the user turned off: not a fault. */
export type Health = 'nominal' | 'caution' | 'degraded' | 'dead' | 'off';

/**
 * What moves, only when the colour alone cannot say it (user, 2026-12-29: "the blinks should be meaningful after the colour
 * is exhausted", "colour first, pulsing, then blinking"): `pulse` is a smooth fade (in progress: watch), `blink` is on and
 * off (act now), `fast-blink` is a hard fault (act at once).
 */
export type Motion = 'steady' | 'pulse' | 'blink' | 'fast-blink';

/** One state. `parts` are the states inside it (the legs of a redundant stream, the channels of a module). */
export interface ModuleState {
  /** The words on the screen. A fault always has words: colour alone is not enough. */
  label: string;
  health: Health;
  /** Steady when not given. */
  motion?: Motion;
  /** True when the user can change or pick it: its window starts with `:` (src/app/editable-screens.ts). */
  editable?: boolean;
  /** True when a dead thing is dead because it is not there (a source that went away, no Tap): offline, not an error. */
  away?: boolean;
  /** True when the parts do the same job, so that one good part keeps the whole passing. */
  redundant?: boolean;
  parts?: readonly ModuleState[];
}

/** The order of the healths, from good to bad. `off` is not in it: a part that is off does not make its parent worse. */
const ORDER = ['nominal', 'caution', 'degraded', 'dead'] as const;

/**
 * Gives the health of a state of states.
 * - No parts: the own health.
 * - Parts that are all off: off.
 * - Redundant parts: all dead is dead; one dead part of several is degraded; else the worst part.
 * - Other parts: the worst part, but never better than the own health.
 */
export function healthOf(state: ModuleState): Health {
  if (state.health === 'off' || !state.parts?.length) return state.health;
  const parts = state.parts.map(healthOf).filter((health) => health !== 'off') as (typeof ORDER)[number][];
  if (!parts.length) return 'off';
  const worst = (list: (typeof ORDER)[number][]) => list.reduce((found, health) => (ORDER.indexOf(health) > ORDER.indexOf(found) ? health : found));
  if (state.redundant && parts.includes('dead')) return parts.every((health) => health === 'dead') ? 'dead' : worst(['degraded', worst(parts.filter((health) => health !== 'dead'))]);
  return worst([state.health, ...parts]);
}

/** The motions, from the quietest to the most urgent. */
const URGENCY: readonly Motion[] = ['steady', 'pulse', 'blink', 'fast-blink'];

/**
 * Gives the motion of a state of states. Colour first: only the states that have the colour of the parent count, and the
 * most urgent motion of them shows.
 */
export function motionOf(state: ModuleState): Motion {
  const colour = healthOf(state);
  const motions = (inner: ModuleState): Motion[] => [...(healthOf(inner) === colour ? [inner.motion ?? 'steady'] : []), ...(inner.parts ?? []).flatMap(motions)];
  return motions(state).reduce<Motion>((found, motion) => (URGENCY.indexOf(motion) > URGENCY.indexOf(found) ? motion : found), 'steady');
}

/** The class of css/components/wbs-modules.css for each motion. */
export const MOTION_CLASS: Record<Motion, string> = { steady: '', pulse: 'health-pulse', blink: 'health-blink', 'fast-blink': 'health-fast-blink' };

/**
 * What a window or a lamp shows beside its function colour (XTM #428).
 * - `plain`: nothing. Nominal, off, nothing picked, silent.
 * - `watch`: plain dots with a pulse and words. Caution and degraded are not errors.
 * - `offline`: inverted dots, steady. The thing is not there.
 * - `error`: inverted dots with a double edge and a blink, and words that say why.
 * Inverted dots mean error or offline, and nothing else.
 */
export type Sign = 'plain' | 'watch' | 'offline' | 'error';

/** Gives the dead states of a state of states: each state that is dead by itself. */
function deadStates(state: ModuleState): ModuleState[] {
  if (state.health === 'off') return [];
  return [...(state.health === 'dead' ? [state] : []), ...(state.parts ?? []).flatMap(deadStates)];
}

/**
 * Gives the sign of a state of states. Nominal and off are plain. Caution and degraded are a watch. Dead is offline when
 * each dead state in it is `away`; else it is an error.
 */
export function signOf(state: ModuleState): Sign {
  const health = healthOf(state);
  if (health === 'nominal' || health === 'off') return 'plain';
  if (health !== 'dead') return 'watch';
  const dead = deadStates(state);
  return dead.length > 0 && dead.every((part) => part.away) ? 'offline' : 'error';
}

/**
 * Writes the sign on a window, on its control or on its lamp: the attributes data-sign and data-seen. `plain` removes
 * both. `seen` is true when the user acknowledged an error: only the blink stops (XTM #421). Never put a sign on a whole
 * module. It writes only what changed, so that a watch of the page sees no change at each poll. `plain` on a screen
 * that says NO TAP leaves it offline.
 * Why: css/components/function-colours.css draws the sign; no face draws its own.
 */
export function setSign(element: HTMLElement | null | undefined, sign: Sign, seen = false): void {
  if (!element) return;
  // a screen that says NO TAP is offline until the Tap is back (src/app/no-tap.ts): a face that paints `plain` at each
  // poll does not take that sign away
  const wanted = sign === 'plain' ? (element.closest('[data-no-tap]') ? 'offline' : null) : sign;
  if (element.getAttribute('data-sign') !== wanted) { if (wanted) element.setAttribute('data-sign', wanted); else element.removeAttribute('data-sign'); }
  const wantedSeen = wanted && seen ? '1' : null;
  if (element.getAttribute('data-seen') !== wantedSeen) { if (wantedSeen) element.setAttribute('data-seen', wantedSeen); else element.removeAttribute('data-seen'); }
}

/**
 * The colour of a lamp for each health, before XTM #428. A lamp now keeps its function colour and shows its sign
 * (setSign). Kept for the faces that still read it.
 */
export const LAMP_HUE: Record<Health, 'green' | 'yellow' | 'orange' | 'red' | 'grey'> = { nominal: 'green', caution: 'yellow', degraded: 'orange', dead: 'red', off: 'grey' };

/**
 * The ink of a dot screen for each health, before XTM #428. A screen now keeps its function colour and shows its sign
 * (setSign). Kept for the faces that still read it.
 */
export const DOT_INK: Record<Health, DotColour> = { nominal: 'green', caution: 'yellow', degraded: 'yellow', dead: 'red', off: 'red' };

/** A list, or a list of lists: an entry with `entries` is a list inside the list. */
export interface ChoiceTree {
  label: string;
  value?: string;
  title?: string;
  disabled?: boolean;
  entries?: readonly ChoiceTree[];
}

/**
 * Gives a list of lists as the choices of the red list (openDotMenu). The heading of a choice is its path (`CARD 1 / SDI`).
 * Why: the red list shows one level of headings; the path keeps each deeper level in words.
 */
export function flattenChoices(entries: readonly ChoiceTree[], path: readonly string[] = []): DotChoice[] {
  const group = path.length ? path.join(' / ') : undefined;
  // the choices of this level come first, so that they do not fall under the heading of a list inside it
  const own = entries.filter((entry) => !entry.entries).map((entry): DotChoice => ({ value: entry.value ?? entry.label, label: entry.label, title: entry.title, disabled: entry.disabled, group }));
  const inner = entries.flatMap((entry) => (entry.entries ? flattenChoices(entry.entries, [...path, entry.label]) : []));
  return [...own, ...inner];
}
