/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Tap's parameter registry (GET /api/params; docs/LOGIC.md §5): every parameter a Tap module declares, with its
 * path ("faders/3/level"), label ("FADERS 3 · LEVEL"), kind (bool / number with range, unit, step / enum / text /
 * action), where it is read (GET path + JSON pointer), how it is set (POST path + body, `$v` the value), on_air, and
 * its value now. The same list the TAP publishes as IS-07 tallies and IS-12 objects; here it feeds the API card
 * (params-api-card.ts) and the LOGIC palette.
 *
 * Lazy: a module's list is read when something asks for it (a hover, the palette), again after 2 s at the soonest.
 * An older TAP without /api/params answers 404: `null`, and the callers fall back to what they did before.
 */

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

/** the TAP (a test may point it at another one: localStorage xtm.params.tap) */
const DEFAULT = (() => { try { return localStorage.getItem('xtm.params.tap') || 'http://localhost:8467'; } catch { return 'http://localhost:8467'; } })();
const FRESH_MS = 2000;

/** base → module ('' = all) → [when read, the list or null (no registry)] */
const cache = new Map<string, Map<string, { at: number; list: Param[] | null; busy?: Promise<Param[] | null> }>>();

/** A module's parameters ('' = every module), read at most every 2 s; null: the TAP has no registry (or no TAP). */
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

/** What was read last (no fetch): a module's list, or undefined. */
export function knownParams(module = '', base = DEFAULT): Param[] | null | undefined {
  return cache.get(base)?.get(module)?.list;
}

/** The body that sets `v` (the template's `$v` replaced by the value as JSON), as an object. */
export function bodyOf(p: Param, v: unknown): Record<string, unknown> | undefined {
  if (!p.set) return undefined;
  try { return JSON.parse(p.set.body.replace(/\$v/g, JSON.stringify(v ?? null))); } catch { return undefined; }
}

/** The value as the console says it ("-12.5 dB", "ON", "TB1"). */
export function shown(p: Param): string {
  const v = p.value;
  if (p.kind === 'action') return '(a key)';
  if (v === null || v === undefined) return '—';
  if (p.kind === 'bool') return v ? 'ON' : 'OFF';
  if (p.kind === 'number' && typeof v === 'number') return `${v}${p.unit ? ` ${p.unit}` : ''}`;
  return String(v) || '(none)';
}

/** What it can be ("-80 … 0 dB, step 0.1", "on | off", the options). */
export function rangeOf(p: Param): string {
  switch (p.kind) {
    case 'bool': return 'true | false';
    case 'number': return `${p.min} … ${p.max}${p.unit ? ` ${p.unit}` : ''}${p.step ? `, step ${p.step}` : ''}`;
    case 'enum': return (p.options ?? []).map((o) => o || '(none)').join(' | ');
    case 'text': return 'words (a flow id, a name)';
    default: return 'a key: POST it';
  }
}
