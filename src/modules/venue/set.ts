/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A place in perspective, with the same rules as the set of the STAGE (SUB MODULE - PLACE.STAGE.WBSps.ca/web/set.ts): where a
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
import { faders } from '../../../SUB MODULE - Faders.WBSps.ca/web/faders';
import type { GearStore } from './editor';
import { names as faderTapes } from '../../../SUB MODULE - Faders.WBSps.ca/web/M470F';
import { floorNames, labelsNear, labelsOut, type Box, type Label } from './set-labels';
import { glowBox, held, textPicture, written, type TextBox } from './glow-pics';
import { drawWallOnSet } from './wall-clock';

/** A point in metres: [X across, Y up, Z ahead]. */
export type V3 = [number, number, number];

/**
 * Draws the scribble strip drawing of the fader (the ink of masking-tape.ts, a 100 × 30 path) on a ring of the tube,
 * at its top or its foot (user, 2026-12-10: "the drawings that are on the scribble strip … the top and the bottom of
 * the tube").
 */
function inkOn(context: CanvasRenderingContext2D, pathData: string, cx: number, centerVertical: number, radiusHorizontal: number, radiusVertical: number, pixelRatio: number): void {
  let path: Path2D;
  try { path = new Path2D(pathData); } catch { return; }
  context.save();
  context.beginPath(); context.ellipse(cx, centerVertical, radiusHorizontal, radiusVertical, 0, 0, Math.PI * 2); context.clip();
  // The strip across the ring: 100 wide over the width of the ring, 30 tall over its depth (at least a third of the width).
  const step = Math.max(radiusVertical, radiusHorizontal / 3) * 2 / 30;
  context.translate(cx - radiusHorizontal, centerVertical - 15 * step);
  context.scale(radiusHorizontal * 2 / 100, step);
  context.lineCap = 'round'; context.lineJoin = 'round';
  context.lineWidth = 1.6 * pixelRatio / Math.max(0.01, Math.min(radiusHorizontal * 2 / 100, step));
  context.strokeStyle = 'rgba(245,245,240,0.95)'; context.stroke(path);
  context.restore();
}

/** The theme colours of the set. */
export interface Colours {
  screen: string; floor: string; board: string; edge: string; drop: string; ink: string; legend: string; live: string;
  pick: string; off: string; speaker: string; field: string; seat: string; glass: string;
}

/** What the floor painter of a place gets. Why: each place draws its floor with these tools. */
export interface Draw {
  /** The canvas context. */
  context: CanvasRenderingContext2D;
  /** Gives the screen point of a world point. */
  project: (point: V3) => [number, number];
  /** The pixels for each metre at a point (a number = the point [0, 0, Z]). */
  ppm: (at: number | V3) => number;
  /** Fills (and strokes) a polygon of world points. */
  polygon: (points: V3[], fill: string | CanvasGradient, stroke?: string) => void;
  /** Gives a CSS (Cascading Style Sheets) font of this pixel size. */
  font: (pixels: number, weight?: number) => string;
  pixelRatio: number;
  colours: Colours;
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
  who?: (number: number) => string;
  /** The camera at rest: its height, and its distance in front of Z = 0 (it looks at the middle of `fit`). */
  cameraHeight: number;
  cameraDepth: number;
  /** The height of the tallest column (+10 decibels) and the radius of a column, in metres. */
  hmax: number;
  radius: number;
  /** The points that must show (fitted to the screen). */
  fit: V3[];
  /** Where console channel n stands in the patch list of the place (pan x, y), or null. Why: the channel banks. */
  spot?: (number: number) => [number, number] | null;
  /** The home mark of position k+1, as the pan (x, y). */
  home: (slot: number) => [number, number];
  /** Keeps a pan (x, y) on the floor. */
  clamp: (horizontal: number, vertical: number) => [number, number];
  /** Gives the floor (X, Z) of a pan (x, y), and the inverse. */
  toWorld: (horizontal: number, vertical: number) => [number, number];
  fromWorld: (worldHorizontal: number, worldDepth: number) => [number, number];
  /** Draws below the columns: the floor, its walls or stands. */
  drawFloor: (draw: Draw) => void;
  /** Draws over all (the glass of the studio). */
  drawOver?: (draw: Draw, width: number, height: number) => void;
  /** The speakers of a format: name, location (metres), and the channel of the mix that lights it. */
  speakers: (format: Format) => [string, number, number, number, number][];
  /** The text for a position while it moves (the stadium: the delay). */
  moving?: (position: PlacePosition) => string;
  /** The format before the TAP gives one. */
  format0: Format;
  /** What stands at position n until the user picks (props.ts; NONE: only the column). */
  initialProperties?: (number: number) => Property;
  /** The turn of the camera at rest around the field (radians; a long field is seen from its side: pick-floor.ts). */
  yaw0?: number;
  /** The height of the floor at (X, Z) in metres (the risers of the studio audience). Flat when not given. */
  ground?: (worldHorizontal: number, worldDepth: number) => number;
}

/** The level in dBFS above which a position is live. */
const LIVE_DECIBELS = -50;
/** Gives the peak of the channel levels, or −120. */
const peak = (values: number[]) => (values.length ? Math.max(...values) : -120);
/** The item under a double-click, for the channel editor (editor.ts). */
export type EditHit = { kind: 'pos'; number: number } | GearHit | { kind: 'SPK'; number: number; name: string };
/** Where a column is on the screen. */
interface Hit { number: number; bx: number; by: number; topHorizontal: number; ty: number; radiusHorizontal: number; radiusVertical: number; ppm: number }

/** The set of one place on its canvas. Why: PlaceView makes one for the M456. */
export class PlaceSet {
  /** The picked position. */
  picked = 1;
  private context: CanvasRenderingContext2D;
  private scale = 1; private originHorizontal = 0; private originVertical = 0; private pixelRatio = 1;
  private hits: Hit[] = [];
  private gearHits: GearHit[] = [];
  private speakerHits: { name: string; horizontal: number; vertical: number; radius: number }[] = [];
  /** Called for a double-click on an item on the set (view.ts opens the channel editor). */
  onEdit: ((hit: EditHit) => void) | null = null;
  /** The own names of the intercom and the outputs (from the editor). */
  gearOwn?: GearStore;
  private drag: { number: number; mode: 'move' | 'lift'; startHorizontal: number; startVertical: number; startTime: number; moved: boolean; sent: number } | null = null;
  /** The camera: the turn around the pivot (yaw), the angle up from the floor (pitch), the distance, and the pivot on the floor. */
  private yaw = 0; private pitch = 0; private distance = 0; private panHorizontal = 0; private panDepth = 0;
  private rest = { yaw: 0, pitch: 0, dist: 0, px: 0, pz: 0 };
  private eye: V3 = [0, 0, 0]; private forward: V3 = [0, 0, 1]; private right: V3 = [1, 0, 0]; private upward: V3 = [0, 1, 0];
  private look: { mode: 'turn' | 'slide'; horizontal: number; vertical: number; yaw: number; pitch: number; panHorizontal: number; panDepth: number } | null = null;
  /** The fingers on the glass (pointerId → where). Two fingers: slide at their middle, pinch to come nearer, twist to turn. */
  private fingers = new Map<number, [number, number]>();
  private pinch: { middleHorizontal: number; middleVertical: number; spread: number; angle: number; distance: number; yaw: number; panHorizontal: number; panDepth: number } | null = null;
  private lastTap = 0;
  /** True when the last pointer was a finger: a finger gets a wider target and its own double tap. */
  private touch = false;

  /**
   * The size of the canvas from its last ResizeObserver call, and its colours as last read (for each theme). Nothing is
   * read from the page in a frame (XTM (Ward-Beck XTM console) issue #70: a clientWidth and getComputedStyle in each frame caused a style recalc in each frame).
   */
  private size: [number, number] = [0, 0];
  private colours: { signature: string; colours: Colours } | null = null;
  /**
   * The floor as last drawn, and its key (XTM#97). Why: the floor (grass, field, rings, trees, the listener, FRONT) is
   * the same in each frame until the size, the device pixel ratio, the theme, the camera or the place changes, and it took more time
   * than all else on the set. Each frame copies it, then draws the speakers, the zones and the columns over it.
   */
  private floor: { key: string; draw: Place['drawFloor']; canvas: HTMLCanvasElement; texts: TextBox[] } | null = null;
  /** The accessible name of the canvas as last set: the place and the whole names of its gear. */
  private told = '';

  constructor(private canvas: HTMLCanvasElement, private place: Place, private client: PlaceClient, private names: PlaceNames, private properties: PlaceProperties, private onPick: (number: number) => void) {
    this.context = canvas.getContext('2d')!;
    watchComsGear(canvas);
    new ResizeObserver(([entry]) => { this.size = [entry.contentRect.width, entry.contentRect.height]; }).observe(canvas);
    canvas.addEventListener('pointerdown', (event) => this.down(event));
    canvas.addEventListener('pointermove', (event) => this.move(event));
    canvas.addEventListener('pointerup', (event) => this.up(event));
    canvas.addEventListener('pointercancel', (event) => this.up(event));
    canvas.addEventListener('wheel', (event) => this.wheel(event), { passive: false });
    canvas.addEventListener('dblclick', (event) => {
      if (this.touch) return; // The double tap already did it (down).
      const hit = this.editAt(...this.at(event));
      if (hit && this.onEdit) this.onEdit(hit); else if (!hit) this.home();
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    // The camera at rest: from (0, cameraHeight, -z0), it looks at the middle of what must show.
    const fit = place.fit, cx = (Math.min(...fit.map((point) => point[0])) + Math.max(...fit.map((point) => point[0]))) / 2;
    const centerDepth = (Math.min(...fit.map((point) => point[2])) + Math.max(...fit.map((point) => point[2]))) / 2;
    this.rest = { yaw: place.yaw0 ?? 0, pitch: Math.atan2(place.cameraHeight, centerDepth + place.cameraDepth), dist: Math.hypot(place.cameraHeight, centerDepth + place.cameraDepth, cx), px: cx, pz: centerDepth };
    this.home();
  }

  /** Puts the camera back at rest. */
  home(): void { ({ yaw: this.yaw, pitch: this.pitch, dist: this.distance, px: this.panHorizontal, pz: this.panDepth } = this.rest); this.aim(); }

  /** Calculates the camera axes and the eye from yaw, pitch, distance and pivot. */
  private aim(): void {
    const cosineYaw = Math.cos(this.yaw), sineYaw = Math.sin(this.yaw), cosinePitch = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.forward = [sineYaw * cosinePitch, -sp, cosineYaw * cosinePitch];
    this.right = [cosineYaw, 0, -sineYaw];
    this.upward = [sineYaw * sp, cosinePitch, cosineYaw * sp];
    this.eye = [this.panHorizontal - this.forward[0] * this.distance, -this.forward[1] * this.distance, this.panDepth - this.forward[2] * this.distance];
  }

  /** Gives a point in camera space (right, up, depth). */
  private cam([worldHorizontal, worldHeight, worldDepth]: V3): V3 {
    const offset: V3 = [worldHorizontal - this.eye[0], worldHeight - this.eye[1], worldDepth - this.eye[2]];
    const dot = (other: V3) => other[0] * offset[0] + other[1] * offset[1] + other[2] * offset[2];
    return [dot(this.right), dot(this.upward), Math.max(0.05, dot(this.forward))];
  }
  /** Gives the screen point of a world point. */
  private project = (point: V3): [number, number] => { const [horizontal, vertical, depth] = this.cam(point); return [this.originHorizontal + (horizontal / depth) * this.scale, this.originVertical - (vertical / depth) * this.scale]; };
  /** Gives the pixels for each metre at a point. */
  private ppm = (at: number | V3): number => this.scale / this.cam(typeof at === 'number' ? [0, 0, at] : at)[2];

  /** Fits the scale with the camera at rest, so a turn or a zoom changes what shows, not the scale. */
  private fit(width: number, height: number): void {
    const keep = { yaw: this.yaw, pitch: this.pitch, dist: this.distance, px: this.panHorizontal, pz: this.panDepth };
    ({ yaw: this.yaw, pitch: this.pitch, dist: this.distance, px: this.panHorizontal, pz: this.panDepth } = this.rest); this.aim();
    const uv = this.place.fit.map((point) => { const [horizontal, vertical, depth] = this.cam(point); return [horizontal / depth, -vertical / depth]; });
    Object.assign(this, keep); this.aim();
    const [leftmost, rightmost] = [Math.min(...uv.map((point) => point[0])), Math.max(...uv.map((point) => point[0]))];
    const [lowest, highest] = [Math.min(...uv.map((point) => point[1])), Math.max(...uv.map((point) => point[1]))];
    const margin = 0.04;
    this.scale = Math.min((width * (1 - 2 * margin)) / (rightmost - leftmost), (height * (1 - 2 * margin)) / (highest - lowest));
    this.originHorizontal = width / 2 - ((leftmost + rightmost) / 2) * this.scale;
    this.originVertical = height / 2 - ((lowest + highest) / 2) * this.scale;
  }

  /** Gives the floor point (world X, Z) under a screen point, or null above the horizon. */
  private floorPoint(screenHorizontal: number, screenVertical: number, level = 0): [number, number] | null {
    const across = (screenHorizontal - this.originHorizontal) / this.scale, upward = -(screenVertical - this.originVertical) / this.scale;
    const direction = [0, 1, 2].map((axis) => this.right[axis] * across + this.upward[axis] * upward + this.forward[axis]);
    if (direction[1] > -1e-4 || this.eye[1] <= level) return null;
    const distance = (level - this.eye[1]) / direction[1];
    return [this.eye[0] + direction[0] * distance, this.eye[2] + direction[2] * distance];
  }

  /** Gives the floor point under a screen point as the pan (x, y). */
  private floorAt(screenHorizontal: number, screenVertical: number): [number, number] | null {
    let ground = this.floorPoint(screenHorizontal, screenVertical);
    // On risers: find where the ray meets the floor at the height found, and do it again a few times.
    for (let pass = 0; pass < 4 && ground && this.place.ground; pass++) ground = this.floorPoint(screenHorizontal, screenVertical, this.place.ground(ground[0], ground[1])) ?? ground;
    return ground ? this.place.clamp(...this.place.fromWorld(ground[0], ground[1])) : null;
  }

  /** Reads the theme colours from the CSS of the canvas. */
  private readColours(): Colours {
    const cs = getComputedStyle(this.canvas);
    const colourOf = (property: string, fallback: string) => cs.getPropertyValue(property).trim() || fallback;
    return {
      screen: colourOf('--stage-screen', 'transparent'), /* no black: the plate shows through (user, 2026-12-17: "no black `BG`") */ floor: colourOf('--stage-floor', '#3b2a1d'), board: colourOf('--stage-board', 'rgba(0,0,0,0.35)'),
      edge: colourOf('--stage-edge', '#1b130c'), drop: colourOf('--stage-drop', '#20120f'), ink: colourOf('--stage-ink', colourOf('--wbs-ink', 'rgba(236,230,214,0.9)')), // the theme's ink ("themed")
      legend: colourOf('--wbs-legend', '#ea580c'), live: colourOf('--stage-live', '#22c55e'), pick: colourOf('--stage-pick', '#facc15'),
      off: colourOf('--stage-off', '#6b7280'), speaker: colourOf('--stage-speaker', '#16181b'), field: colourOf('--venue-field', '#1f5130'),
      seat: colourOf('--venue-seat', '#2a2f38'), glass: colourOf('--venue-glass', 'rgba(150,190,220,0.08)'),
    };
  }

  /** Draws one frame. Why: PlaceView calls it in each shown frame. */
  draw(): void {
    const canvas = this.canvas, pixelRatio = (this.pixelRatio = window.devicePixelRatio || 1);
    const canvasWidth = Math.round(this.size[0] * pixelRatio), canvasHeight = Math.round(this.size[1] * pixelRatio);
    if (!canvasWidth || !canvasHeight) return;
    if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) { canvas.width = canvasWidth; canvas.height = canvasHeight; }
    const context = this.context;
    const signature = `${document.body.className}|${document.documentElement.className}`;
    if (this.colours?.signature !== signature) this.colours = { signature, colours: this.readColours() };
    const colours = this.colours.colours;
    context.setTransform(1, 0, 0, 1, 0, 0);
    this.fit(canvasWidth, canvasHeight);
    // the labels half as big again (user, 2026-12-17: "the labels should be 1.5X")
    const font = (pixels: number, weight = 800) => `${weight} ${(1.5 * Math.max(9 * pixelRatio, pixels)).toFixed(0)}px 'Helvetica Neue', Helvetica, Arial, sans-serif`;
    /** Gives the painter tools on a context (the set, or the canvas of the floor). */
    const tools = (context: CanvasRenderingContext2D): Draw => ({
      context: context, project: this.project, ppm: this.ppm, font, pixelRatio: pixelRatio, colours: colours, eye: this.eye,
      polygon: (points, fill, stroke) => {
        context.beginPath(); points.forEach((point, index) => { const [screenHorizontal, screenVertical] = this.project(point); if (index) context.lineTo(screenHorizontal, screenVertical); else context.moveTo(screenHorizontal, screenVertical); }); context.closePath();
        context.fillStyle = fill; context.fill(); if (stroke) { context.strokeStyle = stroke; context.lineWidth = pixelRatio; context.stroke(); }
      },
    });
    const draw = tools(context);
    let floorTexts: TextBox[];
    /** Draws the floor, then its words, none over another; gives the words. */
    const floor = (draw: Draw) => { const words = held(() => this.place.drawFloor(draw)); return written(() => floorNames(draw.context, words, canvasWidth, canvasHeight)); };
    // The floor: drawn again only when its key changes. While the camera moves (a drag or two fingers), the key changes
    // in each frame, so the floor is then drawn on the set directly and the copy is let go.
    if (this.look || this.pinch) {
      this.floor = null;
      context.clearRect(0, 0, canvasWidth, canvasHeight); context.fillStyle = colours.screen; context.fillRect(0, 0, canvasWidth, canvasHeight);
      floorTexts = floor(draw);
    } else {
      const key = `${canvasWidth}|${canvasHeight}|${pixelRatio}|${this.colours.signature}|${this.scale}|${this.originHorizontal}|${this.originVertical}|${this.yaw}|${this.pitch}|${this.distance}|${this.panHorizontal}|${this.panDepth}`;
      if (this.floor?.key !== key || this.floor.draw !== this.place.drawFloor) {
        const floorCanvas = this.floor?.canvas ?? document.createElement('canvas');
        floorCanvas.width = canvasWidth; floorCanvas.height = canvasHeight; // Also clears it.
        const floorContext = floorCanvas.getContext('2d')!;
        floorContext.fillStyle = colours.screen; floorContext.fillRect(0, 0, canvasWidth, canvasHeight);
        const texts = floor(tools(floorContext));
        this.floor = { key, draw: this.place.drawFloor, canvas: floorCanvas, texts };
      }
      context.save(); context.globalAlpha = 1; context.globalCompositeOperation = 'copy';
      context.drawImage(this.floor.canvas, 0, 0); context.restore();
      floorTexts = this.floor.texts;
    }
    // The wall clock and the two timers, hung in the world past the R speaker (wall-clock.ts drawWallOnSet; user,
    // 2026-12-20: "the clock and count up and count down timers should be a part of the set in 3d space"): drawn first,
    // so all that stands in front of it covers it, and its box is kept clear of the names.
    const wall = this.wallPlace();
    const wallBox = wall && this.cam(wall.at)[2] > 0 ? (() => {
      const [centreHorizontal, centreVertical] = this.project(wall.at), diameter = Math.max(44 * pixelRatio, Math.min(canvasHeight * 0.35, wall.metres * this.ppm(wall.at)));
      // (the theme sets the clock's colours on the hidden HTML (HyperText Markup Language) wall: theme files, body.theme-* .vn-wall)
      return drawWallOnSet(context, this.canvas.parentElement?.querySelector('.vn-wall') ?? this.canvas, centreHorizontal, centreVertical - diameter / 2, diameter);
    })() : null;
    // The names of the speakers, the zones and the gear are written last, when all are known (set-labels.ts).
    const speakerNames: Label[] = [], zoneNames: Label[] = [], gearSay: GearSay = { labels: [], names: [] };

    // The speakers of the format, lit by their channel of the mix.
    const master = this.client.state.master;
    this.speakerHits = [];
    const speakers = (shows('out') ? this.place.speakers(master.format) : []).sort((first, second) => this.cam([second[1], second[2], second[3]])[2] - this.cam([first[1], first[2], first[3]])[2]);
    for (const [name, worldHorizontal, worldHeight, worldDepth, channel] of speakers) {
      const metres = this.ppm([worldHorizontal, worldHeight, worldDepth]), [screenHorizontal, screenVertical] = this.project([worldHorizontal, worldHeight, worldDepth]), boxWidth = 0.7 * metres, boxHeight = 1.0 * metres;
      const level = demoOn() ? demoOutputDecibels(channel) : this.client.online ? master.out_dbfs[channel] ?? -120 : -120, glow = Math.max(0, Math.min(1, (level + 50) / 50));
      // Its glow is a picture (glow-pics.ts, #115), not a shadowBlur in each frame.
      glowBox(context, screenHorizontal - boxWidth / 2, screenVertical - boxHeight / 2, boxWidth, boxHeight, glow * 18 * pixelRatio, colours.live, colours.speaker, glow > 0 ? colours.live : colours.off, 1.5 * pixelRatio);
      context.beginPath(); context.arc(screenHorizontal, screenVertical + boxHeight * 0.12, boxWidth * 0.3, 0, Math.PI * 2); context.stroke();
      speakerNames.push({ text: this.gearOwn?.of(`SPK ${name}`).name || name, horizontal: screenHorizontal, vertical: screenVertical - boxHeight / 2 - 2 * pixelRatio, anchorHorizontal: screenHorizontal, anchorVertical: screenVertical - boxHeight / 2, font: font(boxWidth * 0.42), fill: colours.ink, first: false });
      this.speakerHits.push({ name, horizontal: screenHorizontal, vertical: screenVertical, radius: Math.max(boxWidth, boxHeight) * 0.7 });
    }

    // The zones of the PA (Public Address) where they are (user, 2026-12-10: "these should be reflected here"): a loudspeaker on a pole
    // with its name below it, lit by its output. Muted: red. Talkback: yellow (their M495s: LOUDSPEAKERS).
    const zones = (shows('out') ? this.client.state.zones ?? [] : []).map((zone) => ({ z: zone, w: this.place.toWorld(zone.x, zone.y) }))
      .sort((first, second) => this.cam([second.w[0], 0, second.w[1]])[2] - this.cam([first.w[0], 0, first.w[1]])[2]);
    for (const { z: zone, w: [worldHorizontal, worldDepth] } of zones) {
      const floorHeight = this.place.ground?.(worldHorizontal, worldDepth) ?? 0, top = floorHeight + this.place.hmax * 0.55;
      const metres = this.ppm([worldHorizontal, top, worldDepth]), [footHorizontal, footVertical] = this.project([worldHorizontal, floorHeight, worldDepth]), [screenHorizontal, screenVertical] = this.project([worldHorizontal, top, worldDepth]), boxWidth = 0.6 * metres, boxHeight = 0.85 * metres;
      const level = this.client.online && zone.out_dbfs?.length ? Math.max(...zone.out_dbfs) : -120, glow = zone.mute ? 0 : Math.max(0, Math.min(1, (level + 50) / 50));
      const edge = zone.mute ? '#ef4444' : zone.talk || zone.keyed ? colours.pick : glow > 0 ? colours.live : colours.off;
      context.strokeStyle = colours.off; context.lineWidth = pixelRatio; context.setLineDash([3 * pixelRatio, 3 * pixelRatio]);
      context.beginPath(); context.moveTo(footHorizontal, footVertical); context.lineTo(screenHorizontal, screenVertical + boxHeight / 2); context.stroke(); context.setLineDash([]);
      glowBox(context, screenHorizontal - boxWidth / 2, screenVertical - boxHeight / 2, boxWidth, boxHeight, glow * 16 * pixelRatio, edge, colours.speaker, edge, 1.5 * pixelRatio);
      context.beginPath(); context.arc(screenHorizontal, screenVertical + boxHeight * 0.12, boxWidth * 0.28, 0, Math.PI * 2); context.stroke();
      zoneNames.push({ text: zone.name, horizontal: screenHorizontal, vertical: screenVertical + boxHeight / 2 + 3 * pixelRatio, anchorHorizontal: screenHorizontal, anchorVertical: screenVertical + boxHeight / 2, font: font(Math.min(14 * pixelRatio, boxWidth * 0.4)), fill: colours.ink, first: false, under: true });
    }

    // The turrets and panels of the intercom (coms-gear.ts).
    this.gearHits = drawComsGear(draw, this.place, (point) => this.cam(point)[2], gearSay, this.gearOwn, demoOn() ? Math.max(demoOutputDecibels(0), demoOutputDecibels(1)) : this.client.online ? peak(master.out_dbfs) : -120);

    // The positions, far to near, so that the near positions are in front.
    const ringRadius = this.place.radius, HMAX = this.place.hmax;
    const order = (shows('ch') ? this.banked() : []).map((position) => ({ p: position, w: this.place.toWorld(position.x, position.y) }))
      .map((item) => ({ ...item, z: this.cam([item.w[0], 0, item.w[1]])[2] })).sort((first, second) => second.z - first.z);
    this.hits = [];
    const labels: Label[] = [];
    for (const { p: position, w: [worldHorizontal, worldDepth] } of order) {
      // PICK lifts the microphone and its tower off the floor (or lowers them), with a dashed plumb line down to the mark
      // (user, 2026-12-09: "PULL is not pulling the `mic` away from the floor or the tower of sound").
      const floorHeight = this.place.ground?.(worldHorizontal, worldDepth) ?? 0, startVertical = floorHeight + (position.z ?? 0) * HMAX * 0.5;
      // What stands there (WYSIWYG): in front of its column. The column is then a slim beam through it.
      const what = this.properties.of(position.n), slim = what === 'NONE' ? 1 : 0.45;
      const metres = this.ppm([worldHorizontal, startVertical, worldDepth]), hgt = tall(position.level_db) * HMAX;
      const [bx, by] = this.project([worldHorizontal, startVertical, worldDepth]), [topHorizontal, ty] = this.project([worldHorizontal, startVertical + hgt, worldDepth]);
      // The depth of the ring on the screen: a radius in the forward direction of the camera, along the floor.
      const forwardLength = Math.hypot(this.forward[0], this.forward[2]) || 1, far = this.project([worldHorizontal + (ringRadius * this.forward[0]) / forwardLength, startVertical, worldDepth + (ringRadius * this.forward[2]) / forwardLength]);
      const radiusHorizontal = ringRadius * metres * slim, radiusVertical = Math.max(radiusHorizontal * 0.08, Math.min(radiusHorizontal, Math.hypot(far[0] - bx, far[1] - by) * slim));
      if (position.n <= POSITIONS) this.hits.push({ number: position.n, bx, by, topHorizontal, ty, radiusHorizontal, radiusVertical, ppm: metres }); // a console channel stands, it is not dragged
      // DEMO (demo.ts): a pretended event on each position.
      const demo = demoOn(), has = !!position.flow || demo, signature = demo ? demoDecibels(position.n) : peak(position.dbfs);
      const live = (demo || (this.client.online && !!position.flow)) && position.on && signature > LIVE_DECIBELS && position.level_db > -60;
      // In the colour of the console (the tape of the fader, user 2026-12-10: "the coloured hats and bottoms … matching the
      // fader colours"). If its tape has no colour: the theme colour (live green, assigned legend, off grey).
      const tint = faderTapes.colours[position.n], ink = faderTapes.ink[position.n];
      const body = tint || (!has || !position.on ? colours.off : live ? colours.live : colours.legend);
      const [footHorizontal, footVertical] = floorHeight === startVertical ? [bx, by] : this.project([worldHorizontal, floorHeight, worldDepth]);
      context.beginPath(); context.ellipse(footHorizontal, footVertical, radiusHorizontal * 1.35, radiusVertical * 1.35, 0, 0, Math.PI * 2);
      context.fillStyle = 'rgba(0,0,0,0.45)'; context.fill();
      context.lineWidth = (position.n === this.picked ? 2.5 : 1.2) * pixelRatio; context.strokeStyle = position.n === this.picked ? colours.pick : body || colours.off; context.stroke();
      if (ink) inkOn(context, ink, footHorizontal, footVertical, radiusHorizontal * 1.35, radiusVertical * 1.35, pixelRatio);
      if (floorHeight !== startVertical) { context.save(); context.setLineDash([3 * pixelRatio, 3 * pixelRatio]); context.lineWidth = pixelRatio; context.beginPath(); context.moveTo(footHorizontal, footVertical); context.lineTo(bx, by); context.stroke(); context.restore(); }
      // The column is a floating AMS-81 (meter-column.ts), as tall as its level, lit by what it plays.
      if (hgt > 0) {
        const { vu, peak } = vuOf(`${this.place.key}.${position.n}`, (demo || this.client.online) && has && position.on ? signature : -120);
        drawColumn({ context: context, pixelRatio: pixelRatio, footHorizontal: bx, footVertical: by, topHorizontal: topHorizontal, topVertical: ty, radiusAcross: radiusHorizontal, ringDepth: radiusVertical, vu, peak: peak, off: colours.off, cap: position.n === this.picked ? colours.pick : body, dim: !has, tint });
        if (ink) inkOn(context, ink, topHorizontal, ty, radiusHorizontal, radiusVertical, pixelRatio);
      }
      drawProperty(draw, what, worldHorizontal, startVertical, worldDepth);
      // Its name above it, laid out after all columns are drawn (labelsOut).
      labels.push({ text: position.n > POSITIONS ? (faderTapes.text[position.n] || position.label || `CH ${position.n}`).toUpperCase().slice(0, 8) : has ? this.names.of(position) : String(position.n), horizontal: topHorizontal, vertical: (hgt > 0 ? ty - radiusVertical : by - radiusVertical) - 3 * pixelRatio, anchorHorizontal: topHorizontal, anchorVertical: hgt > 0 ? ty - radiusVertical : by - radiusVertical,
        font: font(ringRadius * metres * 0.85), fill: position.n === this.picked ? colours.pick : has ? colours.ink : colours.off, first: position.n === this.picked });
    }
    // All names, none over another: what the floor says stays, then the gear, the speakers, the columns, and the rest.
    const boxes: Box[] = floorTexts.map((box) => [box.left, box.top, box.right, box.bottom]);
    if (wallBox) boxes.push(wallBox);
    // LABELS off (layers.ts): no names on the set, only the words of the floor
    const texts = !shows('lbl') ? [] : written(() => {
      labelsNear(context, 'gear', gearSay.labels, pixelRatio, canvasWidth, canvasHeight, boxes);
      labelsNear(context, 'speakers', speakerNames, pixelRatio, canvasWidth, canvasHeight, boxes);
      labelsOut(context, labels, pixelRatio, canvasWidth, canvasHeight, boxes);
      labelsNear(context, 'zones', zoneNames, pixelRatio, canvasWidth, canvasHeight, boxes);
      labelsNear(context, 'names', gearSay.names, pixelRatio, canvasWidth, canvasHeight, boxes);
    });
    // What the set says and where, for SUB MODULE - Placements.WBSps.ca/tools/check-set-labels.mjs.
    (canvas as HTMLCanvasElement & { xtmTexts?: TextBox[] }).xtmTexts = [...floorTexts, ...texts];
    this.tell();
    if (this.drag?.moved) {
      const hit = this.hits.find((horizontal) => horizontal.number === this.drag!.number), dragged = this.client.position(this.drag.number);
      const say = this.drag.mode === 'lift' ? formatDecibels(dragged.level_db) : this.place.moving?.(dragged) ?? '';
      if (hit && say) textPicture(context, say, hit.bx, hit.by + hit.radiusVertical + 3 * pixelRatio, font(hit.radiusHorizontal * 0.8), colours.pick, 'top');
    }
    this.place.drawOver?.(draw, canvasWidth, canvasHeight);
  }

  /**
   * Where the wall clock hangs: its centre in the world and its size in metres. Past the R speaker on the line from L
   * to R, a third of their spacing out and a tenth of it up, as wide as a seventh of it; with no L and R, beside the
   * right edge of the place, high over its middle.
   */
  private wallPlace(): { at: V3; metres: number } | null {
    const speakers = this.place.speakers(this.client.state.master.format), named = (name: string) => speakers.find((speaker) => speaker[0] === name);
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
    const say = [this.place.name, ...[...this.gearHits].sort((first, second) => first.kind.localeCompare(second.kind) || first.number - second.number).map((item) => item.full)].join('; ');
    if (say === this.told) return;
    this.told = say;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', say);
  }

  /** The fader poll is on (the first time a bank needs the console's channels). */
  private watching = false;
  /**
   * Gives what the set shows of the shown bank (layers.ts): bank 1-24 the place's positions and CHANNEL 17-24, each other
   * bank its console channels. A console channel shows while it has a source, at its spot in the place's patch list,
   * else in rows across the floor; it stands as tall as its fader (0 decibels as tall as a position at 0 decibels).
   */
  private banked(): PlacePosition[] {
    const bank = bankOf(), [first, last] = bankRange(bank);
    if (!this.watching) { this.watching = true; faders.watch(this.canvas); }
    const out: PlacePosition[] = bank === 0 ? [...this.client.state.positions] : [];
    for (let number = Math.max(first, POSITIONS + 1); number <= last; number++) {
      const fader = faders.ch(number);
      if (!fader.flow) continue;
      const spotIndex = number - first, at = this.place.spot?.(number) ?? [-0.84 + (spotIndex % 8) * 0.24, -0.3 + Math.floor(spotIndex / 8) * 0.3];
      const [horizontal, vertical] = this.place.clamp(at[0], at[1]);
      out.push({ n: number, flow: fader.flow, label: fader.label, x: horizontal, y: vertical, z: 0, level_db: Math.max(LEVEL[0], fader.level_db), on: fader.on, dbfs: fader.dbfs, delay_ms: 0 });
    }
    return out;
  }

  /** Gives the canvas pixel of a pointer event. */
  private at(event: MouseEvent): [number, number] {
    const bounds = this.canvas.getBoundingClientRect();
    return [((event.clientX - bounds.left) / bounds.width) * this.canvas.width, ((event.clientY - bounds.top) / bounds.height) * this.canvas.height];
  }

  /** Gives the gear under a point, the nearest first. */
  private gearAt(horizontal: number, vertical: number): GearHit | undefined { return [...this.gearHits].reverse().find((hit) => Math.hypot(horizontal - hit.horizontal, vertical - hit.vertical) <= hit.radius); }

  /** Gives the item under a double-click: a position first, then the gear and the speakers, nearest first. */
  private editAt(horizontal: number, vertical: number): EditHit | null {
    const hit = this.hitAt(horizontal, vertical);
    if (hit) return { kind: 'pos', number: hit.number };
    const gearHit = this.gearAt(horizontal, vertical);
    if (gearHit) return gearHit;
    const sp = this.speakerHits.find((hit) => Math.hypot(horizontal - hit.horizontal, vertical - hit.vertical) <= hit.radius);
    return sp ? { kind: 'SPK', number: 0, name: sp.name } : null;
  }

  /** Gives the column under a point: its top (lift the level) or its body or mark (move it). */
  private hitAt(horizontal: number, vertical: number): { number: number; mode: 'move' | 'lift' } | null {
    const near = [...this.hits].reverse(), pad = (this.touch ? 14 : 4) * this.pixelRatio;
    for (const hit of near) if (Math.hypot((horizontal - hit.topHorizontal) / (hit.radiusHorizontal + pad), (vertical - hit.ty) / (hit.radiusVertical + pad)) <= 1.25) return { number: hit.number, mode: 'lift' };
    for (const hit of near) {
      const inBody = Math.abs(horizontal - hit.bx) <= hit.radiusHorizontal + pad && vertical >= hit.ty && vertical <= hit.by + hit.radiusVertical;
      const onMark = Math.hypot((horizontal - hit.bx) / (hit.radiusHorizontal * 1.35 + pad), (vertical - hit.by) / (hit.radiusVertical * 1.35 + pad)) <= 1;
      if (inBody || onMark) return { number: hit.number, mode: 'move' };
    }
    return null;
  }

  /** Starts (or starts again) the pinch from the two fingers where they are now. */
  private pinchStart(): void {
    const [first, second] = [...this.fingers.values()];
    this.pinch = { middleHorizontal: (first[0] + second[0]) / 2, middleVertical: (first[1] + second[1]) / 2, spread: Math.hypot(second[0] - first[0], second[1] - first[1]) || 1,
      angle: Math.atan2(second[1] - first[1], second[0] - first[0]), distance: this.distance, yaw: this.yaw, panHorizontal: this.panHorizontal, panDepth: this.panDepth };
  }

  /** Moves the camera with the two fingers. */
  private pinchMove(): void {
    const start = this.pinch!, [first, second] = [...this.fingers.values()];
    const middleHorizontal = (first[0] + second[0]) / 2, middleVertical = (first[1] + second[1]) / 2, spread = Math.hypot(second[0] - first[0], second[1] - first[1]) || 1;
    const turn = Math.atan2(second[1] - first[1], second[0] - first[0]) - start.angle;
    this.distance = Math.max(this.rest.dist * 0.3, Math.min(this.rest.dist * 2.5, start.distance * (start.spread / spread)));
    this.yaw = start.yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
    // Slide with the middle of the fingers: one pixel moves the floor width of one pixel at the pivot (the floor under a
    // finger near the horizon is too far away to follow point for point).
    const perPixel = this.distance / (this.scale || 1), dx = (middleHorizontal - start.middleHorizontal) * perPixel, deltaVertical = (middleVertical - start.middleVertical) * perPixel;
    const cosineYaw = Math.cos(this.yaw), sineYaw = Math.sin(this.yaw), limit = this.rest.dist * 1.2;
    this.panHorizontal = Math.max(this.rest.px - limit, Math.min(this.rest.px + limit, start.panHorizontal - dx * cosineYaw + deltaVertical * sineYaw));
    this.panDepth = Math.max(this.rest.pz - limit, Math.min(this.rest.pz + limit, start.panDepth + dx * sineYaw + deltaVertical * cosineYaw));
    this.aim();
  }

  /** Starts a drag of a column, or of the camera. */
  private down(event: PointerEvent): void {
    this.touch = event.pointerType === 'touch';
    if (this.touch) {
      this.fingers.set(event.pointerId, this.at(event));
      this.canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      if (this.fingers.size >= 2) {
        // A second finger: the action of the first finger stops (a moved column is sent), and the camera follows both.
        if (this.drag) { if (this.drag.moved) this.send(this.drag.number, this.drag.mode); this.drag = null; this.client.held = 0; }
        this.look = null;
        if (this.fingers.size === 2) this.pinchStart();
        return;
      }
      // A double tap on the empty place = home, on an item = its editor (touch does not always fire dblclick).
      const now = performance.now();
      if (now - this.lastTap < 320) {
        this.lastTap = 0;
        const hit = this.editAt(...this.at(event));
        if (hit && this.onEdit) this.onEdit(hit); else if (!hit) this.home();
        return;
      }
      this.lastTap = now;
    }
    const [horizontal, vertical] = this.at(event), hit = event.button === 0 && !event.shiftKey ? this.hitAt(horizontal, vertical) : null;
    if (!hit) {
      event.preventDefault();
      this.canvas.setPointerCapture(event.pointerId);
      this.look = { mode: event.button === 0 && !event.shiftKey ? 'turn' : 'slide', horizontal, vertical, yaw: this.yaw, pitch: this.pitch, panHorizontal: this.panHorizontal, panDepth: this.panDepth };
      this.canvas.style.cursor = this.look.mode === 'turn' ? 'grabbing' : 'move';
      return;
    }
    event.preventDefault();
    this.canvas.setPointerCapture(event.pointerId);
    this.drag = { ...hit, startHorizontal: horizontal, startVertical: vertical, startTime: tall(this.client.position(hit.number).level_db), moved: false, sent: 0 };
    this.client.held = hit.number;
    this.pick(hit.number);
  }

  /** Moves the dragged column or the camera, or sets the cursor. */
  private move(event: PointerEvent): void {
    const [horizontal, vertical] = this.at(event);
    if (this.fingers.has(event.pointerId)) {
      this.fingers.set(event.pointerId, [horizontal, vertical]);
      if (this.pinch) { if (this.fingers.size >= 2) this.pinchMove(); return; }
    }
    if (this.look) { this.moveLook(horizontal, vertical); return; }
    if (!this.drag) {
      const hit = this.hitAt(horizontal, vertical);
      this.canvas.style.cursor = !hit ? 'grab' : hit.mode === 'lift' ? 'ns-resize' : 'pointer';
      // The tooltip: the whole name of the gear under the pointer.
      const full = this.gearAt(horizontal, vertical)?.full ?? '';
      if (this.canvas.title !== full) { if (full) this.canvas.title = full; else this.canvas.removeAttribute('title'); }
      return;
    }
    const direction = this.drag, position = this.client.position(direction.number);
    if (!direction.moved && Math.hypot(horizontal - direction.startHorizontal, vertical - direction.startVertical) < 3 * this.pixelRatio) return;
    direction.moved = true;
    if (direction.mode === 'lift') {
      const hit = this.hits.find((hit) => hit.number === direction.number)!;
      position.level_db = decibelsOf(direction.startTime + (direction.startVertical - vertical) / (hit.ppm * this.place.hmax));
    } else {
      const at = this.floorAt(horizontal, vertical);
      if (at) [position.x, position.y] = at;
    }
    this.client.stamp++;
    const now = performance.now();
    if (now - direction.sent > 40) { direction.sent = now; this.send(direction.number, direction.mode); }
  }

  /** Sends the position or the level of position n. */
  private send(number: number, mode: 'move' | 'lift'): void {
    const position = this.client.position(number);
    this.client.setPosition(number, mode === 'lift' ? { level_db: position.level_db } : { x: +position.x.toFixed(3), y: +position.y.toFixed(3) });
  }

  /** Moves the camera. Turn: across = around the place, up and down = tilt. Slide: the pivot follows the pointer over the floor. */
  private moveLook(horizontal: number, vertical: number): void {
    const look = this.look!, pixelsHigh = this.canvas.height || 1;
    if (look.mode === 'turn') {
      this.yaw = look.yaw + ((horizontal - look.horizontal) / (this.canvas.width || 1)) * Math.PI * 1.5;
      this.pitch = Math.max(0.06, Math.min(1.5, look.pitch + ((vertical - look.vertical) / pixelsHigh) * 1.5));
      this.aim();
      return;
    }
    Object.assign(this, { px: look.panHorizontal, pz: look.panDepth }); this.aim();
    const first = this.floorPoint(look.horizontal, look.vertical), second = this.floorPoint(horizontal, vertical);
    if (first && second) { this.panHorizontal = look.panHorizontal + first[0] - second[0]; this.panDepth = look.panDepth + first[1] - second[1]; }
    const limit = this.rest.dist * 1.2;
    this.panHorizontal = Math.max(this.rest.px - limit, Math.min(this.rest.px + limit, this.panHorizontal));
    this.panDepth = Math.max(this.rest.pz - limit, Math.min(this.rest.pz + limit, this.panDepth));
    this.aim();
  }

  /** Ends a drag of a column, of the camera, or a pinch. */
  private up(event: PointerEvent): void {
    if (this.fingers.delete(event.pointerId) && this.pinch) {
      try { this.canvas.releasePointerCapture(event.pointerId); } catch {}
      if (this.fingers.size >= 2) this.pinchStart();
      else this.pinch = null; // The finger that stays does nothing until it is lifted.
      return;
    }
    if (this.look) {
      this.look = null;
      this.canvas.style.cursor = 'grab';
      try { this.canvas.releasePointerCapture(event.pointerId); } catch {}
      return;
    }
    const direction = this.drag;
    if (!direction) return;
    this.drag = null;
    this.client.held = 0;
    try { this.canvas.releasePointerCapture(event.pointerId); } catch {}
    if (direction.moved) this.send(direction.number, direction.mode);
  }

  /** The wheel: over a column it sets the level, else it moves the camera nearer or farther. */
  private wheel(event: WheelEvent): void {
    const [horizontal, vertical] = this.at(event), hit = this.hitAt(horizontal, vertical);
    event.preventDefault();
    if (!hit) {
      this.distance = Math.max(this.rest.dist * 0.3, Math.min(this.rest.dist * 2.5, this.distance * Math.exp(Math.sign(event.deltaY) * 0.1)));
      this.aim();
      return;
    }
    // a decibel a notch of the wheel or the pad (knob-drag.ts wheelNotches: the Mac's natural scrolling undone)
    const notches = wheelNotches(event);
    if (!notches) return;
    const position = this.client.position(hit.number);
    this.client.setPosition(hit.number, { level_db: Math.max(-60, Math.min(10, position.level_db + notches)) });
    this.pick(hit.number);
  }

  /** Picks position n and tells the view. */
  pick(number: number): void {
    if (this.picked === number) return;
    this.picked = number;
    this.onPick(number);
  }
}
