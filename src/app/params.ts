/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the Tap's parameter registry (GET /api/params; docs/LOGIC.md §5).
 *
 * Why it is a separate file: more than one part reads the registry. It feeds the API (Application Programming Interface) card (params-api-card.ts) and
 * the LOGIC palette (src/modules/logic/blocks.ts, inventory.ts). The TAP publishes the same list as IS-07 tallies
 * and IS-12 objects.
 *
 * Each parameter that a Tap module declares has:
 * - a path ("faders/3/level") and a label ("FADERS 3 · LEVEL");
 * - a kind: `bool`, `number` (with range, unit and step), `enum`, `text` or `action`;
 * - where to read it (GET path + JSON (JavaScript Object Notation) pointer) and how to set it (POST path + body, `$v` = the value);
 * - on_air, and its value now.
 *
 * Lazy: the file reads a module's list only when a part asks for it (a hover, the palette). It reads it again after
 * 2 s at the earliest. An older TAP without /api/params gives 404. Then the result is `null`, and the callers do what
 * they did before the registry.
 */

import { tapBase } from '../core/tap-base';

/** One parameter of the registry, as /api/params sends it. Why: the API card and the LOGIC palette read this shape. */
export interface Parameter {
  path: string;
  label: string;
  module: string;
  kind: 'bool' | 'number' | 'enum' | 'text' | 'action';
  'min'?: number;
  'max'?: number;
  unit?: string;
  step?: number;
  options?: string[];
  get?: { path: string; pointer: string };
  set?: { path: string; body: string };
  on_air: boolean;
  /** On only while its key is held (a talk key): a copy of it is a held key. */
  momentary?: boolean;
  value: unknown;
  rev: number;
}

/** The address of the TAP (tap-base.ts: a test can set another TAP with localStorage xtm.tap or xtm.params.tap). */
const DEFAULT = tapBase();
/** The time that a list stays fresh, in milliseconds. Why: hovers do not send a request each time. */
const FRESH_MILLISECONDS = 2000;

/** The cache: base → module ('' = all) → the read time, the list (null = no registry) and the request in progress. */
const cache = new Map<string, Map<string, { at: number; list: Parameter[] | null; busy?: Promise<Parameter[] | null> }>>();

/**
 * Gives a module's parameters ('' = all modules). It reads at most one time each 2 seconds. It gives null when the TAP has no
 * registry or there is no TAP.
 *
 * Why: the API card and the LOGIC palette need the list. A second caller during a request gets the same promise.
 */
export function readParameters(module = '', base = DEFAULT): Promise<Parameter[] | null> {
  const per = cache.get(base) ?? cache.set(base, new Map()).get(base)!;
  const cached = per.get(module);
  if (cached?.busy) return cached.busy;
  if (cached && performance.now() - cached.at < FRESH_MILLISECONDS) return Promise.resolve(cached.list);
  const busy = fetch(`${base}/api/params${module ? `?module=${encodeURIComponent(module)}` : ''}`, { cache: 'no-store' })
    .then((response) => (response.ok ? response.json() : null))
    .then((reply) => (reply && Array.isArray(reply.params) ? (reply.params as Parameter[]) : null))
    .catch(() => null)
    .then((list) => { per.set(module, { at: performance.now(), list: list ?? cached?.list ?? null }); return list ?? cached?.list ?? null; });
  per.set(module, { at: cached?.at ?? 0, list: cached?.list ?? null, busy });
  return busy;
}

/** Gives the last list that was read for a module, with no request (undefined: not read). Why: synchronous callers need it. */
export function knownParameters(module = '', base = DEFAULT): Parameter[] | null | undefined {
  return cache.get(base)?.get(module)?.list;
}

/** Gives the POST body that sets `v`: the template with `$v` replaced by `v` as JSON. Why: the callers set a parameter with it. */
export function bodyOf(parameter: Parameter, value: unknown): Record<string, unknown> | undefined {
  if (!parameter.set) return undefined;
  try { return JSON.parse(parameter.set.body.replace(/\$v/g, JSON.stringify(value ?? null))); } catch { return undefined; }
}

/** Gives the value as the console shows it (a level such as -12.5 decibels, `ON`, `TB1`). Why: the API card shows the value. */
export function shown(parameter: Parameter): string {
  const value = parameter.value;
  if (parameter.kind === 'action') return '(a key)';
  if (value === null || value === undefined) return '—';
  if (parameter.kind === 'bool') return value ? 'ON' : 'OFF';
  if (parameter.kind === 'number' && typeof value === 'number') return `${value}${parameter.unit ? ` ${parameter.unit}` : ''}`;
  return String(value) || '(none)';
}

/** Gives the range of the values (`"-80 … 0 dB, step 0.1"`, `"true | false"`, the options). Why: the API card shows the range. */
export function rangeOf(parameter: Parameter): string {
  switch (parameter.kind) {
    case 'bool': return 'true | false';
    case 'number': return `${parameter.min} … ${parameter.max}${parameter.unit ? ` ${parameter.unit}` : ''}${parameter.step ? `, step ${parameter.step}` : ''}`;
    case 'enum': return (parameter.options ?? []).map((option) => option || '(none)').join(' | ');
    case 'text': return 'words (a flow id, a name)';
    default: return 'a key: POST it';
  }
}
