/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The POOL MANAGER: the window a long pick of streams opens in (user, 2026-12-14: "When a stream is to be selected or
 * assigned, I would like a window to pop up called the Pool manager.... a venn diagram of all the groups and the routes
 * and how they interact with one another. selecting a spot give the details about it and a select button"; "if a flow
 * comes from a flow it should be circled together").
 *
 * - The Venn: two routes, ON THE CONSOLE (a fader channel plays it, /api/faders) and INTO A RACK (a rack module takes it
 *   in or keys on it, /api/racks); their lens is BOTH; below them THE POOL, the flows nothing routes yet.
 * - The equipment is a box (BOXES: the console, the intercom, the computer, the sound cards), the rest are circles. The
 *   colours are the theme's (css/components/pool-manager.css).
 * - In each region the flows stand in their group (the STREAM MANAGER's families), one colour a group. A group with
 *   flows in more than one region is joined by a dashed line: where the groups and the routes meet.
 * - A flow made from a flow (a rack's output from its source, "<source>.COMPRESSED" under "<source>") is circled
 *   together with it, the source the larger dot.
 * - A click on a spot gives its details and SELECT; a double-click selects. The list at the side is the whole STREAM
 *   MANAGER (type to find): a row shows its spot, the find dims the spots that do not match.
 * - Several at once: tick boxes in the list, Control+click on a spot, or ADD in the details. Then the window asks: insert
 *   them as NEW CHANNELS (the free channels of the console), or in a CASCADE (from the place that was clicked, down).
 * - RECENTLY TOUCHED and RECENTLY DISCOVERED: no circles; the flows in rows, newest to oldest, under how long ago.
 * - Wheel zooms about the pointer, a drag moves the canvas.
 *
 * Why a window: the red list was too small to show everything. Used by: dot-select.ts (a long list of flows).
 */
import type { DotChoice } from './dot-select';
import { buildStreamManager, streamFamilies, type Ticks } from './stream-manager';
import { tapBase } from '../../../core/tap-base';
import { idOf } from './flow-list';
import { drawMachines, readMachines, type Machine } from './network-streams';

const NS = 'http://www.w3.org/2000/svg';
/** The radius of a flow's dot and of a derived flow's dot, in canvas units. */
const DOT = 7, DOT_OUT = 5;

/** Where the routes take each flow. Why: the Venn places each flow by the routes it is on. */
interface Routes { stopped?: Set<string>; console: Map<string, number[]>; racks: Map<string, string[]>; tapes: Map<number, string>; faders?: FadersState; rackList: { id: string; source?: string; key?: string; out_flow?: string }[]; made: Map<string, { from: string; by: string; fromLabel: string }> }

/** Reads the console channels and the racks from the TAP. Why: the routes are the TAP's, not the view's. */
async function routes(): Promise<Routes> {
  const r: Routes = { console: new Map(), racks: new Map(), tapes: new Map(), made: new Map(), rackList: [] };
  const base = tapBase();
  const get = async (p: string) => { try { return await (await fetch(`${base}${p}`, { cache: 'no-store' })).json(); } catch { return null; } };
  const [f, k, sb, mx, pl, ptz, gateways] = await Promise.all([get('/api/faders'), get('/api/racks'), get('/api/statebase'), get('/api/mxl'), get('/api/plugins'), get('/api/ptz/cameras'), get('/api/gateways')]);
  // stopped: a flow of the TAP's own domain whose writer is gone, or that was never written (unborn)
  // the video flows of every domain, and the cameras among them (their kinds: V, C)
  VIDEO.clear(); CAMERAS.clear(); TALLY.clear(); DOMAIN.clear(); MXL_LABEL.clear();
  // the cameras the PTZ (Pan-Tilt-Zoom) engine knows name their flow (Tap apps/x-ptz GET /api/ptz/cameras), with their tally (XTM (Ward-Beck XTM console) #210)
  const ptzCams = ((ptz?.cameras ?? []) as { flow_id?: string | null; pgm?: boolean; pvw?: boolean }[]).filter((c) => c.flow_id);
  for (const c of ptzCams) { CAMERAS.add(c.flow_id!); if (c.pgm || c.pvw) TALLY.set(c.flow_id!, c.pgm ? 'pgm' : 'pvw'); }
  // what the video modules write (GET /api/plugins, each device's kind and writes): the TSG (Test Signal Generator), the test player, the CG,
  // the replay, the vision mixer, the multiviewer are video sources (XTM #209, #217); a camera module's are cameras
  for (const p of (Array.isArray(pl) ? pl : []) as { devices?: { kind?: string; writes?: string[] }[] }[])
    for (const d of p.devices ?? []) for (const w of d.writes ?? []) {
      const id = w.replace(/^mxl:/, '');
      if (/^camera/.test(d.kind ?? '')) CAMERAS.add(id);
      else if (/^(video-(generator|player)|clip-player|vision-mixer|multiviewer|replay|graphics)/.test(d.kind ?? '')) VIDEO.add(id);
    }
  // a gateway's input (ST 2110, SRT (Secure Reliable Transport), SDI (Serial Digital Interface)) whose source is named as a camera is one (Tap apps/x-gateways, XTM #210)
  type GatewayLink = { flow_id?: string; direction?: string; label?: string; source_label?: string };
  for (const link of [gateways?.st2110, gateways?.srt, gateways?.sdi].flatMap((links) => (Array.isArray(links) ? links : []) as GatewayLink[]))
    if (link.flow_id && !/^(egress|output)$/i.test(link.direction ?? '') && CAMERA_NAME.test(`${link.label ?? ''} ${link.source_label ?? ''}`)) CAMERAS.add(link.flow_id);
  type MxlFlow = { flow_id?: string; media_type?: string; format?: string; label?: string; source_id?: string; writer?: unknown };
  const domains = Object.entries((mx?.domains ?? {}) as Record<string, { label?: string; flows?: MxlFlow[] }>);
  // a flow that shares its NMOS (Networked Media Open Specifications) source with a camera's flow is that camera too (where the domain gives the source)
  const camSources = new Set(domains.flatMap(([, dm]) => (dm.flows ?? []).filter((x) => x.flow_id && x.source_id && CAMERAS.has(x.flow_id)).map((x) => x.source_id!)));
  for (const [key, dm] of domains) for (const x of dm.flows ?? []) {
    if (!x.flow_id) continue;
    if (x.label) MXL_LABEL.set(x.flow_id, x.label);
    // one flow in two domains takes the domain where it has a writer, else the first that lists it
    if (x.writer || !DOMAIN.has(x.flow_id)) DOMAIN.set(x.flow_id, dm.label || key);
    // video, not the ANC (Ancillary data) data (video/smpte291, format data: the captions and chat of domain-wbs-anc, XTM #212)
    const video = /^video\//.test(x.media_type ?? '') && !/smpte291/.test(x.media_type ?? '') && !/format:data$/.test(x.format ?? '');
    if (!video || CAMERAS.has(x.flow_id)) continue;
    ((x.source_id && camSources.has(x.source_id)) || CAMERA_NAME.test(x.label ?? '') ? CAMERAS : VIDEO).add(x.flow_id);
  }
  for (const id of CAMERAS) VIDEO.delete(id);
  r.stopped = new Set(((mx?.domains?.[mx?.domain_id]?.flows ?? []) as { flow_id?: string; writer?: unknown; unborn?: boolean }[]).filter((x) => x.flow_id && (!x.writer || x.unborn)).map((x) => x.flow_id!));
  // the masking tapes of the console channels (the M470F's, kept in the TAP's statebase)
  for (const [ch, name] of Object.entries((sb?.values?.['xtm.faders.tapes'] ?? {}) as Record<string, string>)) if (String(name).trim()) r.tapes.set(+ch, String(name).trim().toUpperCase());
  r.faders = f ?? undefined;
  r.rackList = Object.values((k?.racks ?? {}) as Record<string, { id: string; source?: string; key?: string; out_flow?: string }>);
  for (const c of (f?.channels ?? []) as { ch: number; flow?: string }[]) {
    if (c.flow) r.console.set(c.flow, [...(r.console.get(c.flow) ?? []), c.ch]);
  }
  for (const x of Object.values((k?.racks ?? {}) as Record<string, { id: string; source?: string; source_label?: string; key?: string; out_flow?: string }>)) {
    for (const s of [x.source, x.key]) if (s) r.racks.set(s, [...(r.racks.get(s) ?? []), x.id]);
    if (x.out_flow && x.source) r.made.set(x.out_flow, { from: x.source, by: x.id, fromLabel: x.source_label ?? x.source });
  }
  return r;
}

/** What /api/faders says, as far as feedback needs it. */
interface FadersState {
  channels?: { ch: number; m1?: boolean; m2?: boolean; subs?: boolean[]; aux?: { level_db: number; on?: boolean }[] }[];
  groups?: { group: number; m1?: boolean; m2?: boolean; aux?: { level_db: number; on?: boolean }[] }[];
}
/** Where the picked flow goes: a console channel, a SUB GROUP, or somewhere else. */
export interface PoolDest { ch?: number; group?: number; cascade?: Cascade }
/** The places from the clicked one down, for a picker that is not a console channel or a SUB GROUP (receiver 1, receiver 2 …). */
export interface Cascade { names: string[]; set(vs: string[]): Promise<void> }
/** The number of console channels and SUB GROUPS. */
const CHANNELS = 128, GROUPS = 8;

/**
 * Gives the flows that `dest` feeds, so picking one of them there would feed back (user, 2026-12-14: "the console
 * should be able to see any output - only condition no feedback possibilities ... display them, but display them as
 * barred, based on how things are routed"): its own sends (INSERT, FILTER, COMPRESSOR), the SUB GROUPs it is
 * assigned to, MASTER when M1 / M2, the AUX buses it sends to, each of those groups' own, then everything a rack makes
 * from any of them, again and again.
 */
function feedbackSet(r: Routes, dest: PoolDest): Map<string, string> {
  const out = new Map<string, string>(); // flow → why
  const f = r.faders;
  if (!f || (dest.ch == null && dest.group == null)) return out;
  const add = (id: string, why: string) => { if (!out.has(id)) out.set(id, why); };
  const sends = (aux: { level_db: number; on?: boolean }[] | undefined, who: string) => (aux ?? []).forEach((a, i) => {
    if (a.on !== false && a.level_db > -59) { add('wbs-faders-aux', `${who} sends to AUX ${i + 1}`); add(`wbs-faders-a${i + 1}`, `${who} sends to AUX ${i + 1}`); }
  });
  const group = (n: number, who: string) => {
    const g = f.groups?.find((x) => x.group === n);
    for (const id of [`wbs-faders-s${n}`, `wbs-faders-gfilt-${n}`, `wbs-faders-gcomp-${n}`, `wbs-faders-gins-${n}`]) add(id, `${who} feeds SUB ${n}`);
    add('wbs-faders-sub', `${who} feeds SUB ${n}`);
    if (g?.m1 || g?.m2) add('wbs-faders-master', `${who} feeds SUB ${n}, SUB ${n} feeds MASTER`);
    sends(g?.aux, `SUB ${n}`);
  };
  if (dest.ch != null) {
    const c = f.channels?.find((x) => x.ch === dest.ch);
    const who = `CH ${dest.ch}`;
    for (const id of [`wbs-faders-ins-${dest.ch}`, `wbs-faders-filt-${dest.ch}`, `wbs-faders-comp-${dest.ch}`]) add(id, `${who}'s own send`);
    if (c?.m1 || c?.m2) add('wbs-faders-master', `${who} feeds MASTER`);
    (c?.subs ?? []).forEach((on, i) => { if (on) group(i + 1, who); });
    sends(c?.aux, who);
  } else if (dest.group != null) group(dest.group, `SUB ${dest.group}`);
  // what the racks make from them
  for (let grew = true; grew;) {
    grew = false;
    for (const x of r.rackList) if (x.out_flow && x.source && out.has(x.source) && !out.has(x.out_flow)) { out.set(x.out_flow, `${out.get(x.source)}, made by ${x.id}`); grew = true; }
  }
  return out;
}

type Region = 'console' | 'both' | 'racks' | 'pool';
const REGION_NAME: Record<Region, string> = { console: 'ON THE CONSOLE', both: 'ON THE CONSOLE AND INTO A BUCKET', racks: 'INTO A BUCKET', pool: 'THE POOL: NOT ROUTED' };

/**
 * The bucket that makes each flow and the view it lives in (the first match wins); a bucket module's own output
 * (wbs-rack-m468s-4) is found by its model (M468S). Why: BY BUCKET groups a flow under the bucket that makes it, not
 * NOT PROCESSED (user, 2026-12-17: "some of there are groupable by bucket"), and a stopped flow's details open its module.
 */
const HOMES: [RegExp, string, string][] = [
  [/^wbs-coms-/, 'coms', 'INTERCOM'], [/^wbs-paging-/, 'paging', 'PAGING'], [/^wbs-matrix-/, 'matrix', 'MATRIX'],
  [/^wbs-faders-/, 'faders', 'CONSOLE'], [/^wbs-premix-/, 'premix', 'PRE-MIX'], [/^wbs-a\d/, 'a566', 'A566'],
  [/^wbs-router-/, 'routing', 'ROUTER'], [/^wbs-flow-(bit-spitter|8ch|shepard)/, 'generators', 'SPITTERS'],
  [/^wbs-flow-ref/, 'reftones', 'TONES'], [/^wbs-ltc-clock/, 'clocks', 'LEITCH CLOCKS AND TECHNOLOGIES'], [/^wbs-ltc-timer/, 'timer', 'TIMER'],
  [/^wbs-ltc/, 'ltc', 'LTC'], [/^wbs-(carts|loops)-/, 'carts', 'CARTS'], [/^wbs-crowd-/, 'crowd', 'AUDIENCE'], [/^wbs-laff/, 'laff', 'LAFF BOX'], [/^wbs-cld/, 'cld', 'CLD'],
  [/^wbs-sprockets/, 'sprockets', 'SPROCKETS'], [/^wbs-cinema/, 'cinema', 'CINEMA'], [/^wbs-(rx\d|network-)/, 'receivers', 'RECEIVERS'],
  [/^wbs-ndi/, 'ndi', 'NDI'], [/^wbs-pod-/, 'p160', 'AUTOFADER'],
];
/** The rack ids that are not model numbers, and the number on the face of each. */
const FACE_NUMBERS: Record<string, string> = { RBX30: 'M465S', REMT: 'M465P', 'DLY-1K': 'M423K', 'RMA-404': 'M400F', SONIC: 'M459S' };
/** Gives the bucket name and the view (or the name to look the view up by) of flow `id`, or null. */
function homeOf(id: string): { bucket: string; view: string } | null {
  // the first copy of a model has no number (wbs-rack-m465m), the others do (wbs-rack-m465m-2)
  const rack = /^wbs-rack-(m[0-9a-z]+|rbx30|remt|dly-1k|rma-404|sonic)(-|$)/i.exec(id);
  if (rack) {
    const model = rack[1]!.toUpperCase(), face = FACE_NUMBERS[model] ?? model;
    return { bucket: face, view: face };
  }
  const place = /^wbs-([a-z]+)-(mix|zone)(-|$)/.exec(id);
  const h = HOMES.find(([re]) => re.test(id));
  if (h) return { bucket: h[2], view: h[1] };
  return place ? { bucket: place[1]!.toUpperCase(), view: place[1]! } : null;
}
/** The points of an octagon of radius `r` (to its corners) about (x, y). */
const octagon = (x: number, y: number, r: number) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`; }).join(' ');

/**
 * Draws the spot of one flow under `parent`: a circle, or an octagon for a stopped flow, which stays in its group and
 * is patched like any other (user, 2026-12-21: "users can still make patches in the pool manager and instead of a
 * stopped group each circle goes octagonal so it indicates stopped but still shows groups").
 */
function spotShape(parent: Element, x: number, y: number, radius: number, stopped: boolean, attributes: Record<string, string | number>): SVGElement {
  if (!stopped) return el('circle', { cx: x, cy: y, r: radius, ...attributes }, parent);
  // a little past the circle's radius, so that the flat sides hold about the same area
  return el('polygon', { points: octagon(x, y, radius * 1.08), ...attributes, class: `${attributes.class} pool-stopped` }, parent);
}

/** One flow on the canvas. */
interface Spot { c: DotChoice; fam: string; parent?: string; by?: string; kids: string[]; x: number; y: number; r: number }
/** A source and every flow made from it: circled together. */
interface Lineage { root: string; members: string[]; region: Region; fam: string; x: number; y: number; r: number }
/** The flows of one group in one region. */
interface Bubble { fam: string; region: Region; lines: Lineage[]; x: number; y: number; r: number; shape?: 'box' | 'diamond' }

/**
 * The console's buses, each a shape inside ON THE CONSOLE holding the flows whose channels feed it: MASTER M1 and M2 big
 * boxes, SUB 1-8 diamonds (user, 2026-12-17: "every master bus should be a box inside so sub 1-8 and master m1-2",
 * "boxes big master", "the subs should be a diamond").
 */
const MASTERS = ['MASTER M1', 'MASTER M2'];
const SUBS = Array.from({ length: 8 }, (_, i) => `SUB ${i + 1}`);
const BUSES = [...MASTERS, ...SUBS];

/** The groups of one kind, in one circle or one box of the pool; `w` and `h` are half its width and height. */
interface Kind { name: string; bs: Bubble[]; x: number; y: number; w: number; h: number; box: boolean; tee?: { barW: number; barH: number; stemW: number }; glyph?: [number, number][] }

/**
 * Stands the groups of TIMING in a big T (user, 2026-12-17: "this should be all the timing inside the big T"): the
 * biggest across the bar, the rest down the stem. Places them about (0, 0); gives the T's half width and height and its parts.
 */
function tee(bs: Bubble[], pad: number, gap: number): { w: number; h: number; tee: { barW: number; barH: number; stemW: number } } {
  const sorted = [...bs].sort((a, b) => b.r - a.r);
  // a third of them (at least one) down the stem, the rest across the bar
  const nBar = sorted.length <= 1 ? sorted.length : sorted.length - Math.ceil(sorted.length / 3);
  const bar = sorted.slice(0, nBar), stem = sorted.slice(nBar);
  const barH = 2 * Math.max(0, ...bar.map((b) => b.r)) + 2 * pad;
  const used = bar.reduce((w, b) => w + 2 * b.r, 0) + gap * Math.max(0, bar.length - 1);
  const stemW = 2 * Math.max(0, ...stem.map((b) => b.r)) + 2 * pad;
  // the bar well over twice the stem, so it reads as a T
  const barW = Math.max(used + 2 * pad, stemW * 2.6);
  const stemH = stem.length ? stem.reduce((h, b) => h + 2 * b.r, 0) + gap * stem.length + pad : barH * 0.9;
  const W = Math.max(barW, stemW), H = barH + stemH;
  let x = -used / 2;
  for (const b of bar) { b.x = x + b.r; b.y = -H / 2 + barH / 2; x += 2 * b.r + gap; }
  let y = -H / 2 + barH + gap;
  for (const b of stem) { b.x = 0; b.y = y + b.r; y += 2 * b.r + gap; }
  return { w: W / 2, h: H / 2, tee: { barW, barH, stemW } };
}
/** The outline of a T of half height `h` about (x, y). */
const teePath = (x: number, y: number, h: number, t: { barW: number; barH: number; stemW: number }) => {
  const top = y - h, bw = t.barW / 2, sw = t.stemW / 2;
  return `M${x - bw},${top} H${x + bw} V${top + t.barH} H${x + sw} V${y + h} H${x - sw} V${top + t.barH} H${x - bw} Z`;
};

/**
 * The kinds that stand inside a big letter (user, 2026-12-19: "all the Microphone in the announcers live in a huge M
 * for Microphones", "All the effects live inside a huge E", "V for video sources", "C for Camera", "I for INTERCOM panels and intercom super panels and the matrix"), like the T of
 * TIMING and the P of the masters. Each letter is a polygon in a 1 × 1 box, (0, 0) top left.
 */
const GLYPHS: Record<string, [number, number][]> = {
  MICROPHONES: [[0, 1], [0, 0], [0.22, 0], [0.5, 0.42], [0.78, 0], [1, 0], [1, 1], [0.76, 1], [0.76, 0.42], [0.5, 0.8], [0.24, 0.42], [0.24, 1]],
  EFFECTS: [[0, 0], [1, 0], [1, 0.25], [0.32, 0.25], [0.32, 0.39], [0.86, 0.39], [0.86, 0.61], [0.32, 0.61], [0.32, 0.75], [1, 0.75], [1, 1], [0, 1]],
  'VIDEO SOURCES': [[0, 0], [0.32, 0], [0.5, 0.58], [0.68, 0], [1, 0], [0.66, 1], [0.34, 1]],
  INTERCOM: [[0, 0], [1, 0], [1, 0.22], [0.66, 0.22], [0.66, 0.78], [1, 0.78], [1, 1], [0, 1], [0, 0.78], [0.34, 0.78], [0.34, 0.22], [0, 0.22]], // the panels, the super panels, the matrix ("I for INTERCOM")
  'CLOSED CAPTIONS': [[0.25, 0], [1, 0], [1, 0.27], [0.36, 0.27], [0.3, 0.33], [0.3, 0.67], [0.36, 0.73], [1, 0.73], [1, 1], [0.25, 1], [0, 0.75], [0, 0.25]],
  CAMERAS: [[0.25, 0], [1, 0], [1, 0.27], [0.36, 0.27], [0.3, 0.33], [0.3, 0.67], [0.36, 0.73], [1, 0.73], [1, 1], [0.25, 1], [0, 0.75], [0, 0.25]],
  // the players, the automixer, the venues, the other MXL (Media eXchange Layer) programs (XTM #216, #214, #222, #223)
  PLAYBACK: [[0, 0], [0.34, 0], [0.34, 0.72], [1, 0.72], [1, 1], [0, 1]],
  // the A's counter is cut in from the top (a slit of no width)
  'AUTOMIXER': [[0, 1], [0.32, 0], [0.5, 0], [0.5, 0.2], [0.39, 0.54], [0.61, 0.54], [0.5, 0.2], [0.5, 0], [0.68, 0], [1, 1], [0.72, 1], [0.645, 0.76], [0.355, 0.76], [0.28, 1]],
  PLACES: [[0.2, 0], [1, 0], [1, 0.24], [0.34, 0.24], [0.34, 0.38], [0.82, 0.38], [1, 0.5], [1, 0.88], [0.8, 1], [0, 1], [0, 0.76], [0.66, 0.76], [0.66, 0.62], [0.18, 0.62], [0, 0.5], [0, 0.12]],
  'PLUGINS + MXL (Media eXchange Layer)': [[0, 0], [0.32, 0], [0.5, 0.3], [0.68, 0], [1, 0], [0.67, 0.5], [1, 1], [0.68, 1], [0.5, 0.7], [0.32, 1], [0, 1], [0.33, 0.5]],
  // XTM #215, #217, #220, #221 (proposed there): F the inserts, G the generators, N the received streams, R the router
  'FILTERS + COMPRESSORS': [[0, 0], [1, 0], [1, 0.25], [0.34, 0.25], [0.34, 0.42], [0.85, 0.42], [0.85, 0.64], [0.34, 0.64], [0.34, 1], [0, 1]],
  'GENERATORS': [[0.25, 0], [1, 0], [1, 0.25], [0.36, 0.25], [0.3, 0.31], [0.3, 0.69], [0.36, 0.75], [0.72, 0.75], [0.72, 0.62], [0.55, 0.62], [0.55, 0.42], [1, 0.42], [1, 1], [0.25, 1], [0, 0.75], [0, 0.25]],
  'NETWORK + INPUTS': [[0, 1], [0, 0], [0.3, 0], [0.72, 0.6], [0.72, 0], [1, 0], [1, 1], [0.7, 1], [0.28, 0.4], [0.28, 1]],
  // the R's counter is cut in from the stem (a slit of no width), so one polygon draws it and holds no bubble in it
  ROUTER: [[0, 0], [0.72, 0], [1, 0.14], [1, 0.42], [0.8, 0.55], [1, 1], [0.7, 1], [0.5, 0.62], [0.3, 0.62], [0.3, 0.42], [0.64, 0.42], [0.7, 0.36], [0.7, 0.24], [0.64, 0.2], [0.3, 0.2], [0.3, 0.42], [0.3, 0.62], [0.3, 1], [0, 1]],
};
/** Gives the letter's polygon at half width `w` and half height `h` about (0, 0). */
const glyphAt = (g: [number, number][], w: number, h: number): [number, number][] => g.map(([u, v]) => [(u - 0.5) * 2 * w, (v - 0.5) * 2 * h]);
/** Tells if a circle (x, y, r) stands inside polygon `p`, clear of its edges by r. */
function inPoly(p: [number, number][], x: number, y: number, r: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i]!, [xj, yj] = p[j]!;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    const dx = xj - xi, dy = yj - yi, t = Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - (xi + t * dx), y - (yi + t * dy)) < r) return false;
  }
  return inside;
}
/** Packs circles `bs` inside the letter `g`, growing it until they fit. Gives its half width and height. */
function glyph(bs: Bubble[], g: [number, number][], pad: number): { w: number; h: number } {
  const area = bs.reduce((s, b) => s + (2 * b.r + pad) ** 2, 0);
  let h = Math.max(60, Math.sqrt(area * 1.4) * 0.75, ...bs.map((b) => b.r * 3.2));
  for (let i = 0; i < 40; i++, h *= 1.12) {
    const w = h * 0.9, p = glyphAt(g, w, h);
    if (pack(bs, 0, 0, (x, y, r) => inPoly(p, x, y, r + pad), 10, 4 * h)) return { w, h };
  }
  return { w: h * 0.9, h };
}

/** Stands circles in rows in a box about 1.6 times as wide as high, round (0, 0). Gives half its width and height. */
function shelve(bs: Bubble[], pad: number): { w: number; h: number } {
  const all = [...bs].sort((a, b) => b.r - a.r);
  const wide = Math.max(2 * all[0]!.r, Math.sqrt(all.reduce((s, b) => s + (2 * b.r + pad) * (2 * b.r + pad), 0) * 1.6));
  const rows: Bubble[][] = [];
  let used = Infinity;
  for (const b of all) {
    if (used + 2 * b.r > wide) { rows.push([]); used = 0; }
    rows[rows.length - 1]!.push(b);
    used += 2 * b.r + pad;
  }
  const width = (r: Bubble[]) => r.reduce((s, b) => s + 2 * b.r, 0) + pad * (r.length - 1);
  const w = Math.max(...rows.map(width)) / 2 + pad, h = rows.reduce((s, r) => s + 2 * r[0]!.r + pad, pad) / 2;
  let y = pad - h;
  for (const r of rows) {
    let x = -width(r) / 2;
    for (const b of r) { b.x = x + b.r; b.y = y + r[0]!.r; x += 2 * b.r + pad; }
    y += 2 * r[0]!.r + pad;
  }
  return { w, h };
}

/** Places circles `items` (largest first) on a spiral from (centre x, centre y) where `inside` allows and none overlap. Returns false when one did not fit. */
function pack<T extends { x: number; y: number; r: number }>(items: T[], cx: number, cy: number, inside: (x: number, y: number, r: number) => boolean, pad = 4, reach = 4000): boolean {
  const placed: T[] = [];
  for (const it of [...items].sort((a, b) => b.r - a.r)) {
    let ok = false;
    for (let t = 0; t < 6000; t++) {
      const a = t * 0.35, d = 1.6 * a * Math.max(2, it.r / 4) / Math.PI;
      if (d > reach) break;
      const x = cx + d * Math.cos(a), y = cy + d * Math.sin(a);
      if (!inside(x, y, it.r)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + it.r + pad)) continue;
      it.x = x; it.y = y; ok = true;
      break;
    }
    if (!ok) return false;
    placed.push(it);
  }
  return true;
}

/** Gives the circle around circles `cs` (from their centre of mass, then grown to hold them all). */
function enclose(cs: { x: number; y: number; r: number }[], pad: number): { x: number; y: number; r: number } {
  const x = cs.reduce((s, c) => s + c.x, 0) / cs.length, y = cs.reduce((s, c) => s + c.y, 0) / cs.length;
  return { x, y, r: Math.max(...cs.map((c) => Math.hypot(c.x - x, c.y - y) + c.r)) + pad };
}

/**
 * The kinds of flow, by what makes them (the start of the id): similar groups stand together in one bigger circle.
 *
 * Why: user, 2026-12-14: "these larger groups can be groups... some are intercoms... some are filters... the venns
 * dont need to be perfect, similarities". The first match wins.
 */
const KINDS: [string, RegExp][] = [
  ['CAMERAS', /^wbs-(cam|ptz)-/],
  ['VIDEO SOURCES', /^wbs-(video|vid|tsg|vgen|cg|mv|replay)-/],
  ['MICROPHONES', /^wbs-(coms-mic\d|mic\b|mic-|microcom-rx-|flow-browser-mic)/], // the announcers' microphones (M7886): out of the INTERCOM, into their own M; a MICROCOM III panel's microphone and the WEB BROWSER MICROPHONE (M470W) too (XTM #207, #219)
  ['CLOSED CAPTIONS', /^wbs-(captions|c303|anc)/], // closed captioning in its own C (user, 2026-12-23)
  // reverbs, long delays, the CLD (Crazy Long Delay (the M423C rack of the XTM, CLD.WBSps.ca)) and every module of the
  // TAP's reverb and delay families, with the ids that are not model numbers (XTM #208)
  ['EFFECTS', /^wbs-(cld|reverb|longdelay|rack-(m465[a-z]?|m423|rbx30|remt|dly-1k|rma-404|sonic|m426|m427|m428))(-|$)/],
  ['INTERCOM', /^wbs-(coms|matrix|paging|microcom)-/],
  ['FILTERS + COMPRESSORS', /^wbs-(rack-|faders-(g?filt|g?comp|g?ins)-)/],
  ['AUTOMIXER', /^wbs-a\d+-/], // the A566's buses, in their own A (XTM #214)
  ['AUTOFADER', /^wbs-pod-/], // the P160 AUTOFADER's pods (POD-22)
  ['CONSOLE', /^wbs-(faders|premix)/],
  ['TIMING', /^wbs-ltc/],
  ['PLAYBACK', /^wbs-(carts|loops|crowd|laff|sprockets|cinema)/],
  ['GENERATORS', /^wbs-flow-(ref-tone|bit-spitter|\d+ch|shepard)/], // the Shepard diagonals too (they stood in OTHERS); the G is GENERATORS (user, 2026-12-20: "GENERATORS", was TONES + TESTS)
  ['SOUND CARDS', /^(wbs-(tap-card|in-|out-)|wbs_out_)/], // wbs_out_: the virtual cards of the console's outputs (XTM #218)
  ['COMPUTER', /^wbs-(flow-browser|flow-master|bt|captions-audio)/], // the browser, the system's own sound, Bluetooth, OBS (Open Broadcaster Software), the C303 captioner's audio sent on (wbs-captions-audio, XTM #219)
  ['NETWORK + INPUTS', /^wbs-(rx|network|ndi)/],
  ['ROUTER', /^wbs-router/],
  ['PLACES', /^wbs-[a-z]+-(mix|zone)(-|$)/],
  ['PLUGINS + MXL (Media eXchange Layer)', /^[0-9a-f]{8}-[0-9a-f]{4}-/], // REAPER's tracks (MXL (Media eXchange Layer) Bridge) and other MXL programs: their ids are UUIDs
];
/**
 * The kinds that are a box of equipment: drawn as a box, the others as circles.
 * Why: user, 2026-12-16: "the intercom is a box", "the console is a BOX", "the computer is a box", "the sound cards are
 * boxes as well".
 */
const BOXES = ['CONSOLE', 'COMPUTER', 'SOUND CARDS']; // the INTERCOM stands in its I now (user, 2026-12-19)

/** Writes the flow ids of `r` as the values of this picker. Why: the spots are found by value. */
function asValues(r: Routes, values: Iterable<string>): Routes {
  const val = new Map([...values].map((v) => [idOf(v), v]));
  const to = (id: string) => val.get(id) ?? id;
  const keys = <T>(m: Map<string, T>) => new Map([...m].map(([k, x]) => [to(k), x]));
  return { ...r, console: keys(r.console), racks: keys(r.racks), made: new Map([...r.made].map(([k, x]) => [to(k), { ...x, from: to(x.from) }])) };
}

/** A flow's name without the writer's age and id (the router's pickers add them) and without its channel count. */
const bare = (label: string) => label.replace(/ · \d+[smhd]( · .*)?$/, '').replace(/\s*\([^()]*\)\s*$/, '').trim();

/** The part of the intercom each flow belongs to, by its id (XTM #211). The first match wins. */
const INTERCOM_PARTS: [RegExp, string][] = [
  [/^wbs-microcom-/, 'MICROCOM III'], [/^wbs-matrix-/, 'MATRIX'], [/^wbs-paging-/, 'PAGING ZONES'],
  [/^wbs-coms-pnl/, 'PANELS'], [/^wbs-coms-stn/, 'STATIONS'], [/^wbs-coms-line/, 'INTERCOM LINES'],
  [/^wbs-coms-zone/, 'INTERCOM ZONES'], [/^wbs-coms-ifb/, 'IFB (Interruptible Fold Back)'], [/^wbs-coms-tb/, 'TALKBACK'],
  [/^wbs-coms-aux/, 'INTERCOM AUX'], [/^wbs-coms-party/, 'PARTY LINE'],
];
/** Gives the group of an insert by what it processes: the channel, the SUB GROUP, else the source's name (XTM #215). */
const sourceName = (label: string): string => {
  const name = bare(label).split('.')[0]!.toUpperCase();
  const channel = /\bCH (\d+)\b/.exec(name), group = /\bSUB[- ]GROUP (\d+)\b/.exec(name);
  return channel ? `CH ${channel[1]}` : group ? `SUB GROUP ${group[1]}` : name;
};

/** A name that says "this is a camera". */
const CAMERA_NAME = /\b(CAM|CAMERA|PTZ)\b/i;
/** The flows the MXL domains call video, and those of them that are cameras (filled by routes()). */
const VIDEO = new Set<string>(), CAMERAS = new Set<string>();
/** A camera's tally from the PTZ engine (programme red, preview green) by its flow. */
const TALLY = new Map<string, 'pgm' | 'pvw'>();
/** The label of the MXL domain each flow is in, and the flow's own MXL label (filled by routes()). */
const DOMAIN = new Map<string, string>(), MXL_LABEL = new Map<string, string>();
/** Tells if a flow id is a UUID (Universally Unique Identifier) (REAPER's tracks over the MXL bridge, the other MXL programs). */
const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(id);
/** Gives the kind of a flow (else its list's own group, else OTHERS). */
const kindOf = (c: DotChoice): string => /^OBS /.test(c.label) ? 'COMPUTER' : /\bANNOUNCER \d+ MIC/i.test(c.label) ? 'MICROPHONES' : CAMERAS.has(idOf(c.value)) ? 'CAMERAS' : VIDEO.has(idOf(c.value)) ? 'VIDEO SOURCES' : KINDS.find(([, re]) => re.test(idOf(c.value)))?.[0] ?? (c.group ? c.group.toUpperCase() : 'OTHERS');

/** Where the times are kept, shared by every window through the STATEBASE: {flow id: unix seconds}. */
const SEEN_KEY = 'xtm.pool.seen', TOUCHED_KEY = 'xtm.pool.touched';
/** The most flows a time log keeps (the newest stay). */
const TIMES_MAX = 1500;
type Times = Record<string, number>;
/** Reads a time log. */
const readTimes = (k: string): Times => { try { return (JSON.parse(localStorage.getItem(k) ?? '{}') as Times) ?? {}; } catch { return {}; } };
/** Writes a time log. */
const writeTimes = (k: string, t: Times): void => {
  const rows = Object.entries(t);
  if (rows.length > TIMES_MAX) t = Object.fromEntries(rows.sort((a, b) => b[1] - a[1]).slice(0, TIMES_MAX));
  try { localStorage.setItem(k, JSON.stringify(t)); } catch { /* a private window */ }
};
/**
 * Notes when each flow of this pick was discovered, and gives the log.
 *
 * - A flow of the TAP itself starts again at each restart of the TAP: the first time it was seen counts.
 * - A flow of another program (REAPER, the domains outside the TAP's own) counts from when its writer started.
 * - At the very first look, the TAP's own flows get 0 (there before the log began): a restart is not a discovery.
 */
async function discover(ids: string[]): Promise<Times> {
  const seen = readTimes(SEEN_KEY), first = !Object.keys(seen).length, now = Math.round(Date.now() / 1000);
  let d: { domain_id?: string; domains?: Record<string, { flows?: { flow_id?: string; started_at?: number }[] }> } = {};
  try { d = await (await fetch(`${tapBase()}/api/mxl`, { cache: 'no-store' })).json(); } catch { return seen; }
  const other = new Map<string, number>();
  for (const [k, dom] of Object.entries(d.domains ?? {})) {
    if (k === d.domain_id) continue;
    for (const f of dom.flows ?? []) if (f.flow_id && f.started_at) other.set(f.flow_id, Math.min(now, Math.round(f.started_at)));
  }
  let changed = false;
  for (const id of ids) {
    const t = other.get(id) ?? seen[id] ?? (first ? 0 : now);
    if (seen[id] !== t) { seen[id] = t; changed = true; }
  }
  if (changed) writeTimes(SEEN_KEY, seen);
  return seen;
}
/** The headings of a time view: the age (seconds) each one reaches to. */
const AGES: [string, number][] = [['LAST 5 MINUTES', 300], ['LAST HOUR', 3600], ['LAST 24 HOURS', 86400], ['LAST 7 DAYS', 604800], ['OLDER', Infinity]];
/** Gives a time as a reader says it: "4 minutes ago", the time of day, then the date. */
const sayTime = (t: number): string => {
  const age = Date.now() / 1000 - t, d = new Date(t * 1000);
  if (age < 60) return 'JUST NOW';
  if (age < 3600) return `${Math.floor(age / 60)} MIN AGO`;
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return age < 43200 ? hm : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' }).toUpperCase()} ${hm}`;
};

/** The colour of group number `i`. */
const hue = (i: number) => `hsl(${(i * 137.5) % 360} 70% var(--pool-l, 58%))`;

/** Makes an SVG (Scalable Vector Graphics) element. A colour of a group goes into its style: an SVG attribute cannot read the theme's --pool-l. */
function el<K extends keyof SVGElementTagNameMap>(tag: K, a: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(a)) {
    if (String(v).startsWith('hsl(')) e.style.setProperty(k, String(v));
    else e.setAttribute(k, String(v));
  }
  parent?.appendChild(e);
  return e;
}

/** Fills `win` with the POOL MANAGER. `choose` takes the flow picked with SELECT; `done` closes the window. */
export function buildPoolManager(win: HTMLElement, choices: DotChoice[], current: string, take: (v: string) => void, done: () => void, dest: PoolDest = {}): void {
  // a flow picked here is touched now (RECENTLY TOUCHED)
  const choose = (v: string) => { if (v) writeTimes(TOUCHED_KEY, { ...readTimes(TOUCHED_KEY), [idOf(v)]: Math.round(Date.now() / 1000) }); take(v); };
  win.className = 'pool-win';
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', 'Pool manager');
  win.innerHTML = `<header class="pool-head"><b>POOL MANAGER</b><span class="pool-views" role="group" aria-label="group by"><button type="button" data-view="name" class="on">BY NAME</button><button type="button" class="pool-browser" title="Let go of the attached browser tab and pick one again">BROWSER</button><button type="button" data-view="rack">BY BUCKET</button><button type="button" data-view="tape">BY MASKING TAPE</button><button type="button" data-view="touched">RECENTLY TOUCHED</button><button type="button" data-view="seen">RECENTLY DISCOVERED</button></span><span class="pool-dead" role="status"></span><span class="pool-count"></span><span class="pool-hint">circle: spread · spot: details · double-click: take it · ctrl+click: several</span><button type="button" class="pool-x" aria-label="close">✕</button></header>
    <div class="pool-body"><div class="dm-menu sm-menu pool-sm"></div><div class="pool-canvas"></div><aside class="pool-side"><div class="pool-ask" hidden></div><div class="pool-detail"></div></aside></div>`;
  win.querySelector('.pool-x')!.addEventListener('click', done);
  const canvas = win.querySelector<HTMLElement>('.pool-canvas')!;
  const detail = win.querySelector<HTMLElement>('.pool-detail')!;
  const count = win.querySelector<HTMLElement>('.pool-count')!;

  // the groups: the STREAM MANAGER's families (a family of one is "OTHER")
  const famOf = new Map<string, string>();
  const parentOf = new Map<string, string>();
  for (const f of streamFamilies(choices)) {
    for (const row of f.rows) {
      if (!row.c.value) continue;
      famOf.set(row.c.value, f.head || 'OTHER');
      for (const o of row.outs) { famOf.set(o.c.value, f.head || 'OTHER'); parentOf.set(o.c.value, row.c.value); }
    }
  }
  // a list with its own groups (reference, RECEIVERS, AES67 / SAP (Session Announcement Protocol) …): a flow with no name family takes its group
  for (const c of choices) if (c.value && c.group && (famOf.get(c.value) ?? 'OTHER') === 'OTHER') famOf.set(c.value, c.group.toUpperCase());
  const streamGroup = new Map<string, string>(); // the flows whose group is not their family, for the list
  const nameFamily = new Map(famOf);
  const byValue = new Map(choices.filter((c) => c.value).map((c) => [c.value, c]));
  let r: Routes = { console: new Map(), racks: new Map(), tapes: new Map(), made: new Map(), rackList: [] };
  let markList = (): void => {};
  /** Gives the group a flow takes in place of its name family: by intercom part, venue, MXL domain or processed source. */
  const groupByKind = (c: DotChoice): string | undefined => {
    const id = idOf(c.value), kind = kindOf(c);
    if (kind === 'INTERCOM') return INTERCOM_PARTS.find(([pattern]) => pattern.test(id))?.[1];
    // PLACES: one group for each venue (XTM #222)
    if (kind === 'PLACES') return /^wbs-([a-z]+)-/.exec(id)?.[1]!.toUpperCase();
    // PLUGINS + MXL: each domain its own group, by the domain's label, not the flows' UUIDs (XTM #223)
    if (kind === 'PLUGINS + MXL (Media eXchange Layer)') return DOMAIN.get(id)?.toUpperCase();
    if (kind !== 'FILTERS + COMPRESSORS') return undefined;
    let value = c.value, label = c.label;
    for (let step = 0, made = r.made.get(value); made && step < 20; step++, made = r.made.get(value)) { value = made.from; label = byValue.get(value)?.label ?? made.fromLabel; }
    return sourceName(label);
  };
  /** Sets each flow's group, at first and again when the TAP has said its routes and its video flows. */
  const assignGroups = () => {
    famOf.clear(); streamGroup.clear();
    for (const [value, family] of nameFamily) famOf.set(value, family);
    for (const c of byValue.values()) {
      const kind = kindOf(c);
      // a flow of no family stands with its kind (the TAP CARD is a sound card, not "OTHER")
      const group = groupByKind(c) ?? (nameFamily.get(c.value) === 'OTHER' && kind !== 'OTHERS' ? kind : undefined);
      if (group) { famOf.set(c.value, group); streamGroup.set(c.value, group); }
    }
  };
  assignGroups();
  let selected = byValue.has(current) ? current : '';
  let barred = new Map<string, string>();
  const blocked = (v: string) => barred.has(v) || !!byValue.get(v)?.disabled;
  let svg: SVGSVGElement | null = null;
  /**
   * Stands the virtual sound cards of the console's outputs (Ward-Beck Systems MASTER, SUB, auxiliary, MONITOR) in SOUND CARDS, in a pick that
   * has the sound cards. They are no flows: nothing can take one, so each is shown and barred from SELECT (XTM #218).
   */
  const addOutputCards = async () => {
    if (!choices.some((c) => /^wbs-(tap-card|in-|out-)/.test(idOf(c.value)))) return;
    let answer: { outputs?: { source: string; label: string }[] };
    try { answer = await (await fetch(`${tapBase()}/api/soundcards`, { cache: 'no-store' })).json(); } catch { return; }
    for (const output of answer.outputs ?? []) {
      if (byValue.has(output.source)) continue;
      byValue.set(output.source, { value: output.source, label: output.label, disabled: true, title: 'a sound card that the console feeds: choose it in OBS (Open Broadcaster Software) or another recorder' });
      nameFamily.set(output.source, 'WBS OUTPUT CARDS');
    }
    assignGroups();
    draw(); show(selected);
  };
  let spots = new Map<string, Spot>();
  let view = { x: 0, y: 0, w: 1000, h: 800 };

  const regionOf = (v: string): Region => {
    const c = r.console.has(v), k = r.racks.has(v);
    return c && k ? 'both' : c ? 'console' : k ? 'racks' : 'pool';
  };

  let by: 'name' | 'rack' | 'tape' | 'touched' | 'seen' = 'name';
  const timed = () => by === 'touched' || by === 'seen';
  let seen = readTimes(SEEN_KEY);
  const groupOf = (l: Lineage): string => {
    if (by === 'name' || timed()) return spots.get(l.root)!.fam;
    if (by === 'rack') {
      const gen = (v: string) => { let d = 0; for (let x = v; spots.get(x)?.parent && d < 20; x = spots.get(x)!.parent!) d++; return d; };
      const chain = [...l.members].sort((a, b) => gen(a) - gen(b));
      const racks = [...new Set(chain.map((v) => r.made.get(v)?.by.split('.')[0]).filter(Boolean))];
      return racks.length ? racks.join(' › ') : homeOf(idOf(l.root))?.bucket ?? 'NOT PROCESSED';
    }
    for (const v of l.members) for (const ch of r.console.get(v) ?? []) { const t = r.tapes.get(ch); if (t) return t; }
    const ch = l.members.flatMap((v) => r.console.get(v) ?? [])[0];
    return ch ? `CH ${ch}` : 'NO TAPE';
  };
  /** The group that a click spread out ('' none). */
  let opened = '';
  const bubbleKey = (b: { region: Region; fam: string }) => `${b.region}|${b.fam}`;
  /**
   * Places the flows of one group in rows, by name, each with room for its whole name.
   * Why: user, 2026-12-14: "clicking a circle should spread the group out" (the names lay over each other).
   */
  const spread = (ls: Lineage[]) => {
    const wide = (l: Lineage) => Math.max(2 * l.r, ...l.members.map((v) => shortName(spots.get(v)!).length * 3.2)) + 10;
    const w = Math.max(...ls.map(wide)), h = Math.max(...ls.map((l) => 2 * l.r)) + 16;
    const sorted = [...ls].sort((a, b) => spots.get(a.root)!.c.label.localeCompare(spots.get(b.root)!.c.label, undefined, { numeric: true }));
    const cols = Math.max(1, Math.round(Math.sqrt((sorted.length * h) / w)));
    const rows = Math.ceil(sorted.length / cols);
    sorted.forEach((l, i) => {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? sorted.length - row * cols : cols;
      l.x = ((i % cols) - (inRow - 1) / 2) * w;
      l.y = (row - (rows - 1) / 2) * h;
    });
  };
  const layout = () => {
    // spots and their lineage (a rack's output from its source wins over the name)
    spots = new Map();
    const nameIdx = new Map<string, string>();
    for (const c of byValue.values()) nameIdx.set(`${bare(c.label).toUpperCase()}|${chOf(c.label)}`, c.value);
    const byName = (label: string): string | undefined => {
      let n = bare(label);
      for (let i = n.lastIndexOf('.'); i > 0; i = n.lastIndexOf('.')) {
        n = n.slice(0, i);
        const v = nameIdx.get(`${n.toUpperCase()}|${chOf(label)}`) ?? [...nameIdx.entries()].find(([k]) => k.startsWith(`${n.toUpperCase()}|`))?.[1];
        if (v) return v;
      }
      return undefined;
    };
    for (const c of byValue.values()) spots.set(c.value, { c, fam: famOf.get(c.value) ?? 'OTHER', kids: [], x: 0, y: 0, r: DOT });
    for (const s of spots.values()) {
      const m = r.made.get(s.c.value);
      // signal.gen1.gen2.gen3 (user, 2026-12-14): the parent is the longest name before a dot that is a flow here
      const p = m && spots.has(m.from) ? m.from : byName(s.c.label) ?? parentOf.get(s.c.value);
      if (p && p !== s.c.value && spots.has(p)) { s.parent = p; s.by = m?.by; s.r = DOT_OUT; }
    }
    const rootOf = (v: string): string => { const seen = new Set<string>(); let x = v; while (spots.get(x)?.parent && !seen.has(x)) { seen.add(x); x = spots.get(x)!.parent!; } return x; };
    for (const s of spots.values()) if (s.parent) spots.get(s.parent)!.kids.push(s.c.value);
    const lines = new Map<string, Lineage>();
    for (const v of spots.keys()) {
      const root = rootOf(v);
      const l = lines.get(root) ?? { root, members: [], region: 'pool' as Region, fam: spots.get(root)!.fam, x: 0, y: 0, r: 0 };
      l.members.push(v);
      lines.set(root, l);
    }
    // a lineage stands where its members are routed: on the console if one is, into a rack if one is
    for (const l of lines.values()) {
      const rs = new Set(l.members.map(regionOf));
      l.region = rs.has('both') || (rs.has('console') && rs.has('racks')) ? 'both' : rs.has('console') ? 'console' : rs.has('racks') ? 'racks' : 'pool';
      // the generations down the page (signal.gen1.gen2 …): the signal on top, each generation a row below, a
      // generation's flows side by side under their parent
      const depth = (v: string) => { let d = 0, x = v; while (spots.get(x)?.parent && d < 20) { x = spots.get(x)!.parent!; d++; } return d; };
      const rows = new Map<number, string[]>();
      for (const v of l.members) rows.set(depth(v), [...(rows.get(depth(v)) ?? []), v]);
      const STEP_Y = 22, STEP_X = 26;
      const deepest = Math.max(...rows.keys());
      for (const [d, vs] of rows) {
        vs.sort((a, b) => (spots.get(a)!.parent ?? '').localeCompare(spots.get(b)!.parent ?? '') || a.localeCompare(b));
        vs.forEach((v, i) => { const sp = spots.get(v)!; sp.x = (i - (vs.length - 1) / 2) * STEP_X; sp.y = (d - deepest / 2) * STEP_Y; });
      }
      l.r = l.members.length > 1 ? Math.max(...l.members.map((v) => Math.hypot(spots.get(v)!.x, spots.get(v)!.y) + spots.get(v)!.r)) + 9 : DOT + 3;
    }
    // the group of each lineage, by the view (user, 2026-12-14: "there should be a few views in the vens... by name,
    // by rack, by masking tape"): NAME its family; RACK the racks its generations went through (M467 › M462B › M466);
    // MASKING TAPE the tape of a console channel that plays one of it
    // the bus a console channel of the lineage feeds: its first SUB, else M1, else M2
    const busOf = (l: Lineage): string | undefined => {
      for (const v of l.members) for (const ch of r.console.get(v) ?? []) {
        const c = r.faders?.channels?.find((x) => x.ch === ch);
        const sub = c?.subs?.findIndex(Boolean) ?? -1;
        if (sub >= 0 && sub < 8) return SUBS[sub];
        if (c?.m1) return MASTERS[0];
        if (c?.m2) return MASTERS[1];
      }
      return undefined;
    };
    for (const l of lines.values()) {
      l.fam = groupOf(l);
      if (l.region === 'console') { const bus = busOf(l); if (bus) { l.fam = bus; continue; } }
      // nothing to say by rack / by tape: its kind, not one circle of everything
      if (l.fam === 'NOT PROCESSED' || l.fam === 'NO TAPE') l.fam = kindOf(spots.get(l.root)!.c);
    }
    // the bubbles: a group in a region (BY NAME, one for each kind: a name family such as WARD-BECK holds flows of
    // several kinds, and each must stand in its own kind's letter or box)
    const bubbles = new Map<string, Bubble>();
    for (const l of lines.values()) {
      const k = `${l.region}|${l.fam}${by === 'name' && !BUSES.includes(l.fam) ? `|${kindOf(spots.get(l.root)!.c)}` : ''}`;
      const b = bubbles.get(k) ?? { fam: l.fam, region: l.region, lines: [], x: 0, y: 0, r: 0 };
      b.lines.push(l);
      bubbles.set(k, b);
    }
    // every bus, also one nothing feeds
    for (const f of BUSES) if (!bubbles.has(`console|${f}`)) bubbles.set(`console|${f}`, { fam: f, region: 'console', lines: [], x: 0, y: 0, r: 0 });
    for (const b of bubbles.values()) {
      const bus = b.region === 'console' && BUSES.includes(b.fam);
      if (bus) b.shape = MASTERS.includes(b.fam) ? 'box' : 'diamond';
      if (!b.lines.length) { b.r = 0; continue; }
      if (bubbleKey(b) === opened) spread(b.lines);
      else pack(b.lines, 0, 0, () => true, 3);
      const e = enclose(b.lines, 10);
      for (const l of b.lines) { l.x -= e.x; l.y -= e.y; }
      b.r = Math.max(e.r, 26);
    }
    // the buses in one block, a P (user, 2026-12-17: "a master should be inside a shape of a P called the P"): the two
    // masters side by side (big boxes) in the bowl of the P, the eight subs (diamonds) in two rows of four under the
    // bowl beside the stem. A box's half side is its r, a diamond's half diagonal r·√2 (the flows stay in the circle r).
    const masters = MASTERS.map((f) => bubbles.get(`console|${f}`)!), subs = SUBS.map((f) => bubbles.get(`console|${f}`)!);
    const hm = Math.max(60, ...masters.map((b) => b.r)), hs = Math.max(24, ...subs.map((b) => b.r)), hd = hs * Math.SQRT2, GAP = 22, LBL = 16, STEM = 34, PAD = 18;
    for (const b of masters) b.r = hm;
    for (const b of subs) b.r = hs;
    const bowlH = 2 * hm + 2 * PAD + LBL, bx = STEM + PAD + 4 * hm + GAP; // where the bowl's round end begins
    masters.forEach((b, i) => { b.x = STEM + PAD + hm + i * (2 * hm + GAP); b.y = PAD + LBL + hm; });
    subs.forEach((b, i) => { b.x = STEM + GAP + hd + (i % 4) * (2 * hd + GAP); b.y = bowlH + GAP + LBL + hd + Math.floor(i / 4) * (2 * hd + GAP + LBL); });
    const blockH = bowlH + 2 * (GAP + LBL + 2 * hd), blockW = Math.max(bx + bowlH / 2, STEM + GAP + 8 * hd + 4 * GAP);
    for (const b of [...masters, ...subs]) { b.x -= blockW / 2; b.y -= blockH / 2; }
    const busBlock = { x: 0, y: 0, r: Math.hypot(blockW / 2, blockH / 2) + 16 };
    /** The P's outline about the block's centre: the stem the full height, the bowl round the masters. */
    const pPath = (ox: number, oy: number) => {
      const x0 = ox - blockW / 2, y0 = oy - blockH / 2, k = bowlH / 2;
      return `M${x0},${y0} H${x0 + bx} A${k},${k} 0 0 1 ${x0 + bx},${y0 + bowlH} H${x0 + STEM} V${y0 + blockH} H${x0} Z`;
    };
    // the Venn: two circles big enough for their bubbles
    const isBus = (b: Bubble) => !!b.shape;
    const routed = [...bubbles.values()].filter((b) => b.region !== 'pool' && !isBus(b));
    const area = [...routed, busBlock].reduce((s, b) => s + Math.PI * (b.r + 6) ** 2, 0);
    let R = Math.max(200, Math.sqrt((area * 1.9) / Math.PI) / 1.3);
    const cy = R + 70;
    let venn: number[] | null = null;
    for (let tries = 0; tries < 12; tries++) {
      const d = R * 0.62, cx1 = R + 40, cx2 = cx1 + 2 * d;
      // the console is a box: a square as high as the buckets' circle
      const in1 = (x: number, y: number, q: number) => Math.max(Math.abs(x - cx1), Math.abs(y - cy)) <= R - q - 6;
      const in2 = (x: number, y: number, q: number) => Math.hypot(x - cx2, y - cy) <= R - q - 6;
      const out1 = (x: number, y: number, q: number) => Math.hypot(Math.max(0, Math.abs(x - cx1) - R), Math.max(0, Math.abs(y - cy) - R)) >= q + 6;
      const out2 = (x: number, y: number, q: number) => Math.hypot(x - cx2, y - cy) >= R + q + 6;
      const zone: Record<Exclude<Region, 'pool'>, [number, (x: number, y: number, q: number) => boolean]> = {
        console: [cx1 - d * 0.6, (x, y, q) => in1(x, y, q) && out2(x, y, q)],
        both: [(cx1 + cx2) / 2, (x, y, q) => in1(x, y, q) && in2(x, y, q)],
        racks: [cx2 + d * 0.6, (x, y, q) => in2(x, y, q) && out1(x, y, q)],
      };
      const ok = (Object.keys(zone) as (keyof typeof zone)[]).every((z) => pack<{ x: number; y: number; r: number }>([...routed.filter((b) => b.region === z), ...(z === 'console' ? [busBlock] : [])], zone[z][0], cy, zone[z][1], 6, R * 2));
      if (ok) { venn = [cx1, cx2, cy, R]; break; }
      R *= 1.18;
    }
    const [cx1, cx2, , RR] = venn ?? [R + 40, R + 40 + 1.24 * R, cy, R];
    for (const b of bubbles.values()) if (isBus(b)) { b.x += busBlock.x; b.y += busBlock.y; }
    const pShape = { d: pPath(busBlock.x, busBlock.y), x: busBlock.x - blockW / 2, y: busBlock.y - blockH / 2 };
    // the pool: shelves under the Venn, as wide as it
    const W = Math.max(cx2 + RR + 40, 900);
    let x = 40, y = cy + RR + 120, shelf = 0;
    const pool = [...bubbles.values()].filter((b) => b.region === 'pool');
    // by name: the groups of a kind packed in one circle; by rack / by tape a bubble is a kind already
    const byKind = new Map<string, Bubble[]>();
    for (const b of pool) {
      const k = by === 'name' ? kindOf(spots.get(b.lines[0].root)!.c) : b.fam;
      byKind.set(k, [...(byKind.get(k) ?? []), b]);
    }
    const kinds: Kind[] = [...byKind].map(([name, bs]) => {
      const box = by === 'name' && BOXES.includes(name);
      if (by === 'name' && GLYPHS[name]) return { name, bs, x: 0, y: 0, ...glyph(bs, GLYPHS[name]!, 12), box: false, glyph: GLYPHS[name] };
      if (by === 'name' && name === 'TIMING') return { name, bs, x: 0, y: 0, ...tee(bs, 22, 16), box: false };
      if (box) return { name, bs, x: 0, y: 0, ...shelve(bs, 20), box };
      pack(bs, 0, 0, () => true, 16);
      const e = enclose(bs, bs.length > 1 ? 18 : 0);
      for (const b of bs) { b.x -= e.x; b.y -= e.y; }
      return { name, bs, x: 0, y: 0, w: e.r, h: e.r, box };
    }).sort((a, b) => +b.box - +a.box || b.h - a.h);
    for (const k of kinds) {
      if (x > 40 && x + 2 * k.w > W - 20) { x = 40; y += shelf + 44; shelf = 0; }
      k.x = x + k.w; k.y = y + k.h; x += 2 * k.w + 24; shelf = Math.max(shelf, 2 * k.h);
      for (const b of k.bs) { b.x += k.x; b.y += k.y; }
    }
    const H = pool.length ? y + shelf + 40 : cy + RR + 60;
    return { pShape, bubbles: [...bubbles.values()], kinds: kinds.filter((k) => k.tee || k.glyph || (by === 'name' && (k.box || k.bs.length > 1))), venn: [cx1, cx2, cy, RR], W, H, top: Math.min(0, cy - RR - 60), poolTop: cy + RR + 60 };
  };

  /**
   * Gives a spot's name without what its circles already say (user, 2026-12-14: "the name of the group is in every name
   * inside... filter that out"): the group's words off the front, the channel count off the end; a flow made from
   * another shows only what was done to it (".GATED.EQUALIZED" → "GATED › EQUALIZED").
   */
  const chOf = (l: string) => l.match(/\(([^()]*)\)\s*$/)?.[1] ?? '';
  /** A flow's name: a bare UUID (an MXL flow a picker knows only by id) takes the flow's MXL label (XTM #223). */
  const nameOf = (c: DotChoice): string => {
    const id = idOf(c.value), n = bare(c.label);
    return isUuid(id) && (n === id || n === c.value || isUuid(n)) ? MXL_LABEL.get(id) ?? c.label : c.label;
  };
  const shortName = (s: Spot): string => {
    let n = bare(nameOf(s.c));
    const par = s.parent ? spots.get(s.parent) : undefined;
    if (par) {
      const pb = bare(nameOf(par.c));
      if (n.toUpperCase().startsWith(pb.toUpperCase()) && n.length > pb.length) return n.slice(pb.length).replace(/^\./, '').replace(/\./g, ' › ').toUpperCase();
    }
    if (s.fam !== 'OTHER' && n.toUpperCase().startsWith(s.fam.toUpperCase())) n = n.slice(s.fam.length).trim();
    return (n || bare(nameOf(s.c))).replace(/\./g, ' › ').toUpperCase();
  };
  let fams: string[] = [];
  const colour = (f: string) => hue(Math.max(0, fams.indexOf(f)));

  /**
   * Draws the flows in rows, newest to oldest, by when they were touched or discovered, one colour a kind.
   * Why: user, 2026-12-14: "by recently touched... by recently discovered, newest to oldest".
   */
  const drawTime = () => {
    const COLS = 8, CW = 150, CH = 44, X0 = 40;
    const times = by === 'touched' ? readTimes(TOUCHED_KEY) : seen;
    const at = (c: DotChoice) => times[idOf(c.value)] ?? 0;
    const rows = [...byValue.values()].filter((c) => !c.value.startsWith('wbs_out_')).sort((a, b) => at(b) - at(a) || a.label.localeCompare(b.label, undefined, { numeric: true }));
    const now = Date.now() / 1000;
    const none = by === 'touched' ? 'NOT TOUCHED YET' : 'THERE SINCE THE FIRST LOOK';
    const parts = new Map<string, DotChoice[]>();
    for (const c of rows) {
      const k = at(c) ? AGES.find(([, s]) => now - at(c) <= s)![0] : none;
      parts.set(k, [...(parts.get(k) ?? []), c]);
    }
    fams = [...new Set(rows.map(kindOf))].sort();
    canvas.replaceChildren();
    svg = el('svg', { class: 'pool-svg pool-time', 'aria-label': `Pool: ${by === 'touched' ? 'recently touched' : 'recently discovered'}, newest to oldest` }, canvas) as SVGSVGElement;
    let y = 34;
    for (const [head, cs] of parts) {
      el('text', { x: X0, y, class: 'pool-region pool-left' }, svg).textContent = `${head} (${cs.length})`;
      el('line', { x1: X0, x2: X0 + COLS * CW, y1: y + 7, y2: y + 7, class: 'pool-rule' }, svg);
      y += 30;
      cs.forEach((c, i) => {
        const v = c.value, x = X0 + CW / 2 + (i % COLS) * CW, cy = y + Math.floor(i / COLS) * CH;
        const dot = spotShape(svg!, x, cy, DOT, !!r.stopped?.has(idOf(v)), { class: `pool-dot${v === current ? ' pool-current' : ''}${v === selected ? ' pool-sel' : ''}${barred.has(v) ? ' pool-barred' : ''}${picked.includes(v) ? ' pool-picked' : ''}`, fill: colour(kindOf(c)), 'data-v': v, tabindex: 0 });
        el('title', {}, dot).textContent = barred.has(v) ? `${c.label} — BARRED: ${barred.get(v)}` : c.label;
        if (barred.has(v)) el('line', { x1: x - DOT - 1.5, y1: cy + DOT + 1.5, x2: x + DOT + 1.5, y2: cy - DOT - 1.5, class: 'pool-bar' }, svg!);
        const name = bare(nameOf(c)).toUpperCase();
        el('text', { x, y: cy + 16, class: 'pool-dot-name' }, svg!).textContent = name.length > 29 ? `${name.slice(0, 28)}…` : name;
        if (at(c)) el('text', { x, y: cy + 25, class: 'pool-dot-name pool-when' }, svg!).textContent = sayTime(at(c));
      });
      y += Math.ceil(cs.length / COLS) * CH + 24;
    }
    // the newest rows fill the window; the older ones are a drag down
    const s = canvas.getBoundingClientRect(), w = COLS * CW + 2 * X0;
    setView({ x: 0, y: 0, w, h: s.width ? (w * s.height) / s.width : w * 0.66 });
    count.textContent = `${rows.length} streams · newest to oldest`;
    dim();
  };

  /** The machines on the network and their AES67 streams (network-streams.ts). */
  let machines: Machine[] = [];
  const draw = () => {
    const L = layout();
    if (timed()) { drawTime(); return; }
    fams = [...new Set(L.bubbles.map((b) => b.fam))].sort();
    const [cx1, cx2, cy, R] = L.venn;
    canvas.replaceChildren();
    svg = el('svg', { class: 'pool-svg', viewBox: `0 ${L.top} ${L.W} ${L.H - L.top}`, 'aria-label': 'Pool: groups and routes' }, canvas) as SVGSVGElement;
    // from the top of the routes: they grow to hold their groups, about the same centre
    view = { x: 0, y: L.top, w: L.W, h: L.H - L.top };
    // the routes
    el('rect', { x: cx1 - R, y: cy - R, width: 2 * R, height: 2 * R, rx: 10, class: 'pool-route pool-route-c' }, svg);
    el('circle', { cx: cx2, cy, r: R, class: 'pool-route pool-route-r' }, svg);
    el('text', { x: cx1 - R * 0.35, y: cy - R - 14, class: 'pool-region' }, svg).textContent = `${REGION_NAME.console} (${r.console.size})`;
    el('text', { x: cx2 + R * 0.35, y: cy - R - 14, class: 'pool-region' }, svg).textContent = `${REGION_NAME.racks} (${r.racks.size})`;
    el('text', { x: (cx1 + cx2) / 2, y: cy - R * 0.82, class: 'pool-region pool-lens' }, svg).textContent = 'BOTH';
    el('line', { x1: 20, x2: L.W - 20, y1: L.poolTop, y2: L.poolTop, class: 'pool-rule' }, svg);
    el('text', { x: 40, y: L.poolTop + 22, class: 'pool-region pool-left' }, svg).textContent = REGION_NAME.pool;
    // the kinds: similar groups in one circle
    for (const k of L.kinds) {
      const at = { class: 'pool-kind', 'data-kind': k.name };
      if (k.box) el('rect', { x: k.x - k.w, y: k.y - k.h, width: 2 * k.w, height: 2 * k.h, rx: 8, ...at }, svg);
      else if (k.tee) el('path', { d: teePath(k.x, k.y, k.h, k.tee), ...at, class: 'pool-kind pool-tee' }, svg);
      else if (k.glyph) el('polygon', { points: glyphAt(k.glyph, k.w, k.h).map(([x, y]) => `${(k.x + x).toFixed(1)},${(k.y + y).toFixed(1)}`).join(' '), ...at, class: 'pool-kind pool-glyph' }, svg);
      else el('circle', { cx: k.x, cy: k.y, r: k.w, ...at }, svg);
      el('text', { x: k.x, y: k.y - k.h - 8, class: 'pool-kind-name' }, svg).textContent = `${k.name} (${k.bs.reduce((n, b) => n + b.lines.reduce((m, l) => m + l.members.length, 0), 0)})`;
    }
    // the P: the masters in its bowl
    el('path', { d: L.pShape.d, class: 'pool-p' }, svg);
    // the P is for PROGRAM audio (user, 2026-12-20: "the P is for PROGRAM audio"): the letter, then its word
    const programName = el('text', { x: L.pShape.x + 4, y: L.pShape.y - 8, class: 'pool-p-name' }, svg);
    programName.textContent = 'P';
    el('tspan', { dx: 8, class: 'pool-p-word' }, programName).textContent = 'PROGRAM AUDIO';
    // the same group in two regions: joined
    const byFam = new Map<string, Bubble[]>();
    for (const b of L.bubbles) byFam.set(b.fam, [...(byFam.get(b.fam) ?? []), b]);
    for (const [f, bs] of byFam) for (let i = 1; i < bs.length; i++) el('line', { x1: bs[0].x, y1: bs[0].y, x2: bs[i].x, y2: bs[i].y, class: 'pool-join', stroke: colour(f) }, svg);
    // the groups, their lineages, their flows
    for (const b of L.bubbles) {
      const g = el('g', { transform: `translate(${b.x} ${b.y})`, class: 'pool-fam' }, svg);
      const look = { fill: colour(b.fam), class: `pool-bubble${b.shape ? ` pool-bus pool-${b.shape}` : ''}${bubbleKey(b) === opened ? ' pool-open' : ''}`, stroke: colour(b.fam), 'data-group': bubbleKey(b) };
      const top = b.shape === 'diamond' ? b.r * Math.SQRT2 : b.r;
      if (b.shape === 'box') el('rect', { x: -b.r, y: -b.r, width: 2 * b.r, height: 2 * b.r, rx: 6, ...look }, g);
      else if (b.shape === 'diamond') el('polygon', { points: `0,${-top} ${top},0 0,${top} ${-top},0`, ...look }, g);
      else el('circle', { r: b.r, ...look }, g);
      el('text', { y: -top - 4, class: 'pool-fam-name', fill: colour(b.fam) }, g).textContent = `${b.fam} (${b.lines.reduce((n, l) => n + l.members.length, 0)})`;
      for (const l of b.lines) {
        const lg = el('g', { transform: `translate(${l.x} ${l.y})` }, g);
        if (l.members.length > 1) el('circle', { r: l.r, class: 'pool-lineage' }, lg);
        for (const v of l.members) {
          const s = spots.get(v)!;
          if (s.parent && spots.get(s.parent)) { const p = spots.get(s.parent)!; el('line', { x1: p.x, y1: p.y, x2: s.x, y2: s.y, class: 'pool-made' }, lg); }
        }
        for (const v of l.members) {
          const s = spots.get(v)!;
          const dot = spotShape(lg, s.x, s.y, s.r, !!r.stopped?.has(idOf(v)), { class: `pool-dot${v === current ? ' pool-current' : ''}${v === selected ? ' pool-sel' : ''}${barred.has(v) ? ' pool-barred' : ''}${picked.includes(v) ? ' pool-picked' : ''}`, fill: colour(b.fam), 'data-v': v, tabindex: 0 });
          el('title', {}, dot).textContent = barred.has(v) ? `${s.c.label} — BARRED: ${barred.get(v)}` : s.c.label;
          // a camera on air (red) or in preview (green), from the PTZ engine (XTM #210)
          const tally = TALLY.get(idOf(v));
          if (tally) dot.classList.add(`pool-tally-${tally}`);
          // barred: a bar across it (it would feed back)
          if (barred.has(v)) el('line', { x1: s.x - s.r - 1.5, y1: s.y + s.r + 1.5, x2: s.x + s.r + 1.5, y2: s.y - s.r - 1.5, class: 'pool-bar' }, lg);
          const t = el('text', { x: s.x, y: s.y + s.r + 7, class: 'pool-dot-name' }, lg);
          const name = shortName(s);
          t.textContent = name.length > 22 && bubbleKey(b) !== opened ? `${name.slice(0, 21)}…` : name;
        }
      }
    }
    count.textContent = `${spots.size} streams · ${fams.length} groups · ${r.console.size} on the console · ${r.racks.size} into buckets`;
    // the AES67 streams, each machine in its ethernet socket, under the pool
    const bottom = drawMachines(svg, machines, L.H, L.W);
    svg.setAttribute('viewBox', `0 ${L.top} ${L.W} ${bottom - L.top}`);
    view = { x: 0, y: L.top, w: L.W, h: bottom - L.top };
    dim();
  };

  // several at once
  let full: Routes | null = null; // the routes by flow id, as the TAP says them
  const picked: string[] = [];
  /** Adds or removes flows, in the order they were ticked. */
  const setPicked = (vs: string[], on: boolean) => {
    for (const v of vs) {
      const i = picked.indexOf(v);
      if (on && i < 0 && byValue.has(v) && !byValue.get(v)!.disabled) picked.push(v);
      else if (!on && i >= 0) picked.splice(i, 1);
    }
    markPicked();
  };
  const ticks: Ticks = { has: (v) => picked.includes(v), set: setPicked };
  const markPicked = () => {
    svg?.querySelectorAll<SVGElement>('.pool-dot').forEach((d) => d.classList.toggle('pool-picked', picked.includes(d.dataset.v!)));
    markList();
    ask();
  };
  /** One flow and the place it goes to. `bar`: why it cannot go there. `was`: what it replaces. */
  interface Put { v: string; to: string; n: number; bar?: string; was?: string }
  /** Tells if a value is a flow the console can play. Why: the router also lists AES67 sessions, which are not flows yet. */
  const isFlow = (v: string) => /^wbs-|^[0-9a-f]{8}-[0-9a-f]{4}-/.test(idOf(v));
  const putOn = (vs: string[], what: 'ch' | 'group', ns: number[]): Put[] => vs.slice(0, ns.length).map((v, i) => {
    const n = ns[i]!, id = idOf(v);
    const was = what === 'ch' ? [...(full?.console ?? [])].find(([, c]) => c.includes(n))?.[0] : undefined;
    const bar = !isFlow(v) ? 'not a stream of the console' : full ? feedbackSet(full, { [what]: n }).get(id) : undefined;
    return { v, n, to: `${what === 'ch' ? 'CH' : 'SUB'} ${n}`, bar, was: was && was !== id ? [...byValue.values()].find((c) => idOf(c.value) === was)?.label ?? was : undefined };
  });
  /** The free channels for `k` flows: the first run of `k` beside each other, else the first free ones. */
  const freeFor = (k: number): number[] => {
    const used = new Set([...(full?.console.values() ?? [])].flat());
    const free = Array.from({ length: CHANNELS }, (_, i) => i + 1).filter((n) => !used.has(n));
    const at = free.findIndex((n, i) => free[i + k - 1] === n + k - 1);
    return at >= 0 ? free.slice(at, at + k) : free.slice(0, k);
  };
  const down = (from: number, max: number) => Array.from({ length: Math.max(0, max - from + 1) }, (_, i) => from + i);
  /** Says the places of `ps` in short: "channel 7-12". */
  const span = (ps: Put[]) => {
    if (!ps.length) return 'NO ROOM';
    const run = ps.every((p, i) => p.n === ps[0]!.n + i), kind = ps[0]!.to.replace(/ \d+$/, '');
    return ps.length === 1 ? ps[0]!.to : run ? `${kind} ${ps[0]!.n}-${ps[ps.length - 1]!.n}` : `${kind} ${ps.map((p) => p.n).join(', ')}`;
  };
  /**
   * Puts the flows on their channels (or SUB GROUPS), one after the other, then closes the window.
   * A channel comes in OFF (user, 2026-12-10: "i like when a new source is being routed it shuts the channel off").
   */
  const assign = async (ps: Put[], what: 'ch' | 'group') => {
    const now = Math.round(Date.now() / 1000), times = readTimes(TOUCHED_KEY);
    const failed: string[] = [];
    for (const p of ps.filter((x) => !x.bar)) {
      const body = what === 'ch' ? { ch: p.n, flow: idOf(p.v), on: false } : { group: p.n, flow: idOf(p.v) };
      try {
        const a = await fetch(`${tapBase()}/api/faders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (!a.ok) throw new Error(String(a.status));
        times[idOf(p.v)] = now;
      } catch { failed.push(p.to); }
    }
    writeTimes(TOUCHED_KEY, times);
    if (!failed.length) { done(); return; }
    askEl.insertAdjacentHTML('beforeend', `<p class="pool-why">THE TAP DID NOT TAKE: ${esc(failed.join(', '))}</p>`);
  };
  const askEl = win.querySelector<HTMLElement>('.pool-ask')!;
  /** Asks where the ticked flows go: user, 2026-12-14: "the system should ask if you would like to insert the selected as
   *  new channels", "or assign them in a cascade". */
  const ask = () => {
    askEl.hidden = !picked.length;
    if (!picked.length) { askEl.replaceChildren(); return; }
    const flows = picked.filter(isFlow), k = picked.length;
    const fresh = full ? putOn(flows, 'ch', freeFor(flows.length)) : [];
    const what = dest.group != null ? 'group' : 'ch';
    const own = dest.ch != null || dest.group != null;
    const fall: Put[] = own ? (full ? putOn(picked, what, dest.ch != null ? down(dest.ch, CHANNELS) : down(dest.group!, GROUPS)) : [])
      : picked.slice(0, dest.cascade?.names.length ?? 0).map((v, i) => ({ v, n: +(dest.cascade!.names[i]!.match(/\d+$/)?.[0] ?? i + 1), to: dest.cascade!.names[i]! }));
    const note = (ps: Put[], of: number) => {
      const bars = ps.filter((p) => p.bar).length, was = ps.filter((p) => p.was && !p.bar).length;
      return [was ? `REPLACES ${was}` : '', bars ? `${bars} BARRED` : '', ps.length < of ? `${of - ps.length} LEFT OUT` : ''].filter(Boolean).join(' · ');
    };
    const tip = (ps: Put[]) => ps.map((p) => `${p.to} ◀ ${byValue.get(p.v)!.label}${p.bar ? ` — BARRED: ${p.bar}` : p.was ? ` (replaces ${p.was})` : ''}`).join('\n');
    const key = (cls: string, head: string, ps: Put[], of: number) => `<button type="button" class="pool-put ${cls}" title="${esc(tip(ps))}"${ps.some((p) => !p.bar) ? '' : ' disabled'}><b>${head}</b><span>${esc(span(ps))}</span><i>${esc(note(ps, of))}</i></button>`;
    askEl.innerHTML = `<h3>INSERT ${k} STREAM${k > 1 ? 'S' : ''} AS NEW CHANNELS?</h3>
      <ol>${picked.map((v) => `<li><span>${esc(bare(byValue.get(v)!.label))}</span><button type="button" class="pool-x" data-drop="${esc(v)}" aria-label="take ${esc(byValue.get(v)!.label)} out">✕</button></li>`).join('')}</ol>
      <div class="pool-puts">${key('pool-new', 'NEW CHANNELS', fresh, k)}${own || dest.cascade ? key('pool-fall', 'CASCADE', fall, k) : ''}<button type="button" class="pool-put pool-clear"><b>CLEAR</b></button></div>
      <p class="pool-title">${what === 'ch' ? 'THE CHANNELS COME IN OFF' : 'NEW CHANNELS COME IN OFF'}</p>`;
    askEl.querySelector('.pool-new')!.addEventListener('click', () => void assign(fresh, 'ch'));
    askEl.querySelector('.pool-fall')?.addEventListener('click', () => { if (own) void assign(fall, what); else { done(); void dest.cascade!.set(fall.map((p) => p.v)); } });
    askEl.querySelector('.pool-clear')!.addEventListener('click', () => setPicked([...picked], false));
    askEl.querySelectorAll<HTMLElement>('[data-drop]').forEach((b) => b.addEventListener('click', () => setPicked([b.dataset.drop!], false)));
  };

  /** Closes the window and opens the view of the module that makes flow `v` (a stopped flow: to switch it on). */
  const goHome = (v: string) => {
    const h = homeOf(idOf(v));
    if (!h) return;
    void import('../../../app/lower-unit-switcher').then(({ viewOfName }) => {
      const view = viewOfName(h.view);
      if (!view) return;
      done();
      location.hash = `#${view}`;
    });
  };
  // details and SELECT
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const link = (v: string) => `<button type="button" class="pool-link" data-go="${esc(v)}">${esc(byValue.get(v)?.label ?? v)}</button>`;
  const show = (v: string) => {
    selected = v;
    svg?.querySelectorAll('.pool-sel').forEach((e) => e.classList.remove('pool-sel'));
    svg?.querySelector(`[data-v="${CSS.escape(v)}"]`)?.classList.add('pool-sel');
    const s = spots.get(v), c = byValue.get(v);
    if (!s || !c) { detail.innerHTML = '<p class="pool-none">click a spot</p>'; return; }
    const ch = c.label.match(/\(([^()]*)\)\s*$/)?.[1];
    const made = r.made.get(v);
    const rows: [string, string][] = [
      ...(barred.has(v) ? [['BARRED', `<span class="pool-why">FEEDBACK: ${esc(barred.get(v)!)}</span>`] as [string, string]] : []),
      ['PATH', pathHtml(v)],
      ['KIND', esc(kindOf(c))],
      ['GROUP', esc(s.fam)],
      ...(by === 'rack' || by === 'tape' ? [[by === 'rack' ? 'BUCKETS' : 'TAPE', esc(groupOfSpot(v))] as [string, string]] : []),
      ['ROUTE', esc(REGION_NAME[regionOf(v)])],
      ...(r.stopped?.has(idOf(v)) ? [['STOPPED', homeOf(idOf(v)) ? `<button type="button" class="pool-link pool-home">OPEN ${esc(homeOf(idOf(v))!.bucket)}</button>` : 'NO WRITER'] as [string, string]] : []),
      ...(ch ? [['CHANNELS', esc(ch)] as [string, string]] : []),
      ...(s.kids.length ? [['MADE INTO', s.kids.map(link).join('')] as [string, string]] : []),
      ...(r.console.has(v) ? [['CONSOLE', esc(r.console.get(v)!.map((n) => `CH ${n}`).join(' · '))] as [string, string]] : []),
      ...(r.racks.has(v) ? [['BUCKETS', esc(r.racks.get(v)!.join(' · '))] as [string, string]] : []),
      ...(seen[idOf(v)] ? [['DISCOVERED', esc(sayTime(seen[idOf(v)]!))] as [string, string]] : []),
      ...(readTimes(TOUCHED_KEY)[idOf(v)] ? [['TOUCHED', esc(sayTime(readTimes(TOUCHED_KEY)[idOf(v)]!))] as [string, string]] : []),
      ['ID', `<code>${esc(v)}</code>`],
    ];
    detail.innerHTML = `<h3>${esc(nameOf(c))}</h3>${c.title ? `<p class="pool-title">${esc(c.title)}</p>` : ''}<dl>${rows.map(([k, x]) => `<dt>${k}</dt><dd>${x}</dd>`).join('')}</dl>
      <button type="button" class="pool-select"${blocked(v) ? ' disabled' : ''}>${v === current ? 'SELECTED' : barred.has(v) ? 'BARRED: IT WOULD FEED BACK' : 'SELECT'}</button><button type="button" class="pool-add"${c.disabled ? ' disabled' : ''}>ADD / TAKE OUT</button>`;
    detail.querySelector('.pool-add')?.addEventListener('click', () => setPicked([v], !picked.includes(v)));
    detail.querySelector('.pool-select')?.addEventListener('click', () => choose(v));
    detail.querySelector('.pool-home')?.addEventListener('click', () => goHome(v));
    detail.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.addEventListener('click', () => { show(b.dataset.go!); centre(b.dataset.go!); }));
  };
  /**
   * Gives the path to flow `v`: where it came from, then each generation (signal.gen1.gen2 …), each with the rack module
   * that made it, the earlier steps clickable (user, 2026-12-14: "this should show the path and where it came from as
   * well"). A source that is not in this pick (a console send) is named from the rack.
   */
  const groupOfSpot = (v: string): string => {
    let root = v;
    for (let n = 0; spots.get(root)?.parent && n < 20; n++) root = spots.get(root)!.parent!;
    const members = [...spots.values()].filter((x) => { let y = x.c.value; for (let n = 0; spots.get(y)?.parent && n < 20; n++) y = spots.get(y)!.parent!; return y === root; }).map((x) => x.c.value);
    return groupOf({ root, members, region: 'pool', fam: '', x: 0, y: 0, r: 0 });
  };
  const pathHtml = (v: string): string => {
    const chain: string[] = [];
    for (let x: string | undefined = v, n = 0; x && n < 20; x = spots.get(x)?.parent, n++) chain.unshift(x);
    const steps: string[] = [];
    const first = r.made.get(chain[0]);
    if (first && !spots.has(first.from)) steps.push(`<span class="pool-step pool-origin">${esc(bare(first.fromLabel))}</span>`);
    chain.forEach((x, i) => {
      const by = r.made.get(x)?.by;
      const full = bare(byValue.get(x)?.label ?? x);
      const origin = first && !spots.has(first.from) ? bare(first.fromLabel) : '';
      const name = i > 0 ? shortName(spots.get(x)!)
        : origin && full.toUpperCase().startsWith(`${origin.toUpperCase()}.`) ? full.slice(origin.length + 1).replace(/\./g, ' › ') : full;
      const inner = `${esc(name)}${by ? ` <i>${esc(by)}</i>` : ''}`;
      steps.push(x === v ? `<span class="pool-step pool-here">${inner}</span>` : `<button type="button" class="pool-step pool-link" data-go="${esc(x)}">${inner}</button>`);
    });
    return `<div class="pool-path">${steps.join('<b>↓</b>')}</div>`;
  };
  const centre = (v: string) => {
    const d = svg?.querySelector<SVGGraphicsElement>(`[data-v="${CSS.escape(v)}"]`);
    if (!d || !svg) return;
    const b = d.getBoundingClientRect(), s = svg.getBoundingClientRect();
    const px = view.x + ((b.left + b.width / 2 - s.left) / s.width) * view.w, py = view.y + ((b.top + b.height / 2 - s.top) / s.height) * view.h;
    const w = Math.min(view.w, 700), h = (w * view.h) / view.w;
    setView({ x: px - w / 2, y: py - h / 2, w, h });
  };
  const setView = (v: typeof view) => { view = v; svg?.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); };

  // the whole list at the side: a row shows its spot
  const side = win.querySelector<HTMLElement>('.pool-sm')!;
  // Two columns at the left: the groups of the view (BY NAME, BY BUCKET, BY MASKING TAPE), then the streams of the one
  // that is picked; its circle on the map opens with it (user, 2026-12-16: "the list should be on the left").
  const streams = buildStreamManager(side, choices, current, (v) => { if (v) { show(v); centre(v); } else choose(v); }, ticks, {
    groupOf: (v) => (by === 'rack' || by === 'tape' ? groupOfSpot(v) : streamGroup.get(v)),
    picked: (h) => {
      const c = h ? [...(svg?.querySelectorAll<SVGElement>('[data-group]') ?? [])].find((x) => x.dataset.group!.endsWith(`|${h}`)) : undefined;
      if (c ? c.dataset.group !== opened : opened) openGroup(c?.dataset.group ?? opened, false);
    },
  });
  markList = streams.mark;
  const find = side.querySelector<HTMLInputElement>('.sm-find');
  const dim = () => {
    const words = (find?.value ?? '').toUpperCase().split(/\s+/).filter(Boolean);
    svg?.querySelectorAll<SVGElement>('.pool-dot').forEach((d) => {
      const lab = byValue.get(d.dataset.v!)?.label.toUpperCase() ?? '';
      d.classList.toggle('pool-dim', !!words.length && !words.every((w) => lab.includes(w)));
    });
  };
  find?.addEventListener('input', dim);

  // the canvas: click, double-click, zoom, drag
  // BROWSER (user, 2026-12-18: "a BROWSER key", "this clears the attached browser tab and asks again"): the shared tab
  // let go and the browser's picker opened at once, in this window (the click is the gesture it needs). A pop-out's
  // tab is its opener's: that one is let go too.
  win.querySelector('.pool-browser')?.addEventListener('click', () => {
    const a: any = (window as any).xtmAudio;
    if (!a) return;
    try { if (document.documentElement.classList.contains('xtm-popout')) (window.opener as any)?.xtmAudio?.stopTabShare(); } catch { /* another origin */ }
    a.stopTabShare();
    void a.connectSystemAudio('browser', true);
  });
  win.querySelectorAll<HTMLButtonElement>('.pool-views [data-view]').forEach((b) => b.addEventListener('click', () => {
    by = b.dataset.view as typeof by;
    opened = '';
    win.querySelectorAll('.pool-views [data-view]').forEach((x) => x.classList.toggle('on', x === b));
    draw();
    streams.redraw();
    show(selected);
  }));
  /** Shows the circle `c` as large as the window takes. */
  const zoomTo = (c: Element | null | undefined) => {
    if (!c || !svg) return;
    const b = c.getBoundingClientRect(), s = svg.getBoundingClientRect(), m = (svg.getScreenCTM() as DOMMatrix).inverse();
    const at = new DOMPoint(b.left + b.width / 2, b.top + b.height / 2).matrixTransform(m);
    const k = s.width / s.height;
    const w = Math.max(b.width, b.height * k) * m.a * 1.14, h = w / k;
    setView({ x: at.x - w / 2, y: at.y - h / 2, w, h });
  };
  /** Spreads the group `key` out and shows it; the open one closes. */
  const openGroup = (key: string, list = true) => {
    opened = opened === key ? '' : key;
    draw();
    show(selected);
    if (opened) zoomTo(svg?.querySelector('.pool-open'));
    if (list) streams.open(opened.slice(opened.indexOf('|') + 1));
  };
  let moved = false;
  canvas.addEventListener('click', (e) => {
    const v = (e.target as Element).closest<SVGElement>('.pool-dot')?.dataset.v;
    if (v) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) setPicked([v], !picked.includes(v));
      show(v);
      return;
    }
    if (moved) return; // the end of a drag
    const networkDot = (e.target as Element).closest<SVGElement>('.pool-net-dot');
    if (networkDot) { showNetworkStream(networkDot); return; }
    // The drag holds the pointer, so the click names the canvas: look at what is under it.
    const at = document.elementFromPoint(e.clientX, e.clientY);
    const group = at?.closest<SVGElement>('.pool-fam')?.querySelector<SVGElement>('[data-group]')?.dataset.group;
    if (group) openGroup(group);
    else if (at?.matches('.pool-kind')) zoomTo(at);
  });
  canvas.addEventListener('dblclick', (e) => { const v = (e.target as Element).closest<SVGElement>('.pool-dot')?.dataset.v; if (v && !blocked(v) && !picked.length) choose(v); });
  canvas.addEventListener('keydown', (e) => { const v = (e.target as Element).closest<SVGElement>('.pool-dot')?.dataset.v; if (v && e.key === 'Enter') show(v); });
  canvas.addEventListener('wheel', (e) => {
    if (!svg) return;
    e.preventDefault();
    const s = svg.getBoundingClientRect();
    const k = Math.exp(e.deltaY * 0.0015);
    const px = view.x + ((e.clientX - s.left) / s.width) * view.w, py = view.y + ((e.clientY - s.top) / s.height) * view.h;
    const w = Math.max(120, view.w * k), h = (w * view.h) / view.w;
    setView({ x: px - ((px - view.x) * w) / view.w, y: py - ((py - view.y) * h) / view.h, w, h });
  }, { passive: false });
  let drag: { x: number; y: number; v: typeof view } | null = null;
  canvas.addEventListener('pointerdown', (e) => { if ((e.target as Element).closest('.pool-dot, .pool-net-dot')) return; moved = false; drag = { x: e.clientX, y: e.clientY, v: view }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !svg) return;
    if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return; // a click, not yet a drag
    moved = true;
    const s = svg.getBoundingClientRect();
    setView({ ...drag.v, x: drag.v.x - ((e.clientX - drag.x) / s.width) * drag.v.w, y: drag.v.y - ((e.clientY - drag.y) / s.height) * drag.v.h });
  });
  canvas.addEventListener('pointerup', () => { drag = null; });

  /** Shows the details of a stream of the network. */
  const showNetworkStream = (dot: SVGElement) => {
    const machine = machines[Number(dot.dataset.machine)], stream = machine?.streams[Number(dot.dataset.stream)];
    if (!machine || !stream) return;
    detail.innerHTML = `<h3>${esc(stream.name)}</h3><p>AES67 · ${machine.own ? 'ME' : 'THEM'} · ${esc(machine.name)} ${esc(machine.address)}</p><p>${esc(stream.address)}</p><p>${esc(stream.format)}</p>`;
  };
  /** Reads the network again while the window is open, so a stream shows as it is turned on. */
  const watchNetwork = async () => {
    const found = await readMachines();
    if (!win.isConnected) return;
    if (JSON.stringify(found) !== JSON.stringify(machines)) {
      machines = found;
      if (!timed()) {
        const kept = view, first = !svg?.querySelector('.pool-jack');
        draw();
        if (!first) setView(kept);
      }
    }
    setTimeout(() => void watchNetwork(), 5000);
  };

  draw();
  show(selected);
  void watchNetwork();
  void addOutputCards();
  // the dead transmitters (BCP-008): a red light with their names (user, 2026-12-14: "the bcp-008 should trigger a
  // dead event... and then flag it with a red light"); a click puts it out
  const deadElement = win.querySelector<HTMLElement>('.pool-dead')!;
  const api = `${tapBase()}/api/bcp008`;
  void fetch(`${api}/dead`, { cache: 'no-store' }).then((x) => x.json()).then((d: { dead?: { id: string; label: string; at: number }[] }) => {
    const dead = d.dead ?? [];
    if (!dead.length) return;
    const names = dead.map((x) => `${x.label} · ${new Date(x.at * 1000).toLocaleTimeString()}`).join('\n');
    deadElement.innerHTML = `<button type="button" title="${esc(`${names}\nClick: RESET`)}"><i></i>${dead.length} DEAD: ${esc(dead[0]!.label)}${dead.length > 1 ? ' …' : ''}</button>`;
    deadElement.firstElementChild!.addEventListener('click', () => {
      void Promise.all(dead.map((x) => fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reset: `tx:${x.id}` }) })))
        .then(() => deadElement.replaceChildren()).catch(() => {});
    });
  }).catch(() => { /* a Tap without BCP-008 */ });
  void discover([...byValue.keys()].map(idOf)).then((t) => { seen = t; if (by === 'seen') draw(); show(selected); });
  void routes().then((x) => {
    full = x; r = asValues(x, byValue.keys()); barred = feedbackSet(x, dest);
    assignGroups();
    draw(); streams.redraw(); show(selected); markPicked();
  });
}
