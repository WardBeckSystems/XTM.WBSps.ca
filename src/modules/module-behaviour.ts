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

/** How healthy a thing is. It gives the hue. `off` is a thing that the user turned off: grey, not a fault. */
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
  /** True when the user can change or pick it: its window draws inverted. */
  editable?: boolean;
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

/** The colour of a lamp for each health. */
export const LAMP_HUE: Record<Health, 'green' | 'yellow' | 'orange' | 'red' | 'grey'> = { nominal: 'green', caution: 'yellow', degraded: 'orange', dead: 'red', off: 'grey' };

/**
 * The ink of a dot screen for each health. There is no orange dot ink yet: a degraded screen is yellow and says why in
 * words. A screen that is off is red, the ink of a name.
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
