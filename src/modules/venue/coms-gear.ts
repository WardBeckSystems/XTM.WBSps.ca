/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The intercom in the place: the eight M7886 announcer turrets (STATION n) and the eight M7880 line panels (PANEL n) of the
 * INTERCOM tab (COMS.WBSps.ca), drawn on the floor as small desk boxes.
 *
 * Why: the user asked for it (user, 2026-12-12: "i would like to see the intercom panels and turrets in the
 * visualizer").
 *
 *   a turret   On the mark of its talent when the placement gives one (Placements.WBSps.ca, the box "M7886 n" of a
 *              patch row), else at the production desk. Its lamp is its M755 tally: red while its microphone is on, yellow
 *              while it talks back, green while off. The box glows while its mix has sound.
 *   a panel    At the production desk, next to the other turrets. Its lamp is green while its own voice (PANEL n on the
 *              matrix) is there.
 *
 * The production desk is a row across the near edge of the place (the side of the camera). The intercom polls
 * /api/coms only while the set is on screen (coms.watch).
 *
 * At each sport (user, 2026-12-12: "at all sports one on the near side 1 on the far side, one in the home one in the
 * away team and then referee box as well"), M7880 1-5 stand at NEAR SIDE, FAR SIDE, HOME bench, AWAY bench and REFERENCE
 * BOX. At the Olympic fields ("headsets placed all over with panels all over"), M7880 6-8 stand at the far corners and
 * the far end, and eight headsets (beltpacks, HEADSET 1-8) stand around the field of play.
 *
 * Each announcer turret has its headset on it ("the announcers should always have a headset with them").
 *
 * The PRESS FEED (user, 2026-12-12: "every places should have the ability to have a press feed", "this is a default
 * output all the time", "all venues have one... where it is is another story"): the multiplier box of the mix of the place.
 * It is an output, drawn with the OUTPUTS at the near corner of each place. The sound of the mix lights it.
 *
 * Each item shows under the key of its layer (layers.ts). The channel editor (editor.ts) names it or gives it a headset.
 *
 * Why a separate file: the set draws the positions; this file draws the intercom gear. Used by: set.ts, view.ts and
 * props.ts.
 */

import type { Draw, Place, V3 } from './set';
import { box } from './props';
import { glowPicture, reach } from './glow-pics';
import type { Label } from './set-labels';
import { patchOf } from './pick';
import { coms, LINES } from '../../../SUB MODULE - COMS.WBSps.ca/web/coms';
import { shows } from './layers';
import type { GearStore } from './editor';

/** The level in dBFS above which a box glows. */
const LIVE_DECIBELS = -50;
/** The colours of the M755: RED while the microphone is on (on air), yellow while it talks back, green when off (user, 2026-12-12). */
const TALLY = { mic: '#ef4444', talkback: '#facc15', off: '#22c55e' };

/** The kinds of gear: turret, panel, headset, press feed. */
export type GearKind = 'STN' | 'PNL' | 'HS' | 'PRESS';
/** One item of gear and where it stands (metres). */
interface Gear { kind: GearKind; number: number; worldHorizontal: number; worldDepth: number; name: string }
/** Gives the id of an item of gear in the GearStore and the editor: STN3, PNL1, HS4, PRESS. */
export const gearId = (gear: { kind: GearKind; number: number }) => (gear.kind === 'PRESS' ? 'PRESS' : `${gear.kind}${gear.number}`);
/** Gives the model and the kind of an item of gear, for the title of the editor. */
export const gearTitle = (gear: { kind: GearKind; number: number }) => ({ STN: `M7886 ${gear.number} ANNOUNCER TURRET`, PNL: `M7880 ${gear.number} LINE PANEL`, HS: `HEADSET ${gear.number} (BELTPACK)`, PRESS: 'PRESS FEED (MULT BOX)' })[gear.kind];

/** The places that are a sport, and (OLYMPIC) the Olympic fields among them (each SPORTS field, the racks of the sports). */
const SPORTS = new Set(['stadium', 'arena', 'hockey', 'tennis', 'pingpong', 'boxing', 'swimming', 'bobsleigh', 'sports']);
const OLYMPIC = new Set(['hockey', 'tennis', 'pingpong', 'boxing', 'swimming', 'bobsleigh', 'sports']);
/** The five intercom panels of each sport, on the pan (x, y; y = 1 is the far side). */
const SPORT_PANELS: [number, number, string][] = [[0, -0.96, 'NEAR SID'], [0, 0.96, 'FAR SIDE'], [-0.55, -0.82, 'HOME'], [0.55, -0.82, 'AWAY'], [-0.96, -0.2, 'REF BOX']];
/** The three more panels of the Olympic fields. */
const OLYMPIC_PANELS: [number, number, string][] = [[-0.7, 0.7, 'FAR L'], [0.7, 0.7, 'FAR R'], [0.96, -0.2, 'FAR END']];

/**
 * The names that the INTERCOM gives its turrets and panels (COMS.WBSps.ca: typed on their screens, `xtm.coms.names`,
 * STATION<n> / PANEL<n>). They are read again at most one time each second.
 */
let comsNames: Record<string, string> = {}, namesAt = 0;
const comsName = (key: string): string => {
  const now = performance.now();
  if (now - namesAt > 1000) {
    namesAt = now;
    try { comsNames = JSON.parse(localStorage.getItem('xtm.coms.names') ?? '{}') ?? {}; } catch { comsNames = {}; }
  }
  return comsNames[key] ?? '';
};
/**
 * Gives the label above a turret or panel: ANNOUNCER and the name of the turret, or the name of the panel. The number
 * shows only when there is no name (user, 2026-12-12: "these should show up as announcer and the name of the panel").
 * The three are from long to short: ANNOUNCER 1, ANN 1; a name from the user goes last. Why: where the row is too narrow
 * for the long ones, all the gear of the place takes the same shorter kind (set-labels.ts labelsNear).
 */
const gearLabel = (gear: { kind: GearKind; number: number }): [string, string, string] => {
  const name = comsName(`${gear.kind}${gear.number}`);
  if (gear.kind === 'STN') return [`ANNOUNCER ${name || gear.number}`, `ANN ${name || gear.number}`, `ANN ${gear.number}`];
  if (gear.kind === 'PNL') return [name || `PANEL ${gear.number}`, name || `PNL ${gear.number}`, `PNL ${gear.number}`];
  return ['PRESS FEED', 'PRESS', 'PRESS'];
};

/** Gives the name of an item of gear: the name from the user (the editor), else its own. */
const nameOf = (unit: Gear, own?: GearStore) => own?.of(gearId(unit)).name || unit.name;
/** An item of gear on the screen. Why: the editor and the pointer find gear with it. */
/** (`full`: its whole name, for the tooltip and the accessible name, as its label can be short.) */
export interface GearHit { kind: GearKind; number: number; horizontal: number; vertical: number; radius: number; name: string; full: string }

/** Gives the turrets on the marks of their talent in this place: n → [pan x, pan y, the talent]. */
function marks(place: Place): Map<number, [number, number, string]> {
  const [rack, key] = place.store ? place.store.split('.') : ['venue', place.key];
  const out = new Map<number, [number, number, string]>();
  for (const route of patchOf(rack!, key!)) {
    const number = Number(/^M7886\s+(\d+)/.exec(route.box ?? '')?.[1]);
    if (!(number >= 1 && number <= 8) || out.has(number)) continue;
    // A venue file gives no mark: the talent stands where the place puts its position. (Without it the turret was nowhere.)
    const [homeHorizontal, homeVertical] = place.home(route.ch - 1);
    out.set(number, [route.x ?? homeHorizontal, route.y ?? homeVertical, route.name]);
  }
  return out;
}

/** The gear of each place, calculated one time. */
const cache = new WeakMap<Place, Gear[]>();
/** Gives where each turret, panel, headset and the press feed stand in the place (metres). */
function gearOf(place: Place): Gear[] {
  const was = cache.get(place);
  if (was) return was;
  const marked = marks(place), gear: Gear[] = [];
  const at = (horizontal: number, vertical: number) => place.toWorld(...place.clamp(horizontal, vertical));
  for (const [line, [horizontal, vertical, name]] of marked) { const [worldHorizontal, worldDepth] = place.toWorld(horizontal, vertical); gear.push({ kind: 'STN', number: line, worldHorizontal, worldDepth, name }); }
  // The panels of a sport where the game needs them. The headsets of the Olympic fields all around.
  const placed = SPORTS.has(place.key) ? [...SPORT_PANELS, ...(OLYMPIC.has(place.key) ? OLYMPIC_PANELS : [])] : [];
  placed.forEach(([horizontal, vertical, name], index) => { const [worldHorizontal, worldDepth] = at(horizontal, vertical); gear.push({ kind: 'PNL', number: index + 1, worldHorizontal, worldDepth, name }); });
  if (OLYMPIC.has(place.key)) for (let index = 0; index < 8; index++) {
    const angle = ((index + 0.5) / 8) * Math.PI * 2, [worldHorizontal, worldDepth] = at(Math.sin(angle) * 0.78, Math.cos(angle) * 0.78);
    gear.push({ kind: 'HS', number: index + 1, worldHorizontal, worldDepth, name: `HS ${index + 1}` });
  }
  // The desk: the other gear in one row across the near edge of what shows.
  const desk: Gear[] = [
    ...LINES.filter((line) => !marked.has(line)).map((line) => ({ kind: 'STN' as const, number: line, worldHorizontal: 0, worldDepth: 0, name: `STN ${line}` })),
    ...LINES.filter((number) => number > placed.length).map((number) => ({ kind: 'PNL' as const, number, worldHorizontal: 0, worldDepth: 0, name: `PNL ${number}` })),
  ];
  const acrossValues = place.fit.map((point) => point[0]), depthValues = place.fit.map((point) => point[2]);
  const [leftmost, rightmost, nearest, farthest] = [Math.min(...acrossValues), Math.max(...acrossValues), Math.min(...depthValues), Math.max(...depthValues)];
  const span = (rightmost - leftmost) * 0.7, step = span / Math.max(1, desk.length - 1);
  desk.forEach((gear, index) => { gear.worldHorizontal = (leftmost + rightmost) / 2 - span / 2 + index * step; gear.worldDepth = nearest + (farthest - nearest) * 0.04; });
  gear.push(...desk);
  // The press feed: an output that each place has, at its near left corner (its real location is for the editor).
  gear.push({ kind: 'PRESS', number: 0, worldHorizontal: leftmost + (rightmost - leftmost) * 0.06, worldDepth: nearest + (farthest - nearest) * 0.04, name: 'PRESS' });
  cache.set(place, gear);
  return gear;
}

/** Draws a headset on the screen: the band, two cups and the boom, `s` pixels across, its middle at (x, y). */
export function headsetIcon(context: CanvasRenderingContext2D, horizontal: number, vertical: number, size: number, ink: string, lamp?: string): void {
  context.save();
  context.lineCap = 'round'; context.strokeStyle = ink; context.lineWidth = Math.max(1, size * 0.12);
  context.beginPath(); context.arc(horizontal, vertical, size * 0.42, Math.PI * 1.08, Math.PI * 1.92); context.stroke();
  context.fillStyle = '#111316';
  for (const side of [-1, 1]) { context.beginPath(); context.ellipse(horizontal + side * size * 0.42, vertical + size * 0.05, size * 0.16, size * 0.24, 0, 0, Math.PI * 2); context.fill(); context.stroke(); }
  context.lineWidth = Math.max(1, size * 0.08);
  context.beginPath(); context.moveTo(horizontal - size * 0.42, vertical + size * 0.2); context.quadraticCurveTo(horizontal - size * 0.3, vertical + size * 0.55, horizontal - size * 0.02, vertical + size * 0.5); context.stroke();
  context.beginPath(); context.arc(horizontal - size * 0.02, vertical + size * 0.5, size * 0.07, 0, Math.PI * 2); context.fillStyle = lamp ?? ink; context.fill();
  context.restore();
}

/**
 * Draws a box of gear (props.ts box) with a glow of `blur` pixels in `glow`, as the old shadowBlur did: the box and its
 * shadow from a picture (glow-pics.ts), made one time for its shape on the screen, then its edges again where they are.
 *
 * Why: GPU (Graphics Processing Unit) audit 3.8 (#115): a shadowBlur ran a blur for each lit box in each frame.
 */
function glowGearBox(draw: Draw, worldHorizontal: number, worldDepth: number, width: number, dz: number, baseHeight: number, height: number, top: string, side: string, edge: string, blur: number, glow: string): void {
  const roundedBlur = Math.round(blur);
  if (roundedBlur < 1) { box(draw, worldHorizontal, worldDepth, width, dz, baseHeight, height, top, side, edge); return; }
  const acrossValues = [worldHorizontal - width / 2, worldHorizontal + width / 2], depthValues = [worldDepth - dz / 2, worldDepth + dz / 2], heightValues = [baseHeight, baseHeight + height];
  const points = acrossValues.flatMap((horizontal) => heightValues.flatMap((vertical) => depthValues.map((depth) => draw.project([horizontal, vertical, depth]).map(Math.round))));
  const ax = Math.min(...points.map((point) => point[0]!)), ay = Math.min(...points.map((point) => point[1]!));
  const totalWidth = Math.max(...points.map((point) => point[0]!)) - ax, totalHeight = Math.max(...points.map((point) => point[1]!)) - ay;
  const eye = draw.eye, seen = [eye[2] > depthValues[1]!, eye[2] < depthValues[0]!, eye[0] < acrossValues[0]!, eye[0] > acrossValues[1]!, eye[1] > heightValues[1]!].map(Number).join('');
  const key = `gear|${roundedBlur}|${glow}|${top}|${side}|${edge}|${draw.pixelRatio}|${seen}|${points.map((point) => `${point[0]! - ax},${point[1]! - ay}`).join(';')}`;
  const pad = reach(roundedBlur) + 2;
  const picture = glowPicture(key, totalWidth, totalHeight, pad, glow, roundedBlur, (shadowContext) => {
    const project = (point: V3): [number, number] => { const [horizontal, vertical] = draw.project(point); return [Math.round(horizontal) - ax, Math.round(vertical) - ay]; };
    box({ ...draw, context: shadowContext as CanvasRenderingContext2D, project: project, polygon: (ps, fill, stroke) => {
      shadowContext.beginPath(); ps.forEach((point, index) => { const [screenHorizontal, screenVertical] = project(point); if (index) shadowContext.lineTo(screenHorizontal, screenVertical); else shadowContext.moveTo(screenHorizontal, screenVertical); }); shadowContext.closePath();
      shadowContext.fillStyle = fill; shadowContext.fill(); if (stroke) { shadowContext.strokeStyle = stroke; shadowContext.lineWidth = draw.pixelRatio; shadowContext.stroke(); }
    } }, worldHorizontal, worldDepth, width, dz, baseHeight, height, top, side, edge);
  });
  draw.context.drawImage(picture, ax - pad, ay - pad);
  box(draw, worldHorizontal, worldDepth, width, dz, baseHeight, height, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', edge);
}

/** The names of the gear to write: the labels above the boxes, and the names of who or what each one is for. */
export interface GearSay { labels: Label[]; names: Label[] }

/**
 * Draws the turrets, panels, headsets and the press feed, each under the key of its layer. `depth` gives the distance
 * of a point from the camera (far items first). `press` is the level of the mix of the place (dBFS). Returns where
 * each item is on the screen. Their names go into `say`: the set writes them when all names are known (set-labels.ts).
 *
 * Why: the set calls it each frame after the floor.
 */
export function drawComsGear(draw: Draw, place: Place, depth: (point: V3) => number, say: GearSay, own?: GearStore, press = -120): GearHit[] {
  const state = coms.state, on = coms.online, { context: context, pixelRatio: pixelRatio, colours: colours } = draw, hits: GearHit[] = [];
  const show = (kind: GearKind) => (kind === 'STN' ? shows('tur') : kind === 'PRESS' ? shows('out') : shows('ic'));
  const gear = gearOf(place).filter((unit) => show(unit.kind)).map((unit) => ({ o: unit, z: depth([unit.worldHorizontal, 0, unit.worldDepth]) })).sort((first, second) => second.z - first.z);
  // A unit as big as the columns of the place, so that the gear in a stadium still shows.
  const width = place.radius * 1.5, dz = width * 0.7;
  for (const { o: unit } of gear) {
    const baseHeight = place.ground?.(unit.worldHorizontal, unit.worldDepth) ?? 0, name = nameOf(unit, own);
    if (unit.kind === 'HS') {
      // A headset where its wearer stands: at head height, with a dashed line down to the floor.
      const [footHorizontal, footVertical] = draw.project([unit.worldHorizontal, baseHeight, unit.worldDepth]), [homeHorizontal, homeVertical] = draw.project([unit.worldHorizontal, baseHeight + 1.6, unit.worldDepth]), metres = draw.ppm([unit.worldHorizontal, baseHeight + 1.6, unit.worldDepth]);
      const iconSize = Math.max(10 * pixelRatio, width * metres * 0.9);
      context.save(); context.strokeStyle = colours.off; context.lineWidth = pixelRatio; context.setLineDash([3 * pixelRatio, 3 * pixelRatio]); context.beginPath(); context.moveTo(footHorizontal, footVertical); context.lineTo(homeHorizontal, homeVertical + iconSize * 0.5); context.stroke(); context.restore();
      headsetIcon(context, homeHorizontal, homeVertical, iconSize, on ? colours.ink : colours.off, on ? TALLY.off : colours.off);
      say.names.push({ text: name, horizontal: homeHorizontal, vertical: homeVertical - iconSize * 0.5, anchorHorizontal: homeHorizontal, anchorVertical: homeVertical - iconSize * 0.5, font: draw.font(Math.min(12 * pixelRatio, iconSize * 0.6)), fill: colours.ink, first: false });
      hits.push({ kind: unit.kind, number: unit.number, horizontal: homeHorizontal, vertical: homeVertical, radius: iconSize * 0.7, name, full: name === `HS ${unit.number}` ? `HEADSET ${unit.number}` : `HEADSET ${unit.number}, ${name}` });
      continue;
    }
    let lamp: string, glow = 0;
    if (unit.kind === 'STN') {
      const station = state.stn[unit.number - 1];
      lamp = !on || !station ? colours.off : station.talkback ? TALLY.talkback : station.mic ? TALLY.mic : TALLY.off;
      glow = on && station && station.dbfs > LIVE_DECIBELS ? Math.min(1, (station.dbfs - LIVE_DECIBELS) / 50) : 0;
    } else if (unit.kind === 'PRESS') {
      lamp = press > LIVE_DECIBELS ? TALLY.mic : colours.off;
      glow = press > LIVE_DECIBELS ? Math.min(1, (press - LIVE_DECIBELS) / 50) : 0;
    } else {
      const level = state.src_dbfs[`PNL${unit.number}`] ?? -120;
      lamp = on && level > LIVE_DECIBELS ? TALLY.mic : colours.off;
      glow = on && level > LIVE_DECIBELS ? Math.min(1, (level - LIVE_DECIBELS) / 50) : 0;
    }
    // The turret slopes toward its talent (a low box, a taller back). The panel is upright. The multiplier box is wide and low.
    const boxWidth = unit.kind === 'PRESS' ? width * 2 : width, height = unit.kind === 'STN' ? width * 0.35 : unit.kind === 'PRESS' ? width * 0.5 : width * 0.8;
    glowGearBox(draw, unit.worldHorizontal, unit.worldDepth, boxWidth, dz, baseHeight, height, '#24272b', colours.speaker, glow > 0 ? colours.live : colours.off, glow * 16 * pixelRatio, colours.live);
    // The lamp on its front (on the multiplier box: a row of its outputs), and the name above.
    const [labelHorizontal, labelVertical] = draw.project([unit.worldHorizontal, baseHeight + height * 0.6, unit.worldDepth - dz / 2]), metres = draw.ppm([unit.worldHorizontal, baseHeight + height, unit.worldDepth]);
    const jacks = unit.kind === 'PRESS' ? [-0.6, -0.3, 0, 0.3, 0.6].map((offset) => draw.project([unit.worldHorizontal + offset * boxWidth * 0.5, baseHeight + height * 0.5, unit.worldDepth - dz / 2])) : [[labelHorizontal, labelVertical] as [number, number]];
    for (const [jackHorizontal, jackVertical] of jacks) {
      context.beginPath(); context.arc(jackHorizontal, jackVertical, Math.max(2 * pixelRatio, width * metres * 0.12), 0, Math.PI * 2);
      context.fillStyle = lamp; context.fill(); context.strokeStyle = '#000'; context.lineWidth = pixelRatio * 0.6; context.stroke();
    }
    const [topHorizontal, ty] = draw.project([unit.worldHorizontal, baseHeight + height, unit.worldDepth]);
    // The announcer of each turret has a headset. It lies on the turret.
    if (unit.kind === 'STN') headsetIcon(context, topHorizontal, ty - width * metres * 0.25, Math.max(9 * pixelRatio, width * metres * 0.7), colours.ink, lamp);
    const labelFont = draw.font(Math.min(13 * pixelRatio, width * metres * 0.45)), top = unit.kind === 'STN' ? ty - width * metres * 0.65 : ty;
    const kinds = gearLabel(unit);
    say.labels.push({ text: kinds[0], kinds, horizontal: topHorizontal, vertical: top - 2 * pixelRatio, anchorHorizontal: topHorizontal, anchorVertical: top, font: labelFont, fill: colours.ink, first: false });
    const own0 = unit.kind === 'STN' ? `STN ${unit.number}` : unit.kind === 'PNL' ? `PNL ${unit.number}` : 'PRESS';
    if (name !== own0) say.names.push({ text: name, horizontal: labelHorizontal, vertical: labelVertical + width * metres * 0.2, anchorHorizontal: labelHorizontal, anchorVertical: labelVertical, font: labelFont, fill: colours.ink, first: false, under: true });
    hits.push({ kind: unit.kind, number: unit.number, horizontal: topHorizontal, vertical: ty, radius: Math.max(12 * pixelRatio, boxWidth * metres * 0.7), name, full: name === own0 || name === kinds[0] ? kinds[0] : `${kinds[0]}, ${name}` });
  }
  return hits;
}

/** Polls the intercom while the canvas shows. Why: the lamps follow the intercom. */
export function watchComsGear(element: Element): void { coms.watch(element); }
