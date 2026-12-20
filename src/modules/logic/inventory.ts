/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The inventory of LOGIC (docs/LOGIC.md §4.2, §12): all things that a block can use, read from the TAP and the browser.
 *
 *   tallies   Each IS-07 tally that the TAP holds (GET /api/is07): the lamps and keys of the console, the `SIG` (signal) of the
 *             TAP, the tallies of LOGIC.
 *   wild      Each IS-07 sender heard on the network, with its state (the same GET, `wild`).
 *   is12      Each IS-12 device: the modules of this TAP (`transmit.devices`, each /api path a block) and each control
 *             heard (`receive.endpoints`). An open device (GET /api/is12?open=href) gives its objects and properties.
 *   registry  The parameter registry of the TAP (GET /api/params?since=rev, docs/LOGIC.md §5): each parameter that its
 *             modules declare, with label, kind, range, GET + pointer, POST + body. PARAMETERS is made from it.
 *   parameters    (An older TAP, no registry.) Any value of the API (Application Programming Interface) of the TAP: each number, true / false and word in a GET
 *             answer, with its JSON (JavaScript Object Notation) pointer (read when the user opens its path in the palette).
 *   (The MIDI (Musical Instrument Digital Interface) ports come from the TAP, engine.ts.)
 *
 * Lazy: the caller reads only while LOGIC shows or a program runs. The tallies come as deltas (?since=rev).
 *
 * Why a separate file: this is the data of the palette; blocks.ts builds the palette and index.ts polls. Used by:
 * index.ts, blocks.ts, examples.ts and engine.ts (DAEMON).
 */

import { tapBase } from '../../core/tap-base';

/** The address of the TAP (tap-base.ts: a test can point LOGIC at a different TAP with localStorage xtm.tap or xtm.logic.tap). */
export const DAEMON = tapBase();

import type { Parameter } from '../../app/params';

/** One IS-07 tally of the TAP. */
export interface Tally { path: string; label: string; group: string; value: unknown; type?: string; from?: string }
/** One block (an /api path) of an IS-12 device of this TAP. */
export interface Is12Block { module: string; href: string; path: string; get: boolean; post: boolean }
/** One IS-12 control endpoint heard on the network. */
export interface Is12Endpoint { href: string; label: string; node?: string; mine?: boolean }
/** One property of an IS-12 object. */
export interface Is12Property { id: { level: number; index: number }; name: string; typeName: string; readOnly: boolean; value: unknown }
/** One object of an open IS-12 device. */
export interface Is12Object { oid: number; role: string; className: string; path: string[]; properties: Is12Property[] }
/** One IS-07 sender heard on the network. */
export interface WildSender { id: string; label: string; value: unknown }

/** One control of the touch panel: its id (a block keeps it), its name, its kind and its page. */
export interface PanelControl { id: string; label: string; kind: string; page: string; path: string | null; options?: string[] }

/** The inventory. Why: the palette and the examples read it. */
export const inventory = {
  online: false,
  rev: 0,
  tallies: new Map<string, Tally>(),
  wild: [] as WildSender[],
  is12Blocks: [] as Is12Block[],
  is12Endpoints: [] as Is12Endpoint[],
  /** href → its objects, as the controller of the TAP last read them. */
  is12Objects: new Map<string, Is12Object[]>(),
  /** The parameter registry of the TAP: path → parameter (null: this TAP has none, and the palette uses `params`). */
  registry: null as Map<string, Parameter> | null,
  registryRev: 0,
  /** GET path → its values: [JSON pointer, value]. */
  params: new Map<string, [string, unknown][]>(),
  /** The controls of the TOUCH PANEL BUILDER, page by page. */
  panel: [] as PanelControl[],
  /** It increases at each change of the lists (not of the values). The palette is built again when it changes. */
  shape: 0,
};

/** The listeners for a change. */
const listeners = new Set<() => void>();
/** Listens for each read that changed a value. Returns an unsubscribe. */
export const onInventory = (listener: () => void): (() => void) => { listeners.add(listener); return () => listeners.delete(listener); };
/** Calls the listeners. */
const tell = () => listeners.forEach((listener) => listener());

/** Gets JSON from the TAP. It throws on an HTTP (HyperText Transfer Protocol) error. */
async function getJson(path: string): Promise<any> {
  const response = await fetch(`${DAEMON}${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

/**
 * Reads the tallies (deltas after the first read) and the WILD senders. The TAP answers at most 500 tallies at a time;
 * while it says `more`, this asks again from the revision it gave (at most 100 pages).
 *
 * Why: the palette and the running programs need them. The whole list in one answer was 2-5 MB (issue #42 of the XTM (Ward-Beck XTM console)).
 */
export async function readTallies(): Promise<void> {
  try {
    const before = inventory.tallies.size;
    let answer: any;
    for (let pages = 0; pages < 100; pages++) {
      answer = await getJson(`/api/is07${inventory.rev ? `?since=${inventory.rev}` : ''}`);
      const list: Tally[] = Array.isArray(answer.tallies) ? answer.tallies : Object.values(answer.tallies ?? {});
      for (const tally of list) if (tally?.path) inventory.tallies.set(tally.path, tally);
      inventory.rev = Number(answer.rev) || inventory.rev;
      if (!answer.more) break;
    }
    const wild: WildSender[] = (Array.isArray(answer.wild) ? answer.wild : []).map((sender: any) => ({
      id: String(sender.source_id ?? sender.id ?? sender.href ?? ''), label: String(sender.label ?? sender.source_id ?? sender.id ?? ''), value: sender.value ?? sender.state ?? null,
    })).filter((sender: WildSender) => sender.id);
    if (wild.length !== inventory.wild.length || before !== inventory.tallies.size) inventory.shape++;
    inventory.wild = wild;
    inventory.online = true;
  } catch {
    if (inventory.online) inventory.shape++;
    inventory.online = false;
  }
  tell();
}

/** Reads the controls of the touch panel (/api/touchpanel). An older TAP has none: the list is then empty. Why: the TOUCH PANEL palette and the names in its blocks. */
export async function readPanel(): Promise<void> {
  let list = inventory.panel;
  try {
    const answer = await getJson('/api/touchpanel');
    list = (answer.pages ?? []).flatMap((page: any) => (page.controls ?? []).map((control: any): PanelControl => ({ id: control.id, label: control.label, kind: control.kind, page: page.name, path: control.path ?? null, options: control.options })));
  } catch { return; /* No TAP: keep the names that the blocks show. */ }
  if (JSON.stringify(list) === JSON.stringify(inventory.panel)) return;
  inventory.panel = list;
  inventory.shape++;
  tell();
}

/** Reads the IS-12 devices: the modules of this TAP and each control heard. */
export async function readIs12(): Promise<void> {
  try {
    const answer = await getJson('/api/is12');
    const blocks: Is12Block[] = [];
    for (const device of answer.transmit?.devices ?? []) for (const block of device.blocks ?? []) blocks.push({ module: device.module, href: device.href, path: block.path, get: !!block.get, post: !!block.post });
    const endpoints: Is12Endpoint[] = (answer.receive?.endpoints ?? []).map((endpoint: any) => ({ href: endpoint.href, label: endpoint.label ?? endpoint.href, node: endpoint.node, mine: !!endpoint.mine }));
    if (blocks.length !== inventory.is12Blocks.length || endpoints.length !== inventory.is12Endpoints.length) inventory.shape++;
    inventory.is12Blocks = blocks;
    inventory.is12Endpoints = endpoints;
  } catch { /* No TAP: keep it as it was. */ }
  tell();
}

/** Reads one IS-12 device that the controller of the TAP opens: its objects and their properties. The device stays open while LOGIC asks for it. */
export async function readIs12Device(href: string): Promise<Is12Object[]> {
  try {
    const answer = await getJson(`/api/is12?open=${encodeURIComponent(href)}`);
    const objects: Is12Object[] = (answer.receive?.open?.objects ?? []).map((object: any) => ({
      oid: object.oid, role: object.role, className: object.className, path: object.path ?? [], props: (object.props ?? []).map((property: any) => ({ id: property.id, name: property.name, typeName: property.typeName, readOnly: !!property.readOnly, value: property.value })),
    }));
    const had = inventory.is12Objects.get(href)?.length ?? 0;
    if (objects.length) inventory.is12Objects.set(href, objects);
    if (objects.length !== had) { inventory.shape++; tell(); }
    return objects;
  } catch { return inventory.is12Objects.get(href) ?? []; }
}

/**
 * Reads the parameter registry: all one time, in pages of 500 (`&limit=500&from=i`, while the TAP says `more`), then
 * only what changed (?since=rev, the revision of the first page). With an older TAP (404), it stays null.
 *
 * Why: the LOGIC palette needs every parameter; the whole list in one answer is 2.5 MB (issue #42 of the XTM (Ward-Beck XTM console)). An older TAP
 * ignores limit and sends all at once, with no `more`.
 */
export async function readRegistry(): Promise<void> {
  try {
    const registry = inventory.registry ?? new Map<string, Parameter>();
    const before = registry.size;
    const since = inventory.registryRev;
    let rev = 0, from = 0;
    for (let pages = 0; pages < 100; pages++) {
      const answer = await getJson(since ? `/api/params?since=${since}` : `/api/params?limit=500&from=${from}`);
      for (const parameter of (answer.params ?? []) as Parameter[]) if (parameter?.path) registry.set(parameter.path, parameter);
      if (!pages) rev = Number(answer.rev) || 0;
      if (since || typeof answer.more !== 'number') break;
      from = answer.more;
    }
    inventory.registry = registry;
    inventory.registryRev = rev || inventory.registryRev;
    if (registry.size !== before) inventory.shape++;
    tell();
  } catch { /* No registry (an older TAP) or no TAP: keep it as it was. */ }
}

/** Gives the modules of the registry, in the order that the TAP declares them: [module, its parameters]. Why: the PARAMETERS palette has one category for each module. */
export function registryModules(): [string, Parameter[]][] {
  const byModule = new Map<string, Parameter[]>();
  for (const parameter of inventory.registry?.values() ?? []) (byModule.get(parameter.module) ?? byModule.set(parameter.module, []).get(parameter.module)!).push(parameter);
  return [...byModule.entries()];
}

/** Reads each number, true / false and short word in a GET answer of the API of the TAP, with its JSON pointer (at most 400). Why: an older TAP has no registry. */
export async function readParameters(path: string): Promise<[string, unknown][]> {
  try {
    const answer = await getJson(path);
    const out: [string, unknown][] = [];
    const walk = (node: unknown, pointer: string) => {
      if (out.length >= 400) return;
      if (typeof node === 'number' || typeof node === 'boolean' || (typeof node === 'string' && node.length <= 40)) out.push([pointer || '/', node]);
      else if (Array.isArray(node)) node.slice(0, 64).forEach((item, itemIndex) => walk(item, `${pointer}/${itemIndex}`));
      else if (node && typeof node === 'object') for (const [key, item] of Object.entries(node)) walk(item, `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`);
    };
    walk(answer, '');
    inventory.params.set(path, out);
    inventory.shape++;
    tell();
    return out;
  } catch { return inventory.params.get(path) ?? []; }
}

/** Gives the tally groups, the largest first: [group, paths]. Why: the palette and the examples list the tallies by group. */
export function tallyGroups(): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const tallyPath of inventory.tallies.keys()) {
    const group = tallyPath.split('/')[0];
    (groups.get(group) ?? groups.set(group, []).get(group)!).push(tallyPath);
  }
  return [...groups.entries()].sort((first, second) => second[1].length - first[1].length);
}

/** Gives the value of a tally as true or false (booleans as they are, numbers ≠ 0, strings not empty and not "false"). */
export const truth = (value: unknown): boolean => (typeof value === 'boolean' ? value : typeof value === 'number' ? value !== 0 : typeof value === 'string' ? value !== '' && value !== 'false' : !!value);

/** Gives each tally path that matches a pattern such as `faders/*\/CH ON` (* = one part of the path, ** = any parts). */
export function matchPaths(pattern: string): string[] {
  if (!pattern.includes('*')) return inventory.tallies.has(pattern) ? [pattern] : [];
  const re = new RegExp(`^${pattern.split('/').map((part) => (part === '**' ? '.*' : part.split('*').map((piece) => piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*'))).join('/')}$`);
  return [...inventory.tallies.keys()].filter((tallyPath) => re.test(tallyPath));
}
