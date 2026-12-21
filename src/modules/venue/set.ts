/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A place in perspective, with the same rules as the set of the STAGE (PLACE.STAGE.WBSps.ca/web/set.ts): where a
 * position stands is its pan, and how tall it stands is its level. Each place (PLACE.ARENA.WBSps.ca,
 * PLACE.STADIUM.WBSps.ca, PLACE.STUDIO.WBSps.ca …) gives its geometry and draws its own floor. This file draws the
 * speakers and the columns, and handles the pointer.
 *
 *   a position   A column on its mark: flat = OFF, the top = +10 decibels. Green while it plays (if it glows it goes), the
 *                legend colour of the theme while it has a source and is quiet, a ring on the floor while it has no
 *                source, grey while it is off. The picked position has a yellow ring (the POSITION module next to the
 *                set shows it).
 *
 * Drag a column to move it (its pan). Drag its top, or turn the wheel over it, for its level. A click picks it. Each
 * position moves, with a source or not, with the TAP or not (without the TAP, the place keeps it here).
 *
 * The camera (user, 2026-12-06: "i want to be able to move around in this space", "rotate"): drag the empty place to
 * go around it and tilt. Shift-drag (or the right / middle button) to slide it. Turn the wheel over the empty place to
 * come nearer or go back. A double-click on the empty place puts the camera back; on an item it opens the channel
 * editor of the item (editor.ts). On a touch screen (user, 2026-12-12: "i cant move around and pan around this with my
 * finger"): one finger is the left mouse button, two fingers slide the place (at their middle), pinch to come nearer,
 * and twist to turn around it. A double tap is the double-click. The foot keys of the M456 (layers.ts) set what shows.
 *
 * Why a separate file: this is the shared set of all places; set-labels.ts lays out the names. Used by: view.ts,
 * faces.ts, coms-gear.ts, props.ts, pick-floor.ts, sport.ts and 14 PLACE.* repositories.
 */

import { demoOn, demoDecibels, demoOutputDecibels, vuOf, drawColumn } from './meter-column';
import { tall, decibelsOf, formatDecibels, LEVEL, POSITIONS, type PlacePosition, type Format, type PlaceClient, type PlaceNames, type PlaceProperties } from './client';
import { drawProperty, type Property } from './props';
import { drawComsGear, watchComsGear, type GearHit, type GearSay } from './coms-gear';
import { wheelNotches } from '../knob-drag';
import { shows, bankOf, bankRange } from './layers';
import { faders } from '../../../Faders.WBSps.ca/web/faders';
import type { GearStore } from './editor';
import { names as faderTapes } from '../../../Faders.WBSps.ca/web/M470F';
import { floorNames, labelsNear, labelsOut, type Box, type Label } from './set-labels';
import { glowBox, held, textPic, written, type TextBox } from './glow-pics';
import { drawWallOnSet } from './wall-clock';

/** A point in metres: [X across, Y up, Z ahead]. */
export type V3 = [number, number, number];

/**
 * Draws the scribble strip drawing of the fader (the ink of masking-tape.ts, a 100 × 30 path) on a ring of the tube,
 * at its top or its foot (user, 2026-12-10: "the drawings that are on the scribble strip … the top and the bottom of
 * the tube").
 */
function inkOn(g: CanvasRenderingContext2D, d: string, cx: number, cy: number, rx: number, ry: number, dpr: number): void {
  let path: Path2D;
  try { path = new Path2D(d); } catch { return; }
  g.save();
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.clip();
  // The strip across the ring: 100 wide over the width of the ring, 30 tall over its depth (at least a third of the width).
  const sy = Math.max(ry, rx / 3) * 2 / 30;
  g.translate(cx - rx, cy - 15 * sy);
  g.scale(rx * 2 / 100, sy);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = 1.6 * dpr / Math.max(0.01, Math.min(rx * 2 / 100, sy));
  g.strokeStyle = 'rgba(245,245,240,0.95)'; g.stroke(path);
  g.restore();
}

/** The theme colours of the set. */
export interface Colours {
  screen: string; floor: string; board: string; edge: string; drop: string; ink: string; legend: string; live: string;
  pick: string; off: string; spk: string; field: string; seat: string; glass: string;
}

/** What the floor painter of a place gets. Why: each place draws its floor with these tools. */
export interface Draw {
  /** The canvas context. */
  g: CanvasRenderingContext2D;
  /** Gives the screen point of a world point. */
  P: (v: V3) => [number, number];
  /** The pixels for each metre at a point (a number = the point [0, 0, Z]). */
  ppm: (at: number | V3) => number;
  /** Fills (and strokes) a polygon of world points. */
  poly: (pts: V3[], fill: string | CanvasGradient, stroke?: string) => void;
  /** Gives a CSS (Cascading Style Sheets) font of this pixel size. */
  font: (px: number, weight?: number) => string;
  dpr: number;
  c: Colours;
  /** Where the camera is (a wall in front of it is not drawn, so a turn never looks into a wall). */
  eye: V3;
}

/** A place: its geometry in metres, how its floor maps to the pan, and how it is drawn. Why: the set, the view and the client all read it. */
export interface Place {
  key: 'arena' | 'stadium' | 'studio' | 'gathering' | 'audience' | 'concerthall' | 'openfield'
    | 'bobsleigh' | 'tennis' | 'pingpong' | 'hockey' | 'boxing' | 'swimming' | 'sports' | 'places';
  name: string;
  /** Where its names and properties are kept (a picked place: for each field, sports.<field>). Else the key. */
  store?: string;
  /** The name of a mark until the user names it (the names of a picked field: SERVER, REFERENCE …; n from 1). */
  who?: (n: number) => string;
  /** The camera at rest: its height, and its distance in front of Z = 0 (it looks at the middle of `fit`). */
  camY: number;
  z0: number;
  /** The height of the tallest column (+10 decibels) and the radius of a column, in metres. */
  hmax: number;
  r: number;
  /** The points that must show (fitted to the screen). */
  fit: V3[];
  /** Where console channel n stands in the patch list of the place (pan x, y), or null. Why: the channel banks. */
  spot?: (n: number) => [number, number] | null;
  /** The home mark of position k+1, as the pan (x, y). */
  home: (k: number) => [number, number];
  /** Keeps a pan (x, y) on the floor. */
  clamp: (x: number, y: number) => [number, number];
  /** Gives the floor (X, Z) of a pan (x, y), and the inverse. */
  toWorld: (x: number, y: number) => [number, number];
  fromWorld: (X: number, Z: number) => [number, number];
  /** Draws below the columns: the floor, its walls or stands. */
  drawFloor: (d: Draw) => void;
  /** Draws over all (the glass of the studio). */
  drawOver?: (d: Draw, w: number, h: number) => void;
  /** The speakers of a format: name, location (metres), and the channel of the mix that lights it. */
  speakers: (f: Format) => [string, number, number, number, number][];
  /** The text for a position while it moves (the stadium: the delay). */
  moving?: (p: PlacePosition) => string;
  /** The format before the TAP gives one. */
  format0: Format;
  /** What stands at position n until the user picks (props.ts; NONE: only the column). */
  props0?: (n: number) => Property;
  /** The turn of the camera at rest around the field (radians; a long field is seen from its side: pick-floor.ts). */
  yaw0?: number;
  /** The height of the floor at (X, Z) in metres (the risers of the studio audience). Flat when not given. */
  ground?: (X: number, Z: number) => number;
}

/** The level in dBFS above which a position is live. */
const LIVE_DB = -50;
/** Gives the peak of the channel levels, or −120. */
const peak = (d: number[]) => (d.length ? Math.max(...d) : -120);
/** The item under a double-click, for the channel editor (editor.ts). */
export type EditHit = { kind: 'pos'; n: number } | GearHit | { kind: 'SPK'; n: number; name: string };
/** Where a column is on the screen. */
interface Hit { n: number; bx: number; by: number; tx: number; ty: number; rx: number; ry: number; ppm: number }

/** The set of one place on its canvas. Why: PlaceView makes one for the M456. */
export class PlaceSet {
  /** The picked position. */
  picked = 1;
  private g: CanvasRenderingContext2D;
  private k = 1; private ox = 0; private oy = 0; private dpr = 1;
  private hits: Hit[] = [];
  private gearHits: GearHit[] = [];
  private spkHits: { name: string; x: number; y: number; r: number }[] = [];
  /** Called for a double-click on an item on the set (view.ts opens the channel editor). */
  onEdit: ((t: EditHit) => void) | null = null;
  /** The own names of the intercom and the outputs (from the editor). */
  gearOwn?: GearStore;
  private drag: { n: number; mode: 'move' | 'lift'; x0: number; y0: number; t0: number; moved: boolean; sent: number } | null = null;
  /** The camera: the turn around the pivot (yaw), the angle up from the floor (pitch), the distance, and the pivot on the floor. */
  private yaw = 0; private pitch = 0; private dist = 0; private px = 0; private pz = 0;
  private rest = { yaw: 0, pitch: 0, dist: 0, px: 0, pz: 0 };
  private eye: V3 = [0, 0, 0]; private fw: V3 = [0, 0, 1]; private rt: V3 = [1, 0, 0]; private upv: V3 = [0, 1, 0];
  private look: { mode: 'turn' | 'slide'; x: number; y: number; yaw: number; pitch: number; px: number; pz: number } | null = null;
  /** The fingers on the glass (pointerId → where). Two fingers: slide at their middle, pinch to come nearer, twist to turn. */
  private fingers = new Map<number, [number, number]>();
  private pinch: { mx: number; my: number; d: number; a: number; dist: number; yaw: number; px: number; pz: number } | null = null;
  private lastTap = 0;
  /** True when the last pointer was a finger: a finger gets a wider target and its own double tap. */
  private touch = false;

  /**
   * The size of the canvas from its last ResizeObserver call, and its colours as last read (for each theme). Nothing is
   * read from the page in a frame (XTM (Ward-Beck XTM console) issue #70: a clientWidth and getComputedStyle in each frame caused a style recalc in each frame).
   */
  private size: [number, number] = [0, 0];
  private colours: { sig: string; c: Colours } | null = null;
  /**
   * The floor as last drawn, and its key (XTM#97). Why: the floor (grass, field, rings, trees, the listener, FRONT) is
   * the same in each frame until the size, the device pixel ratio, the theme, the camera or the place changes, and it took more time
   * than all else on the set. Each frame copies it, then draws the speakers, the zones and the columns over it.
   */
  private floor: { key: string; draw: Place['drawFloor']; cv: HTMLCanvasElement; texts: TextBox[] } | null = null;
  /** The accessible name of the canvas as last set: the place and the whole names of its gear. */
  private told = '';

  constructor(private cv: HTMLCanvasElement, private place: Place, private c: PlaceClient, private names: PlaceNames, private props: PlaceProperties, private onPick: (n: number) => void) {
    this.g = cv.getContext('2d')!;
    watchComsGear(cv);
    new ResizeObserver(([e]) => { this.size = [e.contentRect.width, e.contentRect.height]; }).observe(cv);
    cv.addEventListener('pointerdown', (e) => this.down(e));
    cv.addEventListener('pointermove', (e) => this.move(e));
    cv.addEventListener('pointerup', (e) => this.up(e));
    cv.addEventListener('pointercancel', (e) => this.up(e));
    cv.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    cv.addEventListener('dblclick', (e) => {
      if (this.touch) return; // The double tap already did it (down).
      const t = this.editAt(...this.at(e));
      if (t && this.onEdit) this.onEdit(t); else if (!t) this.home();
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    // The camera at rest: from (0, camY, -z0), it looks at the middle of what must show.
    const f = place.fit, cx = (Math.min(...f.map((p) => p[0])) + Math.max(...f.map((p) => p[0]))) / 2;
    const cz = (Math.min(...f.map((p) => p[2])) + Math.max(...f.map((p) => p[2]))) / 2;
    this.rest = { yaw: place.yaw0 ?? 0, pitch: Math.atan2(place.camY, cz + place.z0), dist: Math.hypot(place.camY, cz + place.z0, cx), px: cx, pz: cz };
    this.home();
  }

  /** Puts the camera back at rest. */
  home(): void { ({ yaw: this.yaw, pitch: this.pitch, dist: this.dist, px: this.px, pz: this.pz } = this.rest); this.aim(); }

  /** Calculates the camera axes and the eye from yaw, pitch, distance and pivot. */
  private aim(): void {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.fw = [sy * cp, -sp, cy * cp];
    this.rt = [cy, 0, -sy];
    this.upv = [sy * sp, cp, cy * sp];
    this.eye = [this.px - this.fw[0] * this.dist, -this.fw[1] * this.dist, this.pz - this.fw[2] * this.dist];
  }

  /** Gives a point in camera space (right, up, depth). */
  private cam([X, Y, Z]: V3): V3 {
    const d: V3 = [X - this.eye[0], Y - this.eye[1], Z - this.eye[2]];
    const dot = (a: V3) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
    return [dot(this.rt), dot(this.upv), Math.max(0.05, dot(this.fw))];
  }
  /** Gives the screen point of a world point. */
  private P = (v: V3): [number, number] => { const [x, y, z] = this.cam(v); return [this.ox + (x / z) * this.k, this.oy - (y / z) * this.k]; };
  /** Gives the pixels for each metre at a point. */
  private ppm = (at: number | V3): number => this.k / this.cam(typeof at === 'number' ? [0, 0, at] : at)[2];

  /** Fits the scale with the camera at rest, so a turn or a zoom changes what shows, not the scale. */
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

  /** Gives the floor point (world X, Z) under a screen point, or null above the horizon. */
  private floorXZ(sx: number, sy: number, h = 0): [number, number] | null {
    const u = (sx - this.ox) / this.k, v = -(sy - this.oy) / this.k;
    const dir = [0, 1, 2].map((i) => this.rt[i] * u + this.upv[i] * v + this.fw[i]);
    if (dir[1] > -1e-4 || this.eye[1] <= h) return null;
    const t = (h - this.eye[1]) / dir[1];
    return [this.eye[0] + dir[0] * t, this.eye[2] + dir[2] * t];
  }

  /** Gives the floor point under a screen point as the pan (x, y). */
  private floorAt(sx: number, sy: number): [number, number] | null {
    let w = this.floorXZ(sx, sy);
    // On risers: find where the ray meets the floor at the height found, and do it again a few times.
    for (let i = 0; i < 4 && w && this.place.ground; i++) w = this.floorXZ(sx, sy, this.place.ground(w[0], w[1])) ?? w;
    return w ? this.place.clamp(...this.place.fromWorld(w[0], w[1])) : null;
  }

  /** Reads the theme colours from the CSS of the canvas. */
  private readColours(): Colours {
    const cs = getComputedStyle(this.cv);
    const col = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
    return {
      screen: col('--stage-screen', 'transparent'), /* no black: the plate shows through (user, 2026-12-17: "no black `BG`") */ floor: col('--stage-floor', '#3b2a1d'), board: col('--stage-board', 'rgba(0,0,0,0.35)'),
      edge: col('--stage-edge', '#1b130c'), drop: col('--stage-drop', '#20120f'), ink: col('--stage-ink', col('--wbs-ink', 'rgba(236,230,214,0.9)')), // the theme's ink ("themed")
      legend: col('--wbs-legend', '#ea580c'), live: col('--stage-live', '#22c55e'), pick: col('--stage-pick', '#facc15'),
      off: col('--stage-off', '#6b7280'), spk: col('--stage-speaker', '#16181b'), field: col('--venue-field', '#1f5130'),
      seat: col('--venue-seat', '#2a2f38'), glass: col('--venue-glass', 'rgba(150,190,220,0.08)'),
    };
  }

  /** Draws one frame. Why: PlaceView calls it in each shown frame. */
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
    this.fit(W, H);
    // the labels half as big again (user, 2026-12-17: "the labels should be 1.5X")
    const font = (px: number, wgt = 800) => `${wgt} ${(1.5 * Math.max(9 * dpr, px)).toFixed(0)}px 'Helvetica Neue', Helvetica, Arial, sans-serif`;
    /** Gives the painter tools on a context (the set, or the canvas of the floor). */
    const tools = (x: CanvasRenderingContext2D): Draw => ({
      g: x, P: this.P, ppm: this.ppm, font, dpr, c, eye: this.eye,
      poly: (pts, fill, stroke) => {
        x.beginPath(); pts.forEach((p, i) => { const [sx, sy] = this.P(p); if (i) x.lineTo(sx, sy); else x.moveTo(sx, sy); }); x.closePath();
        x.fillStyle = fill; x.fill(); if (stroke) { x.strokeStyle = stroke; x.lineWidth = dpr; x.stroke(); }
      },
    });
    const d = tools(g);
    let floorTexts: TextBox[];
    /** Draws the floor, then its words, none over another; gives the words. */
    const floor = (t: Draw) => { const words = held(() => this.place.drawFloor(t)); return written(() => floorNames(t.g, words, W, H)); };
    // The floor: drawn again only when its key changes. While the camera moves (a drag or two fingers), the key changes
    // in each frame, so the floor is then drawn on the set directly and the copy is let go.
    if (this.look || this.pinch) {
      this.floor = null;
      g.clearRect(0, 0, W, H); g.fillStyle = c.screen; g.fillRect(0, 0, W, H);
      floorTexts = floor(d);
    } else {
      const key = `${W}|${H}|${dpr}|${this.colours.sig}|${this.k}|${this.ox}|${this.oy}|${this.yaw}|${this.pitch}|${this.dist}|${this.px}|${this.pz}`;
      if (this.floor?.key !== key || this.floor.draw !== this.place.drawFloor) {
        const fc = this.floor?.cv ?? document.createElement('canvas');
        fc.width = W; fc.height = H; // Also clears it.
        const fg = fc.getContext('2d')!;
        fg.fillStyle = c.screen; fg.fillRect(0, 0, W, H);
        const texts = floor(tools(fg));
        this.floor = { key, draw: this.place.drawFloor, cv: fc, texts };
      }
      g.save(); g.globalAlpha = 1; g.globalCompositeOperation = 'copy';
      g.drawImage(this.floor.cv, 0, 0); g.restore();
      floorTexts = this.floor.texts;
    }
    // The wall clock and the two timers, hung in the world past the R speaker (wall-clock.ts drawWallOnSet; user,
    // 2026-12-20: "the clock and count up and count down timers should be a part of the set in 3d space"): drawn first,
    // so all that stands in front of it covers it, and its box is kept clear of the names.
    const wall = this.wallPlace();
    const wallBox = wall && this.cam(wall.at)[2] > 0 ? (() => {
      const [centreHorizontal, centreVertical] = this.P(wall.at), diameter = Math.max(44 * dpr, Math.min(H * 0.35, wall.metres * this.ppm(wall.at)));
      // (the theme sets the clock's colours on the hidden HTML (HyperText Markup Language) wall: theme files, body.theme-* .vn-wall)
      return drawWallOnSet(g, this.cv.parentElement?.querySelector('.vn-wall') ?? this.cv, centreHorizontal, centreVertical - diameter / 2, diameter);
    })() : null;
    // The names of the speakers, the zones and the gear are written last, when all are known (set-labels.ts).
    const spkNames: Label[] = [], zoneNames: Label[] = [], gearSay: GearSay = { labels: [], names: [] };

    // The speakers of the format, lit by their channel of the mix.
    const mm = this.c.state.master;
    this.spkHits = [];
    const spk = (shows('out') ? this.place.speakers(mm.format) : []).sort((a, b) => this.cam([b[1], b[2], b[3]])[2] - this.cam([a[1], a[2], a[3]])[2]);
    for (const [name, X, Y, Z, ch] of spk) {
      const m = this.ppm([X, Y, Z]), [px, py] = this.P([X, Y, Z]), bw = 0.7 * m, bh = 1.0 * m;
      const lvl = demoOn() ? demoOutputDecibels(ch) : this.c.online ? mm.out_dbfs[ch] ?? -120 : -120, glow = Math.max(0, Math.min(1, (lvl + 50) / 50));
      // Its glow is a picture (glow-pics.ts, #115), not a shadowBlur in each frame.
      glowBox(g, px - bw / 2, py - bh / 2, bw, bh, glow * 18 * dpr, c.live, c.spk, glow > 0 ? c.live : c.off, 1.5 * dpr);
      g.beginPath(); g.arc(px, py + bh * 0.12, bw * 0.3, 0, Math.PI * 2); g.stroke();
      spkNames.push({ text: this.gearOwn?.of(`SPK ${name}`).name || name, horizontal: px, vertical: py - bh / 2 - 2 * dpr, anchorHorizontal: px, anchorVertical: py - bh / 2, font: font(bw * 0.42), fill: c.ink, first: false });
      this.spkHits.push({ name, x: px, y: py, r: Math.max(bw, bh) * 0.7 });
    }

    // The zones of the PA (Public Address) where they are (user, 2026-12-10: "these should be reflected here"): a loudspeaker on a pole
    // with its name below it, lit by its output. Muted: red. Talkback: yellow (their M495s: LOUDSPEAKERS).
    const zs = (shows('out') ? this.c.state.zones ?? [] : []).map((z) => ({ z, w: this.place.toWorld(z.x, z.y) }))
      .sort((a, b) => this.cam([b.w[0], 0, b.w[1]])[2] - this.cam([a.w[0], 0, a.w[1]])[2]);
    for (const { z, w: [X, Z] } of zs) {
      const yf = this.place.ground?.(X, Z) ?? 0, top = yf + this.place.hmax * 0.55;
      const m = this.ppm([X, top, Z]), [fx, fy] = this.P([X, yf, Z]), [px, py] = this.P([X, top, Z]), bw = 0.6 * m, bh = 0.85 * m;
      const lvl = this.c.online && z.out_dbfs?.length ? Math.max(...z.out_dbfs) : -120, glow = z.mute ? 0 : Math.max(0, Math.min(1, (lvl + 50) / 50));
      const edge = z.mute ? '#ef4444' : z.talk || z.keyed ? c.pick : glow > 0 ? c.live : c.off;
      g.strokeStyle = c.off; g.lineWidth = dpr; g.setLineDash([3 * dpr, 3 * dpr]);
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(px, py + bh / 2); g.stroke(); g.setLineDash([]);
      glowBox(g, px - bw / 2, py - bh / 2, bw, bh, glow * 16 * dpr, edge, c.spk, edge, 1.5 * dpr);
      g.beginPath(); g.arc(px, py + bh * 0.12, bw * 0.28, 0, Math.PI * 2); g.stroke();
      zoneNames.push({ text: z.name, horizontal: px, vertical: py + bh / 2 + 3 * dpr, anchorHorizontal: px, anchorVertical: py + bh / 2, font: font(Math.min(14 * dpr, bw * 0.4)), fill: c.ink, first: false, under: true });
    }

    // The turrets and panels of the intercom (coms-gear.ts).
    this.gearHits = drawComsGear(d, this.place, (v) => this.cam(v)[2], gearSay, this.gearOwn, demoOn() ? Math.max(demoOutputDecibels(0), demoOutputDecibels(1)) : this.c.online ? peak(mm.out_dbfs) : -120);

    // The positions, far to near, so that the near positions are in front.
    const R = this.place.r, HMAX = this.place.hmax;
    const order = (shows('ch') ? this.banked() : []).map((p) => ({ p, w: this.place.toWorld(p.x, p.y) }))
      .map((o) => ({ ...o, z: this.cam([o.w[0], 0, o.w[1]])[2] })).sort((a, b) => b.z - a.z);
    this.hits = [];
    const labels: Label[] = [];
    for (const { p, w: [X, Z] } of order) {
      // PICK lifts the microphone and its tower off the floor (or lowers them), with a dashed plumb line down to the mark
      // (user, 2026-12-09: "PULL is not pulling the `mic` away from the floor or the tower of sound").
      const yf = this.place.ground?.(X, Z) ?? 0, y0 = yf + (p.z ?? 0) * HMAX * 0.5;
      // What stands there (WYSIWYG): in front of its column. The column is then a slim beam through it.
      const what = this.props.of(p.n), slim = what === 'NONE' ? 1 : 0.45;
      const m = this.ppm([X, y0, Z]), hgt = tall(p.level_db) * HMAX;
      const [bx, by] = this.P([X, y0, Z]), [tx, ty] = this.P([X, y0 + hgt, Z]);
      // The depth of the ring on the screen: a radius in the forward direction of the camera, along the floor.
      const fl = Math.hypot(this.fw[0], this.fw[2]) || 1, far = this.P([X + (R * this.fw[0]) / fl, y0, Z + (R * this.fw[2]) / fl]);
      const rx = R * m * slim, ry = Math.max(rx * 0.08, Math.min(rx, Math.hypot(far[0] - bx, far[1] - by) * slim));
      if (p.n <= POSITIONS) this.hits.push({ n: p.n, bx, by, tx, ty, rx, ry, ppm: m }); // a console channel stands, it is not dragged
      // DEMO (demo.ts): a pretended event on each position.
      const demo = demoOn(), has = !!p.flow || demo, sig = demo ? demoDecibels(p.n) : peak(p.dbfs);
      const live = (demo || (this.c.online && !!p.flow)) && p.on && sig > LIVE_DB && p.level_db > -60;
      // In the colour of the console (the tape of the fader, user 2026-12-10: "the coloured hats and bottoms … matching the
      // fader colours"). If its tape has no colour: the theme colour (live green, assigned legend, off grey).
      const tint = faderTapes.col[p.n], ink = faderTapes.ink[p.n];
      const body = tint || (!has || !p.on ? c.off : live ? c.live : c.legend);
      const [fx, fy] = yf === y0 ? [bx, by] : this.P([X, yf, Z]);
      g.beginPath(); g.ellipse(fx, fy, rx * 1.35, ry * 1.35, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
      g.lineWidth = (p.n === this.picked ? 2.5 : 1.2) * dpr; g.strokeStyle = p.n === this.picked ? c.pick : body || c.off; g.stroke();
      if (ink) inkOn(g, ink, fx, fy, rx * 1.35, ry * 1.35, dpr);
      if (yf !== y0) { g.save(); g.setLineDash([3 * dpr, 3 * dpr]); g.lineWidth = dpr; g.beginPath(); g.moveTo(fx, fy); g.lineTo(bx, by); g.stroke(); g.restore(); }
      // The column is a floating AMS-81 (meter-column.ts), as tall as its level, lit by what it plays.
      if (hgt > 0) {
        const { vu, pk } = vuOf(`${this.place.key}.${p.n}`, (demo || this.c.online) && has && p.on ? sig : -120);
        drawColumn({ g, dpr, bx, by, tx, ty, rx, ry, vu, pk, off: c.off, cap: p.n === this.picked ? c.pick : body, dim: !has, tint });
        if (ink) inkOn(g, ink, tx, ty, rx, ry, dpr);
      }
      drawProperty(d, what, X, y0, Z);
      // Its name above it, laid out after all columns are drawn (labelsOut).
      labels.push({ text: p.n > POSITIONS ? (faderTapes.text[p.n] || p.label || `CH ${p.n}`).toUpperCase().slice(0, 8) : has ? this.names.of(p) : String(p.n), horizontal: tx, vertical: (hgt > 0 ? ty - ry : by - ry) - 3 * dpr, anchorHorizontal: tx, anchorVertical: hgt > 0 ? ty - ry : by - ry,
        font: font(R * m * 0.85), fill: p.n === this.picked ? c.pick : has ? c.ink : c.off, first: p.n === this.picked });
    }
    // All names, none over another: what the floor says stays, then the gear, the speakers, the columns, and the rest.
    const boxes: Box[] = floorTexts.map((t) => [t.x0, t.y0, t.x1, t.y1]);
    if (wallBox) boxes.push(wallBox);
    // LABELS off (layers.ts): no names on the set, only the words of the floor
    const texts = !shows('lbl') ? [] : written(() => {
      labelsNear(g, 'gear', gearSay.labels, dpr, W, H, boxes);
      labelsNear(g, 'speakers', spkNames, dpr, W, H, boxes);
      labelsOut(g, labels, dpr, W, H, boxes);
      labelsNear(g, 'zones', zoneNames, dpr, W, H, boxes);
      labelsNear(g, 'names', gearSay.names, dpr, W, H, boxes);
    });
    // What the set says and where, for Placements.WBSps.ca/tools/check-set-labels.mjs.
    (cv as HTMLCanvasElement & { xtmTexts?: TextBox[] }).xtmTexts = [...floorTexts, ...texts];
    this.tell();
    if (this.drag?.moved) {
      const h = this.hits.find((x) => x.n === this.drag!.n), p = this.c.position(this.drag.n);
      const say = this.drag.mode === 'lift' ? formatDecibels(p.level_db) : this.place.moving?.(p) ?? '';
      if (h && say) textPic(g, say, h.bx, h.by + h.ry + 3 * dpr, font(h.rx * 0.8), c.pick, 'top');
    }
    this.place.drawOver?.(d, W, H);
  }

  /**
   * Where the wall clock hangs: its centre in the world and its size in metres. Past the R speaker on the line from L
   * to R, a third of their spacing out and a tenth of it up, as wide as a seventh of it; with no L and R, beside the
   * right edge of the place, high over its middle.
   */
  private wallPlace(): { at: V3; metres: number } | null {
    const speakers = this.place.speakers(this.c.state.master.format), named = (name: string) => speakers.find((speaker) => speaker[0] === name);
    const left = named('L'), right = named('R');
    if (left && right) {
      const across = right[1] - left[1], deep = right[3] - left[3], spacing = Math.hypot(across, deep);
      if (spacing > 0) return { at: [right[1] + (across / spacing) * spacing * 0.3, right[2] + spacing * 0.1, right[3] + (deep / spacing) * spacing * 0.3], metres: spacing * 0.14 };
    }
    if (!this.place.fit.length) return null;
    const horizontals = this.place.fit.map((point) => point[0]), depths = this.place.fit.map((point) => point[2]);
    const widest = Math.max(...horizontals) - Math.min(...horizontals);
    return { at: [Math.max(...horizontals) + widest * 0.1, this.place.hmax * 1.5, (Math.min(...depths) + Math.max(...depths)) / 2], metres: Math.max(1, widest * 0.1) };
  }

  /** Gives the canvas its accessible name: the place, and the whole name of each item of gear (a label can be short: ANN 1). */
  private tell(): void {
    const say = [this.place.name, ...[...this.gearHits].sort((a, b) => a.kind.localeCompare(b.kind) || a.n - b.n).map((o) => o.full)].join('; ');
    if (say === this.told) return;
    this.told = say;
    this.cv.setAttribute('role', 'img');
    this.cv.setAttribute('aria-label', say);
  }

  /** The fader poll is on (the first time a bank needs the console's channels). */
  private watching = false;
  /**
   * Gives what the set shows of the shown bank (layers.ts): bank 1-24 the place's positions and CHANNEL 17-24, each other
   * bank its console channels. A console channel shows while it has a source, at its spot in the place's patch list,
   * else in rows across the floor; it stands as tall as its fader (0 decibels as tall as a position at 0 decibels).
   */
  private banked(): PlacePosition[] {
    const b = bankOf(), [a, z] = bankRange(b);
    if (!this.watching) { this.watching = true; faders.watch(this.cv); }
    const out: PlacePosition[] = b === 0 ? [...this.c.state.positions] : [];
    for (let n = Math.max(a, POSITIONS + 1); n <= z; n++) {
      const f = faders.ch(n);
      if (!f.flow) continue;
      const i = n - a, at = this.place.spot?.(n) ?? [-0.84 + (i % 8) * 0.24, -0.3 + Math.floor(i / 8) * 0.3];
      const [x, y] = this.place.clamp(at[0], at[1]);
      out.push({ n, flow: f.flow, label: f.label, x, y, z: 0, level_db: Math.max(LEVEL[0], f.level_db), on: f.on, dbfs: f.dbfs, delay_ms: 0 });
    }
    return out;
  }

  /** Gives the canvas pixel of a pointer event. */
  private at(e: MouseEvent): [number, number] {
    const r = this.cv.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * this.cv.width, ((e.clientY - r.top) / r.height) * this.cv.height];
  }

  /** Gives the gear under a point, the nearest first. */
  private gearAt(x: number, y: number): GearHit | undefined { return [...this.gearHits].reverse().find((o) => Math.hypot(x - o.x, y - o.y) <= o.r); }

  /** Gives the item under a double-click: a position first, then the gear and the speakers, nearest first. */
  private editAt(x: number, y: number): EditHit | null {
    const h = this.hitAt(x, y);
    if (h) return { kind: 'pos', n: h.n };
    const g = this.gearAt(x, y);
    if (g) return g;
    const sp = this.spkHits.find((o) => Math.hypot(x - o.x, y - o.y) <= o.r);
    return sp ? { kind: 'SPK', n: 0, name: sp.name } : null;
  }

  /** Gives the column under a point: its top (lift the level) or its body or mark (move it). */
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

  /** Starts (or starts again) the pinch from the two fingers where they are now. */
  private pinchStart(): void {
    const [a, b] = [...this.fingers.values()];
    this.pinch = { mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      a: Math.atan2(b[1] - a[1], b[0] - a[0]), dist: this.dist, yaw: this.yaw, px: this.px, pz: this.pz };
  }

  /** Moves the camera with the two fingers. */
  private pinchMove(): void {
    const P = this.pinch!, [a, b] = [...this.fingers.values()];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]) - P.a;
    this.dist = Math.max(this.rest.dist * 0.3, Math.min(this.rest.dist * 2.5, P.dist * (P.d / d)));
    this.yaw = P.yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
    // Slide with the middle of the fingers: one pixel moves the floor width of one pixel at the pivot (the floor under a
    // finger near the horizon is too far away to follow point for point).
    const m = this.dist / (this.k || 1), dx = (mx - P.mx) * m, dy = (my - P.my) * m;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lim = this.rest.dist * 1.2;
    this.px = Math.max(this.rest.px - lim, Math.min(this.rest.px + lim, P.px - dx * cy + dy * sy));
    this.pz = Math.max(this.rest.pz - lim, Math.min(this.rest.pz + lim, P.pz + dx * sy + dy * cy));
    this.aim();
  }

  /** Starts a drag of a column, or of the camera. */
  private down(e: PointerEvent): void {
    this.touch = e.pointerType === 'touch';
    if (this.touch) {
      this.fingers.set(e.pointerId, this.at(e));
      this.cv.setPointerCapture(e.pointerId);
      e.preventDefault();
      if (this.fingers.size >= 2) {
        // A second finger: the action of the first finger stops (a moved column is sent), and the camera follows both.
        if (this.drag) { if (this.drag.moved) this.send(this.drag.n, this.drag.mode); this.drag = null; this.c.held = 0; }
        this.look = null;
        if (this.fingers.size === 2) this.pinchStart();
        return;
      }
      // A double tap on the empty place = home, on an item = its editor (touch does not always fire dblclick).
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
    this.drag = { ...hit, x0: x, y0: y, t0: tall(this.c.position(hit.n).level_db), moved: false, sent: 0 };
    this.c.held = hit.n;
    this.pick(hit.n);
  }

  /** Moves the dragged column or the camera, or sets the cursor. */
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
      // The tooltip: the whole name of the gear under the pointer.
      const full = this.gearAt(x, y)?.full ?? '';
      if (this.cv.title !== full) { if (full) this.cv.title = full; else this.cv.removeAttribute('title'); }
      return;
    }
    const d = this.drag, p = this.c.position(d.n);
    if (!d.moved && Math.hypot(x - d.x0, y - d.y0) < 3 * this.dpr) return;
    d.moved = true;
    if (d.mode === 'lift') {
      const h = this.hits.find((k) => k.n === d.n)!;
      p.level_db = decibelsOf(d.t0 + (d.y0 - y) / (h.ppm * this.place.hmax));
    } else {
      const at = this.floorAt(x, y);
      if (at) [p.x, p.y] = at;
    }
    this.c.stamp++;
    const now = performance.now();
    if (now - d.sent > 40) { d.sent = now; this.send(d.n, d.mode); }
  }

  /** Sends the position or the level of position n. */
  private send(n: number, mode: 'move' | 'lift'): void {
    const p = this.c.position(n);
    this.c.setPosition(n, mode === 'lift' ? { level_db: p.level_db } : { x: +p.x.toFixed(3), y: +p.y.toFixed(3) });
  }

  /** Moves the camera. Turn: across = around the place, up and down = tilt. Slide: the pivot follows the pointer over the floor. */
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

  /** Ends a drag of a column, of the camera, or a pinch. */
  private up(e: PointerEvent): void {
    if (this.fingers.delete(e.pointerId) && this.pinch) {
      try { this.cv.releasePointerCapture(e.pointerId); } catch {}
      if (this.fingers.size >= 2) this.pinchStart();
      else this.pinch = null; // The finger that stays does nothing until it is lifted.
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

  /** The wheel: over a column it sets the level, else it moves the camera nearer or farther. */
  private wheel(e: WheelEvent): void {
    const [x, y] = this.at(e), hit = this.hitAt(x, y);
    e.preventDefault();
    if (!hit) {
      this.dist = Math.max(this.rest.dist * 0.3, Math.min(this.rest.dist * 2.5, this.dist * Math.exp(Math.sign(e.deltaY) * 0.1)));
      this.aim();
      return;
    }
    // a decibel a notch of the wheel or the pad (knob-drag.ts wheelNotches: the Mac's natural scrolling undone)
    const notches = wheelNotches(e);
    if (!notches) return;
    const p = this.c.position(hit.n);
    this.c.setPosition(hit.n, { level_db: Math.max(-60, Math.min(10, p.level_db + notches)) });
    this.pick(hit.n);
  }

  /** Picks position n and tells the view. */
  pick(n: number): void {
    if (this.picked === n) return;
    this.picked = n;
    this.onPick(n);
  }
}
