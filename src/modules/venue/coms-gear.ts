/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The intercom in the place (user, 2026-12-12: "i would like to see the intercom panels and turrets in the
 * visualizer"): the eight M7886 announcer turrets (STN n) and the eight M7880 line panels (PNL n) of the INTERCOM tab
 * (COMS.WBSps.ca), drawn on the floor as small desk boxes.
 *
 *   a turret   on its talent's mark when the placement gives one (Placements.WBSps.ca, a patch row's box "M7886 n"),
 *              else at the production desk. Its lamp is its M755 tally: red while its mic is on, yellow while it
 *              talks back, green while off; the box glows while its mix carries sound.
 *   a panel    at the production desk, beside the turrets left over; its lamp green while its own voice (PNL n on
 *              the matrix) is there.
 *
 * The production desk is a row across the near edge of the place (the camera's side). Polls /api/coms only while the
 * set is on screen (coms.watch).
 *
 * At every sport (user, 2026-12-12: "at all sports one on the near side 1 on the far side, one in the home one in the
 * away team and then referee box as well"): M7880 1-5 stand there, NEAR SIDE, FAR SIDE, HOME bench, AWAY bench, REF
 * BOX. At the Olympic fields ("headsets placed all over with panels all over") M7880 6-8 stand at the far corners and
 * the far end, and eight headsets (beltpacks, HS 1-8) round the field of play.
 *
 * Every announcer turret has its headset on it ("the announcers should always have a headset with them").
 *
 * The PRESS FEED (user, 2026-12-12: "every places should have the ability to have a press feed", "this is a default
 * output all the time", "all venues have one... where it is is another story"): the mult box of the place's mix, an
 * output, drawn with the OUTPUTS at the near corner of every place, lit by what the place's mix carries.
 *
 * Each is drawn under its layer's key (layers.ts) and named, or given a headset, by the channel editor (editor.ts).
 */

import type { Draw, Place, V3 } from './set';
import { box } from './props';
import { patchOf } from './pick';
import { coms, LINES } from '../../../COMS.WBSps.ca/web/coms';
import { shows } from './layers';
import type { GearStore } from './editor';

const LIVE_DB = -50;
/** the M755's colours: RED while the mic is on (on air), yellow talking back, green off (user, 2026-12-12) */
const TALLY = { mic: '#ef4444', talkback: '#facc15', off: '#22c55e' };

export type GearKind = 'STN' | 'PNL' | 'HS' | 'PRESS';
interface Gear { kind: GearKind; n: number; X: number; Z: number; name: string }
/** a gear's id in the GearStore and the editor: STN3, PNL1, HS4, PRESS */
export const gearId = (g: { kind: GearKind; n: number }) => (g.kind === 'PRESS' ? 'PRESS' : `${g.kind}${g.n}`);
/** the gear's model and what it is, for the editor's title */
export const gearTitle = (g: { kind: GearKind; n: number }) => ({ STN: `M7886 ${g.n} ANNOUNCER TURRET`, PNL: `M7880 ${g.n} LINE PANEL`, HS: `HEADSET ${g.n} (BELTPACK)`, PRESS: 'PRESS FEED (MULT BOX)' })[g.kind];

/** the places that are a sport, and of them the Olympic fields (every SPORTS field, the sports' own racks) */
const SPORTS = new Set(['stadium', 'arena', 'hockey', 'tennis', 'pingpong', 'boxing', 'swimming', 'bobsleigh', 'sports']);
const OLYMPIC = new Set(['hockey', 'tennis', 'pingpong', 'boxing', 'swimming', 'bobsleigh', 'sports']);
/** the five intercom panels of every sport, on the pan (x, y; y = 1 the far side) */
const SPORT_PANELS: [number, number, string][] = [[0, -0.96, 'NEAR SID'], [0, 0.96, 'FAR SIDE'], [-0.55, -0.82, 'HOME'], [0.55, -0.82, 'AWAY'], [-0.96, -0.2, 'REF BOX']];
const OLYMPIC_PANELS: [number, number, string][] = [[-0.7, 0.7, 'FAR L'], [0.7, 0.7, 'FAR R'], [0.96, -0.2, 'FAR END']];

/** the INTERCOM's own names of its turrets and panels (COMS.WBSps.ca: typed on their screens, `xtm.coms.names`,
 *  STN<n> / PNL<n>), read again at most once a second */
let comsNames: Record<string, string> = {}, namesAt = 0;
const comsName = (k: string): string => {
  const now = performance.now();
  if (now - namesAt > 1000) {
    namesAt = now;
    try { comsNames = JSON.parse(localStorage.getItem('xtm.coms.names') ?? '{}') ?? {}; } catch { comsNames = {}; }
  }
  return comsNames[k] ?? '';
};
/** what stands over a turret or panel (user, 2026-12-12: "these should show up as announcer and the name of the
 *  panel"): ANNOUNCER and the turret's name, the panel's own name; their numbers only while unnamed */
const gearLabel = (o: { kind: GearKind; n: number }): string => {
  if (o.kind === 'STN') { const nm = comsName(`STN${o.n}`); return nm ? `ANNOUNCER ${nm}` : `ANNOUNCER ${o.n}`; }
  if (o.kind === 'PNL') return comsName(`PNL${o.n}`) || `PANEL ${o.n}`;
  return 'PRESS FEED';
};

/** a gear's name: the user's (the editor), else its own */
const nameOf = (o: Gear, own?: GearStore) => own?.of(gearId(o)).name || o.name;
/** what the editor and the hand find: a gear on the screen */
export interface GearHit { kind: GearKind; n: number; x: number; y: number; r: number; name: string }

/** the turrets on their talent's marks in this place: n → [pan x, pan y, the talent] */
function marks(place: Place): Map<number, [number, number, string]> {
  const [rack, key] = place.store ? place.store.split('.') : ['venue', place.key];
  const out = new Map<number, [number, number, string]>();
  for (const r of patchOf(rack!, key!)) {
    const n = Number(/^M7886\s+(\d+)/.exec(r.box ?? '')?.[1]);
    if (n >= 1 && n <= 8 && !out.has(n)) out.set(n, [r.x, r.y, r.name]);
  }
  return out;
}

const cache = new WeakMap<Place, Gear[]>();
/** where each turret and panel stands in the place (metres) */
function gearOf(place: Place): Gear[] {
  const was = cache.get(place);
  if (was) return was;
  const m = marks(place), gear: Gear[] = [];
  const at = (x: number, y: number) => place.toWorld(...place.clamp(x, y));
  for (const [n, [x, y, name]] of m) { const [X, Z] = place.toWorld(x, y); gear.push({ kind: 'STN', n, X, Z, name }); }
  // a sport's panels where the game needs them; the Olympic fields' headsets all round
  const placed = SPORTS.has(place.key) ? [...SPORT_PANELS, ...(OLYMPIC.has(place.key) ? OLYMPIC_PANELS : [])] : [];
  placed.forEach(([x, y, name], i) => { const [X, Z] = at(x, y); gear.push({ kind: 'PNL', n: i + 1, X, Z, name }); });
  if (OLYMPIC.has(place.key)) for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, [X, Z] = at(Math.sin(a) * 0.78, Math.cos(a) * 0.78);
    gear.push({ kind: 'HS', n: i + 1, X, Z, name: `HS ${i + 1}` });
  }
  // the desk: the rest in one row across the near edge of what shows
  const desk: Gear[] = [
    ...LINES.filter((n) => !m.has(n)).map((n) => ({ kind: 'STN' as const, n, X: 0, Z: 0, name: `STN ${n}` })),
    ...LINES.filter((n) => n > placed.length).map((n) => ({ kind: 'PNL' as const, n, X: 0, Z: 0, name: `PNL ${n}` })),
  ];
  const xs = place.fit.map((p) => p[0]), zs = place.fit.map((p) => p[2]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const span = (x1 - x0) * 0.7, step = span / Math.max(1, desk.length - 1);
  desk.forEach((g, i) => { g.X = (x0 + x1) / 2 - span / 2 + i * step; g.Z = z0 + (z1 - z0) * 0.04; });
  gear.push(...desk);
  // the press feed: an output every place has, at its near left corner (where it really is: the editor's story)
  gear.push({ kind: 'PRESS', n: 0, X: x0 + (x1 - x0) * 0.06, Z: z0 + (z1 - z0) * 0.04, name: 'PRESS' });
  cache.set(place, gear);
  return gear;
}

/** a headset on the screen: the band, two cups and the boom, `s` pixels across, its middle at (x, y) */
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

/** Paint the turrets, panels, headsets and the press feed, each under its layer's key; `depth` is a point's distance
 *  from the camera (far ones first), `press` the level of the place's mix (dBFS). Returns where each landed. */
export function drawComsGear(d: Draw, place: Place, depth: (v: V3) => number, own?: GearStore, press = -120): GearHit[] {
  const s = coms.s, on = coms.online, { g, dpr, c } = d, hits: GearHit[] = [];
  const show = (k: GearKind) => (k === 'STN' ? shows('tur') : k === 'PRESS' ? shows('out') : shows('ic'));
  const gear = gearOf(place).filter((o) => show(o.kind)).map((o) => ({ o, z: depth([o.X, 0, o.Z]) })).sort((a, b) => b.z - a.z);
  // a unit as big as the place's own columns, so a stadium's still shows
  const w = place.r * 1.5, dz = w * 0.7;
  for (const { o } of gear) {
    const y0 = place.ground?.(o.X, o.Z) ?? 0, name = nameOf(o, own);
    if (o.kind === 'HS') {
      // a headset where its wearer stands: head high, a dashed line down to the floor
      const [fx, fy] = d.P([o.X, y0, o.Z]), [hx, hy] = d.P([o.X, y0 + 1.6, o.Z]), m = d.ppm([o.X, y0 + 1.6, o.Z]);
      const sz = Math.max(10 * dpr, w * m * 0.9);
      g.save(); g.strokeStyle = c.off; g.lineWidth = dpr; g.setLineDash([3 * dpr, 3 * dpr]); g.beginPath(); g.moveTo(fx, fy); g.lineTo(hx, hy + sz * 0.5); g.stroke(); g.restore();
      headsetIcon(g, hx, hy, sz, on ? c.ink : c.off, on ? TALLY.off : c.off);
      g.fillStyle = c.ink; g.font = d.font(Math.min(12 * dpr, sz * 0.6)); g.textAlign = 'center'; g.textBaseline = 'bottom';
      g.fillText(name, hx, hy - sz * 0.5);
      hits.push({ kind: o.kind, n: o.n, x: hx, y: hy, r: sz * 0.7, name });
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
    // the turret sloped toward its talent (a low box, a taller back), the panel upright, the mult box wide and low
    const bw = o.kind === 'PRESS' ? w * 2 : w, h = o.kind === 'STN' ? w * 0.35 : o.kind === 'PRESS' ? w * 0.5 : w * 0.8;
    g.shadowColor = c.live; g.shadowBlur = glow * 16 * dpr;
    box(d, o.X, o.Z, bw, dz, y0, h, '#24272b', c.spk, glow > 0 ? c.live : c.off);
    g.shadowBlur = 0;
    // the lamp on its front (the mult box: a row of its outputs), the name above
    const [lx, ly] = d.P([o.X, y0 + h * 0.6, o.Z - dz / 2]), m = d.ppm([o.X, y0 + h, o.Z]);
    const jacks = o.kind === 'PRESS' ? [-0.6, -0.3, 0, 0.3, 0.6].map((k) => d.P([o.X + k * bw * 0.5, y0 + h * 0.5, o.Z - dz / 2])) : [[lx, ly] as [number, number]];
    for (const [jx, jy] of jacks) {
      g.beginPath(); g.arc(jx, jy, Math.max(2 * dpr, w * m * 0.12), 0, Math.PI * 2);
      g.fillStyle = lamp; g.fill(); g.strokeStyle = '#000'; g.lineWidth = dpr * 0.6; g.stroke();
    }
    const [tx, ty] = d.P([o.X, y0 + h, o.Z]);
    // every turret's announcer has a headset: it lies on the turret
    if (o.kind === 'STN') headsetIcon(g, tx, ty - w * m * 0.25, Math.max(9 * dpr, w * m * 0.7), c.ink, lamp);
    g.fillStyle = c.ink; g.font = d.font(Math.min(13 * dpr, w * m * 0.45)); g.textAlign = 'center'; g.textBaseline = 'bottom';
    const top = o.kind === 'STN' ? ty - w * m * 0.65 : ty;
    g.fillText(gearLabel(o), tx, top - 2 * dpr);
    const own0 = o.kind === 'STN' ? `STN ${o.n}` : o.kind === 'PNL' ? `PNL ${o.n}` : 'PRESS';
    if (name !== own0) { g.textBaseline = 'top'; g.fillText(name, lx, ly + w * m * 0.2); }
    hits.push({ kind: o.kind, n: o.n, x: tx, y: ty, r: Math.max(12 * dpr, bw * m * 0.7), name });
  }
  return hits;
}

/** poll the intercom while the canvas shows */
export function watchComsGear(el: Element): void { coms.watch(el); }
