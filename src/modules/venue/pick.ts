/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The picked places (user, 2026-12-09: "a place and a sports placements … that is very very fast to choose from"):
 * SPORTS (every Olympic field of play, Placements.WBSps.ca, a file each) and PLACES (anywhere else microphones are:
 * phones, cars, studios, airports, cockpits, dispatch rooms, hydrophones, a rover on Mars …
 * Placements.WBSps.ca). One rack each; its field picked from the footer's drop-up, set out in columns (pickList), one click.
 *
 * A field is data, drawn from it (nothing by hand): its size, its sound (room, hall, heard late, quieter by distance),
 * its floor as shapes in metres round the listener (x across, z ahead), its sixteen home marks and who stands on them.
 * The TAP mixes it (PLACE.STAGE.WBSps.ca/rust/venues, /api/sports, /api/places): the field picked is sent to it, and it
 * keeps where each field's marks were moved. Checked by tools/check-places.mjs.
 */

import { ownInputs } from './inputs';
import type { IntercomShow } from '../../../COMS.WBSps.ca/web/mc3';
import { PlaceView } from './view';
import type { Place, Draw, V3, Colours } from './set';
import { sport, line, listener, smooth, stands, boxStands, type Size } from './sport';

const DAEMON = 'http://localhost:8467';

/** a point on the floor, metres: across (+ right), ahead (+ away from the camera, the listener's front) */
type XZ = [number, number];
/** a colour, or one of the theme's (@seat, @edge, @board, @ink, @field, @glass, @floor, @legend …) */
type Paint = string;

export type Shape =
  | { t: 'rect'; at: XZ; size: XZ; fill?: Paint; stroke?: Paint; w?: number; y?: number }
  | { t: 'poly'; pts: XZ[]; fill?: Paint; stroke?: Paint; w?: number; y?: number }
  | { t: 'line'; pts: XZ[]; stroke: Paint; w?: number; close?: boolean; smooth?: boolean; y?: number }
  | { t: 'circle'; at: XZ; r: number; rz?: number; fill?: Paint; stroke?: Paint; w?: number; y?: number }
  /** a running track's shape: two straights along x, `r` the inside radius of the bends, `width` across the lanes */
  | { t: 'track'; at: XZ; straight: number; r: number; width: number; fill: Paint; infield?: Paint; lanes?: number; stroke?: Paint; along?: 'x' | 'z' }
  /** a block standing on the floor (a table, a platform, a building, a seat) */
  | { t: 'box'; at: XZ; size: XZ; h: number; fill: Paint; top?: Paint; stroke?: Paint; y?: number }
  /** upright faces along a line of points (a net, a wall, glass, a hillside): h high from y */
  | { t: 'wall'; pts: XZ[]; h: number; fill: Paint; stroke?: Paint; y?: number }
  /** a road, a run, a river: a smooth ribbon `width` wide through points */
  | { t: 'path'; pts: XZ[]; width: number; fill: Paint; stroke?: Paint; close?: boolean }
  /** n lanes in a rectangle (dividing lines along x or z) */
  | { t: 'lanes'; at: XZ; size: XZ; n: number; along: 'x' | 'z'; stroke: Paint; w?: number }
  /** a street grid or a chart's lines: every `step` metres across a rectangle */
  | { t: 'grid'; at: XZ; size: XZ; step: number; stroke: Paint; w?: number }
  /** seats round the field (the sport kit's stands): from … to of its size, tiers rising `rise` metres a tier */
  | { t: 'stands'; shape: 'oval' | 'box'; from: number; to: number; tiers: number; rise: number }
  | { t: 'text'; at: XZ; s: string; size: number; fill?: Paint; y?: number };

/** one field (a sport's field of play, a place) */
export interface Field {
  key: string;
  /** on its key in the drop-up and on the M456, 12 letters at most */
  name: string;
  /** its column in the drop-up */
  col: string;
  /** what it is, the listener where (the M456's title) */
  what: string;
  /** half its size across and ahead, metres: as far as the pan reaches (the edge of the circle) */
  half: XZ;
  /** quieter by distance from this many metres (0: never) */
  near?: number;
  /** how much of the room at the listener and at the edge (none: outdoors) */
  room?: XZ | null;
  /** the room a long hall (a barn, a nave, a natatorium) */
  hall?: boolean;
  /** heard late by how far away (false: the mics are wired or radioed in, a map of them) */
  late?: boolean;
  /** the camera's height over the floor, as much of the field's size (0.5 … 2; 1 when not given) */
  cam?: number;
  floor: Shape[];
  /** sixteen marks, the pan's (x, y) −1 … 1 inside the circle, and who stands there (8 letters) */
  home: [number, number, string][];
  /** the whole patch list: the sixteen positions, then (sports) the talent and the athletes (Placements.WBSps.ca) */
  patch?: PatchRow[];
}

export interface Catalogue { columns: string[]; fields: Field[] }

/** one placement's file (Placements.WBSps.ca placements/<rack>.<key>.json): its patch list, then its floor */
export interface PatchRow {
  ch: number; name: string; mic: string; pattern: string; x: number; y: number;
  /** its own source on this map (a flow, or `flow#n` its channel n), instead of the shared set (inputs.ts) */
  src?: string;
  /** past the sixteen positions: where the talent is (ANNOUNCER BOOTH, FIELD LEVEL) or FIELD OF PLAY (an athlete) */
  at?: string; role?: string;
  /** any talent that talks: its announcer turret, M7886 n, THEN the console (user, 2026-12-09) */
  box?: string; to?: string;
}
type PlacementFile = Omit<Field, 'home' | 'patch'> & { rack: string; patch: PatchRow[] };
const FILES = import.meta.glob<PlacementFile>('../../../Placements.WBSps.ca/placements/*.json', { eager: true, import: 'default' });
import INDEX from '../../../Placements.WBSps.ca/index.json';
/** a rack's catalogue from the placements' own files (user, 2026-12-09: "each of these placements is a JSON file",
 *  "in their own repository", "a single file that explains the mic types and the channel names like a patch list") */
export function catalogue(rack: 'sports' | 'places'): Catalogue {
  const ix = (INDEX as unknown as Record<string, { columns: string[]; order: string[] }>)[rack]!;
  const byKey = new Map(Object.values(FILES).filter((f) => f.rack === rack).map((f) => [f.key, f]));
  const fields = ix.order.map((k) => byKey.get(k)).filter((f): f is PlacementFile => !!f).map(({ patch, rack: _r, ...f }) => ({
    ...f, home: patch.slice(0, 16).map((p) => [p.x, p.y, p.name] as [number, number, string]), patch,
  }));
  return { columns: ix.columns, fields };
}

/** a placement's intercom show by its rack and key (tools/intercom-shows.mjs in Placements.WBSps.ca), if it has one */
const SHOWS = import.meta.glob<{ key: string; intercom: IntercomShow }>('../../../Placements.WBSps.ca/shows/*.json', { eager: true, import: 'default' });
export function showOf(rack: string, key: string): IntercomShow | null {
  return (Object.values(FILES).find((f) => f.rack === rack && f.key === key) as { intercom?: IntercomShow } | undefined)?.intercom
    // the sports with racks of their own (HOCKEY, TENNIS …): their show alone (Placements.WBSps.ca/shows)
    ?? Object.values(SHOWS).find((f) => f.key === key)?.intercom ?? null;
}

/** a placement's whole patch list by its rack and key (venue.<key> for the PLACE.* venues), for the schematic */
export function patchOf(rack: string, key: string): PatchRow[] {
  return Object.values(FILES).find((f) => f.rack === rack && f.key === key)?.patch ?? [];
}

/** the drawing's size: every field fits a floor about this many metres across */
const SPAN = 12;

/** a field → the place the set draws */
export function placeOf(key: 'sports' | 'places', f: Field): Place {
  const k = SPAN / Math.max(f.half[0], f.half[1]);
  // how far the floor reaches (stands, hills, a chart), metres
  const pts: XZ[] = [];
  for (const s of f.floor) {
    if ('pts' in s) pts.push(...s.pts);
    if ('at' in s && 'size' in s && s.t !== 'text') pts.push([s.at[0] - s.size[0] / 2, s.at[1] - s.size[1] / 2], [s.at[0] + s.size[0] / 2, s.at[1] + s.size[1] / 2]);
    if (s.t === 'circle') pts.push([s.at[0] - s.r, s.at[1] - (s.rz ?? s.r)], [s.at[0] + s.r, s.at[1] + (s.rz ?? s.r)]);
    if (s.t === 'track') { const a = s.straight / 2 + s.r + s.width, b = s.r + s.width; pts.push(s.along === 'z' ? [s.at[0] - b, s.at[1] - a] : [s.at[0] - a, s.at[1] - b], s.along === 'z' ? [s.at[0] + b, s.at[1] + a] : [s.at[0] + a, s.at[1] + b]); }
    if (s.t === 'stands') pts.push([-f.half[0] * s.to, -f.half[1] * s.to], [f.half[0] * s.to, f.half[1] * s.to]);
  }
  pts.push([-f.half[0], -f.half[1]], [f.half[0], f.half[1]]);
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
  const z0 = Math.min(...pts.map((p) => p[1])), z1 = Math.max(...pts.map((p) => p[1]));
  // far bigger than the field (a map round its mics): kept to three times it
  const cap = (v: number, h: number) => Math.max(-3 * h, Math.min(3 * h, v));
  const S: Size = { A: f.half[0] * k, B: f.half[1] * k, ZC: 14 + Math.max(0, -cap(z0, f.half[1]) * k - 13), real: [f.half[0], f.half[1]], near: f.near || undefined };
  const W = (x: number, z: number, y = 0): V3 => [x * k, y * k, S.ZC + z * k];
  const tall = Math.max(...f.floor.map((s) => ('h' in s ? s.h + (s.y ?? 0) : 0)), 0) * k;
  return sport(S, {
    key, name: f.name, store: `${key}.${f.key}`,
    camY: 13 * (f.cam ?? 1), z0: 12, hmax: 3, r: 0.4,
    // a field running away twice as far as it is wide (a course, a range, a nave) seen from its side, its length
    // across the screen (FRONT to the right), not squeezed to a line in the distance
    yaw0: f.half[1] >= 2 * f.half[0] ? -Math.PI / 2 : 0,
    fit: [W(cap(x0, f.half[0]), 0), W(cap(x1, f.half[0]), 0), [0, Math.min(tall, 8), S.ZC + cap(z1, f.half[1]) * k], W(0, cap(z0, f.half[1]))],
    home: (n) => { const m = f.home[n % 16]; return m ? [m[0], m[1]] : [0, 0]; },
    who: (n) => f.home[(n - 1) % 16]?.[2] ?? '',
    drawFloor: (d) => { for (const s of f.floor) shape(d, s, S, W, k); listener(d, 0, S.ZC, S.ZC + S.B * 1.06); },
  });
}

const paint = (c: Colours, p: Paint | undefined): string => (p?.startsWith('@') ? (c as unknown as Record<string, string>)[p.slice(1)] ?? p : p ?? '');

/** a ribbon `w` wide through points (left edge out, right edge back) */
function ribbon(pts: V3[], w: number): V3[] {
  const L: V3[] = [], R: V3[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz) || 1;
    const nx = (-dz / n) * w / 2, nz = (dx / n) * w / 2;
    L.push([p[0] + nx, p[1], p[2] + nz]); R.push([p[0] - nx, p[1], p[2] - nz]);
  });
  return [...L, ...R.reverse()];
}

/** a stadium shape (two straights, two bends) round (cx, cz): half the straight a, radius r, n points a bend */
function stadium(W: (x: number, z: number, y?: number) => V3, cx: number, cz: number, a: number, r: number, along: 'x' | 'z', n = 24): V3[] {
  const out: V3[] = [];
  for (const [ox, a0] of [[a, -Math.PI / 2], [-a, Math.PI / 2]] as const) {
    for (let i = 0; i <= n; i++) {
      const t = a0 + (i / n) * Math.PI, x = ox + Math.cos(t) * r, z = Math.sin(t) * r;
      out.push(along === 'z' ? W(cx + z, cz + x) : W(cx + x, cz + z));
    }
  }
  return out;
}

function shape(d: Draw, s: Shape, S: Size, W: (x: number, z: number, y?: number) => V3, k: number): void {
  const { c, poly } = d;
  const y = 'y' in s ? s.y ?? 0 : 0;
  const lw = 'w' in s ? s.w ?? 1 : 1;
  const fillStroke = (pts: V3[], fill?: Paint, stroke?: Paint) => {
    if (fill) poly(pts, paint(c, fill), stroke ? paint(c, stroke) : undefined);
    else if (stroke) line(d, pts, paint(c, stroke), lw, true);
  };
  switch (s.t) {
    case 'rect': {
      const [x, z] = s.at, [w, dd] = s.size;
      fillStroke([W(x - w / 2, z - dd / 2, y), W(x + w / 2, z - dd / 2, y), W(x + w / 2, z + dd / 2, y), W(x - w / 2, z + dd / 2, y)], s.fill, s.stroke);
      break;
    }
    case 'poly': fillStroke(s.pts.map(([x, z]) => W(x, z, y)), s.fill, s.stroke); break;
    case 'line': {
      let pts = s.pts.map(([x, z]) => W(x, z, y));
      if (s.smooth) pts = smooth(pts);
      line(d, pts, paint(c, s.stroke), lw, !!s.close);
      break;
    }
    case 'circle': {
      const n = 48, pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return W(s.at[0] + Math.sin(a) * s.r, s.at[1] + Math.cos(a) * (s.rz ?? s.r), y); });
      fillStroke(pts, s.fill, s.stroke);
      break;
    }
    case 'track': {
      const along = s.along ?? 'x', a = s.straight / 2;
      poly(stadium(W, s.at[0], s.at[1], a, s.r + s.width, along), paint(c, s.fill));
      if (s.lanes && s.stroke) for (let i = 1; i < s.lanes; i++) line(d, stadium(W, s.at[0], s.at[1], a, s.r + (s.width * i) / s.lanes, along), paint(c, s.stroke), 0.6, true);
      poly(stadium(W, s.at[0], s.at[1], a, s.r, along), paint(c, s.infield ?? '@field'), s.stroke ? paint(c, s.stroke) : undefined);
      break;
    }
    case 'box': {
      const [x, z] = s.at, [w, dd] = s.size, h = s.h, x0 = x - w / 2, x1 = x + w / 2, z0 = z - dd / 2, z1 = z + dd / 2;
      const f = paint(c, s.fill), st = s.stroke ? paint(c, s.stroke) : undefined;
      // the far face, the sides, the near face, the top (the camera stands before the field)
      poly([W(x0, z1, y), W(x1, z1, y), W(x1, z1, y + h), W(x0, z1, y + h)], f, st);
      poly([W(x0, z0, y), W(x0, z1, y), W(x0, z1, y + h), W(x0, z0, y + h)], f, st);
      poly([W(x1, z0, y), W(x1, z1, y), W(x1, z1, y + h), W(x1, z0, y + h)], f, st);
      poly([W(x0, z0, y), W(x1, z0, y), W(x1, z0, y + h), W(x0, z0, y + h)], f, st);
      poly([W(x0, z0, y + h), W(x1, z0, y + h), W(x1, z1, y + h), W(x0, z1, y + h)], paint(c, s.top ?? s.fill), st);
      break;
    }
    case 'wall': {
      const f = paint(c, s.fill), st = s.stroke ? paint(c, s.stroke) : undefined;
      for (let i = 0; i < s.pts.length - 1; i++) {
        const [a, b] = [s.pts[i], s.pts[i + 1]];
        poly([W(a[0], a[1], y), W(b[0], b[1], y), W(b[0], b[1], y + s.h), W(a[0], a[1], y + s.h)], f, st);
      }
      break;
    }
    case 'path': {
      const pts = s.pts.map(([x, z]) => W(x, z));
      const sm = smooth(s.close ? [...pts, pts[0]] : pts, 8);
      poly(ribbon(sm, s.width * k), paint(c, s.fill), s.stroke ? paint(c, s.stroke) : undefined);
      break;
    }
    case 'lanes': {
      const [x, z] = s.at, [w, dd] = s.size;
      for (let i = 1; i < s.n; i++) {
        if (s.along === 'x') { const zz = z - dd / 2 + (dd * i) / s.n; line(d, [W(x - w / 2, zz), W(x + w / 2, zz)], paint(c, s.stroke), lw); }
        else { const xx = x - w / 2 + (w * i) / s.n; line(d, [W(xx, z - dd / 2), W(xx, z + dd / 2)], paint(c, s.stroke), lw); }
      }
      break;
    }
    case 'grid': {
      const [x, z] = s.at, [w, dd] = s.size;
      for (let v = -w / 2; v <= w / 2 + 1e-6; v += s.step) line(d, [W(x + v, z - dd / 2), W(x + v, z + dd / 2)], paint(c, s.stroke), lw);
      for (let v = -dd / 2; v <= dd / 2 + 1e-6; v += s.step) line(d, [W(x - w / 2, z + v), W(x + w / 2, z + v)], paint(c, s.stroke), lw);
      break;
    }
    case 'stands':
      if (s.shape === 'box') boxStands(d, S, s.from, s.to, s.tiers, s.rise * k); else stands(d, S, s.from, s.to, s.tiers, s.rise * k);
      break;
    case 'text': {
      const [px, py] = d.P(W(s.at[0], s.at[1], y));
      d.g.fillStyle = paint(c, s.fill ?? '@ink'); d.g.font = d.font(Math.min(22 * d.dpr, s.size * k * d.ppm(W(s.at[0], s.at[1])))); d.g.textAlign = 'center'; d.g.textBaseline = 'middle';
      d.g.fillText(s.s, px, py);
      break;
    }
  }
}

const pickKey = (view: string) => `xtm.${view}.pick`;

/** A field in the address (user, 2026-12-12: "https://ward-beck.ca/#sports/Biathelon should be the URL"):
 *  #sports/Biathlon, or after a skin #sports/wbs-dark/Biathlon; its key or its name, any case, and a near miss (a
 *  letter or two wrong) still finds it. */
const SKINS = ['wbs-ca', 'wbs-dark', 'mccurdy-dark', 'mccurdy-light', 'mxl', 'apk'];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const viewOf = (head: string) => head.split('+')[0]!.replace(/-\d+$/, '');
function lev(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]!; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]!; d[j] = Math.min(d[j]! + 1, d[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return d[b.length]!;
}
export function fieldFromHash(view: string, cat: Catalogue): Field | null {
  let segs: string[];
  try { segs = decodeURIComponent(location.hash.slice(1)).split('/'); } catch { return null; }
  if (viewOf(segs[0] ?? '') !== view) return null;
  const want = segs.slice(1).find((x) => x && !SKINS.includes(x));
  if (!want) return null;
  const n = norm(want);
  const exact = cat.fields.find((f) => norm(f.key) === n || norm(f.name) === n);
  if (exact) return exact;
  const best = cat.fields.map((f) => ({ f, d: Math.min(lev(n, norm(f.key)), lev(n, norm(f.name))) })).sort((a, b) => a.d - b.d)[0];
  return best && best.d <= Math.max(2, Math.floor(n.length / 4)) ? best.f : null;
}
/** the field's own address: its name, Title-case, words joined by '-' (#sports/Biathlon, #places/Arctic-Moose) */
const slugOf = (f: Field) => f.name.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\s+/g, '-');
function sayField(view: string, f: Field): void {
  const segs = location.hash.slice(1).split('/');
  if (viewOf(segs[0] ?? '') !== view) return;
  const skin = SKINS.includes(segs[1] ?? '') ? segs[1] : '';
  const want = `#${segs[0]}${skin ? `/${skin}` : ''}/${slugOf(f)}`;
  if (location.hash !== want) history.replaceState(null, '', `${location.pathname}${location.search}${want}`);
}
/** the field this browser last picked (else the first) */
export function current(view: 'sports' | 'places', cat: Catalogue): Field {
  let k = '';
  try { k = localStorage.getItem(pickKey(view)) || ''; } catch {}
  return cat.fields.find((f) => f.key === k) ?? cat.fields[0];
}

/** what the TAP is told of a field */
const tapPick = (f: Field) => ({
  key: f.key, name: f.name, half: f.half, near: f.near ?? 0, room: f.room ?? null, hall: !!f.hall, late: f.late ?? true,
  home: f.home.map(([x, y]) => [x, y]),
});

/** A picked place's rack: the field picked, rebuilt when another is picked (an `xtm-pick` event, pickList). */
export class PickView {
  private view: PlaceView | null = null;
  private field: Field | null = null;

  constructor(private el: HTMLElement, private key: 'sports' | 'places', private cat: Catalogue) {}

  build(): this {
    window.addEventListener('xtm-pick', (e) => {
      const d = (e as CustomEvent<{ view: string; field: string }>).detail;
      if (d.view === this.key) this.pick(d.field);
    });
    this.pick((fieldFromHash(this.key, this.cat) ?? current(this.key, this.cat)).key);
    // a link pasted or typed in (#sports/Biathlon), and the view shown again: the address names the field
    window.addEventListener('hashchange', () => { const f = fieldFromHash(this.key, this.cat); if (f) this.pick(f.key); });
    window.addEventListener('xtm-address', () => { if (this.field) sayField(this.key, this.field); });
    return this;
  }

  pick(key: string): void {
    const f = this.cat.fields.find((x) => x.key === key);
    if (!f || f === this.field) return;
    this.field = f;
    try { localStorage.setItem(pickKey(this.key), f.key); } catch {}
    sayField(this.key, f);
    // a map with its own sources (patch rows' `src`, TEST METERS) takes them; any other, the shared set (inputs.ts)
    const src = (f.patch ?? []).slice(0, 16).filter((p) => p.src);
    ownInputs(this.key, f.key, src.length ? Object.fromEntries(src.map((p) => [p.ch, p.src!])) : null);
    void fetch(`${DAEMON}/api/${this.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pick: tapPick(f) }) }).catch(() => {});
    this.view?.dispose();
    const inner = document.createElement('div');
    this.el.replaceChildren(inner);
    this.view = new PlaceView(inner, placeOf(this.key, f), `M456 ${f.name}: ${f.what}. The angle round the listener is where it is heard from${f.late === false ? '' : ', how far away how late'}, how tall how loud. Drag a column to move it, drag its top (or the wheel) for its level`).build();
  }
}

/**
 * The footer's drop-up for a picked place, set out in columns of its fields (user, 2026-12-09: "very very fast to
 * choose from"): one click picks the field and opens the rack. `base` is the view's own key (kept, hidden: the group's
 * key cycles to it and says the field's name); `more` are other views' keys put in a column (TENNIS in OUTDOOR …).
 */
export function pickList(list: HTMLElement, view: 'sports' | 'places', cat: Catalogue, more: [HTMLElement, string][] = []): void {
  const base = list.querySelector<HTMLElement>(`[data-view="${view}"]:not([data-page])`);
  const cols = document.createElement('div');
  cols.className = 'fv-cols';
  const colOf = new Map<string, HTMLElement>();
  // other views' columns not the catalogue's own first (PLACEMENT's VENUES: the STAGE, ARENA …)
  const lead = [...new Set(more.map(([, c]) => c))].filter((c) => !cat.columns.includes(c));
  for (const name of [...lead, ...cat.columns]) {
    const col = document.createElement('div');
    col.className = 'fv-col';
    col.innerHTML = `<div class="fv-col-head">${name}</div>`;
    colOf.set(name, col);
    cols.append(col);
  }
  for (const [b, col] of more) colOf.get(col)?.append(b);
  for (const f of cat.fields) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'footer-view-btn fv-pick';
    b.dataset.pickView = view;
    b.dataset.pick = f.key;
    b.title = `${f.name}: ${f.what}`;
    b.innerHTML = `<span class="footer-view-led"></span><span class="footer-view-name">${f.name}</span>`;
    colOf.get(f.col)?.append(b);
  }
  // a column with nothing in it is not shown (user, 2026-12-09: "empty pages are bad pages")
  colOf.forEach((col) => { if (col.children.length < 2) col.remove(); });
  list.append(cols);
  list.classList.add('fv-has-cols');
  if (base) { base.classList.add('fv-pick-base'); list.prepend(base); }
  const name = base?.querySelector('.footer-view-name');
  const light = () => {
    const now = current(view, cat);
    if (name) name.textContent = now.name;
    const on = !!base?.classList.contains('active');
    cols.querySelectorAll<HTMLElement>('.fv-pick').forEach((b) => b.classList.toggle('on', on && b.dataset.pick === now.key));
  };
  light();
  if (base) new MutationObserver(light).observe(base, { attributes: true, attributeFilter: ['class'] });
  cols.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.fv-pick');
    if (!b) return;
    e.preventDefault();
    try { localStorage.setItem(pickKey(view), b.dataset.pick!); } catch {}
    window.dispatchEvent(new CustomEvent('xtm-pick', { detail: { view, field: b.dataset.pick } }));
    light();
    // the rack opens (the menu's own click on the view's key: Shift for the right-hand rack, Ctrl to pop it out)
    base?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: (e as MouseEvent).shiftKey, ctrlKey: (e as MouseEvent).ctrlKey, metaKey: (e as MouseEvent).metaKey }));
    b.closest('.fv-group')?.classList.remove('open');
  });
}
