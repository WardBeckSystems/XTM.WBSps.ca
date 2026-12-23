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
import { glowPic, reach } from './glow-pics';
import type { Label } from './set-labels';
import { patchOf } from './pick';
import { coms, LINES } from '../../../COMS.WBSps.ca/web/coms';
import { shows } from './layers';
import type { GearStore } from './editor';

/** The level in dBFS above which a box glows. */
const LIVE_DB = -50;
/** The colours of the M755: RED while the microphone is on (on air), yellow while it talks back, green when off (user, 2026-12-12). */
const TALLY = { mic: '#ef4444', talkback: '#facc15', off: '#22c55e' };

/** The kinds of gear: turret, panel, headset, press feed. */
export type GearKind = 'STN' | 'PNL' | 'HS' | 'PRESS';
/** One item of gear and where it stands (metres). */
interface Gear { kind: GearKind; n: number; X: number; Z: number; name: string }
/** Gives the id of an item of gear in the GearStore and the editor: STN3, PNL1, HS4, PRESS. */
export const gearId = (g: { kind: GearKind; n: number }) => (g.kind === 'PRESS' ? 'PRESS' : `${g.kind}${g.n}`);
/** Gives the model and the kind of an item of gear, for the title of the editor. */
export const gearTitle = (g: { kind: GearKind; n: number }) => ({ STN: `M7886 ${g.n} ANNOUNCER TURRET`, PNL: `M7880 ${g.n} LINE PANEL`, HS: `HEADSET ${g.n} (BELTPACK)`, PRESS: 'PRESS FEED (MULT BOX)' })[g.kind];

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
const comsName = (k: string): string => {
  const now = performance.now();
  if (now - namesAt > 1000) {
    namesAt = now;
    try { comsNames = JSON.parse(localStorage.getItem('xtm.coms.names') ?? '{}') ?? {}; } catch { comsNames = {}; }
  }
  return comsNames[k] ?? '';
};
/**
 * Gives the label above a turret or panel: ANNOUNCER and the name of the turret, or the name of the panel. The number
 * shows only when there is no name (user, 2026-12-12: "these should show up as announcer and the name of the panel").
 * The three are from long to short: ANNOUNCER 1, ANN 1; a name from the user goes last. Why: where the row is too narrow
 * for the long ones, all the gear of the place takes the same shorter kind (set-labels.ts labelsNear).
 */
const gearLabel = (o: { kind: GearKind; n: number }): [string, string, string] => {
  const nm = comsName(`${o.kind}${o.n}`);
  if (o.kind === 'STN') return [`ANNOUNCER ${nm || o.n}`, `ANN ${nm || o.n}`, `ANN ${o.n}`];
  if (o.kind === 'PNL') return [nm || `PANEL ${o.n}`, nm || `PNL ${o.n}`, `PNL ${o.n}`];
  return ['PRESS FEED', 'PRESS', 'PRESS'];
};

/** Gives the name of an item of gear: the name from the user (the editor), else its own. */
const nameOf = (o: Gear, own?: GearStore) => own?.of(gearId(o)).name || o.name;
/** An item of gear on the screen. Why: the editor and the pointer find gear with it. */
/** (`full`: its whole name, for the tooltip and the accessible name, as its label can be short.) */
export interface GearHit { kind: GearKind; n: number; x: number; y: number; r: number; name: string; full: string }

/** Gives the turrets on the marks of their talent in this place: n → [pan x, pan y, the talent]. */
function marks(place: Place): Map<number, [number, number, string]> {
  const [rack, key] = place.store ? place.store.split('.') : ['venue', place.key];
  const out = new Map<number, [number, number, string]>();
  for (const r of patchOf(rack!, key!)) {
    const n = Number(/^M7886\s+(\d+)/.exec(r.box ?? '')?.[1]);
    if (!(n >= 1 && n <= 8) || out.has(n)) continue;
    // A venue file gives no mark: the talent stands where the place puts its position. (Without it the turret was nowhere.)
    const [hx, hy] = place.home(r.ch - 1);
    out.set(n, [r.x ?? hx, r.y ?? hy, r.name]);
  }
  return out;
}

/** The gear of each place, calculated one time. */
const cache = new WeakMap<Place, Gear[]>();
/** Gives where each turret, panel, headset and the press feed stand in the place (metres). */
function gearOf(place: Place): Gear[] {
  const was = cache.get(place);
  if (was) return was;
  const m = marks(place), gear: Gear[] = [];
  const at = (x: number, y: number) => place.toWorld(...place.clamp(x, y));
  for (const [n, [x, y, name]] of m) { const [X, Z] = place.toWorld(x, y); gear.push({ kind: 'STN', n, X, Z, name }); }
  // The panels of a sport where the game needs them. The headsets of the Olympic fields all around.
  const placed = SPORTS.has(place.key) ? [...SPORT_PANELS, ...(OLYMPIC.has(place.key) ? OLYMPIC_PANELS : [])] : [];
  placed.forEach(([x, y, name], i) => { const [X, Z] = at(x, y); gear.push({ kind: 'PNL', n: i + 1, X, Z, name }); });
  if (OLYMPIC.has(place.key)) for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, [X, Z] = at(Math.sin(a) * 0.78, Math.cos(a) * 0.78);
    gear.push({ kind: 'HS', n: i + 1, X, Z, name: `HS ${i + 1}` });
  }
  // The desk: the other gear in one row across the near edge of what shows.
  const desk: Gear[] = [
    ...LINES.filter((n) => !m.has(n)).map((n) => ({ kind: 'STN' as const, n, X: 0, Z: 0, name: `STN ${n}` })),
    ...LINES.filter((n) => n > placed.length).map((n) => ({ kind: 'PNL' as const, n, X: 0, Z: 0, name: `PNL ${n}` })),
  ];
  const xs = place.fit.map((p) => p[0]), zs = place.fit.map((p) => p[2]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const span = (x1 - x0) * 0.7, step = span / Math.max(1, desk.length - 1);
  desk.forEach((g, i) => { g.X = (x0 + x1) / 2 - span / 2 + i * step; g.Z = z0 + (z1 - z0) * 0.04; });
  gear.push(...desk);
  // The press feed: an output that each place has, at its near left corner (its real location is for the editor).
  gear.push({ kind: 'PRESS', n: 0, X: x0 + (x1 - x0) * 0.06, Z: z0 + (z1 - z0) * 0.04, name: 'PRESS' });
  cache.set(place, gear);
  return gear;
}

/** Draws a headset on the screen: the band, two cups and the boom, `s` pixels across, its middle at (x, y). */
export function headsetIcon(g: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string, lamp?: string): void {
  g.save();
  g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = Math.max(1, s * 0.12);
  g.beginPath(); g.arc(x, y, s * 0.42, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  g.fillStyle = '#111316';
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(x + sx * s * 0.42, y + s * 0.05, s * 0.16, s * 0.24, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
  g.lineWidth = Math.max(1, s * 0.08);
  g.beginPath(); g.moveTo(x - s * 0.42, y + s * 0.2); g.quadraticCurveTo(x - s * 0.3, y + s * 0.55, x - s * 0.02, y + s * 0.5); g.stroke();
  g.beginPath(); g.arc(x - s * 0.02, y + s * 0.5, s * 0.07, 0, Math.PI * 2); g.fillStyle = lamp ?? ink; g.fill();
  g.restore();
}

/**
 * Draws a box of gear (props.ts box) with a glow of `blur` pixels in `glow`, as the old shadowBlur did: the box and its
 * shadow from a picture (glow-pics.ts), made one time for its shape on the screen, then its edges again where they are.
 *
 * Why: GPU (Graphics Processing Unit) audit 3.8 (#115): a shadowBlur ran a blur for each lit box in each frame.
 */
function glowGearBox(d: Draw, X: number, Z: number, w: number, dz: number, y0: number, h: number, top: string, side: string, edge: string, blur: number, glow: string): void {
  const b = Math.round(blur);
  if (b < 1) { box(d, X, Z, w, dz, y0, h, top, side, edge); return; }
  const xs = [X - w / 2, X + w / 2], zs = [Z - dz / 2, Z + dz / 2], ys = [y0, y0 + h];
  const pts = xs.flatMap((x) => ys.flatMap((y) => zs.map((z) => d.P([x, y, z]).map(Math.round))));
  const ax = Math.min(...pts.map((p) => p[0]!)), ay = Math.min(...pts.map((p) => p[1]!));
  const W = Math.max(...pts.map((p) => p[0]!)) - ax, H = Math.max(...pts.map((p) => p[1]!)) - ay;
  const e = d.eye, seen = [e[2] > zs[1]!, e[2] < zs[0]!, e[0] < xs[0]!, e[0] > xs[1]!, e[1] > ys[1]!].map(Number).join('');
  const key = `gear|${b}|${glow}|${top}|${side}|${edge}|${d.dpr}|${seen}|${pts.map((p) => `${p[0]! - ax},${p[1]! - ay}`).join(';')}`;
  const pad = reach(b) + 2;
  const pic = glowPic(key, W, H, pad, glow, b, (q) => {
    const P = (v: V3): [number, number] => { const [x, y] = d.P(v); return [Math.round(x) - ax, Math.round(y) - ay]; };
    box({ ...d, g: q as CanvasRenderingContext2D, P, poly: (ps, fill, stroke) => {
      q.beginPath(); ps.forEach((p, i) => { const [sx, sy] = P(p); if (i) q.lineTo(sx, sy); else q.moveTo(sx, sy); }); q.closePath();
      q.fillStyle = fill; q.fill(); if (stroke) { q.strokeStyle = stroke; q.lineWidth = d.dpr; q.stroke(); }
    } }, X, Z, w, dz, y0, h, top, side, edge);
  });
  d.g.drawImage(pic, ax - pad, ay - pad);
  box(d, X, Z, w, dz, y0, h, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', edge);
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
export function drawComsGear(d: Draw, place: Place, depth: (v: V3) => number, say: GearSay, own?: GearStore, press = -120): GearHit[] {
  const s = coms.state, on = coms.online, { g, dpr, c } = d, hits: GearHit[] = [];
  const show = (k: GearKind) => (k === 'STN' ? shows('tur') : k === 'PRESS' ? shows('out') : shows('ic'));
  const gear = gearOf(place).filter((o) => show(o.kind)).map((o) => ({ o, z: depth([o.X, 0, o.Z]) })).sort((a, b) => b.z - a.z);
  // A unit as big as the columns of the place, so that the gear in a stadium still shows.
  const w = place.r * 1.5, dz = w * 0.7;
  for (const { o } of gear) {
    const y0 = place.ground?.(o.X, o.Z) ?? 0, name = nameOf(o, own);
    if (o.kind === 'HS') {
      // A headset where its wearer stands: at head height, with a dashed line down to the floor.
      const [fx, fy] = d.P([o.X, y0, o.Z]), [hx, hy] = d.P([o.X, y0 + 1.6, o.Z]), m = d.ppm([o.X, y0 + 1.6, o.Z]);
      const sz = Math.max(10 * dpr, w * m * 0.9);
      g.save(); g.strokeStyle = c.off; g.lineWidth = dpr; g.setLineDash([3 * dpr, 3 * dpr]); g.beginPath(); g.moveTo(fx, fy); g.lineTo(hx, hy + sz * 0.5); g.stroke(); g.restore();
      headsetIcon(g, hx, hy, sz, on ? c.ink : c.off, on ? TALLY.off : c.off);
      say.names.push({ text: name, horizontal: hx, vertical: hy - sz * 0.5, anchorHorizontal: hx, anchorVertical: hy - sz * 0.5, font: d.font(Math.min(12 * dpr, sz * 0.6)), fill: c.ink, first: false });
      hits.push({ kind: o.kind, n: o.n, x: hx, y: hy, r: sz * 0.7, name, full: name === `HS ${o.n}` ? `HEADSET ${o.n}` : `HEADSET ${o.n}, ${name}` });
      continue;
    }
    let lamp: string, glow = 0;
    if (o.kind === 'STN') {
      const t = s.stn[o.n - 1];
      lamp = !on || !t ? c.off : t.talkback ? TALLY.talkback : t.mic ? TALLY.mic : TALLY.off;
      glow = on && t && t.dbfs > LIVE_DB ? Math.min(1, (t.dbfs - LIVE_DB) / 50) : 0;
    } else if (o.kind === 'PRESS') {
      lamp = press > LIVE_DB ? TALLY.mic : c.off;
      glow = press > LIVE_DB ? Math.min(1, (press - LIVE_DB) / 50) : 0;
    } else {
      const lv = s.src_dbfs[`PNL${o.n}`] ?? -120;
      lamp = on && lv > LIVE_DB ? TALLY.mic : c.off;
      glow = on && lv > LIVE_DB ? Math.min(1, (lv - LIVE_DB) / 50) : 0;
    }
    // The turret slopes toward its talent (a low box, a taller back). The panel is upright. The multiplier box is wide and low.
    const bw = o.kind === 'PRESS' ? w * 2 : w, h = o.kind === 'STN' ? w * 0.35 : o.kind === 'PRESS' ? w * 0.5 : w * 0.8;
    glowGearBox(d, o.X, o.Z, bw, dz, y0, h, '#24272b', c.spk, glow > 0 ? c.live : c.off, glow * 16 * dpr, c.live);
    // The lamp on its front (on the multiplier box: a row of its outputs), and the name above.
    const [lx, ly] = d.P([o.X, y0 + h * 0.6, o.Z - dz / 2]), m = d.ppm([o.X, y0 + h, o.Z]);
    const jacks = o.kind === 'PRESS' ? [-0.6, -0.3, 0, 0.3, 0.6].map((k) => d.P([o.X + k * bw * 0.5, y0 + h * 0.5, o.Z - dz / 2])) : [[lx, ly] as [number, number]];
    for (const [jx, jy] of jacks) {
      g.beginPath(); g.arc(jx, jy, Math.max(2 * dpr, w * m * 0.12), 0, Math.PI * 2);
      g.fillStyle = lamp; g.fill(); g.strokeStyle = '#000'; g.lineWidth = dpr * 0.6; g.stroke();
    }
    const [tx, ty] = d.P([o.X, y0 + h, o.Z]);
    // The announcer of each turret has a headset. It lies on the turret.
    if (o.kind === 'STN') headsetIcon(g, tx, ty - w * m * 0.25, Math.max(9 * dpr, w * m * 0.7), c.ink, lamp);
    const lf = d.font(Math.min(13 * dpr, w * m * 0.45)), top = o.kind === 'STN' ? ty - w * m * 0.65 : ty;
    const kinds = gearLabel(o);
    say.labels.push({ text: kinds[0], kinds, horizontal: tx, vertical: top - 2 * dpr, anchorHorizontal: tx, anchorVertical: top, font: lf, fill: c.ink, first: false });
    const own0 = o.kind === 'STN' ? `STN ${o.n}` : o.kind === 'PNL' ? `PNL ${o.n}` : 'PRESS';
    if (name !== own0) say.names.push({ text: name, horizontal: lx, vertical: ly + w * m * 0.2, anchorHorizontal: lx, anchorVertical: ly, font: lf, fill: c.ink, first: false, under: true });
    hits.push({ kind: o.kind, n: o.n, x: tx, y: ty, r: Math.max(12 * dpr, bw * m * 0.7), name, full: name === own0 || name === kinds[0] ? kinds[0] : `${kinds[0]}, ${name}` });
  }
  return hits;
}

/** Polls the intercom while the canvas shows. Why: the lamps follow the intercom. */
export function watchComsGear(el: Element): void { coms.watch(el); }
