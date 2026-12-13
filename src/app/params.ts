/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the Tap's parameter registry (GET /api/params; docs/LOGIC.md §5).
 *
 * Why it is a separate file: more than one part reads the registry. It feeds the API card (params-api-card.ts) and
 * the LOGIC palette (src/modules/logic/blocks.ts, inventory.ts). The TAP publishes the same list as IS-07 tallies
 * and IS-12 objects.
 *
 * Each parameter that a Tap module declares has:
 * - a path ("faders/3/level") and a label ("FADERS 3 · LEVEL");
 * - a kind: bool, number (with range, unit and step), enum, text or action;
 * - where to read it (GET path + JSON pointer) and how to set it (POST path + body, `$v` = the value);
 * - on_air, and its value now.
 *
 * Lazy: the file reads a module's list only when a part asks for it (a hover, the palette). It reads it again after
 * 2 s at the earliest. An older TAP without /api/params gives 404. Then the result is `null`, and the callers do what
 * they did before the registry.
 */

/** One parameter of the registry, as /api/params sends it. Why: the API card and the LOGIC palette read this shape. */
export interface Param {
  path: string;
  label: string;
  module: string;
  kind: 'bool' | 'number' | 'enum' | 'text' | 'action';
  min?: number;
  max?: number;
  unit?: string;
  step?: number;
  options?: string[];
  get?: { path: string; pointer: string };
  set?: { path: string; body: string };
  on_air: boolean;
  value: unknown;
  rev: number;
}

/** The address of the TAP. Why: a test can set another TAP with localStorage xtm.params.tap. */
const DEFAULT = (() => { try { return localStorage.getItem('xtm.params.tap') || 'http://localhost:8467'; } catch { return 'http://localhost:8467'; } })();
/** The time that a list stays fresh, in ms. Why: hovers do not send a request each time. */
const FRESH_MS = 2000;

/** The cache: base → module ('' = all) → the read time, the list (null = no registry) and the request in progress. */
const cache = new Map<string, Map<string, { at: number; list: Param[] | null; busy?: Promise<Param[] | null> }>>();

/**
 * Gives a module's parameters ('' = all modules). It reads max. one time each 2 s. It gives null when the TAP has no
 * registry or there is no TAP.
 *
 * Why: the API card and the LOGIC palette need the list. A second caller during a request gets the same promise.
 */
export function readParams(module = '', base = DEFAULT): Promise<Param[] | null> {
  const per = cache.get(base) ?? cache.set(base, new Map()).get(base)!;
  const c = per.get(module);
  if (c?.busy) return c.busy;
  if (c && performance.now() - c.at < FRESH_MS) return Promise.resolve(c.list);
  const busy = fetch(`${base}/api/params${module ? `?module=${encodeURIComponent(module)}` : ''}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d && Array.isArray(d.params) ? (d.params as Param[]) : null))
    .catch(() => null)
    .then((list) => { per.set(module, { at: performance.now(), list: list ?? c?.list ?? null }); return list ?? c?.list ?? null; });
  per.set(module, { at: c?.at ?? 0, list: c?.list ?? null, busy });
  return busy;
}

/** Gives the last list that was read for a module, with no request (undefined: not read). Why: synchronous callers need it. */
export function knownParams(module = '', base = DEFAULT): Param[] | null | undefined {
  return cache.get(base)?.get(module)?.list;
}

/** Gives the POST body that sets `v`: the template with `$v` replaced by `v` as JSON. Why: the callers set a parameter with it. */
export function bodyOf(p: Param, v: unknown): Record<string, unknown> | undefined {
  if (!p.set) return undefined;
  try { return JSON.parse(p.set.body.replace(/\$v/g, JSON.stringify(v ?? null))); } catch { return undefined; }
}

/** Gives the value as the console shows it ("-12.5 dB", "ON", "TB1"). Why: the API card shows the value. */
export function shown(p: Param): string {
  const v = p.value;
  if (p.kind === 'action') return '(a key)';
  if (v === null || v === undefined) return '—';
  if (p.kind === 'bool') return v ? 'ON' : 'OFF';
  if (p.kind === 'number' && typeof v === 'number') return `${v}${p.unit ? ` ${p.unit}` : ''}`;
  return String(v) || '(none)';
}

/** Gives the range of the values ("-80 … 0 dB, step 0.1", "true | false", the options). Why: the API card shows the range. */
export function rangeOf(p: Param): string {
  switch (p.kind) {
    case 'bool': return 'true | false';
    case 'number': return `${p.min} … ${p.max}${p.unit ? ` ${p.unit}` : ''}${p.step ? `, step ${p.step}` : ''}`;
    case 'enum': return (p.options ?? []).map((o) => o || '(none)').join(' | ');
    case 'text': return 'words (a flow id, a name)';
    default: return 'a key: POST it';
  }
}
