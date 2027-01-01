/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the OWN CONTROLS bucket: eight free knobs and eight free keys, each a copy of one parameter of the
 * Audio Tap's registry, and the arithmetic of a copied knob.
 *
 * Why: an operator wants the few controls of this show under one hand, from any face (XTM (Ward-Beck XTM console)
 * #442). The choices are of this browser (localStorage `xtm.own-controls.v1`), so the Audio Tap needs no change and
 * the console file carries them. A copy holds the path, the label of the registry at the time, the operator's own
 * name, and the range of the face where the registry has none. A broken entry becomes a free place.
 * This file has no page code: tools/check-own-controls.mjs runs it without a browser.
 *
 * Used by: src/views/own-controls-view.ts (the bucket), src/app/control-pick.ts (what a place may take).
 */
import type { Parameter } from '../app/params';

/** The localStorage key of the choices. */
export const OWN_CONTROLS_KEY = 'xtm.own-controls.v1';
/** The window event after the choices changed in this window. */
export const OWN_CONTROLS_EVENT = 'xtm-own-controls';
/** The free knobs, and the free keys. */
export const OWN_PLACES = 8;
/** The range of a rack setting that the Audio Tap does not know: open, so a knob cannot use it. */
const OPEN_RANGE = 1e8;

/** The range of a control as its face has it. */
export interface ControlRange { minimum: number; maximum: number; step?: number; unit?: string; logarithmic?: boolean }
/** One copied control. `name: null` shows the label of the registry. */
export interface OwnControl { path: string; label: string; name: string | null; range: ControlRange | null }
/** The two rows of places. */
export type PlaceKind = 'knobs' | 'keys';
/** The choices: eight knobs and eight keys, null for a free place. */
export type OwnControls = Record<PlaceKind, (OwnControl | null)[]>;

/** Gives the choices with every place free. */
export const emptyOwnControls = (): OwnControls => ({ knobs: Array<OwnControl | null>(OWN_PLACES).fill(null), keys: Array<OwnControl | null>(OWN_PLACES).fill(null) });

/** Gives a range from a stored value, or null when it is not a range. */
function rangeOfStored(stored: unknown): ControlRange | null {
  const range = stored as Partial<ControlRange> | null;
  if (!range || typeof range !== 'object' || !Number.isFinite(range.minimum) || !Number.isFinite(range.maximum) || range.minimum! >= range.maximum!) return null;
  return { minimum: range.minimum!, maximum: range.maximum!, ...(Number.isFinite(range.step) && range.step! > 0 ? { step: range.step } : {}), ...(typeof range.unit === 'string' ? { unit: range.unit.slice(0, 12) } : {}), ...(range.logarithmic === true ? { logarithmic: true } : {}) };
}

/** Gives a copied control from a stored value, or null (a free place) when it is broken. */
function controlOfStored(stored: unknown): OwnControl | null {
  const control = stored as Partial<OwnControl> | null;
  if (!control || typeof control !== 'object' || typeof control.path !== 'string' || !/^[\w.:-]+(\/[\w.:-]+)+$/.test(control.path) || control.path.length > 200) return null;
  return { path: control.path, label: typeof control.label === 'string' ? control.label.slice(0, 80) : control.path, name: typeof control.name === 'string' && control.name.trim() ? control.name.trim().slice(0, 16) : null, range: rangeOfStored(control.range) };
}

/** Gives the choices from a stored value: always eight and eight, a broken entry free. Why: storage can hold anything. */
export function ownControlsOf(stored: unknown): OwnControls {
  const choices = emptyOwnControls();
  if (!stored || typeof stored !== 'object') return choices;
  for (const kind of ['knobs', 'keys'] as const) {
    const row = (stored as Partial<Record<PlaceKind, unknown>>)[kind];
    if (Array.isArray(row)) for (let place = 0; place < OWN_PLACES; place++) choices[kind][place] = controlOfStored(row[place]);
  }
  return choices;
}

/** Reads the choices of this browser. Blocked or broken storage gives every place free. */
export function readOwnControls(): OwnControls {
  try { return ownControlsOf(JSON.parse(localStorage.getItem(OWN_CONTROLS_KEY) ?? 'null')); } catch { return emptyOwnControls(); }
}

/** Keeps the choices and tells this window (the other windows of the browser hear the storage event). */
export function writeOwnControls(choices: OwnControls): void {
  try { localStorage.setItem(OWN_CONTROLS_KEY, JSON.stringify(choices)); } catch { /* blocked storage: the choices last until the reload */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(OWN_CONTROLS_EVENT));
}

/** Puts a control on a place, or frees the place with null, and keeps the choices. Gives the new choices. */
export function setOwnControl(kind: PlaceKind, place: number, control: OwnControl | null): OwnControls {
  const choices = readOwnControls();
  if (place >= 0 && place < OWN_PLACES) { choices[kind][place] = control ? controlOfStored(control) : null; writeOwnControls(choices); }
  return choices;
}

/** Gives the name a place shows: the operator's own name, else the label of the registry. */
export const shownName = (control: OwnControl): string => control.name ?? control.label;

/** Gives the range a knob turns over: the range of the registry when it is real, else the range of the face, else null. */
export function rangeOfParameter(parameter: Pick<Parameter, 'kind' | 'min' | 'max' | 'step' | 'unit' | 'options'>, face: ControlRange | null = null): ControlRange | null {
  if (parameter.kind === 'enum') return parameter.options?.length ? { minimum: 0, maximum: parameter.options.length - 1, step: 1 } : null;
  const minimum = parameter['min'], maximum = parameter['max'];
  const real = Number.isFinite(minimum) && Number.isFinite(maximum) && minimum! < maximum! && Math.abs(minimum!) < OPEN_RANGE && Math.abs(maximum!) < OPEN_RANGE;
  if (real) return { minimum: minimum!, maximum: maximum!, ...(parameter.step ? { step: parameter.step } : {}), ...(parameter.unit ? { unit: parameter.unit } : {}), ...(parameter.unit === 'Hz' && minimum! > 0 ? { logarithmic: true } : {}) };
  return face;
}

/**
 * Says why a place cannot take a parameter, or '' when it can. A knob takes a number with a range, or choices; a key
 * takes a switch or an action. Text, a parameter that cannot be set, and a number without a range are refused.
 */
export function whyNot(kind: PlaceKind, parameter: Pick<Parameter, 'kind' | 'min' | 'max' | 'step' | 'unit' | 'options' | 'set'>, face: ControlRange | null = null): string {
  if (!parameter.set) return 'It can only be read';
  if (parameter.kind === 'text') return 'It is text';
  const turns = parameter.kind === 'number' || parameter.kind === 'enum';
  if (kind === 'knobs' && !turns) return 'It is a switch: copy it to a free key';
  if (kind === 'keys' && turns) return 'It is a level or a choice: copy it to a free knob';
  if (kind === 'knobs' && !rangeOfParameter(parameter, face)) return 'It has no range';
  return '';
}

/** Gives the place of a knob for a value: 0 at the least … 1 at the most; logarithmic for a frequency. */
export function knobTravel(value: number, range: ControlRange): number {
  const clamped = Math.max(range.minimum, Math.min(range.maximum, Number.isFinite(value) ? value : range.minimum));
  if (range.logarithmic && range.minimum > 0) return Math.log(clamped / range.minimum) / Math.log(range.maximum / range.minimum);
  return (clamped - range.minimum) / (range.maximum - range.minimum);
}

/** Gives the value for a place of a knob, on a step of the range (with no step: 200 steps, or whole choices). */
export function knobValue(travel: number, range: ControlRange): number {
  const place = Math.max(0, Math.min(1, travel));
  const raw = range.logarithmic && range.minimum > 0 ? range.minimum * (range.maximum / range.minimum) ** place : range.minimum + place * (range.maximum - range.minimum);
  if (range.logarithmic && !range.step) return +raw.toPrecision(3);
  const step = range.step ?? (range.maximum - range.minimum) / 200;
  const stepped = range.minimum + Math.round((raw - range.minimum) / step) * step;
  return +Math.max(range.minimum, Math.min(range.maximum, stepped)).toFixed(6);
}

/** Gives a value as the window of a place shows it: ON, OFF, a choice, a number with its unit, or dashes for none. */
export function shownValue(value: unknown, parameter: Pick<Parameter, 'kind' | 'options' | 'unit'> | null): string {
  if (!parameter || value === null || value === undefined) return '----';
  if (parameter.kind === 'action') return 'PUSH';
  if (parameter.kind === 'bool') return value ? 'ON' : 'OFF';
  if (parameter.kind === 'enum') return String(typeof value === 'number' ? parameter.options?.[value] ?? value : value).toUpperCase().slice(0, 12);
  if (typeof value !== 'number') return String(value).slice(0, 12);
  const digits = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
  return `${+value.toFixed(digits)}${parameter.unit ? ` ${parameter.unit}` : ''}`;
}
