/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LOGIC's inventory (docs/LOGIC.md §4.2, §12): everything a block can be made from, read from the TAP and the browser.
 *
 *   tallies   every IS-07 tally the TAP holds (GET /api/is07): the console's lamps and keys, the TAP's SIG, LOGIC's own
 *   wild      every IS-07 sender heard on the network, with its state (the same GET, `wild`)
 *   is12      every IS-12 device: this TAP's own modules (`transmit.devices`, each /api path a block) and every control
 *             heard (`receive.endpoints`); a device opened (GET /api/is12?open=href) gives its objects and properties
 *   registry  the TAP's parameter registry (GET /api/params?since=rev, docs/LOGIC.md §5): every parameter its modules
 *             declare, with label, kind, range, GET + pointer, POST + body; PARAMETERS is made from it
 *   params    (an older TAP, no registry) any value of the TAP's API: every number, true / false and word in a GET
 *             answer, with its JSON pointer (read when its path is opened in the palette)
 *   (MIDI ports: the TAP's, engine.ts)
 *
 * Lazy: read only while LOGIC shows or a program runs (the caller asks); tallies as deltas (?since=rev).
 */

/** The TAP (a test may point LOGIC at another one: localStorage xtm.logic.tap) */
export const DAEMON = (() => { try { return localStorage.getItem('xtm.logic.tap') || 'http://localhost:8467'; } catch { return 'http://localhost:8467'; } })();

import type { Param } from '../../app/params';

export interface Tally { path: string; label: string; group: string; value: unknown; type?: string; from?: string }
export interface Is12Block { module: string; href: string; path: string; get: boolean; post: boolean }
export interface Is12Endpoint { href: string; label: string; node?: string; mine?: boolean }
export interface Is12Prop { id: { level: number; index: number }; name: string; typeName: string; readOnly: boolean; value: unknown }
export interface Is12Object { oid: number; role: string; className: string; path: string[]; props: Is12Prop[] }
export interface WildSender { id: string; label: string; value: unknown }

export const inventory = {
  online: false,
  rev: 0,
  tallies: new Map<string, Tally>(),
  wild: [] as WildSender[],
  is12Blocks: [] as Is12Block[],
  is12Endpoints: [] as Is12Endpoint[],
  /** href → its objects, as the TAP's controller last read them */
  is12Objects: new Map<string, Is12Object[]>(),
  /** the TAP's parameter registry: path → parameter (null: this TAP has none, the palette falls back to `params`) */
  registry: null as Map<string, Param> | null,
  registryRev: 0,
  /** GET path → its values: [JSON pointer, value] */
  params: new Map<string, [string, unknown][]>(),
  /** bumped on every change of the lists (not of values): the palette is rebuilt when it moves */
  shape: 0,
};

const listeners = new Set<() => void>();
/** told after every read that changed a value */
export const onInventory = (fn: () => void): (() => void) => { listeners.add(fn); return () => listeners.delete(fn); };
const tell = () => listeners.forEach((f) => f());

async function getJson(path: string): Promise<any> {
  const r = await fetch(`${DAEMON}${path}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

/** The tallies (deltas after the first read) and the WILD senders. */
export async function readTallies(): Promise<void> {
  try {
    const d = await getJson(`/api/is07${inventory.rev ? `?since=${inventory.rev}` : ''}`);
    const before = inventory.tallies.size;
    const list: Tally[] = Array.isArray(d.tallies) ? d.tallies : Object.values(d.tallies ?? {});
    for (const t of list) if (t?.path) inventory.tallies.set(t.path, t);
    inventory.rev = Number(d.rev) || inventory.rev;
    const wild: WildSender[] = (Array.isArray(d.wild) ? d.wild : []).map((w: any) => ({
      id: String(w.source_id ?? w.id ?? w.href ?? ''), label: String(w.label ?? w.source_id ?? w.id ?? ''), value: w.value ?? w.state ?? null,
    })).filter((w: WildSender) => w.id);
    if (wild.length !== inventory.wild.length || before !== inventory.tallies.size) inventory.shape++;
    inventory.wild = wild;
    inventory.online = true;
  } catch {
    if (inventory.online) inventory.shape++;
    inventory.online = false;
  }
  tell();
}

/** The IS-12 devices: this TAP's own modules and every control heard. */
export async function readIs12(): Promise<void> {
  try {
    const d = await getJson('/api/is12');
    const blocks: Is12Block[] = [];
    for (const dev of d.transmit?.devices ?? []) for (const b of dev.blocks ?? []) blocks.push({ module: dev.module, href: dev.href, path: b.path, get: !!b.get, post: !!b.post });
    const eps: Is12Endpoint[] = (d.receive?.endpoints ?? []).map((e: any) => ({ href: e.href, label: e.label ?? e.href, node: e.node, mine: !!e.mine }));
    if (blocks.length !== inventory.is12Blocks.length || eps.length !== inventory.is12Endpoints.length) inventory.shape++;
    inventory.is12Blocks = blocks;
    inventory.is12Endpoints = eps;
  } catch { /* no TAP: kept as it was */ }
  tell();
}

/** One IS-12 device opened by the TAP's controller: its objects and their properties (kept open while asked for). */
export async function readIs12Device(href: string): Promise<Is12Object[]> {
  try {
    const d = await getJson(`/api/is12?open=${encodeURIComponent(href)}`);
    const objs: Is12Object[] = (d.receive?.open?.objects ?? []).map((o: any) => ({
      oid: o.oid, role: o.role, className: o.className, path: o.path ?? [], props: (o.props ?? []).map((p: any) => ({ id: p.id, name: p.name, typeName: p.typeName, readOnly: !!p.readOnly, value: p.value })),
    }));
    const had = inventory.is12Objects.get(href)?.length ?? 0;
    if (objs.length) inventory.is12Objects.set(href, objs);
    if (objs.length !== had) { inventory.shape++; tell(); }
    return objs;
  } catch { return inventory.is12Objects.get(href) ?? []; }
}

/** The parameter registry: everything once, then only what changed (?since=rev). An older TAP (404): stays null. */
export async function readRegistry(): Promise<void> {
  try {
    const d = await getJson(`/api/params${inventory.registryRev ? `?since=${inventory.registryRev}` : ''}`);
    const reg = inventory.registry ?? new Map<string, Param>();
    const before = reg.size;
    for (const p of (d.params ?? []) as Param[]) if (p?.path) reg.set(p.path, p);
    inventory.registry = reg;
    inventory.registryRev = Number(d.rev) || inventory.registryRev;
    if (reg.size !== before) inventory.shape++;
    tell();
  } catch { /* no registry (an older TAP) or no TAP: kept as it was */ }
}

/** The registry's modules, in the order the TAP declares them: [module, its parameters]. */
export function registryModules(): [string, Param[]][] {
  const g = new Map<string, Param[]>();
  for (const p of inventory.registry?.values() ?? []) (g.get(p.module) ?? g.set(p.module, []).get(p.module)!).push(p);
  return [...g.entries()];
}

/** Every number, true / false and short word in a GET answer of the TAP's API, with its JSON pointer (at most 400). */
export async function readParams(path: string): Promise<[string, unknown][]> {
  try {
    const d = await getJson(path);
    const out: [string, unknown][] = [];
    const walk = (v: unknown, ptr: string) => {
      if (out.length >= 400) return;
      if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 40)) out.push([ptr || '/', v]);
      else if (Array.isArray(v)) v.slice(0, 64).forEach((x, i) => walk(x, `${ptr}/${i}`));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${ptr}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`);
    };
    walk(d, '');
    inventory.params.set(path, out);
    inventory.shape++;
    tell();
    return out;
  } catch { return inventory.params.get(path) ?? []; }
}

/** The tally groups, biggest first: [group, paths]. */
export function tallyGroups(): [string, string[]][] {
  const g = new Map<string, string[]>();
  for (const p of inventory.tallies.keys()) {
    const k = p.split('/')[0];
    (g.get(k) ?? g.set(k, []).get(k)!).push(p);
  }
  return [...g.entries()].sort((a, b) => b[1].length - a[1].length);
}

/** A tally's value as a truth (booleans as they are, numbers ≠ 0, strings not empty). */
export const truth = (v: unknown): boolean => (typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : typeof v === 'string' ? v !== '' && v !== 'false' : !!v);

/** `faders/*\/CH ON` → every path that matches (one * = one path part, ** = any). */
export function matchPaths(pattern: string): string[] {
  if (!pattern.includes('*')) return inventory.tallies.has(pattern) ? [pattern] : [];
  const re = new RegExp(`^${pattern.split('/').map((p) => (p === '**' ? '.*' : p.split('*').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*'))).join('/')}$`);
  return [...inventory.tallies.keys()].filter((p) => re.test(p));
}
