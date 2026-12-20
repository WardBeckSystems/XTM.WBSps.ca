/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The IN and OUT meters of an open circuit board (module-board.ts), and the settings of its device.
 *
 * - The card names the device (`engine`). GET /api/plugins tells which flows the device reads and writes; the board meters
 *   those flows through GET /api/mxl/explorer/flow, the meter that the Tap runs only while someone asks for it.
 * - One flow on each board at a time, 8 channels of it: BACK / NEXT go through the channels, then the next flow. So an
 *   open board asks for two meters at the most (the Tap has four).
 * - A module with data only shows the counts that its device tells, in and out, in place of levels.
 * - A face that has the levels already (an insert) gives them: nothing more is asked.
 * - The words are real states: NO TAP, NOT ROUTED (it names no flow), SILENT (nothing in the flow, or no flow yet),
 *   OFF (nothing comes out, and the module is not on: a fader with no ON, a zone with MUTE),
 *   NO METER (audio that is in no flow of the Tap: a stream on the network, a sound card).
 * - Every request here is a GET, made only while the board is on screen. A closed board asks for nothing, and its wants
 *   leave the Tap's list (src/core/tap-flow.ts).
 *
 * Why a separate file: the panel draws, this file talks to the Tap.
 * Used by: module-board.ts.
 */
import { tapBase } from '../core/tap-base';
import type { Extra } from './board-parts';
import { shownEvery } from './visible-loop';

/** An archive document that is no key of module-lineage.json: a folder on GitHub, or a page. */
export type ArchiveAt = { repo: string; path: string } | { page: string };
/** The card of a module: its repository's module.json, joined in public/module-cards.json (docs/MODULE-PCB.md). */
export interface Card {
  model: string | null; name: string; foot?: string | string[]; does?: string; view?: string; repo?: string;
  archive?: string | ArchiveAt | null; from?: string | ArchiveAt | null;
  core?: { repo: string; path?: string; crate?: string } | null;
  engine?: { plugin: string; device?: string | string[] | null } | null;
  meter?: string;
  /** in / out: the kind of signal; inputs / outputs: the names of its ports when it has more than one (drawn one end each). */
  io?: { in?: 'audio' | 'data' | 'none'; out?: 'audio' | 'data' | 'none'; ins?: string[]; outs?: string[] };
  guide?: string[];
}
/** One device of GET /api/plugins. */
export interface Device { id: string; label: string; kind: string; on: boolean; writes: string[]; reads: string[]; endpoints: string[]; extra: Record<string, unknown> | null }
/** One parameter of GET /api/params. */
export interface Parameter { path: string; label: string; module: string; kind: string; min?: number; max?: number; step?: number; unit?: string; options?: unknown[]; set?: { path: string; body: string }; value: unknown; rev: number }
/** What a board shows: its flow, its state in words, the levels of its channels. */
export interface Side { name: string; state: string; levels: (number | null)[]; first: number; page: number; pages: number; counts: [string, string][] }
type Io = 'in' | 'out';
interface Flow { id: string; label: string; channels: number; domain: string }

/** The channels that one page of a board shows. */
export const PAGE = 8;
/** A level at or under it is silence, dBFS. Why: the Tap gives -120 for no signal. */
const SILENCE = -90;

const get = async <Answer>(path: string): Promise<Answer | null> => {
  const response = await fetch(`${tapBase()}${path}`, { cache: 'no-store' });
  return response.ok ? response.json() as Promise<Answer> : null;
};
/**
 * Gives the two levels (dBFS) that the page itself hears: its dBFS L and R while its frames carry a signal, else silence.
 * Why: the page's meters rest at -60 dBFS before the first frame (a flow that brings no samples); a board of a module that
 * lives only in the page (VU (Volume Unit), PPM (Peak Programme Meter), POD-22, the scanalyzers) must say SILENT then, not a level (XTM (Ward-Beck XTM console) issue #165).
 */
export const pageHeard = (levels: { dbfs: readonly number[]; hasAudio: boolean }): [number, number] => (levels.hasAudio ? [levels.dbfs[0] ?? -120, levels.dbfs[1] ?? -120] : [-120, -120]);
/** Puts 2 before 10. */
const natural = (first: Device, second: Device) => first.id.localeCompare(second.id, 'en', { numeric: true });

/** Makes the test of a glob on the id of a device: M462.* is M462 and M462.2, not M462A. */
const globRe = (pattern: string) => new RegExp(`^${pattern.replace(/\.\*$/, '').split('*').map((piece) => piece.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}${pattern.endsWith('.*') ? '(\\..*)?' : ''}$`, 'i');
/** Finds the device of copy `n` of a module: the one whose id carries that number, else the nth that the card's glob matches. A card for all of them (`*`, or no device) has them as one. A list of globs is a module of more than one kind (A566: its channel, and the buses of all): the copy is of the first, and the others give their flows. */
export function deviceOf(list: Device[], glob: string | string[] | null | undefined, copyNumber: number): Device | undefined {
  if (Array.isArray(glob)) {
    const own = deviceOf(list, glob[0], copyNumber), rest = glob.slice(1).flatMap((pattern) => list.filter((device) => globRe(pattern).test(device.id)));
    return own && { ...own, reads: [...own.reads, ...rest.flatMap((device) => device.reads)], writes: [...own.writes, ...rest.flatMap((device) => device.writes)] };
  }
  const pattern = (glob || '*').toLowerCase();
  if (pattern === '*') {
    const all = (io: 'reads' | 'writes') => [...new Set(list.flatMap((device) => device[io]))];
    const sum: Record<string, unknown> = {};
    for (const device of list) for (const [name, value] of Object.entries(device.extra ?? {})) if (typeof value === 'number') sum[name] = +(sum[name] ?? 0) + value;
    return list.length ? { ...list[0]!, id: '', on: list.some((device) => device.on), reads: all('reads'), writes: all('writes'), endpoints: [], extra: list.length > 1 ? sum : list[0]!.extra } : undefined;
  }
  const re = globRe(pattern), mine = list.filter((device) => re.test(device.id)).sort(natural);
  if (!pattern.includes('*')) return mine[0];
  const [stem, end] = [pattern.slice(0, pattern.indexOf('*')), pattern.slice(pattern.indexOf('*') + 1)];
  const named = (name: string) => mine.find((device) => device.id.toLowerCase() === name);
  return (copyNumber === 1 ? named(stem.replace(/[.-]$/, '') + end) : undefined) ?? named(`${stem}${copyNumber}${end}`)
    // a name that has its number, but not this one: this copy does not run
    ?? (mine.some((device) => /\d$/.test(device.id)) && mine.every((device) => device.id.toLowerCase().startsWith(stem)) ? undefined : mine[copyNumber - 1]);
}

/** The keys of a device's counts, by the side they are on. Why: each data plugin has its own names in `extra`. */
const COUNT: Record<Io, RegExp> = {
  in: /^(in|requests?|received|packets|pps|words|heard|looked|events_in|elements|params)$/i,
  out: /^(out|sent|replies|faults|streams|subscribers|sessions|consumers|clients|sources|monitors|events|rev)$/i,
};
/** Gives the counts of a data device for one side: its `messages` first, else the numbers of `extra` with a known name. */
function countsOf(device: Device | undefined, io: Io): [string, string][] {
  const extra = device?.extra ?? {}, messages = extra.messages as Record<Io, number> | undefined;
  const own: [string, string][] = typeof messages?.[io] === 'number' ? [['MESSAGES', String(messages[io])]] : [];
  // (the timecode reader gives the timecode that it reads)
  if (io === 'out' && typeof extra.tc === 'string') own.push(['TIMECODE', extra.tc]);
  return [...own, ...Object.entries(extra).filter(([name, value]) => typeof value === 'number' && COUNT[io].test(name)).map(([name, value]): [string, string] => [name.replace(/_/g, ' ').toUpperCase(), String(value)])].slice(0, 4);
}

/** The meters of one open board. */
export class BoardMeters {
  /** True when the Tap answered the last request. */
  online = false;
  /** The device of the module, as the Tap last gave it. */
  device: Device | undefined;
  params: Parameter[] = [];
  /** True when the Tap told the settings (a module can have none). */
  read = false;
  private asked = false;
  private flows = new Map<string, Flow>();
  private flowsAt = 0;
  private peaks: Record<Io, (number | null)[]> = { in: [], out: [] };
  private fault: Record<Io, string> = { in: '', out: '' };
  private page: Record<Io, number> = { in: 0, out: 0 };
  private stops: (() => void)[] = [];
  private busy = new Set<string>();
  /** `told`: something to draw came (not the levels: the board reads those each frame). `flowIds`: the flows that the face carries (a transmitter: its device has the name of its flow). `shows`: the flow that the user picked on the face (data-bs-flow), which can change, or all the flows of a face (data-batch-flow). */
  constructor(private card: Card | null, private copy: number, private extra: Extra | null, private told: () => void, private flowIds: string[], private shows: () => string[], private page0: () => { online: boolean; in: number[] | null; out: number[] | null; from: string; to: string }) {}

  /** Starts to ask, while `el` is on screen. */
  start(element: HTMLElement): void {
    if (!this.card?.engine) return;
    const once = (key: string, read: () => Promise<void>) => () => {
      if (this.busy.has(key)) return;
      this.busy.add(key);
      void read().catch(() => { if (this.online || !this.asked) { this.online = false; this.asked = true; this.told(); } }).finally(() => this.busy.delete(key));
    };
    this.stops.push(shownEvery(element, 2000, once('device', () => this.readDevice())));
    if (!this.extra || this.extra.params || this.extra.parts().settings === undefined) this.stops.push(shownEvery(element, 2000, once('params', () => this.readParameters())));
    for (const io of ['in', 'out'] as const) if (this.extra?.levels?.()[io] === undefined) this.stops.push(shownEvery(element, 200, once(io, () => this.readLevel(io))));
  }
  /** Stops: nothing is asked any more. */
  stop(): void { this.stops.splice(0).forEach((stop) => stop()); }

  private async readDevice(): Promise<void> {
    const name = this.card!.engine!.plugin;
    // (an older Tap gives every plugin: the same list, longer)
    const all = await get<{ name: string; devices: Device[] }[]>(`/api/plugins?plugin=${encodeURIComponent(name)}`);
    const was = JSON.stringify(this.device);
    const list = all?.find((plugin) => plugin.name === name)?.devices ?? [], own = list.filter((device) => this.flowIds.includes(device.id) || device.writes.some((flow) => this.shows().includes(flow)));
    this.device = own.length === 1 ? own[0] : own.length ? deviceOf(own, '*', 1) : deviceOf(list, this.card!.engine!.device, this.copy);
    const first = !this.online || !this.asked;
    this.online = this.asked = true;
    if (first || JSON.stringify(this.device) !== was) this.told();
  }

  /** Gives the paths in /api/params that can be the device's: faders/1 for ch1, racks/m425-2 for M425.2, anc/gen for /api/anc#gen. */
  private paths(): string[] {
    const plugin = this.card!.engine!.plugin;
    // not running (an insert with no source): the name that its device would have
    const device = this.device?.id ? this.device : { id: ([this.card!.engine!.device ?? ''].flat()[0] ?? '').replace(/[.-]?\*/, (wildcard) => (this.copy > 1 ? wildcard.replace('*', String(this.copy)) : '')), endpoints: [] as string[] };
    const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const names = new Set<string>();
    for (const name of [device.id, ...device.endpoints.map((endpoint) => endpoint.split('#')[1] ?? '')]) {
      const slugged = slug(name);
      if (!slugged) continue;
      names.add(slugged); names.add(slugged.replace(/-/g, '/')); names.add(slugged.replace(/^[a-z]+-/, '').replace(/-/g, '/'));
      const numbered = /^(.*?)-?(\d+)$/.exec(slugged);
      if (numbered) { names.add(numbered[2]!); names.add(`${numbered[1]}/${numbered[2]}`); }
    }
    return [...names].filter(Boolean).map((name) => `${plugin}/${name}`);
  }
  private async readParameters(): Promise<void> {
    if (!this.online || this.whole === 'once') return;
    const plugin = this.card!.engine!.plugin, paths = this.paths();
    const under = (parameter: Parameter) => paths.some((path) => parameter.path.startsWith(`${path}/`));
    // (the same address each time: the Tap's flow sends the answer again only when it changed)
    const all = this.whole ? `/api/params?module=${encodeURIComponent(plugin)}` : `/api/params?module=${encodeURIComponent(plugin)}&path=${encodeURIComponent(paths.join())}`;
    const got = (await get<{ params: Parameter[] }>(all))?.params;
    if (!got) return;
    let mine = got.filter(this.whole ? (parameter) => parameter.path.split('/').length === 2 : under);
    // one device for the whole module (cld/enable): its parameters have no name of a device in them
    if (!mine.length && !this.whole) { this.whole = 'yes'; return this.readParameters(); }
    // an older Tap gives every parameter of the module (FADERS: 1.2 MB): read that one time only
    if (!this.whole && got.length > mine.length) this.whole = 'once';
    mine = mine.filter((parameter) => parameter.kind !== 'action');
    const was = JSON.stringify(this.params.map((parameter) => parameter.value));
    this.params = mine;
    const first = !this.read;
    this.read = true;
    if (first || JSON.stringify(mine.map((parameter) => parameter.value)) !== was) this.told();
  }
  /** How the parameters are read: '' by path; 'yes' the whole module; 'once' an older Tap, not again. */
  private whole: '' | 'yes' | 'once' = '';

  /** The flow names of one side, as the device tells them (a DA calls a flow of this Tap mine:<flow>). */
  private names(io: Io): string[] { return ((io === 'in' ? this.device?.reads : this.device?.writes) ?? []).map((flow) => flow.replace(/^mine:/, '')); }
  /** The pages of one side: [flow, its first channel on the page]. */
  private pagesOf(io: Io): [string, number][] {
    return this.names(io).flatMap((id) => Array.from({ length: Math.max(1, Math.ceil((this.flows.get(id)?.channels ?? 0) / PAGE)) }, (_, pageIndex): [string, number] => [id, pageIndex * PAGE]));
  }
  /** Goes to the next page (+1) or back (-1). */
  turn(io: Io, by: number): void {
    const pageCount = this.side(io).pages;
    this.page[io] = (this.page[io] + by + pageCount) % pageCount;
    this.peaks[io] = [];
  }

  private async readLevel(io: Io): Promise<void> {
    if (this.card!.io?.[io] !== 'audio') return;
    const at = this.pagesOf(io)[this.page[io]];
    if (!at) { this.peaks[io] = []; return; }
    let flow = this.flows.get(at[0]);
    if (!flow) {
      if (Date.now() - this.flowsAt < 5000) return;
      this.flowsAt = Date.now();
      for (const listed of (await get<{ flows: Flow[] }>('/api/racks/flows'))?.flows ?? []) this.flows.set(listed.id, listed);
      flow = this.flows.get(at[0]);
      if (!flow) return;
      this.told();
    }
    const answer = await get<{ channels?: number; peak_dbfs?: (number | null)[]; metering?: { error?: string; source: string | null } }>(`/api/mxl/explorer/flow?domain=${encodeURIComponent(flow.domain)}&flow=${encodeURIComponent(flow.id)}&history=0`);
    this.peaks[io] = answer?.peak_dbfs ?? [];
    // a mixer makes its output again when its input has more channels: the board gets their pages too
    if (answer?.channels && answer.channels !== flow.channels) { flow.channels = answer.channels; this.told(); }
    this.fault[io] = answer?.metering && !answer.metering.source ? 'NO METER' : '';
  }

  /** What one board shows now. */
  side(io: Io): Side {
    const kind = this.card?.io?.[io] ?? (this.extra?.levels ? 'audio' : 'none');
    const none = { levels: [], first: 0, page: 0, pages: 1, counts: [] };
    // The levels that the face has, or the meter of the page itself (a module that lives only in the page).
    const levels = this.extra?.levels?.() ?? (this.card?.meter === 'page' && kind === 'audio' ? this.page0() : undefined);
    if (levels && levels[io] !== undefined) {
      const decibels = levels[io] ?? [], pages = Math.max(1, Math.ceil(decibels.length / PAGE)), page = Math.min(this.page[io], pages - 1);
      const state = !levels.online ? 'NO TAP' : !levels[io] ? 'NOT ROUTED' : decibels.some((level) => level > SILENCE) ? '' : 'SILENT';
      return { ...none, name: levels.online && levels[io] ? (io === 'in' ? levels.from : levels.to) : '', state, levels: decibels.slice(page * PAGE, (page + 1) * PAGE), first: page * PAGE, page, pages };
    }
    if (kind === 'none') return { ...none, name: '', state: io === 'in' ? 'NO INPUT' : 'NO OUTPUT' };
    if (!this.card?.engine) return { ...none, name: '', state: 'SILENT', counts: kind === 'data' ? [['MESSAGES', '-']] : [] };
    if (!this.online) return { ...none, name: '', state: 'NO TAP' };
    if (kind === 'data') {
      const counts = countsOf(this.device, io);
      // (nothing to count: the place of the counts rests, and says so)
      return { ...none, name: this.device?.label ?? '', state: this.device && !this.device.on ? 'OFF' : counts.length ? '' : 'SILENT', counts: counts.length ? counts : [['MESSAGES', '-']] };
    }
    const pages = this.pagesOf(io);
    // It is on and has its other side, but this side is in no flow of the Tap: a stream on the network, a sound card.
    if (!pages.length) return { ...none, name: '', state: !this.names(io === 'in' ? 'out' : 'in').length ? 'NOT ROUTED' : this.device?.on ? 'NO METER' : 'OFF' };
    const page = Math.min(this.page[io], pages.length - 1), [id, first] = pages[page]!;
    const flow = this.flows.get(id), decibels = (this.peaks[io].length ? this.peaks[io] : Array<null>(flow?.channels ?? 1).fill(null)).slice(first, first + PAGE);
    return { ...none, name: flow?.label ?? id, state: this.fault[io] || (decibels.some((level) => level !== null && level > SILENCE) ? '' : !flow && this.flows.size && this.device?.on ? 'NO METER' : io === 'out' && !this.device?.on ? 'OFF' : 'SILENT'), levels: decibels, first, page, pages: pages.length };
  }

  /** Writes one setting. Why: the user typed a value. */
  async set(path: string, value: unknown): Promise<void> {
    const parameter = this.params.find((candidate) => candidate.path === path);
    if (!parameter?.set || !this.online) return;
    parameter.value = value;
    this.told();
    await fetch(`${tapBase()}/api/params`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, value }) }).catch(() => {});
  }
}
