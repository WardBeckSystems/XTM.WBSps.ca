/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A place in perspective, the same rules as the STAGE's set (PLACE.STAGE.WBSps.ca/web/set.ts): where a position stands is
 * its pan, how tall it stands its level. Each place (PLACE.ARENA.WBSps.ca, PLACE.STADIUM.WBSps.ca, PLACE.STUDIO.WBSps.ca) gives its
 * geometry and draws its own floor; this draws the speakers, the columns and handles the hand.
 *
 *   a position   a column on its mark; flat = OFF, the top = +10 dB. Green while it plays (if it glows it goes), the
 *                theme's legend colour while assigned and quiet, a ring on the floor while it has no source, grey
 *                while switched off; the one picked ringed yellow (the POSITION module beside is it).
 *
 * Drag a column to move it (its pan); drag its top, or turn the wheel over it, for its level. A click picks it. Every
 * position moves and stands, with a source or not, with the TAP or not (without it the place keeps it here).
 *
 * The camera (user, 2026-12-06: "i want to be able to move around in this space", "rotate"): drag the empty place to
 * walk round it and tilt; Shift-drag (or the right / middle button) to slide it; the wheel over the empty place to
 * come closer or stand back; a double-click on the empty place puts the camera back, on anything else opens its
 * channel editor (editor.ts). On a touch screen (user, 2026-12-12: "i cant move around and pan around this with my
 * finger"): one finger as the mouse's left button, two fingers slide the place (their middle), pinch to come closer
 * and twist to turn round it; a double tap as the double-click. What is drawn follows the M456's foot keys (layers.ts).
 */

import { demoOn, demoDb, demoOutDb, vuOf, drawColumn } from './meter-column';
import { tall, dbOf, fmtDb, type Pos, type Format, type PlaceClient, type PlaceNames, type PlaceProps } from './client';
import { drawProp, type Prop } from './props';
import { drawComsGear, watchComsGear, type GearHit } from './coms-gear';
import { shows } from './layers';
import type { GearStore } from './editor';
import { names as faderTapes } from '../../../Faders.WBSps.ca/web/M470F';

export type V3 = [number, number, number];

/** the fader's scribble strip drawing (masking-tape.ts ink, a 100 × 30 path) on a ring of the tube, its top or its
 *  foot (user, 2026-12-10: "the drawings that are on the scribble strip … the top and the bottom of the tube") */
function inkOn(g: CanvasRenderingContext2D, d: string, cx: number, cy: number, rx: number, ry: number, dpr: number): void {
  let path: Path2D;
  try { path = new Path2D(d); } catch { return; }
  g.save();
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.clip();
  // the strip across the ring: 100 wide over the ring's width, 30 tall over its depth (at least a third of the width)
  const sy = Math.max(ry, rx / 3) * 2 / 30;
  g.translate(cx - rx, cy - 15 * sy);
  g.scale(rx * 2 / 100, sy);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = 1.6 * dpr / Math.max(0.01, Math.min(rx * 2 / 100, sy));
  g.strokeStyle = 'rgba(245,245,240,0.95)'; g.stroke(path);
  g.restore();
}

export interface Colours {
  screen: string; floor: string; board: string; edge: string; drop: string; ink: string; legend: string; live: string;
  pick: string; off: string; spk: string; field: string; seat: string; glass: string;
}

/** What a place's floor painter gets. */
export interface Draw {
  g: CanvasRenderingContext2D;
  P: (v: V3) => [number, number];
  /** pixels a metre at a point (a number = the point [0, 0, Z]) */
  ppm: (at: number | V3) => number;
  poly: (pts: V3[], fill: string | CanvasGradient, stroke?: string) => void;
  font: (px: number, weight?: number) => string;
  dpr: number;
  c: Colours;
  /** where the camera stands (a wall it stands behind is left out, so turning round never looks into a wall) */
  eye: V3;
}

/** A place: its geometry in metres, how its floor maps to the pan, and how it is drawn. */
export interface Place {
  key: 'arena' | 'stadium' | 'studio' | 'gathering' | 'audience' | 'concerthall' | 'openfield'
    | 'bobsleigh' | 'tennis' | 'pingpong' | 'hockey' | 'boxing' | 'swimming' | 'sports' | 'places';
  name: string;
  /** where its names and props are kept (a picked place: per field, sports.<field>); else the key */
  store?: string;
  /** a mark's own name until the user names it (a picked field's: SERVER, REF …; n from 1) */
  who?: (n: number) => string;
  /** the camera at rest: its height and how far in front of Z = 0 (it looks at the middle of `fit`) */
  camY: number;
  z0: number;
  /** the tallest column (+10 dB) and a column's radius, metres */
  hmax: number;
  r: number;
  /** what must show (fitted to the screen) */
  fit: V3[];
  home: (k: number) => [number, number];
  clamp: (x: number, y: number) => [number, number];
  /** the pan's (x, y) → the floor (X, Z), and back */
  toWorld: (x: number, y: number) => [number, number];
  fromWorld: (X: number, Z: number) => [number, number];
  /** under the columns: the floor, its walls or stands */
  drawFloor: (d: Draw) => void;
  /** over everything (the studio's glass) */
  drawOver?: (d: Draw, w: number, h: number) => void;
  /** the speakers of a format: name, where (metres), which channel of the mix lights it */
  speakers: (f: Format) => [string, number, number, number, number][];
  /** what a position's place says while it is moved (the stadium: how late) */
  moving?: (p: Pos) => string;
  format0: Format;
  /** what stands at position n until the user picks (props.ts; NONE: the column alone) */
  props0?: (n: number) => Prop;
  /** the camera at rest turned round the field (radians; a long field seen from its side: pick.ts) */
  yaw0?: number;
  /** how high the floor is at (X, Z), metres (the studio audience's risers); flat when not given */
  ground?: (X: number, Z: number) => number;
}

/** a column's name to write: where it would stand (centred, its foot at y) and the column top it names */
interface Label { s: string; x: number; y: number; ax: number; ay: number; font: string; fill: string; first: boolean }

/**
 * The columns' names, none over another (user, 2026-12-12: "the text here should turn into arrows outside the area with
 * arrows"): each where it belongs while it fits; one that would cover another moves out, away from the middle of the
 * crowd, as far as it must, and an arrow from it points at its column. The picked one first, then near to far.
 */
function labelsOut(g: CanvasRenderingContext2D, ls: Label[], dpr: number, W: number, H: number): void {
  if (!ls.length) return;
  const tight = ls.filter((l) => ls.some((o) => o !== l && Math.hypot(o.ax - l.ax, o.ay - l.ay) < 80 * dpr));
  const mid = tight.length ? tight : ls;
  const cx = mid.reduce((a, l) => a + l.ax, 0) / mid.length, cy = mid.reduce((a, l) => a + l.ay, 0) / mid.length;
  const boxes: [number, number, number, number][] = [];
  // how far the crowd reaches: the columns within two names' width of another count, the loners stay where they are
  const near = (l: Label) => ls.some((o) => o !== l && Math.hypot(o.ax - l.ax, o.ay - l.ay) < 80 * dpr);
  const crowd = ls.filter(near);
  const reach = crowd.length ? Math.max(...crowd.map((l) => Math.hypot(l.ax - cx, l.ay - cy))) : 0;
  const hit = (b: [number, number, number, number]) => b[0] < 0 || b[2] > W || b[1] < 0 || b[3] > H || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  // the picked first, then the nearest (the last drawn: the far drew first)
  const order = [...ls].reverse().sort((a, b) => Number(b.first) - Number(a.first));
  g.textAlign = 'center'; g.textBaseline = 'bottom';
  for (const l of order) {
    g.font = l.font;
    const w = g.measureText(l.s).width + 4 * dpr, h = parseFloat(/(\d+(?:\.\d+)?)px/.exec(l.font)?.[1] ?? '12') * 1.1;
    const at = (x: number, y: number): [number, number, number, number] => [x - w / 2, y - h, x + w / 2, y];
    let x = l.x, y = l.y, moved = false;
    if (hit(at(x, y))) {
      // outward from the crowd's middle, a step at a time, trying a little either side of straight out
      // past the crowd: out from its middle beyond the farthest column, then on out until it fits
      const a0 = Math.atan2(l.ay - cy, l.ax - cx) || -Math.PI / 2;
      search: for (let r = reach + h; r < Math.max(W, H); r += h * 0.9) {
        for (const da of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5]) {
          const nx = cx + Math.cos(a0 + da) * r, ny = cy + Math.sin(a0 + da) * r;
          if (!hit(at(nx, ny))) { x = nx; y = ny; moved = true; break search; }
        }
      }
    }
    boxes.push(at(x, y));
    if (moved) {
      // the arrow: from the name's nearest edge to the column's top, its head at the column
      const ex = Math.max(x - w / 2, Math.min(x + w / 2, l.ax)), ey = Math.max(y - h, Math.min(y, l.ay));
      const ang = Math.atan2(l.ay - ey, l.ax - ex), hl = 6 * dpr;
      g.strokeStyle = l.fill; g.fillStyle = l.fill; g.lineWidth = dpr;
      g.beginPath(); g.moveTo(ex, ey); g.lineTo(l.ax, l.ay); g.stroke();
      g.beginPath(); g.moveTo(l.ax, l.ay);
      g.lineTo(l.ax - hl * Math.cos(ang - 0.4), l.ay - hl * Math.sin(ang - 0.4));
      g.lineTo(l.ax - hl * Math.cos(ang + 0.4), l.ay - hl * Math.sin(ang + 0.4));
      g.closePath(); g.fill();
      // a dark plate under the name, so it reads over the floor
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x - w / 2, y - h, w, h);
    }
    g.fillStyle = l.fill; g.font = l.font;
    g.fillText(l.s, x, y);
  }
}

const LIVE_DB = -50;
const peak = (d: number[]) => (d.length ? Math.max(...d) : -120);
/** what a double-click opens the channel editor on (editor.ts) */
export type EditHit = { kind: 'pos'; n: number } | GearHit | { kind: 'SPK'; n: number; name: string };
interface Hit { n: number; bx: number; by: number; tx: number; ty: number; rx: number; ry: number; ppm: number }

export class PlaceSet {
  picked = 1;
  private g: CanvasRenderingContext2D;
  private k = 1; private ox = 0; private oy = 0; private dpr = 1;
  private hits: Hit[] = [];
  private gearHits: GearHit[] = [];
  private spkHits: { name: string; x: number; y: number; r: number }[] = [];
  /** a double-click on anything on the set (view.ts opens the channel editor) */
  onEdit: ((t: EditHit) => void) | null = null;
  /** the intercom's and outputs' own names (the editor's) */
  gearOwn?: GearStore;
  private drag: { n: number; mode: 'move' | 'lift'; x0: number; y0: number; t0: number; moved: boolean; sent: number } | null = null;
  /** the camera: round the pivot (yaw), up from the floor (pitch), how far, and the pivot on the floor */
  private yaw = 0; private pitch = 0; private dist = 0; private px = 0; private pz = 0;
  private rest = { yaw: 0, pitch: 0, dist: 0, px: 0, pz: 0 };
  private eye: V3 = [0, 0, 0]; private fw: V3 = [0, 0, 1]; private rt: V3 = [1, 0, 0]; private upv: V3 = [0, 1, 0];
  private look: { mode: 'turn' | 'slide'; x: number; y: number; yaw: number; pitch: number; px: number; pz: number } | null = null;
  /** fingers on the glass (pointerId → where); two of them = slide by their middle, pinch to come closer, twist to turn */
  private fingers = new Map<number, [number, number]>();
  private pinch: { mx: number; my: number; d: number; a: number; dist: number; yaw: number; px: number; pz: number } | null = null;
  private lastTap = 0;
  /** the last hand: a finger gets a wider target and its own double tap */
  private touch = false;

  /** the canvas's size as its ResizeObserver last said, and its colours as last read (per theme): nothing read from the
   *  page in a frame (XTM#70: a clientWidth and getComputedStyle each frame forced a style recalc each frame) */
  private size: [number, number] = [0, 0];
  private colours: { sig: string; c: Colours } | null = null;

  constructor(private cv: HTMLCanvasElement, private place: Place, private c: PlaceClient, private names: PlaceNames, private props: PlaceProps, private onPick: (n: number) => void) {
    this.g = cv.getContext('2d')!;
    watchComsGear(cv);
    new ResizeObserver(([e]) => { this.size = [e.contentRect.width, e.contentRect.height]; }).observe(cv);
    cv.addEventListener('pointerdown', (e) => this.down(e));
    cv.addEventListener('pointermove', (e) => this.move(e));
    cv.addEventListener('pointerup', (e) => this.up(e));
    cv.addEventListener('pointercancel', (e) => this.up(e));
    cv.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    cv.addEventListener('dblclick', (e) => {
      if (this.touch) return; // the double tap did it already (down)
      const t = this.editAt(...this.at(e));
      if (t && this.onEdit) this.onEdit(t); else if (!t) this.home();
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    // the camera at rest: from (0, camY, -z0), looking at the middle of what must show
    const f = place.fit, cx = (Math.min(...f.map((p) => p[0])) + Math.max(...f.map((p) => p[0]))) / 2;
    const cz = (Math.min(...f.map((p) => p[2])) + Math.max(...f.map((p) => p[2]))) / 2;
    this.rest = { yaw: place.yaw0 ?? 0, pitch: Math.atan2(place.camY, cz + place.z0), dist: Math.hypot(place.camY, cz + place.z0, cx), px: cx, pz: cz };
    this.home();
  }

  /** the camera back where it stands at rest */
  home(): void { ({ yaw: this.yaw, pitch: this.pitch, dist: this.dist, px: this.px, pz: this.pz } = this.rest); this.aim(); }

  private aim(): void {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.fw = [sy * cp, -sp, cy * cp];
    this.rt = [cy, 0, -sy];
    this.upv = [sy * sp, cp, cy * sp];
    this.eye = [this.px - this.fw[0] * this.dist, -this.fw[1] * this.dist, this.pz - this.fw[2] * this.dist];
  }

  /** a point → the camera's (right, up, depth) */
  private cam([X, Y, Z]: V3): V3 {
    const d: V3 = [X - this.eye[0], Y - this.eye[1], Z - this.eye[2]];
    const dot = (a: V3) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
    return [dot(this.rt), dot(this.upv), Math.max(0.05, dot(this.fw))];
  }
  private P = (v: V3): [number, number] => { const [x, y, z] = this.cam(v); return [this.ox + (x / z) * this.k, this.oy - (y / z) * this.k]; };
  private ppm = (at: number | V3): number => this.k / this.cam(typeof at === 'number' ? [0, 0, at] : at)[2];

  /** fitted with the camera at rest, so turning and coming closer change what shows, not the scale */
  private fit(w: number, h: number): void {
    const keep = { yaw: this.yaw, pitch: this.pitch, dist: this.dist, px: this.px, pz: this.pz };
    ({ yaw: this.yaw, pitch: this.pitch, dist: this.dist, px: this.px, pz: this.pz } = this.rest); this.aim();
    const uv = this.place.fit.map((p) => { const [x, y, z] = this.cam(p); return [x / z, -y / z]; });
    Object.assign(this, keep); this.aim();
    const [u0, u1] = [Math.min(...uv.map((p) => p[0])), Math.max(...uv.map((p) => p[0]))];
    const [w0, w1] = [Math.min(...uv.map((p) => p[1])), Math.max(...uv.map((p) => p[1]))];
    const m = 0.04;
    this.k = Math.min((w * (1 - 2 * m)) / (u1 - u0), (h * (1 - 2 * m)) / (w1 - w0));
    this.ox = w / 2 - ((u0 + u1) / 2) * this.k;
    this.oy = h / 2 - ((w0 + w1) / 2) * this.k;
  }

  /** a point on the screen → where on the floor (world X, Z) it lands, or null above the horizon */
  private floorXZ(sx: number, sy: number, h = 0): [number, number] | null {
    const u = (sx - this.ox) / this.k, v = -(sy - this.oy) / this.k;
    const dir = [0, 1, 2].map((i) => this.rt[i] * u + this.upv[i] * v + this.fw[i]);
    if (dir[1] > -1e-4 || this.eye[1] <= h) return null;
    const t = (h - this.eye[1]) / dir[1];
    return [this.eye[0] + dir[0] * t, this.eye[2] + dir[2] * t];
  }

  /** a point on the screen → where on the floor it lands, as the pan's (x, y) */
  private floorAt(sx: number, sy: number): [number, number] | null {
    let w = this.floorXZ(sx, sy);
    // on risers: where the ray meets the floor at the height found, a few times over
    for (let i = 0; i < 4 && w && this.place.ground; i++) w = this.floorXZ(sx, sy, this.place.ground(w[0], w[1])) ?? w;
    return w ? this.place.clamp(...this.place.fromWorld(w[0], w[1])) : null;
  }

  private readColours(): Colours {
    const cs = getComputedStyle(this.cv);
    const col = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
    return {
      screen: col('--stage-screen', '#050608'), floor: col('--stage-floor', '#3b2a1d'), board: col('--stage-board', 'rgba(0,0,0,0.35)'),
      edge: col('--stage-edge', '#1b130c'), drop: col('--stage-drop', '#20120f'), ink: col('--stage-ink', 'rgba(236,230,214,0.9)'),
      legend: col('--wbs-legend', '#ea580c'), live: col('--stage-live', '#22c55e'), pick: col('--stage-pick', '#facc15'),
      off: col('--stage-off', '#6b7280'), spk: col('--stage-speaker', '#16181b'), field: col('--venue-field', '#1f5130'),
      seat: col('--venue-seat', '#2a2f38'), glass: col('--venue-glass', 'rgba(150,190,220,0.08)'),
    };
  }

  draw(): void {
    const cv = this.cv, dpr = (this.dpr = window.devicePixelRatio || 1);
    const W = Math.round(this.size[0] * dpr), H = Math.round(this.size[1] * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = this.g;
    const sig = `${document.body.className}|${document.documentElement.className}`;
    if (this.colours?.sig !== sig) this.colours = { sig, c: this.readColours() };
    const c = this.colours.c;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = c.screen; g.fillRect(0, 0, W, H);
    this.fit(W, H);
    const poly = (pts: V3[], fill: string | CanvasGradient, stroke?: string) => {
      g.beginPath(); pts.forEach((p, i) => { const [x, y] = this.P(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath();
      g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = dpr; g.stroke(); }
    };
    const font = (px: number, wgt = 800) => `${wgt} ${Math.max(9 * dpr, px).toFixed(0)}px 'Helvetica Neue', Helvetica, Arial, sans-serif`;
    const d: Draw = { g, P: this.P, ppm: this.ppm, poly, font, dpr, c, eye: this.eye };
    this.place.drawFloor(d);

    // the speakers of the format, lit by their channel of the mix
    const mm = this.c.s.master;
    this.spkHits = [];
    const spk = (shows('out') ? this.place.speakers(mm.format) : []).sort((a, b) => this.cam([b[1], b[2], b[3]])[2] - this.cam([a[1], a[2], a[3]])[2]);
    for (const [name, X, Y, Z, ch] of spk) {
      const m = this.ppm([X, Y, Z]), [px, py] = this.P([X, Y, Z]), bw = 0.7 * m, bh = 1.0 * m;
      const lvl = demoOn() ? demoOutDb(ch) : this.c.online ? mm.out_dbfs[ch] ?? -120 : -120, glow = Math.max(0, Math.min(1, (lvl + 50) / 50));
      g.fillStyle = c.spk; g.strokeStyle = glow > 0 ? c.live : c.off; g.lineWidth = 1.5 * dpr;
      g.shadowColor = c.live; g.shadowBlur = glow * 18 * dpr;
      g.fillRect(px - bw / 2, py - bh / 2, bw, bh); g.strokeRect(px - bw / 2, py - bh / 2, bw, bh);
      g.shadowBlur = 0;
      g.beginPath(); g.arc(px, py + bh * 0.12, bw * 0.3, 0, Math.PI * 2); g.stroke();
      g.fillStyle = c.ink; g.font = font(bw * 0.42); g.textAlign = 'center'; g.textBaseline = 'bottom';
      g.fillText(this.gearOwn?.of(`SPK ${name}`).name || name, px, py - bh / 2 - 2 * dpr);
      this.spkHits.push({ name, x: px, y: py, r: Math.max(bw, bh) * 0.7 });
    }

    // the PA's zones where they stand (user, 2026-12-10: "these should be reflected here"): a loudspeaker on a pole, its
    // name under it, lit by what leaves for it; muted red, talked to yellow (their M495s: LOUDSPEAKERS)
    const zs = (shows('out') ? this.c.s.zones ?? [] : []).map((z) => ({ z, w: this.place.toWorld(z.x, z.y) }))
      .sort((a, b) => this.cam([b.w[0], 0, b.w[1]])[2] - this.cam([a.w[0], 0, a.w[1]])[2]);
    for (const { z, w: [X, Z] } of zs) {
      const yf = this.place.ground?.(X, Z) ?? 0, top = yf + this.place.hmax * 0.55;
      const m = this.ppm([X, top, Z]), [fx, fy] = this.P([X, yf, Z]), [px, py] = this.P([X, top, Z]), bw = 0.6 * m, bh = 0.85 * m;
      const lvl = this.c.online && z.out_dbfs?.length ? Math.max(...z.out_dbfs) : -120, glow = z.mute ? 0 : Math.max(0, Math.min(1, (lvl + 50) / 50));
      const edge = z.mute ? '#ef4444' : z.talk || z.keyed ? c.pick : glow > 0 ? c.live : c.off;
      g.strokeStyle = c.off; g.lineWidth = dpr; g.setLineDash([3 * dpr, 3 * dpr]);
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(px, py + bh / 2); g.stroke(); g.setLineDash([]);
      g.fillStyle = c.spk; g.strokeStyle = edge; g.lineWidth = 1.5 * dpr; g.shadowColor = edge; g.shadowBlur = glow * 16 * dpr;
      g.fillRect(px - bw / 2, py - bh / 2, bw, bh); g.strokeRect(px - bw / 2, py - bh / 2, bw, bh); g.shadowBlur = 0;
      g.beginPath(); g.arc(px, py + bh * 0.12, bw * 0.28, 0, Math.PI * 2); g.stroke();
      g.fillStyle = c.ink; g.font = font(Math.min(14 * dpr, bw * 0.4)); g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(z.name, px, py + bh / 2 + 3 * dpr);
    }

    // the intercom's turrets and panels (coms-gear.ts)
    this.gearHits = drawComsGear(d, this.place, (v) => this.cam(v)[2], this.gearOwn, demoOn() ? Math.max(demoOutDb(0), demoOutDb(1)) : this.c.online ? peak(mm.out_dbfs) : -120);

    // the positions, far to near so the near stand in front
    const R = this.place.r, HMAX = this.place.hmax;
    const order = (shows('ch') ? [...this.c.s.positions] : []).map((p) => ({ p, w: this.place.toWorld(p.x, p.y) }))
      .map((o) => ({ ...o, z: this.cam([o.w[0], 0, o.w[1]])[2] })).sort((a, b) => b.z - a.z);
    this.hits = [];
    const labels: Label[] = [];
    for (const { p, w: [X, Z] } of order) {
      // PICK lifts the mic and its tower off the floor (or sinks them), a dashed plumb line down to the mark
      // (user, 2026-12-09: "PULL is not pulling the mic away from the floor or the tower of sound")
      const yf = this.place.ground?.(X, Z) ?? 0, y0 = yf + (p.z ?? 0) * HMAX * 0.5;
      // what stands there (WYSIWYG): in front of its column, the column a slim beam through it
      const what = this.props.of(p.n), slim = what === 'NONE' ? 1 : 0.45;
      const m = this.ppm([X, y0, Z]), hgt = tall(p.level_db) * HMAX;
      const [bx, by] = this.P([X, y0, Z]), [tx, ty] = this.P([X, y0 + hgt, Z]);
      // the ring's depth on the screen: a radius toward the camera's forward, along the floor
      const fl = Math.hypot(this.fw[0], this.fw[2]) || 1, far = this.P([X + (R * this.fw[0]) / fl, y0, Z + (R * this.fw[2]) / fl]);
      const rx = R * m * slim, ry = Math.max(rx * 0.08, Math.min(rx, Math.hypot(far[0] - bx, far[1] - by) * slim));
      this.hits.push({ n: p.n, bx, by, tx, ty, rx, ry, ppm: m });
      // DEMO (meter-column.ts): an event pretended on every position
      const demo = demoOn(), has = !!p.flow || demo, sig = demo ? demoDb(p.n) : peak(p.dbfs);
      const live = (demo || (this.c.online && !!p.flow)) && p.on && sig > LIVE_DB && p.level_db > -60;
      // coloured to the console (the fader's tape, user 2026-12-10: "the coloured hats and bottoms … matching the fader
      // colours"); no colour on its tape: the theme's (live green, assigned legend, off grey)
      const tint = faderTapes.col[p.n], ink = faderTapes.ink[p.n];
      const body = tint || (!has || !p.on ? c.off : live ? c.live : c.legend);
      const [fx, fy] = yf === y0 ? [bx, by] : this.P([X, yf, Z]);
      g.beginPath(); g.ellipse(fx, fy, rx * 1.35, ry * 1.35, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
      g.lineWidth = (p.n === this.picked ? 2.5 : 1.2) * dpr; g.strokeStyle = p.n === this.picked ? c.pick : body || c.off; g.stroke();
      if (ink) inkOn(g, ink, fx, fy, rx * 1.35, ry * 1.35, dpr);
      if (yf !== y0) { g.save(); g.setLineDash([3 * dpr, 3 * dpr]); g.lineWidth = dpr; g.beginPath(); g.moveTo(fx, fy); g.lineTo(bx, by); g.stroke(); g.restore(); }
      // the column a floating AMS-81 (meter-column.ts), as tall as its level, lit by what it plays
      if (hgt > 0) {
        const { vu, pk } = vuOf(`${this.place.key}.${p.n}`, (demo || this.c.online) && has && p.on ? sig : -120);
        drawColumn({ g, dpr, bx, by, tx, ty, rx, ry, vu, pk, off: c.off, cap: p.n === this.picked ? c.pick : body, dim: !has, tint });
        if (ink) inkOn(g, ink, tx, ty, rx, ry, dpr);
      }
      drawProp(d, what, X, y0, Z);
      // its name over it, laid out once every column is drawn (labelsOut)
      labels.push({ s: has ? this.names.of(p) : String(p.n), x: tx, y: (hgt > 0 ? ty - ry : by - ry) - 3 * dpr, ax: tx, ay: hgt > 0 ? ty - ry : by - ry,
        font: font(R * m * 0.85), fill: p.n === this.picked ? c.pick : has ? c.ink : c.off, first: p.n === this.picked });
    }
    labelsOut(g, labels, dpr, W, H);
    if (this.drag?.moved) {
      const h = this.hits.find((x) => x.n === this.drag!.n), p = this.c.pos(this.drag.n);
      const say = this.drag.mode === 'lift' ? fmtDb(p.level_db) : this.place.moving?.(p) ?? '';
      if (h && say) { g.fillStyle = c.pick; g.font = font(h.rx * 0.8); g.textBaseline = 'top'; g.fillText(say, h.bx, h.by + h.ry + 3 * dpr); }
    }
    this.place.drawOver?.(d, W, H);
  }

  private at(e: MouseEvent): [number, number] {
    const r = this.cv.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * this.cv.width, ((e.clientY - r.top) / r.height) * this.cv.height];
  }

  /** what is under a double-click: a position first, then the gear and speakers, nearest first */
  private editAt(x: number, y: number): EditHit | null {
    const h = this.hitAt(x, y);
    if (h) return { kind: 'pos', n: h.n };
    const g = [...this.gearHits].reverse().find((o) => Math.hypot(x - o.x, y - o.y) <= o.r);
    if (g) return g;
    const sp = this.spkHits.find((o) => Math.hypot(x - o.x, y - o.y) <= o.r);
    return sp ? { kind: 'SPK', n: 0, name: sp.name } : null;
  }

  private hitAt(x: number, y: number): { n: number; mode: 'move' | 'lift' } | null {
    const near = [...this.hits].reverse(), pad = (this.touch ? 14 : 4) * this.dpr;
    for (const h of near) if (Math.hypot((x - h.tx) / (h.rx + pad), (y - h.ty) / (h.ry + pad)) <= 1.25) return { n: h.n, mode: 'lift' };
    for (const h of near) {
      const inBody = Math.abs(x - h.bx) <= h.rx + pad && y >= h.ty && y <= h.by + h.ry;
      const onMark = Math.hypot((x - h.bx) / (h.rx * 1.35 + pad), (y - h.by) / (h.ry * 1.35 + pad)) <= 1;
      if (inBody || onMark) return { n: h.n, mode: 'move' };
    }
    return null;
  }

  /** two fingers down: start (or restart) the pinch from where they are now */
  private pinchStart(): void {
    const [a, b] = [...this.fingers.values()];
    this.pinch = { mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      a: Math.atan2(b[1] - a[1], b[0] - a[0]), dist: this.dist, yaw: this.yaw, px: this.px, pz: this.pz };
  }

  private pinchMove(): void {
    const P = this.pinch!, [a, b] = [...this.fingers.values()];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]) - P.a;
    this.dist = Math.max(this.rest.dist * 0.3, Math.min(this.rest.dist * 2.5, P.dist * (P.d / d)));
    this.yaw = P.yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
    // slide with the fingers' middle, a pixel the floor's width of a pixel at the pivot (the floor under a finger near
    // the horizon is too far away to follow point for point)
    const m = this.dist / (this.k || 1), dx = (mx - P.mx) * m, dy = (my - P.my) * m;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lim = this.rest.dist * 1.2;
    this.px = Math.max(this.rest.px - lim, Math.min(this.rest.px + lim, P.px - dx * cy + dy * sy));
    this.pz = Math.max(this.rest.pz - lim, Math.min(this.rest.pz + lim, P.pz + dx * sy + dy * cy));
    this.aim();
  }

  private down(e: PointerEvent): void {
    this.touch = e.pointerType === 'touch';
    if (this.touch) {
      this.fingers.set(e.pointerId, this.at(e));
      this.cv.setPointerCapture(e.pointerId);
      e.preventDefault();
      if (this.fingers.size >= 2) {
        // a second finger: whatever the first was doing stops (a column put back where it was), the camera follows both
        if (this.drag) { if (this.drag.moved) this.send(this.drag.n, this.drag.mode); this.drag = null; this.c.held = 0; }
        this.look = null;
        if (this.fingers.size === 2) this.pinchStart();
        return;
      }
      // a double tap on the empty place = home, on a thing = its editor (touch fires no dblclick reliably)
      const now = performance.now();
      if (now - this.lastTap < 320) {
        this.lastTap = 0;
        const t = this.editAt(...this.at(e));
        if (t && this.onEdit) this.onEdit(t); else if (!t) this.home();
        return;
      }
      this.lastTap = now;
    }
    const [x, y] = this.at(e), hit = e.button === 0 && !e.shiftKey ? this.hitAt(x, y) : null;
    if (!hit) {
      e.preventDefault();
      this.cv.setPointerCapture(e.pointerId);
      this.look = { mode: e.button === 0 && !e.shiftKey ? 'turn' : 'slide', x, y, yaw: this.yaw, pitch: this.pitch, px: this.px, pz: this.pz };
      this.cv.style.cursor = this.look.mode === 'turn' ? 'grabbing' : 'move';
      return;
    }
    e.preventDefault();
    this.cv.setPointerCapture(e.pointerId);
    this.drag = { ...hit, x0: x, y0: y, t0: tall(this.c.pos(hit.n).level_db), moved: false, sent: 0 };
    this.c.held = hit.n;
    this.pick(hit.n);
  }

  private move(e: PointerEvent): void {
    const [x, y] = this.at(e);
    if (this.fingers.has(e.pointerId)) {
      this.fingers.set(e.pointerId, [x, y]);
      if (this.pinch) { if (this.fingers.size >= 2) this.pinchMove(); return; }
    }
    if (this.look) { this.moveLook(x, y); return; }
    if (!this.drag) {
      const h = this.hitAt(x, y);
      this.cv.style.cursor = !h ? 'grab' : h.mode === 'lift' ? 'ns-resize' : 'pointer';
      return;
    }
    const d = this.drag, p = this.c.pos(d.n);
    if (!d.moved && Math.hypot(x - d.x0, y - d.y0) < 3 * this.dpr) return;
    d.moved = true;
    if (d.mode === 'lift') {
      const h = this.hits.find((k) => k.n === d.n)!;
      p.level_db = dbOf(d.t0 + (d.y0 - y) / (h.ppm * this.place.hmax));
    } else {
      const at = this.floorAt(x, y);
      if (at) [p.x, p.y] = at;
    }
    this.c.stamp++;
    const now = performance.now();
    if (now - d.sent > 40) { d.sent = now; this.send(d.n, d.mode); }
  }

  private send(n: number, mode: 'move' | 'lift'): void {
    const p = this.c.pos(n);
    this.c.setPos(n, mode === 'lift' ? { level_db: p.level_db } : { x: +p.x.toFixed(3), y: +p.y.toFixed(3) });
  }

  /** turn: across = round the place, up and down = tilt; slide: the pivot follows the hand over the floor */
  private moveLook(x: number, y: number): void {
    const L = this.look!, s = this.cv.height || 1;
    if (L.mode === 'turn') {
      this.yaw = L.yaw + ((x - L.x) / (this.cv.width || 1)) * Math.PI * 1.5;
      this.pitch = Math.max(0.06, Math.min(1.5, L.pitch + ((y - L.y) / s) * 1.5));
      this.aim();
      return;
    }
    Object.assign(this, { px: L.px, pz: L.pz }); this.aim();
    const a = this.floorXZ(L.x, L.y), b = this.floorXZ(x, y);
    if (a && b) { this.px = L.px + a[0] - b[0]; this.pz = L.pz + a[1] - b[1]; }
    const lim = this.rest.dist * 1.2;
    this.px = Math.max(this.rest.px - lim, Math.min(this.rest.px + lim, this.px));
    this.pz = Math.max(this.rest.pz - lim, Math.min(this.rest.pz + lim, this.pz));
    this.aim();
  }

  private up(e: PointerEvent): void {
    if (this.fingers.delete(e.pointerId) && this.pinch) {
      try { this.cv.releasePointerCapture(e.pointerId); } catch {}
      if (this.fingers.size >= 2) this.pinchStart();
      else this.pinch = null; // the finger left behind does nothing until lifted
      return;
    }
    if (this.look) {
      this.look = null;
      this.cv.style.cursor = 'grab';
      try { this.cv.releasePointerCapture(e.pointerId); } catch {}
      return;
    }
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.c.held = 0;
    try { this.cv.releasePointerCapture(e.pointerId); } catch {}
    if (d.moved) this.send(d.n, d.mode);
  }

  private wheel(e: WheelEvent): void {
    const [x, y] = this.at(e), hit = this.hitAt(x, y);
    e.preventDefault();
    if (!hit) {
      this.dist = Math.max(this.rest.dist * 0.3, Math.min(this.rest.dist * 2.5, this.dist * Math.exp(Math.sign(e.deltaY) * 0.1)));
      this.aim();
      return;
    }
    const p = this.c.pos(hit.n);
    this.c.setPos(hit.n, { level_db: Math.max(-60, Math.min(10, p.level_db + (e.deltaY < 0 ? 1 : -1))) });
    this.pick(hit.n);
  }

  pick(n: number): void {
    if (this.picked === n) return;
    this.picked = n;
    this.onPick(n);
  }
}
