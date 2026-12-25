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
import { crewChoices } from '../../../core/crew';
import type { DotChoice } from './dot-select';
import { buildStreamManager, streamFamilies, type Ticks } from './stream-manager';
import { tapBase } from '../../../core/tap-base';
import { idOf } from './flow-list';
import { blockDiagramSvg, DIAGRAM_WIDTH, SYSTEM_BLOCKS } from './flow-blocks';
import { drawMachines, readMachines, type Machine } from './network-streams';
import { performerFlows } from '../../../../Performers/web/store';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
/** The radius of a flow's dot and of a derived flow's dot, in canvas units. */
const DOT = 7, DOT_OUT = 5;

/** Where the routes take each flow. Why: the Venn places each flow by the routes it is on. */
interface Routes { stopped?: Set<string>; console: Map<string, number[]>; racks: Map<string, string[]>; tapes: Map<number, string>; faders?: FadersState; rackList: { id: string; source?: string; key?: string; out_flow?: string }[]; made: Map<string, { from: string; by: string; fromLabel: string }> }

/** Reads the console channels and the racks from the TAP. Why: the routes are the TAP's, not the view's. */
async function routes(): Promise<Routes> {
  const routeTable: Routes = { console: new Map(), racks: new Map(), tapes: new Map(), made: new Map(), rackList: [] };
  const base = tapBase();
  const get = async (path: string) => { try { return await (await fetch(`${base}${path}`, { cache: 'no-store' })).json(); } catch { return null; } };
  const [faders, racksReply, statebase, matrix, pl, ptz, gateways] = await Promise.all([get('/api/faders'), get('/api/racks'), get('/api/statebase'), get('/api/mxl'), get('/api/plugins'), get('/api/ptz/cameras'), get('/api/gateways')]);
  // stopped: a flow of the TAP's own domain whose writer is gone, or that was never written (unborn)
  // the video flows of every domain, and the cameras among them (their kinds: V, C)
  VIDEO.clear(); CAMERAS.clear(); TALLY.clear(); DOMAIN.clear(); MXL_LABEL.clear();
  // the cameras the PTZ (Pan-Tilt-Zoom) engine knows name their flow (Tap apps/x-ptz GET /api/ptz/cameras), with their tally (XTM (Ward-Beck XTM console) #210)
  const ptzCams = ((ptz?.cameras ?? []) as { flow_id?: string | null; 'pgm'?: boolean; 'pvw'?: boolean }[]).filter((camera) => camera.flow_id);
  for (const camera of ptzCams) { CAMERAS.add(camera.flow_id!); if (camera.pgm || camera.pvw) TALLY.set(camera.flow_id!, camera.pgm ? 'pgm' : 'pvw'); }
  // what the video modules write (GET /api/plugins, each device's kind and writes): the TSG (Test Signal Generator), the test player, the `CG`,
  // the replay, the vision mixer, the multiviewer are video sources (XTM #209, #217); a camera module's are cameras
  for (const patch of (Array.isArray(pl) ? pl : []) as { devices?: { kind?: string; writes?: string[] }[] }[])
    for (const device of patch.devices ?? []) for (const write of device.writes ?? []) {
      const id = write.replace(/^mxl:/, '');
      if (/^camera/.test(device.kind ?? '')) CAMERAS.add(id);
      else if (/^(video-(generator|player)|clip-player|vision-mixer|multiviewer|replay|graphics)/.test(device.kind ?? '')) VIDEO.add(id);
    }
  // a gateway's input (ST 2110, SRT (Secure Reliable Transport), SDI (Serial Digital Interface)) whose source is named as a camera is one (Tap apps/x-gateways, XTM #210)
  type GatewayLink = { flow_id?: string; direction?: string; label?: string; source_label?: string };
  for (const link of [gateways?.st2110, gateways?.srt, gateways?.sdi].flatMap((links) => (Array.isArray(links) ? links : []) as GatewayLink[]))
    if (link.flow_id && !/^(egress|output)$/i.test(link.direction ?? '') && CAMERA_NAME.test(`${link.label ?? ''} ${link.source_label ?? ''}`)) CAMERAS.add(link.flow_id);
  type MxlFlow = { flow_id?: string; media_type?: string; format?: string; label?: string; source_id?: string; writer?: unknown };
  const domains = Object.entries((matrix?.domains ?? {}) as Record<string, { label?: string; flows?: MxlFlow[] }>);
  // a flow that shares its NMOS (Networked Media Open Specifications) source with a camera's flow is that camera too (where the domain gives the source)
  const camSources = new Set(domains.flatMap(([, domain]) => (domain.flows ?? []).filter((flow) => flow.flow_id && flow.source_id && CAMERAS.has(flow.flow_id)).map((flow) => flow.source_id!)));
  for (const [key, domain] of domains) for (const flow of domain.flows ?? []) {
    if (!flow.flow_id) continue;
    if (flow.label) MXL_LABEL.set(flow.flow_id, flow.label);
    // one flow in two domains takes the domain where it has a writer, else the first that lists it
    if (flow.writer || !DOMAIN.has(flow.flow_id)) DOMAIN.set(flow.flow_id, domain.label || key);
    // video, not the ANC (Ancillary data) data (video/smpte291, format data: the captions and chat of domain-wbs-anc, XTM #212)
    const video = /^video\//.test(flow.media_type ?? '') && !/smpte291/.test(flow.media_type ?? '') && !/format:data$/.test(flow.format ?? '');
    if (!video || CAMERAS.has(flow.flow_id)) continue;
    ((flow.source_id && camSources.has(flow.source_id)) || CAMERA_NAME.test(flow.label ?? '') ? CAMERAS : VIDEO).add(flow.flow_id);
  }
  for (const id of CAMERAS) VIDEO.delete(id);
  routeTable.stopped = new Set(((matrix?.domains?.[matrix?.domain_id]?.flows ?? []) as { flow_id?: string; writer?: unknown; unborn?: boolean }[]).filter((flow) => flow.flow_id && (!flow.writer || flow.unborn)).map((flow) => flow.flow_id!));
  // the masking tapes of the console channels (the M470F's, kept in the TAP's statebase)
  for (const [channelNumber, name] of Object.entries((statebase?.values?.['xtm.faders.tapes'] ?? {}) as Record<string, string>)) if (String(name).trim()) routeTable.tapes.set(+channelNumber, String(name).trim().toUpperCase());
  routeTable.faders = faders ?? undefined;
  routeTable.rackList = Object.values((racksReply?.racks ?? {}) as Record<string, { id: string; source?: string; key?: string; out_flow?: string }>);
  for (const channel of (faders?.channels ?? []) as { 'ch': number; flow?: string }[]) {
    if (channel.flow) routeTable.console.set(channel.flow, [...(routeTable.console.get(channel.flow) ?? []), channel.ch]);
  }
  for (const rack of Object.values((racksReply?.racks ?? {}) as Record<string, { id: string; source?: string; source_label?: string; key?: string; out_flow?: string }>)) {
    for (const source of [rack.source, rack.key]) if (source) routeTable.racks.set(source, [...(routeTable.racks.get(source) ?? []), rack.id]);
    if (rack.out_flow && rack.source) routeTable.made.set(rack.out_flow, { from: rack.source, by: rack.id, fromLabel: rack.source_label ?? rack.source });
  }
  return routeTable;
}

/** What /api/faders says, as far as feedback needs it. */
interface FadersState {
  channels?: { 'ch': number; 'm1'?: boolean; 'm2'?: boolean; subs?: boolean[]; 'aux'?: { 'level_db': number; on?: boolean }[] }[];
  groups?: { group: number; 'm1'?: boolean; 'm2'?: boolean; 'aux'?: { 'level_db': number; on?: boolean }[] }[];
}
/** Where the picked flow goes: a console channel, a SUB GROUP, or somewhere else. */
export interface PoolDestination { 'ch'?: number; group?: number; cascade?: Cascade }
/** The places from the clicked one down, for a picker that is not a console channel or a SUB GROUP (receiver 1, receiver 2 …). */
export interface Cascade { names: string[]; set(vs: string[]): Promise<void> }
/** The number of console channels and SUB GROUPS. */
const CHANNELS = 128, GROUPS = 8;

/**
 * Gives the flows that `dest` feeds, so picking one of them there would feed back (user, 2026-12-14: "the console
 * should be able to see any output - only condition no feedback possibilities ... display them, but display them as
 * barred, based on how things are routed"): its own sends (INSERT, FILTER, COMPRESSOR), the SUB GROUPs it is
 * assigned to, MASTER when M1 / M2, the `AUX` buses it sends to, each of those groups' own, then everything a rack makes
 * from any of them, again and again.
 */
function feedbackSet(routeTable: Routes, destination: PoolDestination): Map<string, string> {
  const out = new Map<string, string>(); // flow → why
  const faders = routeTable.faders;
  if (!faders || (destination.ch == null && destination.group == null)) return out;
  const add = (id: string, why: string) => { if (!out.has(id)) out.set(id, why); };
  const sends = (auxiliary: { 'level_db': number; on?: boolean }[] | undefined, who: string) => (auxiliary ?? []).forEach((send, index) => {
    if (send.on !== false && send.level_db > -59) { add('wbs-faders-aux', `${who} sends to AUX ${index + 1}`); add(`wbs-faders-a${index + 1}`, `${who} sends to AUX ${index + 1}`); }
  });
  const group = (groupNumber: number, who: string) => {
    const group = faders.groups?.find((found) => found.group === groupNumber);
    for (const id of [`wbs-faders-s${groupNumber}`, `wbs-faders-gfilt-${groupNumber}`, `wbs-faders-gcomp-${groupNumber}`, `wbs-faders-gins-${groupNumber}`]) add(id, `${who} feeds SUB ${groupNumber}`);
    add('wbs-faders-sub', `${who} feeds SUB ${groupNumber}`);
    if (group?.m1 || group?.m2) add('wbs-faders-master', `${who} feeds SUB ${groupNumber}, SUB ${groupNumber} feeds MASTER`);
    sends(group?.aux, `SUB ${groupNumber}`);
  };
  if (destination.ch != null) {
    const found = faders.channels?.find((found) => found.ch === destination.ch);
    const who = `CH ${destination.ch}`;
    for (const id of [`wbs-faders-ins-${destination.ch}`, `wbs-faders-filt-${destination.ch}`, `wbs-faders-comp-${destination.ch}`]) add(id, `${who}'s own send`);
    if (found?.m1 || found?.m2) add('wbs-faders-master', `${who} feeds MASTER`);
    (found?.subs ?? []).forEach((on, index) => { if (on) group(index + 1, who); });
    sends(found?.aux, who);
  } else if (destination.group != null) group(destination.group, `SUB ${destination.group}`);
  // what the racks make from them
  for (let grew = true; grew;) {
    grew = false;
    for (const rack of routeTable.rackList) if (rack.out_flow && rack.source && out.has(rack.source) && !out.has(rack.out_flow)) { out.set(rack.out_flow, `${out.get(rack.source)}, made by ${rack.id}`); grew = true; }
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
  const home = HOMES.find(([re]) => re.test(id));
  if (home) return { bucket: home[2], view: home[1] };
  return place ? { bucket: place[1]!.toUpperCase(), view: place[1]! } : null;
}
/** The points of an octagon of radius `r` (to its corners) about (x, y). */
const octagon = (flow: number, vertical: number, radius: number) => Array.from({ length: 8 }, (_, index) => { const angle = Math.PI / 8 + (index * Math.PI) / 4; return `${(flow + radius * Math.cos(angle)).toFixed(1)},${(vertical + radius * Math.sin(angle)).toFixed(1)}`; }).join(' ');

/**
 * Draws the spot of one flow under `parent`: a circle, or an octagon for a stopped flow, which stays in its group and
 * is patched like any other (user, 2026-12-21: "users can still make patches in the pool manager and instead of a
 * stopped group each circle goes octagonal so it indicates stopped but still shows groups").
 */
function spotShape(parent: Element, flow: number, vertical: number, radius: number, stopped: boolean, attributes: Record<string, string | number>): SVGElement {
  if (!stopped) return svgElement('circle', { cx: flow, cy: vertical, r: radius, ...attributes }, parent);
  // a little past the circle's radius, so that the flat sides hold about the same area
  return svgElement('polygon', { points: octagon(flow, vertical, radius * 1.08), ...attributes, class: `${attributes.class} pool-stopped` }, parent);
}

/** One flow on the canvas. */
interface Spot { choice: DotChoice; family: string; parent?: string; by?: string; kids: string[]; horizontal: number; vertical: number; radius: number }
/** A source and every flow made from it: circled together. */
interface Lineage { root: string; members: string[]; region: Region; family: string; horizontal: number; vertical: number; radius: number }
/** The flows of one group in one region. */
interface Bubble { family: string; region: Region; lines: Lineage[]; horizontal: number; vertical: number; radius: number; shape?: 'box' | 'diamond' }

/**
 * The console's buses, each a shape inside ON THE CONSOLE holding the flows whose channels feed it: MASTER M1 and M2 big
 * boxes, SUB 1-8 diamonds (user, 2026-12-17: "every master bus should be a box inside so sub 1-8 and master m1-2",
 * "boxes big master", "the subs should be a diamond").
 */
const MASTERS = ['MASTER M1', 'MASTER M2'];
const SUBS = Array.from({ length: 8 }, (_, index) => `SUB ${index + 1}`);
const BUSES = [...MASTERS, ...SUBS];

/** The groups of one kind, in one circle or one box of the pool; `w` and `h` are half its width and height. */
interface Kind { name: string; bs: Bubble[]; horizontal: number; vertical: number; width: number; height: number; box: boolean; tee?: { barWidth: number; barHeight: number; stemWidth: number }; glyph?: [number, number][] }

/**
 * Stands the groups of TIMING in a big T (user, 2026-12-17: "this should be all the timing inside the big T"): the
 * biggest across the bar, the rest down the stem. Places them about (0, 0); gives the T's half width and height and its parts.
 */
function tee(bs: Bubble[], pad: number, gap: number): { width: number; height: number; tee: { barWidth: number; barHeight: number; stemWidth: number } } {
  const sorted = [...bs].sort((first, second) => second.radius - first.radius);
  // a third of them (at least one) down the stem, the rest across the bar
  const barCount = sorted.length <= 1 ? sorted.length : sorted.length - Math.ceil(sorted.length / 3);
  const bar = sorted.slice(0, barCount), stem = sorted.slice(barCount);
  const barHeight = 2 * Math.max(0, ...bar.map((bubble) => bubble.radius)) + 2 * pad;
  const used = bar.reduce((width, bubble) => width + 2 * bubble.radius, 0) + gap * Math.max(0, bar.length - 1);
  const stemWidth = 2 * Math.max(0, ...stem.map((bubble) => bubble.radius)) + 2 * pad;
  // the bar well over twice the stem, so it reads as a T
  const barWidth = Math.max(used + 2 * pad, stemWidth * 2.6);
  const stemHeight = stem.length ? stem.reduce((total, bubble) => total + 2 * bubble.radius, 0) + gap * stem.length + pad : barHeight * 0.9;
  const totalWidth = Math.max(barWidth, stemWidth), totalHeight = barHeight + stemHeight;
  let flow = -used / 2;
  for (const bubble of bar) { bubble.horizontal = flow + bubble.radius; bubble.vertical = -totalHeight / 2 + barHeight / 2; flow += 2 * bubble.radius + gap; }
  let vertical = -totalHeight / 2 + barHeight + gap;
  for (const bubble of stem) { bubble.horizontal = 0; bubble.vertical = vertical + bubble.radius; vertical += 2 * bubble.radius + gap; }
  return { width: totalWidth / 2, height: totalHeight / 2, tee: { barWidth, barHeight, stemWidth } };
}
/** The outline of a T of half height `h` about (x, y). */
const teePath = (flow: number, vertical: number, height: number, tee: { barWidth: number; barHeight: number; stemWidth: number }) => {
  const top = vertical - height, barHalf = tee.barWidth / 2, sw = tee.stemWidth / 2;
  return `M${flow - barHalf},${top} H${flow + barHalf} V${top + tee.barHeight} H${flow + sw} V${vertical + height} H${flow - sw} V${top + tee.barHeight} H${flow - barHalf} Z`;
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
const glyphAt = (glyph: [number, number][], halfWidth: number, halfHeight: number): [number, number][] => glyph.map(([unitHorizontal, unitVertical]) => [(unitHorizontal - 0.5) * 2 * halfWidth, (unitVertical - 0.5) * 2 * halfHeight]);
/** Tells if a circle (x, y, r) stands inside polygon `p`, clear of its edges by r. */
function insidePolygon(polygon: [number, number][], flow: number, vertical: number, radius: number): boolean {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
    const [xi, currentVertical] = polygon[index]!, [previousHorizontal, previousVertical] = polygon[previous]!;
    if ((currentVertical > vertical) !== (previousVertical > vertical) && flow < ((previousHorizontal - xi) * (vertical - currentVertical)) / (previousVertical - currentVertical) + xi) inside = !inside;
    const dx = previousHorizontal - xi, deltaVertical = previousVertical - currentVertical, along = Math.max(0, Math.min(1, ((flow - xi) * dx + (vertical - currentVertical) * deltaVertical) / (dx * dx + deltaVertical * deltaVertical || 1)));
    if (Math.hypot(flow - (xi + along * dx), vertical - (currentVertical + along * deltaVertical)) < radius) return false;
  }
  return inside;
}
/** Packs circles `bs` inside the letter `g`, growing it until they fit. Gives its half width and height. */
function glyph(bs: Bubble[], glyph: [number, number][], pad: number): { width: number; height: number } {
  const area = bs.reduce((sum, bubble) => sum + (2 * bubble.radius + pad) ** 2, 0);
  let height = Math.max(60, Math.sqrt(area * 1.4) * 0.75, ...bs.map((bubble) => bubble.radius * 3.2));
  for (let index = 0; index < 40; index++, height *= 1.12) {
    const width = height * 0.9, origin = glyphAt(glyph, width, height);
    if (pack(bs, 0, 0, (flow, vertical, radius) => insidePolygon(origin, flow, vertical, radius + pad), 10, 4 * height)) return { width, height };
  }
  return { width: height * 0.9, height };
}

/** Stands circles in rows in a box about 1.6 times as wide as high, round (0, 0). Gives half its width and height. */
function shelve(bs: Bubble[], pad: number): { width: number; height: number } {
  const all = [...bs].sort((first, second) => second.radius - first.radius);
  const wide = Math.max(2 * all[0]!.radius, Math.sqrt(all.reduce((sum, bubble) => sum + (2 * bubble.radius + pad) * (2 * bubble.radius + pad), 0) * 1.6));
  const rows: Bubble[][] = [];
  let used = Infinity;
  for (const bubble of all) {
    if (used + 2 * bubble.radius > wide) { rows.push([]); used = 0; }
    rows[rows.length - 1]!.push(bubble);
    used += 2 * bubble.radius + pad;
  }
  const width = (row: Bubble[]) => row.reduce((sum, bubble) => sum + 2 * bubble.radius, 0) + pad * (row.length - 1);
  const widest = Math.max(...rows.map(width)) / 2 + pad, home = rows.reduce((sum, routeTable) => sum + 2 * routeTable[0]!.radius + pad, pad) / 2;
  let vertical = pad - home;
  for (const routeTable of rows) {
    let flow = -width(routeTable) / 2;
    for (const bubble of routeTable) { bubble.horizontal = flow + bubble.radius; bubble.vertical = vertical + routeTable[0]!.radius; flow += 2 * bubble.radius + pad; }
    vertical += 2 * routeTable[0]!.radius + pad;
  }
  return { width: widest, height: home };
}

/** Places circles `items` (largest first) on a spiral from (centre x, centre y) where `inside` allows and none overlap. Returns false when one did not fit. */
function pack<Item extends { horizontal: number; vertical: number; radius: number }>(items: Item[], cx: number, centerVertical: number, inside: (flow: number, vertical: number, routeTable: number) => boolean, pad = 4, reach = 4000): boolean {
  const placed: Item[] = [];
  for (const it of [...items].sort((first, second) => second.radius - first.radius)) {
    let ok = false;
    for (let attempt = 0; attempt < 6000; attempt++) {
      const angle = attempt * 0.35, distance = 1.6 * angle * Math.max(2, it.radius / 4) / Math.PI;
      if (distance > reach) break;
      const flow = cx + distance * Math.cos(angle), vertical = centerVertical + distance * Math.sin(angle);
      if (!inside(flow, vertical, it.radius)) continue;
      if (placed.some((placedSpot) => Math.hypot(placedSpot.horizontal - flow, placedSpot.vertical - vertical) < placedSpot.radius + it.radius + pad)) continue;
      it.horizontal = flow; it.vertical = vertical; ok = true;
      break;
    }
    if (!ok) return false;
    placed.push(it);
  }
  return true;
}

/** Gives the circle around circles `cs` (from their centre of mass, then grown to hold them all). */
function enclose(cs: { horizontal: number; vertical: number; radius: number }[], pad: number): { horizontal: number; vertical: number; radius: number } {
  const flow = cs.reduce((sum, spot) => sum + spot.horizontal, 0) / cs.length, vertical = cs.reduce((sum, spot) => sum + spot.vertical, 0) / cs.length;
  return { horizontal: flow, vertical, radius: Math.max(...cs.map((spot) => Math.hypot(spot.horizontal - flow, spot.vertical - vertical) + spot.radius)) + pad };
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
  ['INTERCOM', /^wbs-(coms|matrix|paging|microcom|crew)-/],
  ['FILTERS + COMPRESSORS', /^wbs-(rack-|faders-(g?filt|g?comp|g?ins)-)/],
  ['AUTOMIXER', /^wbs-a\d+-/], // the A566's buses, in their own A (XTM #214)
  ['AUTOFADER', /^wbs-pod-/], // the P160 `AUTOFADER`'s pods (POD-22)
  ['CONSOLE', /^wbs-(faders|premix)/],
  ['SYNCH', /^wbs-ltc/],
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
function asValues(routeTable: Routes, values: Iterable<string>): Routes {
  const valuesById = new Map([...values].map((value) => [idOf(value), value]));
  const to = (id: string) => valuesById.get(id) ?? id;
  const keys = <Item>(map: Map<string, Item>) => new Map([...map].map(([key, entry]) => [to(key), entry]));
  return { ...routeTable, console: keys(routeTable.console), racks: keys(routeTable.racks), made: new Map([...routeTable.made].map(([key, entry]) => [to(key), { ...entry, from: to(entry.from) }])) };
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
/**
 * Gives the lines (1-8) of the users of the two M7888 SUPER PANELS. A super panel talks and listens on its user's line and
 * has no flow identifier of its own. The line is kept in this browser by the COMS module, under the same keys and with the
 * same defaults: line 1, and line 2 or the next one when both say the same line (XTM #211).
 */
const superPanelLines = (): number[] => {
  const stored = (key: string, fallback: number): number => {
    try { const line = Number(localStorage.getItem(key) ?? fallback); return Number.isInteger(line) && line >= 1 && line <= 8 ? line : fallback; } catch { return fallback; }
  };
  const first = stored('xtm.coms.super', 1), second = stored('xtm.coms.super2', 2);
  return [first, second === first ? second % 8 + 1 : second];
};
/** Gives the part of the intercom a flow belongs to: the line of a super panel's user stands with the SUPER PANELS. */
const intercomPart = (id: string): string | undefined => {
  const line = /^wbs-coms-line(\d)(rx)?$/.exec(id)?.[1];
  if (line && superPanelLines().includes(Number(line))) return 'SUPER PANELS';
  return INTERCOM_PARTS.find(([pattern]) => pattern.test(id))?.[1];
};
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
const kindOf = (choice: DotChoice): string => /^OBS /.test(choice.label) ? 'COMPUTER' : /\bANNOUNCER \d+ MIC/i.test(choice.label) ? 'MICROPHONES' : CAMERAS.has(idOf(choice.value)) ? 'CAMERAS' : VIDEO.has(idOf(choice.value)) ? 'VIDEO SOURCES' : KINDS.find(([, re]) => re.test(idOf(choice.value)))?.[0] ?? (choice.group ? choice.group.toUpperCase() : 'OTHERS');

/** Where the times are kept, shared by every window through the STATEBASE: {flow id: unix seconds}. */
const SEEN_KEY = 'xtm.pool.seen', TOUCHED_KEY = 'xtm.pool.touched';
/** The most flows a time log keeps (the newest stay). */
const TIMES_MAXIMUM = 1500;
type Times = Record<string, number>;
/** Reads a time log. */
const readTimes = (key: string): Times => { try { return (JSON.parse(localStorage.getItem(key) ?? '{}') as Times) ?? {}; } catch { return {}; } };
/** Writes a time log. */
const writeTimes = (key: string, times: Times): void => {
  const rows = Object.entries(times);
  if (rows.length > TIMES_MAXIMUM) times = Object.fromEntries(rows.sort((first, second) => second[1] - first[1]).slice(0, TIMES_MAXIMUM));
  try { localStorage.setItem(key, JSON.stringify(times)); } catch { /* a private window */ }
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
  let data: { domain_id?: string; domains?: Record<string, { flows?: { flow_id?: string; started_at?: number }[] }> } = {};
  try { data = await (await fetch(`${tapBase()}/api/mxl`, { cache: 'no-store' })).json(); } catch { return seen; }
  const other = new Map<string, number>();
  for (const [key, dom] of Object.entries(data.domains ?? {})) {
    if (key === data.domain_id) continue;
    for (const flow of dom.flows ?? []) if (flow.flow_id && flow.started_at) other.set(flow.flow_id, Math.min(now, Math.round(flow.started_at)));
  }
  let changed = false;
  for (const id of ids) {
    const seenAt = other.get(id) ?? seen[id] ?? (first ? 0 : now);
    if (seen[id] !== seenAt) { seen[id] = seenAt; changed = true; }
  }
  if (changed) writeTimes(SEEN_KEY, seen);
  return seen;
}
/** The headings of a time view: the age (seconds) each one reaches to. */
const AGES: [string, number][] = [['LAST 5 MINUTES', 300], ['LAST HOUR', 3600], ['LAST 24 HOURS', 86400], ['LAST 7 DAYS', 604800], ['OLDER', Infinity]];
/** Gives a time as a reader says it: "4 minutes ago", the time of day, then the date. */
const sayTime = (time: number): string => {
  const age = Date.now() / 1000 - time, date = new Date(time * 1000);
  if (age < 60) return 'JUST NOW';
  if (age < 3600) return `${Math.floor(age / 60)} MIN AGO`;
  const hourMinute = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return age < 43200 ? hourMinute : `${date.toLocaleDateString([], { month: 'short', day: 'numeric' }).toUpperCase()} ${hourMinute}`;
};

/** The colour of group number `i`. */
const hue = (index: number) => `hsl(${(index * 137.5) % 360} 70% var(--pool-l, 58%))`;

/** Makes an SVG (Scalable Vector Graphics) element. A colour of a group goes into its style: an SVG attribute cannot read the theme's --pool-l. */
function svgElement<Tag extends keyof SVGElementTagNameMap>(tag: Tag, attributes: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[Tag] {
  const element = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (String(value).startsWith('hsl(')) element.style.setProperty(key, String(value));
    else element.setAttribute(key, String(value));
  }
  parent?.appendChild(element);
  return element;
}

/** Fills `win` with the POOL MANAGER. `choose` takes the flow picked with SELECT; `done` closes the window. */
export function buildPoolManager(windowElement: HTMLElement, choices: DotChoice[], current: string, take: (value: string) => void, done: () => void, destination: PoolDestination = {}): void {
  // the crews of the productions stand under INTERCOM (user, 2026-12-25: "these crews should also appear in the pool manager under the intercom tab")
  choices = [...choices, ...crewChoices()];
  // a flow picked here is touched now (RECENTLY TOUCHED)
  const choose = (value: string) => { if (value) writeTimes(TOUCHED_KEY, { ...readTimes(TOUCHED_KEY), [idOf(value)]: Math.round(Date.now() / 1000) }); take(value); };
  windowElement.className = 'pool-win';
  windowElement.setAttribute('role', 'dialog');
  windowElement.setAttribute('aria-label', 'Pool manager');
  windowElement.innerHTML = `<header class="pool-head"><b>POOL MANAGER</b><span class="pool-views" role="group" aria-label="group by"><button type="button" data-view="flow" class="on" title="The flow of the pools: receivers, channels, inserts, busses, outputs">FLOW</button><button type="button" data-view="name">BY NAME</button><button type="button" class="pool-browser" title="Let go of the attached browser tab and pick one again">BROWSER</button><button type="button" data-view="rack">BY BUCKET</button><button type="button" data-view="tape">BY MASKING TAPE</button><button type="button" data-view="touched">RECENTLY TOUCHED</button><button type="button" data-view="seen">RECENTLY DISCOVERED</button></span><span class="pool-dead" role="status"></span><span class="pool-count"></span><span class="pool-hint">circle: spread · spot: details · double-click: take it · ctrl+click: several</span><button type="button" class="pool-x" aria-label="close">✕</button></header>
    <div class="pool-body"><div class="dm-menu sm-menu pool-sm"></div><div class="pool-canvas"></div><aside class="pool-side"><div class="pool-ask" hidden></div><div class="pool-detail"></div></aside></div>`;
  windowElement.querySelector('.pool-x')!.addEventListener('click', done);
  const canvas = windowElement.querySelector<HTMLElement>('.pool-canvas')!;
  const detail = windowElement.querySelector<HTMLElement>('.pool-detail')!;
  const count = windowElement.querySelector<HTMLElement>('.pool-count')!;

  // the groups: the STREAM MANAGER's families (a family of one is "OTHER")
  const familyOf = new Map<string, string>();
  const parentOf = new Map<string, string>();
  for (const family of streamFamilies(choices)) {
    for (const row of family.rows) {
      if (!row.c.value) continue;
      familyOf.set(row.c.value, family.head || 'OTHER');
      for (const output of row.outs) { familyOf.set(output.c.value, family.head || 'OTHER'); parentOf.set(output.c.value, row.c.value); }
    }
  }
  // a list with its own groups (reference, RECEIVERS, AES67 / SAP (Session Announcement Protocol) …): a flow with no name family takes its group
  for (const camera of choices) if (camera.value && camera.group && (familyOf.get(camera.value) ?? 'OTHER') === 'OTHER') familyOf.set(camera.value, camera.group.toUpperCase());
  const streamGroup = new Map<string, string>(); // the flows whose group is not their family, for the list
  const nameFamily = new Map(familyOf);
  const byValue = new Map(choices.filter((camera) => camera.value).map((camera) => [camera.value, camera]));
  let routeTable: Routes = { console: new Map(), racks: new Map(), tapes: new Map(), made: new Map(), rackList: [] };
  let markList = (): void => {};
  /** Gives the group a flow takes in place of its name family: by intercom part, venue, MXL domain or processed source. */
  const groupByKind = (camera: DotChoice): string | undefined => {
    const id = idOf(camera.value), kind = kindOf(camera);
    // a performer's microphone or in-ear AUX (auxiliary) send stands in the PERFORMERS bubble
    if (performerFlows().has(id)) return 'PERFORMERS';
    if (kind === 'INTERCOM') return id.startsWith('wbs-crew-') ? camera.group : intercomPart(id);
    // PLACES: one group for each venue (XTM #222)
    if (kind === 'PLACES') return /^wbs-([a-z]+)-/.exec(id)?.[1]!.toUpperCase();
    // PLUGINS + MXL: each domain its own group, by the domain's label, not the flows' UUIDs (XTM #223)
    if (kind === 'PLUGINS + MXL (Media eXchange Layer)') return DOMAIN.get(id)?.toUpperCase();
    if (kind !== 'FILTERS + COMPRESSORS') return undefined;
    let value = camera.value, label = camera.label;
    for (let step = 0, made = routeTable.made.get(value); made && step < 20; step++, made = routeTable.made.get(value)) { value = made.from; label = byValue.get(value)?.label ?? made.fromLabel; }
    return sourceName(label);
  };
  /** Sets each flow's group, at first and again when the TAP has said its routes and its video flows. */
  const assignGroups = () => {
    familyOf.clear(); streamGroup.clear();
    for (const [value, family] of nameFamily) familyOf.set(value, family);
    for (const camera of byValue.values()) {
      const kind = kindOf(camera);
      // a flow of no family stands with its kind (the TAP CARD is a sound card, not "OTHER")
      const group = groupByKind(camera) ?? (nameFamily.get(camera.value) === 'OTHER' && kind !== 'OTHERS' ? kind : undefined);
      if (group) { familyOf.set(camera.value, group); streamGroup.set(camera.value, group); }
    }
  };
  assignGroups();
  let selected = byValue.has(current) ? current : '';
  let barred = new Map<string, string>();
  const blocked = (value: string) => barred.has(value) || !!byValue.get(value)?.disabled;
  let svg: SVGSVGElement | null = null;
  /**
   * Stands the virtual sound cards of the console's outputs (Ward-Beck Systems MASTER, SUB, auxiliary, MONITOR) in SOUND CARDS, in a pick that
   * has the sound cards. They are no flows: nothing can take one, so each is shown and barred from SELECT (XTM #218).
   */
  const addOutputCards = async () => {
    if (!choices.some((camera) => /^wbs-(tap-card|in-|out-)/.test(idOf(camera.value)))) return;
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

  const regionOf = (value: string): Region => {
    const camera = routeTable.console.has(value), onRack = routeTable.racks.has(value);
    return camera && onRack ? 'both' : camera ? 'console' : onRack ? 'racks' : 'pool';
  };

  let by: 'flow' | 'name' | 'rack' | 'tape' | 'touched' | 'seen' = 'flow';
  /** The block of the FLOW view that shows all its names ('' none). */
  let openBlock = '';
  const timed = () => by === 'touched' || by === 'seen';
  let seen = readTimes(SEEN_KEY);
  const groupOf = (lineage: Lineage): string => {
    if (by === 'name' || timed()) return spots.get(lineage.root)!.family;
    if (by === 'rack') {
      const generation = (value: string) => { let depth = 0; for (let flow = value; spots.get(flow)?.parent && depth < 20; flow = spots.get(flow)!.parent!) depth++; return depth; };
      const chain = [...lineage.members].sort((first, second) => generation(first) - generation(second));
      const racks = [...new Set(chain.map((value) => routeTable.made.get(value)?.by.split('.')[0]).filter(Boolean))];
      return racks.length ? racks.join(' › ') : homeOf(idOf(lineage.root))?.bucket ?? 'NOT PROCESSED';
    }
    for (const unitVertical of lineage.members) for (const channel of routeTable.console.get(unitVertical) ?? []) { const tape = routeTable.tapes.get(channel); if (tape) return tape; }
    const channel = lineage.members.flatMap((unitVertical) => routeTable.console.get(unitVertical) ?? [])[0];
    return channel ? `CH ${channel}` : 'NO TAPE';
  };
  /** The group that a click spread out ('' none). */
  let opened = '';
  const bubbleKey = (bubble: { region: Region; family: string }) => `${bubble.region}|${bubble.family}`;
  /**
   * Places the flows of one group in rows, by name, each with room for its whole name.
   * Why: user, 2026-12-14: "clicking a circle should spread the group out" (the names lay over each other).
   */
  const spread = (ls: Lineage[]) => {
    const wide = (lineage: Lineage) => Math.max(2 * lineage.radius, ...lineage.members.map((unitVertical) => shortName(spots.get(unitVertical)!).length * 3.2)) + 10;
    const write = Math.max(...ls.map(wide)), home = Math.max(...ls.map((lineage) => 2 * lineage.radius)) + 16;
    const sorted = [...ls].sort((auxiliary, bubble) => spots.get(auxiliary.root)!.choice.label.localeCompare(spots.get(bubble.root)!.choice.label, undefined, { numeric: true }));
    const columns = Math.max(1, Math.round(Math.sqrt((sorted.length * home) / write)));
    const rows = Math.ceil(sorted.length / columns);
    sorted.forEach((placedLineage, index) => {
      const row = Math.floor(index / columns), inRow = row === rows - 1 ? sorted.length - row * columns : columns;
      placedLineage.horizontal = ((index % columns) - (inRow - 1) / 2) * write;
      placedLineage.vertical = (row - (rows - 1) / 2) * home;
    });
  };
  const layout = () => {
    // spots and their lineage (a rack's output from its source wins over the name)
    spots = new Map();
    const nameIndex = new Map<string, string>();
    for (const camera of byValue.values()) nameIndex.set(`${bare(camera.label).toUpperCase()}|${channelNameOf(camera.label)}`, camera.value);
    const byName = (label: string): string | undefined => {
      let name = bare(label);
      for (let index = name.lastIndexOf('.'); index > 0; index = name.lastIndexOf('.')) {
        name = name.slice(0, index);
        const unitVertical = nameIndex.get(`${name.toUpperCase()}|${channelNameOf(label)}`) ?? [...nameIndex.entries()].find(([key]) => key.startsWith(`${name.toUpperCase()}|`))?.[1];
        if (unitVertical) return unitVertical;
      }
      return undefined;
    };
    for (const camera of byValue.values()) spots.set(camera.value, { choice: camera, family: familyOf.get(camera.value) ?? 'OTHER', kids: [], horizontal: 0, vertical: 0, radius: DOT });
    for (const spot of spots.values()) {
      const made = routeTable.made.get(spot.choice.value);
      // signal.gen1.gen2.gen3 (user, 2026-12-14): the parent is the longest name before a dot that is a flow here
      const parent = made && spots.has(made.from) ? made.from : byName(spot.choice.label) ?? parentOf.get(spot.choice.value);
      if (parent && parent !== spot.choice.value && spots.has(parent)) { spot.parent = parent; spot.by = made?.by; spot.radius = DOT_OUT; }
    }
    const rootOf = (unitVertical: string): string => { const seen = new Set<string>(); let flow = unitVertical; while (spots.get(flow)?.parent && !seen.has(flow)) { seen.add(flow); flow = spots.get(flow)!.parent!; } return flow; };
    for (const spot of spots.values()) if (spot.parent) spots.get(spot.parent)!.kids.push(spot.choice.value);
    const lines = new Map<string, Lineage>();
    for (const unitVertical of spots.keys()) {
      const root = rootOf(unitVertical);
      const lineage = lines.get(root) ?? { root, members: [], region: 'pool' as Region, family: spots.get(root)!.family, horizontal: 0, vertical: 0, radius: 0 };
      lineage.members.push(unitVertical);
      lines.set(root, lineage);
    }
    // a lineage stands where its members are routed: on the console if one is, into a rack if one is
    for (const lineage of lines.values()) {
      const rs = new Set(lineage.members.map(regionOf));
      lineage.region = rs.has('both') || (rs.has('console') && rs.has('racks')) ? 'both' : rs.has('console') ? 'console' : rs.has('racks') ? 'racks' : 'pool';
      // the generations down the page (signal.gen1.gen2 …): the signal on top, each generation a row below, a
      // generation's flows side by side under their parent
      const depth = (unitVertical: string) => { let depth = 0, flow = unitVertical; while (spots.get(flow)?.parent && depth < 20) { flow = spots.get(flow)!.parent!; depth++; } return depth; };
      const rows = new Map<number, string[]>();
      for (const unitVertical of lineage.members) rows.set(depth(unitVertical), [...(rows.get(depth(unitVertical)) ?? []), unitVertical]);
      const STEP_VERTICAL = 22, STEP_HORIZONTAL = 26;
      const deepest = Math.max(...rows.keys());
      for (const [depth, vs] of rows) {
        vs.sort((auxiliary, bubble) => (spots.get(auxiliary)!.parent ?? '').localeCompare(spots.get(bubble)!.parent ?? '') || auxiliary.localeCompare(bubble));
        vs.forEach((unitVertical, index) => { const sp = spots.get(unitVertical)!; sp.horizontal = (index - (vs.length - 1) / 2) * STEP_HORIZONTAL; sp.vertical = (depth - deepest / 2) * STEP_VERTICAL; });
      }
      lineage.radius = lineage.members.length > 1 ? Math.max(...lineage.members.map((unitVertical) => Math.hypot(spots.get(unitVertical)!.horizontal, spots.get(unitVertical)!.vertical) + spots.get(unitVertical)!.radius)) + 9 : DOT + 3;
    }
    // the group of each lineage, by the view (user, 2026-12-14: "there should be a few views in the vens... by name,
    // by rack, by masking tape"): NAME its family; RACK the racks its generations went through (M467 › M462B › M466);
    // MASKING TAPE the tape of a console channel that plays one of it
    // the bus a console channel of the lineage feeds: its first SUB, else M1, else M2
    const busOf = (lineage: Lineage): string | undefined => {
      for (const unitVertical of lineage.members) for (const channel of routeTable.console.get(unitVertical) ?? []) {
        const camera = routeTable.faders?.channels?.find((flow) => flow.ch === channel);
        const sub = camera?.subs?.findIndex(Boolean) ?? -1;
        if (sub >= 0 && sub < 8) return SUBS[sub];
        if (camera?.m1) return MASTERS[0];
        if (camera?.m2) return MASTERS[1];
      }
      return undefined;
    };
    for (const lineage of lines.values()) {
      lineage.family = groupOf(lineage);
      if (lineage.region === 'console') { const bus = busOf(lineage); if (bus) { lineage.family = bus; continue; } }
      // nothing to say by rack / by tape: its kind, not one circle of everything
      if (lineage.family === 'NOT PROCESSED' || lineage.family === 'NO TAPE') lineage.family = kindOf(spots.get(lineage.root)!.choice);
    }
    // the bubbles: a group in a region (BY NAME, one for each kind: a name family such as WARD-BECK holds flows of
    // several kinds, and each must stand in its own kind's letter or box)
    const bubbles = new Map<string, Bubble>();
    for (const lineage of lines.values()) {
      const key = `${lineage.region}|${lineage.family}${by === 'name' && !BUSES.includes(lineage.family) ? `|${kindOf(spots.get(lineage.root)!.choice)}` : ''}`;
      const bubble = bubbles.get(key) ?? { family: lineage.family, region: lineage.region, lines: [], horizontal: 0, vertical: 0, radius: 0 };
      bubble.lines.push(lineage);
      bubbles.set(key, bubble);
    }
    // every bus, also one nothing feeds
    for (const bus of BUSES) if (!bubbles.has(`console|${bus}`)) bubbles.set(`console|${bus}`, { family: bus, region: 'console', lines: [], horizontal: 0, vertical: 0, radius: 0 });
    for (const bubble of bubbles.values()) {
      const bus = bubble.region === 'console' && BUSES.includes(bubble.family);
      if (bus) bubble.shape = MASTERS.includes(bubble.family) ? 'box' : 'diamond';
      if (!bubble.lines.length) { bubble.radius = 0; continue; }
      if (bubbleKey(bubble) === opened) spread(bubble.lines);
      else pack(bubble.lines, 0, 0, () => true, 3);
      const enclosure = enclose(bubble.lines, 10);
      for (const lineage of bubble.lines) { lineage.horizontal -= enclosure.horizontal; lineage.vertical -= enclosure.vertical; }
      bubble.radius = Math.max(enclosure.radius, 26);
    }
    // the buses in one block, a P (user, 2026-12-17: "a master should be inside a shape of a P called the P"): the two
    // masters side by side (big boxes) in the bowl of the P, the eight subs (diamonds) in two rows of four under the
    // bowl beside the stem. A box's half side is its r, a diamond's half diagonal r·√2 (the flows stay in the circle r).
    const masters = MASTERS.map((bus) => bubbles.get(`console|${bus}`)!), subs = SUBS.map((bus) => bubbles.get(`console|${bus}`)!);
    const masterRadius = Math.max(60, ...masters.map((bubble) => bubble.radius)), subRadius = Math.max(24, ...subs.map((bubble) => bubble.radius)), subDiamond = subRadius * Math.SQRT2, GAP = 22, LABEL_HEIGHT = 16, STEM = 34, PAD = 18;
    for (const bubble of masters) bubble.radius = masterRadius;
    for (const bubble of subs) bubble.radius = subRadius;
    const bowlHeight = 2 * masterRadius + 2 * PAD + LABEL_HEIGHT, bx = STEM + PAD + 4 * masterRadius + GAP; // where the bowl's round end begins
    masters.forEach((bubble, index) => { bubble.horizontal = STEM + PAD + masterRadius + index * (2 * masterRadius + GAP); bubble.vertical = PAD + LABEL_HEIGHT + masterRadius; });
    subs.forEach((bubble, index) => { bubble.horizontal = STEM + GAP + subDiamond + (index % 4) * (2 * subDiamond + GAP); bubble.vertical = bowlHeight + GAP + LABEL_HEIGHT + subDiamond + Math.floor(index / 4) * (2 * subDiamond + GAP + LABEL_HEIGHT); });
    const blockHeight = bowlHeight + 2 * (GAP + LABEL_HEIGHT + 2 * subDiamond), blockWidth = Math.max(bx + bowlHeight / 2, STEM + GAP + 8 * subDiamond + 4 * GAP);
    for (const bubble of [...masters, ...subs]) { bubble.horizontal -= blockWidth / 2; bubble.vertical -= blockHeight / 2; }
    const busBlock = { horizontal: 0, vertical: 0, radius: Math.hypot(blockWidth / 2, blockHeight / 2) + 16 };
    /** The P's outline about the block's centre: the stem the full height, the bowl round the masters. */
    const busPath = (ox: number, originVertical: number) => {
      const leftEdge = ox - blockWidth / 2, topEdge = originVertical - blockHeight / 2, key = bowlHeight / 2;
      return `M${leftEdge},${topEdge} H${leftEdge + bx} A${key},${key} 0 0 1 ${leftEdge + bx},${topEdge + bowlHeight} H${leftEdge + STEM} V${topEdge + blockHeight} H${leftEdge} Z`;
    };
    // the Venn: two circles big enough for their bubbles
    const isBus = (bubble: Bubble) => !!bubble.shape;
    const routed = [...bubbles.values()].filter((bubble) => bubble.region !== 'pool' && !isBus(bubble));
    const area = [...routed, busBlock].reduce((source, bubble) => source + Math.PI * (bubble.radius + 6) ** 2, 0);
    let circleRadius = Math.max(200, Math.sqrt((area * 1.9) / Math.PI) / 1.3);
    const centerVertical = circleRadius + 70;
    let venn: number[] | null = null;
    for (let tries = 0; tries < 12; tries++) {
      const offset = circleRadius * 0.62, firstCenter = circleRadius + 40, secondCenter = firstCenter + 2 * offset;
      // the console is a box: a square as high as the buckets' circle
      const in1 = (flow: number, vertical: number, inset: number) => Math.max(Math.abs(flow - firstCenter), Math.abs(vertical - centerVertical)) <= circleRadius - inset - 6;
      const in2 = (flow: number, vertical: number, inset: number) => Math.hypot(flow - secondCenter, vertical - centerVertical) <= circleRadius - inset - 6;
      const out1 = (flow: number, vertical: number, inset: number) => Math.hypot(Math.max(0, Math.abs(flow - firstCenter) - circleRadius), Math.max(0, Math.abs(vertical - centerVertical) - circleRadius)) >= inset + 6;
      const out2 = (flow: number, vertical: number, inset: number) => Math.hypot(flow - secondCenter, vertical - centerVertical) >= circleRadius + inset + 6;
      const zone: Record<Exclude<Region, 'pool'>, [number, (flow: number, vertical: number, inset: number) => boolean]> = {
        console: [firstCenter - offset * 0.6, (flow, vertical, inset) => in1(flow, vertical, inset) && out2(flow, vertical, inset)],
        both: [(firstCenter + secondCenter) / 2, (flow, vertical, inset) => in1(flow, vertical, inset) && in2(flow, vertical, inset)],
        racks: [secondCenter + offset * 0.6, (flow, vertical, inset) => in2(flow, vertical, inset) && out1(flow, vertical, inset)],
      };
      const ok = (Object.keys(zone) as (keyof typeof zone)[]).every((zoneName) => pack<{ horizontal: number; vertical: number; radius: number }>([...routed.filter((bubble) => bubble.region === zoneName), ...(zoneName === 'console' ? [busBlock] : [])], zone[zoneName][0], centerVertical, zone[zoneName][1], 6, circleRadius * 2));
      if (ok) { venn = [firstCenter, secondCenter, centerVertical, circleRadius]; break; }
      circleRadius *= 1.18;
    }
    const [firstCenter, secondCenter, , RR] = venn ?? [circleRadius + 40, circleRadius + 40 + 1.24 * circleRadius, centerVertical, circleRadius];
    for (const bubble of bubbles.values()) if (isBus(bubble)) { bubble.horizontal += busBlock.horizontal; bubble.vertical += busBlock.vertical; }
    const busShape = { d: busPath(busBlock.horizontal, busBlock.vertical), x: busBlock.horizontal - blockWidth / 2, y: busBlock.vertical - blockHeight / 2 };
    // the pool: shelves under the Venn, as wide as it
    const totalWidth = Math.max(secondCenter + RR + 40, 900);
    let flow = 40, vertical = centerVertical + RR + 120, shelf = 0;
    const pool = [...bubbles.values()].filter((bubble) => bubble.region === 'pool');
    // by name: the groups of a kind packed in one circle; by rack / by tape a bubble is a kind already
    const byKind = new Map<string, Bubble[]>();
    for (const bubble of pool) {
      const key = by === 'name' ? kindOf(spots.get(bubble.lines[0].root)!.choice) : bubble.family;
      byKind.set(key, [...(byKind.get(key) ?? []), bubble]);
    }
    const kinds: Kind[] = [...byKind].map(([name, bs]) => {
      const box = by === 'name' && BOXES.includes(name);
      if (by === 'name' && GLYPHS[name]) return { name, bs, horizontal: 0, vertical: 0, ...glyph(bs, GLYPHS[name]!, 12), box: false, glyph: GLYPHS[name] };
      if (by === 'name' && name === 'SYNCH') return { name, bs, horizontal: 0, vertical: 0, ...tee(bs, 22, 16), box: false };
      if (box) return { name, bs, horizontal: 0, vertical: 0, ...shelve(bs, 20), box };
      pack(bs, 0, 0, () => true, 16);
      const enclosure = enclose(bs, bs.length > 1 ? 18 : 0);
      for (const bubble of bs) { bubble.horizontal -= enclosure.horizontal; bubble.vertical -= enclosure.vertical; }
      return { name, bs, horizontal: 0, vertical: 0, width: enclosure.radius, height: enclosure.radius, box };
    }).sort((auxiliary, bubble) => +bubble.box - +auxiliary.box || bubble.height - auxiliary.height);
    for (const key of kinds) {
      if (flow > 40 && flow + 2 * key.width > totalWidth - 20) { flow = 40; vertical += shelf + 44; shelf = 0; }
      key.horizontal = flow + key.width; key.vertical = vertical + key.height; flow += 2 * key.width + 24; shelf = Math.max(shelf, 2 * key.height);
      for (const bubble of key.bs) { bubble.horizontal += key.horizontal; bubble.vertical += key.vertical; }
    }
    const totalHeight = pool.length ? vertical + shelf + 40 : centerVertical + RR + 60;
    return { pShape: busShape, bubbles: [...bubbles.values()], kinds: kinds.filter((key) => key.tee || key.glyph || (by === 'name' && (key.box || key.bs.length > 1))), venn: [firstCenter, secondCenter, centerVertical, RR], W: totalWidth, H: totalHeight, top: Math.min(0, centerVertical - RR - 60), poolTop: centerVertical + RR + 60 };
  };

  /**
   * Gives a spot's name without what its circles already say (user, 2026-12-14: "the name of the group is in every name
   * inside... filter that out"): the group's words off the front, the channel count off the end; a flow made from
   * another shows only what was done to it (".GATED.EQUALIZED" → "GATED › EQUALIZED").
   */
  const channelNameOf = (lineage: string) => lineage.match(/\(([^()]*)\)\s*$/)?.[1] ?? '';
  /** A flow's name: a bare UUID (an MXL flow a picker knows only by id) takes the flow's MXL label (XTM #223). */
  const nameOf = (camera: DotChoice): string => {
    const id = idOf(camera.value), name = bare(camera.label);
    return isUuid(id) && (name === id || name === camera.value || isUuid(name)) ? MXL_LABEL.get(id) ?? camera.label : camera.label;
  };
  const shortName = (source: Spot): string => {
    let name = bare(nameOf(source.choice));
    const par = source.parent ? spots.get(source.parent) : undefined;
    if (par) {
      const pb = bare(nameOf(par.choice));
      if (name.toUpperCase().startsWith(pb.toUpperCase()) && name.length > pb.length) return name.slice(pb.length).replace(/^\./, '').replace(/\./g, ' › ').toUpperCase();
    }
    if (source.family !== 'OTHER' && name.toUpperCase().startsWith(source.family.toUpperCase())) name = name.slice(source.family.length).trim();
    return (name || bare(nameOf(source.choice))).replace(/\./g, ' › ').toUpperCase();
  };
  let families: string[] = [];
  const colour = (family: string) => hue(Math.max(0, families.indexOf(family)));

  /**
   * Draws the flows in rows, newest to oldest, by when they were touched or discovered, one colour a kind.
   * Why: user, 2026-12-14: "by recently touched... by recently discovered, newest to oldest".
   */
  const drawTime = () => {
    const COLUMNS = 8, CELL_WIDTH = 150, CELL_HEIGHT = 44, X0 = 40;
    const times = by === 'touched' ? readTimes(TOUCHED_KEY) : seen;
    const at = (camera: DotChoice) => times[idOf(camera.value)] ?? 0;
    const rows = [...byValue.values()].filter((camera) => !camera.value.startsWith('wbs_out_')).sort((auxiliary, bubble) => at(bubble) - at(auxiliary) || auxiliary.label.localeCompare(bubble.label, undefined, { numeric: true }));
    const now = Date.now() / 1000;
    const none = by === 'touched' ? 'NOT TOUCHED YET' : 'THERE SINCE THE FIRST LOOK';
    const parts = new Map<string, DotChoice[]>();
    for (const camera of rows) {
      const key = at(camera) ? AGES.find(([, source]) => now - at(camera) <= source)![0] : none;
      parts.set(key, [...(parts.get(key) ?? []), camera]);
    }
    families = [...new Set(rows.map(kindOf))].sort();
    canvas.replaceChildren();
    svg = svgElement('svg', { class: 'pool-svg pool-time', 'aria-label': `Pool: ${by === 'touched' ? 'recently touched' : 'recently discovered'}, newest to oldest` }, canvas) as SVGSVGElement;
    let vertical = 34;
    for (const [head, cs] of parts) {
      svgElement('text', { x: X0, y: vertical, class: 'pool-region pool-left' }, svg).textContent = `${head} (${cs.length})`;
      svgElement('line', { x1: X0, x2: X0 + COLUMNS * CELL_WIDTH, y1: vertical + 7, y2: vertical + 7, class: 'pool-rule' }, svg);
      vertical += 30;
      cs.forEach((camera, index) => {
        const unitVertical = camera.value, flow = X0 + CELL_WIDTH / 2 + (index % COLUMNS) * CELL_WIDTH, centerVertical = vertical + Math.floor(index / COLUMNS) * CELL_HEIGHT;
        const dot = spotShape(svg!, flow, centerVertical, DOT, !!routeTable.stopped?.has(idOf(unitVertical)), { class: `pool-dot${unitVertical === current ? ' pool-current' : ''}${unitVertical === selected ? ' pool-sel' : ''}${barred.has(unitVertical) ? ' pool-barred' : ''}${picked.includes(unitVertical) ? ' pool-picked' : ''}`, fill: colour(kindOf(camera)), 'data-v': unitVertical, tabindex: 0 });
        svgElement('title', {}, dot).textContent = barred.has(unitVertical) ? `${camera.label} — BARRED: ${barred.get(unitVertical)}` : camera.label;
        if (barred.has(unitVertical)) svgElement('line', { x1: flow - DOT - 1.5, y1: centerVertical + DOT + 1.5, x2: flow + DOT + 1.5, y2: centerVertical - DOT - 1.5, class: 'pool-bar' }, svg!);
        const name = bare(nameOf(camera)).toUpperCase();
        svgElement('text', { x: flow, y: centerVertical + 16, class: 'pool-dot-name' }, svg!).textContent = name.length > 29 ? `${name.slice(0, 28)}…` : name;
        if (at(camera)) svgElement('text', { x: flow, y: centerVertical + 25, class: 'pool-dot-name pool-when' }, svg!).textContent = sayTime(at(camera));
      });
      vertical += Math.ceil(cs.length / COLUMNS) * CELL_HEIGHT + 24;
    }
    // the newest rows fill the window; the older ones are a drag down
    const source = canvas.getBoundingClientRect(), write = COLUMNS * CELL_WIDTH + 2 * X0;
    setView({ x: 0, y: 0, w: write, h: source.width ? (write * source.height) / source.width : write * 0.66 });
    count.textContent = `${rows.length} streams · newest to oldest`;
    dim();
  };

  /** The machines on the network and their AES67 streams (network-streams.ts). */
  let machines: Machine[] = [];
  /** The FLOW view: the block diagram of the system, the flows of this pick in their receiver pools. */
  const drawFlow = () => {
    const inPool = (kinds: string[]) => [...byValue.values()].filter((choice) => choice.value && kinds.includes(kindOf(choice)))
      .map((choice) => ({ value: choice.value, name: choice.label })).sort((first, second) => first.name.localeCompare(second.name, undefined, { numeric: true }));
    const drawn = blockDiagramSvg(SYSTEM_BLOCKS, inPool, 'var(--pool-ink)', 'var(--pool-bg)', openBlock);
    canvas.replaceChildren();
    svg = svgElement('svg', { class: 'pool-svg', viewBox: `0 0 ${DIAGRAM_WIDTH} ${drawn.height}`, 'aria-label': 'Pool: the flow of the pools' }, canvas) as SVGSVGElement;
    svg.innerHTML = drawn.body;
    view = { x: 0, y: 0, w: DIAGRAM_WIDTH, h: drawn.height };
    svg.querySelectorAll<SVGGElement>('[data-block]').forEach((more) => more.addEventListener('click', () => { openBlock = more.dataset.block!; draw(); show(selected); }));
    svg.querySelectorAll<SVGGElement>('[data-flow]').forEach((name) => name.addEventListener('click', () => { selected = name.dataset.flow!; show(selected); }));
  };
  const draw = () => {
    const placed = layout();
    if (by === 'flow') { drawFlow(); return; }
    if (timed()) { drawTime(); return; }
    families = [...new Set(placed.bubbles.map((bubble) => bubble.family))].sort();
    const [firstCenter, secondCenter, centerVertical, circleRadius] = placed.venn;
    canvas.replaceChildren();
    svg = svgElement('svg', { class: 'pool-svg', viewBox: `0 ${placed.top} ${placed.W} ${placed.H - placed.top}`, 'aria-label': 'Pool: groups and routes' }, canvas) as SVGSVGElement;
    // from the top of the routes: they grow to hold their groups, about the same centre
    view = { x: 0, y: placed.top, w: placed.W, h: placed.H - placed.top };
    // the routes
    svgElement('rect', { x: firstCenter - circleRadius, y: centerVertical - circleRadius, width: 2 * circleRadius, height: 2 * circleRadius, rx: 10, class: 'pool-route pool-route-c' }, svg);
    svgElement('circle', { cx: secondCenter, cy: centerVertical, r: circleRadius, class: 'pool-route pool-route-r' }, svg);
    svgElement('text', { x: firstCenter - circleRadius * 0.35, y: centerVertical - circleRadius - 14, class: 'pool-region' }, svg).textContent = `${REGION_NAME.console} (${routeTable.console.size})`;
    svgElement('text', { x: secondCenter + circleRadius * 0.35, y: centerVertical - circleRadius - 14, class: 'pool-region' }, svg).textContent = `${REGION_NAME.racks} (${routeTable.racks.size})`;
    svgElement('text', { x: (firstCenter + secondCenter) / 2, y: centerVertical - circleRadius * 0.82, class: 'pool-region pool-lens' }, svg).textContent = 'BOTH';
    svgElement('line', { x1: 20, x2: placed.W - 20, y1: placed.poolTop, y2: placed.poolTop, class: 'pool-rule' }, svg);
    svgElement('text', { x: 40, y: placed.poolTop + 22, class: 'pool-region pool-left' }, svg).textContent = REGION_NAME.pool;
    // the kinds: similar groups in one circle
    for (const key of placed.kinds) {
      const at = { class: 'pool-kind', 'data-kind': key.name };
      if (key.box) svgElement('rect', { x: key.horizontal - key.width, y: key.vertical - key.height, width: 2 * key.width, height: 2 * key.height, rx: 8, ...at }, svg);
      else if (key.tee) svgElement('path', { d: teePath(key.horizontal, key.vertical, key.height, key.tee), ...at, class: 'pool-kind pool-tee' }, svg);
      else if (key.glyph) svgElement('polygon', { points: glyphAt(key.glyph, key.width, key.height).map(([flow, vertical]) => `${(key.horizontal + flow).toFixed(1)},${(key.vertical + vertical).toFixed(1)}`).join(' '), ...at, class: 'pool-kind pool-glyph' }, svg);
      else svgElement('circle', { cx: key.horizontal, cy: key.vertical, r: key.width, ...at }, svg);
      svgElement('text', { x: key.horizontal, y: key.vertical - key.height - 8, class: 'pool-kind-name' }, svg).textContent = `${key.name} (${key.bs.reduce((count, bubble) => count + bubble.lines.reduce((members, lineage) => members + lineage.members.length, 0), 0)})`;
    }
    // the P: the masters in its bowl
    svgElement('path', { d: placed.pShape.d, class: 'pool-p' }, svg);
    // the P is for PROGRAM audio (user, 2026-12-20: "the P is for PROGRAM audio"): the letter, then its word
    const programName = svgElement('text', { x: placed.pShape.x + 4, y: placed.pShape.y - 8, class: 'pool-p-name' }, svg);
    programName.textContent = 'P';
    svgElement('tspan', { dx: 8, class: 'pool-p-word' }, programName).textContent = 'PROGRAM AUDIO';
    // the same group in two regions: joined
    const byFamily = new Map<string, Bubble[]>();
    for (const bubble of placed.bubbles) byFamily.set(bubble.family, [...(byFamily.get(bubble.family) ?? []), bubble]);
    for (const [family, bs] of byFamily) for (let index = 1; index < bs.length; index++) svgElement('line', { x1: bs[0].horizontal, y1: bs[0].vertical, x2: bs[index].horizontal, y2: bs[index].vertical, class: 'pool-join', stroke: colour(family) }, svg);
    // the groups, their lineages, their flows
    for (const bubble of placed.bubbles) {
      const graphic = svgElement('g', { transform: `translate(${bubble.horizontal} ${bubble.vertical})`, class: 'pool-fam' }, svg);
      const look = { fill: colour(bubble.family), class: `pool-bubble${bubble.shape ? ` pool-bus pool-${bubble.shape}` : ''}${bubbleKey(bubble) === opened ? ' pool-open' : ''}`, stroke: colour(bubble.family), 'data-group': bubbleKey(bubble) };
      const top = bubble.shape === 'diamond' ? bubble.radius * Math.SQRT2 : bubble.radius;
      if (bubble.shape === 'box') svgElement('rect', { x: -bubble.radius, y: -bubble.radius, width: 2 * bubble.radius, height: 2 * bubble.radius, rx: 6, ...look }, graphic);
      else if (bubble.shape === 'diamond') svgElement('polygon', { points: `0,${-top} ${top},0 0,${top} ${-top},0`, ...look }, graphic);
      else svgElement('circle', { r: bubble.radius, ...look }, graphic);
      svgElement('text', { y: -top - 4, class: 'pool-fam-name', fill: colour(bubble.family) }, graphic).textContent = `${bubble.family} (${bubble.lines.reduce((count, lineage) => count + lineage.members.length, 0)})`;
      for (const lineage of bubble.lines) {
        const lg = svgElement('g', { transform: `translate(${lineage.horizontal} ${lineage.vertical})` }, graphic);
        if (lineage.members.length > 1) svgElement('circle', { r: lineage.radius, class: 'pool-lineage' }, lg);
        for (const unitVertical of lineage.members) {
          const source = spots.get(unitVertical)!;
          if (source.parent && spots.get(source.parent)) { const parentSpot = spots.get(source.parent)!; svgElement('line', { x1: parentSpot.horizontal, y1: parentSpot.vertical, x2: source.horizontal, y2: source.vertical, class: 'pool-made' }, lg); }
        }
        for (const unitVertical of lineage.members) {
          const source = spots.get(unitVertical)!;
          const dot = spotShape(lg, source.horizontal, source.vertical, source.radius, !!routeTable.stopped?.has(idOf(unitVertical)), { class: `pool-dot${unitVertical === current ? ' pool-current' : ''}${unitVertical === selected ? ' pool-sel' : ''}${barred.has(unitVertical) ? ' pool-barred' : ''}${picked.includes(unitVertical) ? ' pool-picked' : ''}`, fill: colour(bubble.family), 'data-v': unitVertical, tabindex: 0 });
          svgElement('title', {}, dot).textContent = barred.has(unitVertical) ? `${source.choice.label} — BARRED: ${barred.get(unitVertical)}` : source.choice.label;
          // a camera on air (red) or in preview (green), from the PTZ engine (XTM #210)
          const tally = TALLY.get(idOf(unitVertical));
          if (tally) dot.classList.add(`pool-tally-${tally}`);
          // barred: a bar across it (it would feed back)
          if (barred.has(unitVertical)) svgElement('line', { x1: source.horizontal - source.radius - 1.5, y1: source.vertical + source.radius + 1.5, x2: source.horizontal + source.radius + 1.5, y2: source.vertical - source.radius - 1.5, class: 'pool-bar' }, lg);
          const label = svgElement('text', { x: source.horizontal, y: source.vertical + source.radius + 7, class: 'pool-dot-name' }, lg);
          const name = shortName(source);
          label.textContent = name.length > 22 && bubbleKey(bubble) !== opened ? `${name.slice(0, 21)}…` : name;
        }
      }
    }
    count.textContent = `${spots.size} streams · ${families.length} groups · ${routeTable.console.size} on the console · ${routeTable.racks.size} into buckets`;
    // the AES67 streams, each machine in its ethernet socket, under the pool
    const bottom = drawMachines(svg, machines, placed.H, placed.W);
    svg.setAttribute('viewBox', `0 ${placed.top} ${placed.W} ${bottom - placed.top}`);
    view = { x: 0, y: placed.top, w: placed.W, h: bottom - placed.top };
    dim();
  };

  // several at once
  let full: Routes | null = null; // the routes by flow id, as the TAP says them
  const picked: string[] = [];
  /** Adds or removes flows, in the order they were ticked. */
  const setPicked = (vs: string[], on: boolean) => {
    for (const unitVertical of vs) {
      const index = picked.indexOf(unitVertical);
      if (on && index < 0 && byValue.has(unitVertical) && !byValue.get(unitVertical)!.disabled) picked.push(unitVertical);
      else if (!on && index >= 0) picked.splice(index, 1);
    }
    markPicked();
  };
  const ticks: Ticks = { has: (unitVertical) => picked.includes(unitVertical), set: setPicked };
  const markPicked = () => {
    svg?.querySelectorAll<SVGElement>('.pool-dot').forEach((dot) => dot.classList.toggle('pool-picked', picked.includes(dot.dataset.v!)));
    markList();
    ask();
  };
  /** One flow and the place it goes to. `bar`: why it cannot go there. `was`: what it replaces. */
  interface Put { value: string; to: string; number: number; bar?: string; was?: string }
  /** Tells if a value is a flow the console can play. Why: the router also lists AES67 sessions, which are not flows yet. */
  const isFlow = (unitVertical: string) => /^wbs-|^[0-9a-f]{8}-[0-9a-f]{4}-/.test(idOf(unitVertical));
  const putOn = (vs: string[], what: 'ch' | 'group', numbers: number[]): Put[] => vs.slice(0, numbers.length).map((unitVertical, index) => {
    const number = numbers[index]!, id = idOf(unitVertical);
    const was = what === 'ch' ? [...(full?.console ?? [])].find(([, camera]) => camera.includes(number))?.[0] : undefined;
    const bar = !isFlow(unitVertical) ? 'not a stream of the console' : full ? feedbackSet(full, { [what]: number }).get(id) : undefined;
    return { value: unitVertical, number, to: `${what === 'ch' ? 'CH' : 'SUB'} ${number}`, bar, was: was && was !== id ? [...byValue.values()].find((camera) => idOf(camera.value) === was)?.label ?? was : undefined };
  });
  /** The free channels for `k` flows: the first run of `k` beside each other, else the first free ones. */
  const freeFor = (key: number): number[] => {
    const used = new Set([...(full?.console.values() ?? [])].flat());
    const free = Array.from({ length: CHANNELS }, (_, index) => index + 1).filter((number) => !used.has(number));
    const at = free.findIndex((number, index) => free[index + key - 1] === number + key - 1);
    return at >= 0 ? free.slice(at, at + key) : free.slice(0, key);
  };
  const down = (from: number, maximum: number) => Array.from({ length: Math.max(0, maximum - from + 1) }, (_, index) => from + index);
  /** Says the places of `ps` in short: "channel 7-12". */
  const span = (ps: Put[]) => {
    if (!ps.length) return 'NO ROOM';
    const run = ps.every((put, index) => put.number === ps[0]!.number + index), kind = ps[0]!.to.replace(/ \d+$/, '');
    return ps.length === 1 ? ps[0]!.to : run ? `${kind} ${ps[0]!.number}-${ps[ps.length - 1]!.number}` : `${kind} ${ps.map((put) => put.number).join(', ')}`;
  };
  /**
   * Puts the flows on their channels (or SUB GROUPS), one after the other, then closes the window.
   * A channel comes in OFF (user, 2026-12-10: "i like when a new source is being routed it shuts the channel off").
   */
  const assign = async (ps: Put[], what: 'ch' | 'group') => {
    const now = Math.round(Date.now() / 1000), times = readTimes(TOUCHED_KEY);
    const failed: string[] = [];
    for (const path of ps.filter((flow) => !flow.bar)) {
      const body = what === 'ch' ? { ch: path.number, flow: idOf(path.value), on: false } : { group: path.number, flow: idOf(path.value) };
      try {
        const auxiliary = await fetch(`${tapBase()}/api/faders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (!auxiliary.ok) throw new Error(String(auxiliary.status));
        times[idOf(path.value)] = now;
      } catch { failed.push(path.to); }
    }
    writeTimes(TOUCHED_KEY, times);
    if (!failed.length) { done(); return; }
    askElement.insertAdjacentHTML('beforeend', `<p class="pool-why">THE TAP DID NOT TAKE: ${escapeText(failed.join(', '))}</p>`);
  };
  const askElement = windowElement.querySelector<HTMLElement>('.pool-ask')!;
  /** Asks where the ticked flows go: user, 2026-12-14: "the system should ask if you would like to insert the selected as
   *  new channels", "or assign them in a cascade". */
  const ask = () => {
    askElement.hidden = !picked.length;
    if (!picked.length) { askElement.replaceChildren(); return; }
    const flows = picked.filter(isFlow), pickedCount = picked.length;
    const fresh = full ? putOn(flows, 'ch', freeFor(flows.length)) : [];
    const what = destination.group != null ? 'group' : 'ch';
    const own = destination.ch != null || destination.group != null;
    const fall: Put[] = own ? (full ? putOn(picked, what, destination.ch != null ? down(destination.ch, CHANNELS) : down(destination.group!, GROUPS)) : [])
      : picked.slice(0, destination.cascade?.names.length ?? 0).map((unitVertical, index) => ({ value: unitVertical, number: +(destination.cascade!.names[index]!.match(/\d+$/)?.[0] ?? index + 1), to: destination.cascade!.names[index]! }));
    const note = (ps: Put[], of: number) => {
      const bars = ps.filter((path) => path.bar).length, was = ps.filter((path) => path.was && !path.bar).length;
      return [was ? `REPLACES ${was}` : '', bars ? `${bars} BARRED` : '', ps.length < of ? `${of - ps.length} LEFT OUT` : ''].filter(Boolean).join(' · ');
    };
    const tip = (ps: Put[]) => ps.map((path) => `${path.to} ◀ ${byValue.get(path.value)!.label}${path.bar ? ` — BARRED: ${path.bar}` : path.was ? ` (replaces ${path.was})` : ''}`).join('\n');
    const key = (className: string, head: string, ps: Put[], of: number) => `<button type="button" class="pool-put ${className}" title="${escapeText(tip(ps))}"${ps.some((path) => !path.bar) ? '' : ' disabled'}><b>${head}</b><span>${escapeText(span(ps))}</span><i>${escapeText(note(ps, of))}</i></button>`;
    askElement.innerHTML = `<h3>INSERT ${pickedCount} STREAM${pickedCount > 1 ? 'S' : ''} AS NEW CHANNELS?</h3>
      <ol>${picked.map((unitVertical) => `<li><span>${escapeText(bare(byValue.get(unitVertical)!.label))}</span><button type="button" class="pool-x" data-drop="${escapeText(unitVertical)}" aria-label="take ${escapeText(byValue.get(unitVertical)!.label)} out">✕</button></li>`).join('')}</ol>
      <div class="pool-puts">${key('pool-new', 'NEW CHANNELS', fresh, pickedCount)}${own || destination.cascade ? key('pool-fall', 'CASCADE', fall, pickedCount) : ''}<button type="button" class="pool-put pool-clear"><b>CLEAR</b></button></div>
      <p class="pool-title">${what === 'ch' ? 'THE CHANNELS COME IN OFF' : 'NEW CHANNELS COME IN OFF'}</p>`;
    askElement.querySelector('.pool-new')!.addEventListener('click', () => void assign(fresh, 'ch'));
    askElement.querySelector('.pool-fall')?.addEventListener('click', () => { if (own) void assign(fall, what); else { done(); void destination.cascade!.set(fall.map((path) => path.value)); } });
    askElement.querySelector('.pool-clear')!.addEventListener('click', () => setPicked([...picked], false));
    askElement.querySelectorAll<HTMLElement>('[data-drop]').forEach((bubble) => bubble.addEventListener('click', () => setPicked([bubble.dataset.drop!], false)));
  };

  /** Closes the window and opens the view of the module that makes flow `v` (a stopped flow: to switch it on). */
  const goHome = (unitVertical: string) => {
    const home = homeOf(idOf(unitVertical));
    if (!home) return;
    void import('../../../app/lower-unit-switcher').then(({ viewOfName }) => {
      const view = viewOfName(home.view);
      if (!view) return;
      done();
      location.hash = `#${view}`;
    });
  };
  // details and SELECT
  const escapeText = (source: string) => source.replace(/[&<>"]/g, (camera) => `&#${camera.charCodeAt(0)};`);
  const link = (unitVertical: string) => `<button type="button" class="pool-link" data-go="${escapeText(unitVertical)}">${escapeText(byValue.get(unitVertical)?.label ?? unitVertical)}</button>`;
  const show = (unitVertical: string) => {
    selected = unitVertical;
    svg?.querySelectorAll('.pool-sel').forEach((selected) => selected.classList.remove('pool-sel'));
    svg?.querySelector(`[data-v="${CSS.escape(unitVertical)}"]`)?.classList.add('pool-sel');
    const source = spots.get(unitVertical), camera = byValue.get(unitVertical);
    if (!source || !camera) { detail.innerHTML = '<p class="pool-none">click a spot</p>'; return; }
    const match = camera.label.match(/\(([^()]*)\)\s*$/)?.[1];
    const made = routeTable.made.get(unitVertical);
    const rows: [string, string][] = [
      ...(barred.has(unitVertical) ? [['BARRED', `<span class="pool-why">FEEDBACK: ${escapeText(barred.get(unitVertical)!)}</span>`] as [string, string]] : []),
      ['PATH', pathHtml(unitVertical)],
      ['KIND', escapeText(kindOf(camera))],
      ['GROUP', escapeText(source.family)],
      ...(by === 'rack' || by === 'tape' ? [[by === 'rack' ? 'BUCKETS' : 'TAPE', escapeText(groupOfSpot(unitVertical))] as [string, string]] : []),
      ['ROUTE', escapeText(REGION_NAME[regionOf(unitVertical)])],
      ...(routeTable.stopped?.has(idOf(unitVertical)) ? [['STOPPED', homeOf(idOf(unitVertical)) ? `<button type="button" class="pool-link pool-home">OPEN ${escapeText(homeOf(idOf(unitVertical))!.bucket)}</button>` : 'NO WRITER'] as [string, string]] : []),
      ...(match ? [['CHANNELS', escapeText(match)] as [string, string]] : []),
      ...(source.kids.length ? [['MADE INTO', source.kids.map(link).join('')] as [string, string]] : []),
      ...(routeTable.console.has(unitVertical) ? [['CONSOLE', escapeText(routeTable.console.get(unitVertical)!.map((number) => `CH ${number}`).join(' · '))] as [string, string]] : []),
      ...(routeTable.racks.has(unitVertical) ? [['BUCKETS', escapeText(routeTable.racks.get(unitVertical)!.join(' · '))] as [string, string]] : []),
      ...(seen[idOf(unitVertical)] ? [['DISCOVERED', escapeText(sayTime(seen[idOf(unitVertical)]!))] as [string, string]] : []),
      ...(readTimes(TOUCHED_KEY)[idOf(unitVertical)] ? [['TOUCHED', escapeText(sayTime(readTimes(TOUCHED_KEY)[idOf(unitVertical)]!))] as [string, string]] : []),
      ['ID', `<code>${escapeText(unitVertical)}</code>`],
    ];
    detail.innerHTML = `<h3>${escapeText(nameOf(camera))}</h3>${camera.title ? `<p class="pool-title">${escapeText(camera.title)}</p>` : ''}<dl>${rows.map(([key, flow]) => `<dt>${key}</dt><dd>${flow}</dd>`).join('')}</dl>
      <button type="button" class="pool-select"${blocked(unitVertical) ? ' disabled' : ''}>${unitVertical === current ? 'SELECTED' : barred.has(unitVertical) ? 'BARRED: IT WOULD FEED BACK' : 'SELECT'}</button><button type="button" class="pool-add"${camera.disabled ? ' disabled' : ''}>ADD / TAKE OUT</button>`;
    detail.querySelector('.pool-add')?.addEventListener('click', () => setPicked([unitVertical], !picked.includes(unitVertical)));
    detail.querySelector('.pool-select')?.addEventListener('click', () => choose(unitVertical));
    detail.querySelector('.pool-home')?.addEventListener('click', () => goHome(unitVertical));
    detail.querySelectorAll<HTMLElement>('[data-go]').forEach((bubble) => bubble.addEventListener('click', () => { show(bubble.dataset.go!); centre(bubble.dataset.go!); }));
  };
  /**
   * Gives the path to flow `v`: where it came from, then each generation (signal.gen1.gen2 …), each with the rack module
   * that made it, the earlier steps clickable (user, 2026-12-14: "this should show the path and where it came from as
   * well"). A source that is not in this pick (a console send) is named from the rack.
   */
  const groupOfSpot = (unitVertical: string): string => {
    let root = unitVertical;
    for (let number = 0; spots.get(root)?.parent && number < 20; number++) root = spots.get(root)!.parent!;
    const members = [...spots.values()].filter((flow) => { let vertical = flow.choice.value; for (let number = 0; spots.get(vertical)?.parent && number < 20; number++) vertical = spots.get(vertical)!.parent!; return vertical === root; }).map((flow) => flow.choice.value);
    return groupOf({ root, members, region: 'pool', family: '', horizontal: 0, vertical: 0, radius: 0 });
  };
  const pathHtml = (unitVertical: string): string => {
    const chain: string[] = [];
    for (let flow: string | undefined = unitVertical, number = 0; flow && number < 20; flow = spots.get(flow)?.parent, number++) chain.unshift(flow);
    const steps: string[] = [];
    const first = routeTable.made.get(chain[0]);
    if (first && !spots.has(first.from)) steps.push(`<span class="pool-step pool-origin">${escapeText(bare(first.fromLabel))}</span>`);
    chain.forEach((flow, index) => {
      const by = routeTable.made.get(flow)?.by;
      const full = bare(byValue.get(flow)?.label ?? flow);
      const origin = first && !spots.has(first.from) ? bare(first.fromLabel) : '';
      const name = index > 0 ? shortName(spots.get(flow)!)
        : origin && full.toUpperCase().startsWith(`${origin.toUpperCase()}.`) ? full.slice(origin.length + 1).replace(/\./g, ' › ') : full;
      const inner = `${escapeText(name)}${by ? ` <i>${escapeText(by)}</i>` : ''}`;
      steps.push(flow === unitVertical ? `<span class="pool-step pool-here">${inner}</span>` : `<button type="button" class="pool-step pool-link" data-go="${escapeText(flow)}">${inner}</button>`);
    });
    return `<div class="pool-path">${steps.join('<b>↓</b>')}</div>`;
  };
  const centre = (unitVertical: string) => {
    const device = svg?.querySelector<SVGGraphicsElement>(`[data-v="${CSS.escape(unitVertical)}"]`);
    if (!device || !svg) return;
    const bubble = device.getBoundingClientRect(), source = svg.getBoundingClientRect();
    const pointerHorizontal = view.x + ((bubble.left + bubble.width / 2 - source.left) / source.width) * view.w, pointerVertical = view.y + ((bubble.top + bubble.height / 2 - source.top) / source.height) * view.h;
    const write = Math.min(view.w, 700), home = (write * view.h) / view.w;
    setView({ x: pointerHorizontal - write / 2, y: pointerVertical - home / 2, w: write, h: home });
  };
  const setView = (unitVertical: typeof view) => { view = unitVertical; svg?.setAttribute('viewBox', `${unitVertical.x} ${unitVertical.y} ${unitVertical.w} ${unitVertical.h}`); };

  // the whole list at the side: a row shows its spot
  const side = windowElement.querySelector<HTMLElement>('.pool-sm')!;
  // Two columns at the left: the groups of the view (BY NAME, BY BUCKET, BY MASKING TAPE), then the streams of the one
  // that is picked; its circle on the map opens with it (user, 2026-12-16: "the list should be on the left").
  const streams = buildStreamManager(side, choices, current, (unitVertical) => { if (unitVertical) { show(unitVertical); centre(unitVertical); } else choose(unitVertical); }, ticks, {
    groupOf: (unitVertical) => (by === 'rack' || by === 'tape' ? groupOfSpot(unitVertical) : streamGroup.get(unitVertical)),
    picked: (home) => {
      const camera = home ? [...(svg?.querySelectorAll<SVGElement>('[data-group]') ?? [])].find((flow) => flow.dataset.group!.endsWith(`|${home}`)) : undefined;
      if (camera ? camera.dataset.group !== opened : opened) openGroup(camera?.dataset.group ?? opened, false);
    },
  });
  markList = streams.mark;
  const find = side.querySelector<HTMLInputElement>('.sm-find');
  const dim = () => {
    const words = (find?.value ?? '').toUpperCase().split(/\s+/).filter(Boolean);
    svg?.querySelectorAll<SVGElement>('.pool-dot').forEach((device) => {
      const lab = byValue.get(device.dataset.v!)?.label.toUpperCase() ?? '';
      device.classList.toggle('pool-dim', !!words.length && !words.every((write) => lab.includes(write)));
    });
  };
  find?.addEventListener('input', dim);

  // the canvas: click, double-click, zoom, drag
  // BROWSER (user, 2026-12-18: "a BROWSER key", "this clears the attached browser tab and asks again"): the shared tab
  // let go and the browser's picker opened at once, in this window (the click is the gesture it needs). A pop-out's
  // tab is its opener's: that one is let go too.
  windowElement.querySelector('.pool-browser')?.addEventListener('click', () => {
    const auxiliary: any = (window as any).xtmAudio;
    if (!auxiliary) return;
    try { if (document.documentElement.classList.contains('xtm-popout')) (window.opener as any)?.xtmAudio?.stopTabShare(); } catch { /* another origin */ }
    auxiliary.stopTabShare();
    void auxiliary.connectSystemAudio('browser', true);
  });
  windowElement.querySelectorAll<HTMLButtonElement>('.pool-views [data-view]').forEach((bubble) => bubble.addEventListener('click', () => {
    by = bubble.dataset.view as typeof by;
    opened = '';
    windowElement.querySelectorAll('.pool-views [data-view]').forEach((flow) => flow.classList.toggle('on', flow === bubble));
    draw();
    streams.redraw();
    show(selected);
  }));
  /** Shows the circle `c` as large as the window takes. */
  const zoomTo = (camera: Element | null | undefined) => {
    if (!camera || !svg) return;
    const bubble = camera.getBoundingClientRect(), source = svg.getBoundingClientRect(), matrixNow = (svg.getScreenCTM() as DOMMatrix).inverse();
    const at = new DOMPoint(bubble.left + bubble.width / 2, bubble.top + bubble.height / 2).matrixTransform(matrixNow);
    const key = source.width / source.height;
    const write = Math.max(bubble.width, bubble.height * key) * matrixNow.a * 1.14, home = write / key;
    setView({ x: at.x - write / 2, y: at.y - home / 2, w: write, h: home });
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
  canvas.addEventListener('click', (pointerEvent) => {
    const unitVertical = (pointerEvent.target as Element).closest<SVGElement>('.pool-dot')?.dataset.v;
    if (unitVertical) {
      if (pointerEvent.ctrlKey || pointerEvent.metaKey || pointerEvent.shiftKey) setPicked([unitVertical], !picked.includes(unitVertical));
      show(unitVertical);
      return;
    }
    if (moved) return; // the end of a drag
    const networkDot = (pointerEvent.target as Element).closest<SVGElement>('.pool-net-dot');
    if (networkDot) { showNetworkStream(networkDot); return; }
    // The drag holds the pointer, so the click names the canvas: look at what is under it.
    const at = document.elementFromPoint(pointerEvent.clientX, pointerEvent.clientY);
    const group = at?.closest<SVGElement>('.pool-fam')?.querySelector<SVGElement>('[data-group]')?.dataset.group;
    if (group) openGroup(group);
    else if (at?.matches('.pool-kind')) zoomTo(at);
  });
  canvas.addEventListener('dblclick', (pointerEvent) => { const unitVertical = (pointerEvent.target as Element).closest<SVGElement>('.pool-dot')?.dataset.v; if (unitVertical && !blocked(unitVertical) && !picked.length) choose(unitVertical); });
  canvas.addEventListener('keydown', (keyboardEvent) => { const unitVertical = (keyboardEvent.target as Element).closest<SVGElement>('.pool-dot')?.dataset.v; if (unitVertical && keyboardEvent.key === 'Enter') show(unitVertical); });
  canvas.addEventListener('wheel', (wheelEvent) => {
    if (!svg) return;
    wheelEvent.preventDefault();
    const source = svg.getBoundingClientRect();
    const key = Math.exp(wheelEvent.deltaY * 0.0015);
    const pointerHorizontal = view.x + ((wheelEvent.clientX - source.left) / source.width) * view.w, pointerVertical = view.y + ((wheelEvent.clientY - source.top) / source.height) * view.h;
    const write = Math.max(120, view.w * key), home = (write * view.h) / view.w;
    setView({ x: pointerHorizontal - ((pointerHorizontal - view.x) * write) / view.w, y: pointerVertical - ((pointerVertical - view.y) * home) / view.h, w: write, h: home });
  }, { passive: false });
  let drag: { horizontal: number; vertical: number; value: typeof view } | null = null;
  canvas.addEventListener('pointerdown', (pointerEvent) => { if ((pointerEvent.target as Element).closest('.pool-dot, .pool-net-dot')) return; moved = false; drag = { horizontal: pointerEvent.clientX, vertical: pointerEvent.clientY, value: view }; canvas.setPointerCapture(pointerEvent.pointerId); });
  canvas.addEventListener('pointermove', (element) => {
    if (!drag || !svg) return;
    if (!moved && Math.hypot(element.clientX - drag.horizontal, element.clientY - drag.vertical) < 4) return; // a click, not yet a drag
    moved = true;
    const source = svg.getBoundingClientRect();
    setView({ ...drag.value, x: drag.value.x - ((element.clientX - drag.horizontal) / source.width) * drag.value.w, y: drag.value.y - ((element.clientY - drag.vertical) / source.height) * drag.value.h });
  });
  canvas.addEventListener('pointerup', () => { drag = null; });

  /** Shows the details of a stream of the network. */
  const showNetworkStream = (dot: SVGElement) => {
    const machine = machines[Number(dot.dataset.machine)], stream = machine?.streams[Number(dot.dataset.stream)];
    if (!machine || !stream) return;
    detail.innerHTML = `<h3>${escapeText(stream.name)}</h3><p>AES67 · ${machine.own ? 'ME' : 'THEM'} · ${escapeText(machine.name)} ${escapeText(machine.address)}</p><p>${escapeText(stream.address)}</p><p>${escapeText(stream.format)}</p>`;
  };
  /** Reads the network again while the window is open, so a stream shows as it is turned on. */
  const watchNetwork = async () => {
    const found = await readMachines();
    if (!windowElement.isConnected) return;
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
  const deadElement = windowElement.querySelector<HTMLElement>('.pool-dead')!;
  const api = `${tapBase()}/api/bcp008`;
  void fetch(`${api}/dead`, { cache: 'no-store' }).then((flow) => flow.json()).then((device: { dead?: { id: string; label: string; at: number }[] }) => {
    const dead = device.dead ?? [];
    if (!dead.length) return;
    const names = dead.map((flow) => `${flow.label} · ${new Date(flow.at * 1000).toLocaleTimeString()}`).join('\n');
    deadElement.innerHTML = `<button type="button" title="${escapeText(`${names}\nClick: RESET`)}"><i></i>${dead.length} DEAD: ${escapeText(dead[0]!.label)}${dead.length > 1 ? ' …' : ''}</button>`;
    deadElement.firstElementChild!.addEventListener('click', () => {
      void Promise.all(dead.map((flow) => fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reset: `tx:${flow.id}` }) })))
        .then(() => deadElement.replaceChildren()).catch(() => {});
    });
  }).catch(() => { /* a Tap without BCP-008 */ });
  void discover([...byValue.keys()].map(idOf)).then((times) => { seen = times; if (by === 'seen') draw(); show(selected); });
  void routes().then((flow) => {
    full = flow; routeTable = asValues(flow, byValue.keys()); barred = feedbackSet(flow, destination);
    assignGroups();
    draw(); streams.redraw(); show(selected); markPicked();
  });
}
