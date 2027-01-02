/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drawing of the AIR SPACE: the venues of all floors, one above the other, and over them each group and performer with
 * its frequency. The floors are drawn by the painters of the PLACEMENT maps (src/modules/venue/pick-floor.ts).
 *
 * Drag a group to move it. With a group picked, drag one of its performers to give that performer a place of its own.
 * Drag the empty place to turn the building; turn the wheel, or pinch, to come nearer; double-click for the first view.
 * It draws only when something changes, not in each frame.
 */
import { readColours } from '../../src/modules/venue/colours';
import { REPEATED_COLOUR, drawAntenna } from '../../src/modules/venue/performer-layers';
import type { Colours, Draw, Place, V3 } from '../../src/modules/venue/set';
import { placedPerformers, repeatedFrequencies, type Antenna, type Floor, type Placed } from './floors';
import { extentOf, pointOf, spotOf } from './spot';
import type { PerformerGroup, Spot } from './store';
import { venuePlace } from './venues';

/** The height from a floor to the next, in the metres of the drawing (a venue is approximately 24 across). */
const STOREY = 9;
/** How high a mark stands over its floor. */
const MARK_HEIGHT = 1.3;
/** How high an antenna stands over its floor. */
const MAST_HEIGHT = 2.4;
/** Half the size of each venue in the drawing, so that a studio and a stadium are both easy to see. */
const HALF_SIZE = 12;
/** From the middle of a venue to the middle of the one beside it. */
const BESIDE = HALF_SIZE * 2.6;
/** How far the slab of a venue goes, in parts of its half size. */
const SLAB = 1.15;
const REST = { yaw: -0.45, pitch: 0.36, nearer: 1 };
/** A pointer that moved less than this many pixels is a click. */
const CLICK_DISTANCE = 4;

/** What a drag moves: a group, one performer of it, or an antenna (by its place in the list). */
export interface Target { group: string; performer?: string; antenna?: number }
export interface AirSpaceEvents { pick: (group: string) => void; move: (target: Target, spot: Spot) => void }
/** A venue in the building: how high and where its middle is, and how much smaller it is drawn. */
interface Storey { floor: Floor; place: Place; height: number; across: number; ahead: number; scale: number }
/** A name to write. The lowest `order` is written first, and a name that would cover a written one is left out. */
interface Name { words: string; horizontal: number; vertical: number; colour: string; pixels: number; left: boolean; order: number }
interface Hit extends Target { horizontal: number; vertical: number; storey: Storey }

export class AirSpace {
  private context: CanvasRenderingContext2D;
  private storeys: Storey[] = [];
  private all: PerformerGroup[] = [];
  private masts: Antenna[] = [];
  private middleHeight = 0;
  private middlePoint: [number, number] = [0, 0];
  private picked = '';
  private camera = { ...REST };
  private scale = 1; private middle: [number, number] = [0, 0];
  private hits: Hit[] = [];
  private names: Name[] = [];
  private held: { hit: Hit | null; start: [number, number]; last: [number, number]; moved: boolean; spot: Spot | null } | null = null;
  private fingers = new Map<number, [number, number]>();
  private waiting = false;

  constructor(private canvas: HTMLCanvasElement, private events: AirSpaceEvents) {
    this.context = canvas.getContext('2d')!;
    new ResizeObserver(() => this.drawSoon()).observe(canvas);
    // a different look has different colours
    new MutationObserver(() => this.drawSoon()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    canvas.addEventListener('pointerdown', (pointer) => this.down(pointer));
    canvas.addEventListener('pointermove', (pointer) => this.move(pointer));
    canvas.addEventListener('pointerup', (pointer) => this.up(pointer, true));
    canvas.addEventListener('pointercancel', (pointer) => this.up(pointer, false));
    canvas.addEventListener('wheel', (wheel) => { wheel.preventDefault(); this.zoom(Math.exp(-wheel.deltaY / 800)); }, { passive: false });
    canvas.addEventListener('dblclick', () => { this.camera = { ...REST }; this.drawSoon(); });
  }

  /** Shows this building, these groups and these antennas. */
  show(all: PerformerGroup[], building: Floor[], masts: Antenna[], picked: string): void {
    this.all = all;
    this.masts = masts;
    this.picked = picked;
    // the floors that are used, one storey each: an empty floor takes no room
    const levels = [...new Set(building.map((floor) => floor.level))].sort((one, other) => one - other);
    const storeys = building.map((floor): Storey => {
      const known = this.storeys.find((storey) => storey.floor.id === floor.id && storey.floor.venue === floor.venue), place = known?.place ?? venuePlace(floor.venue), extent = extentOf(place);
      return { floor, place, height: levels.indexOf(floor.level) * STOREY, across: floor.across * BESIDE, ahead: floor.ahead * BESIDE, scale: HALF_SIZE / Math.max(extent.halfAcross, extent.halfAhead) };
    });
    // the lowest floor first, and on one floor the far venue first: what is drawn later covers what is behind it
    this.storeys = storeys.sort((one, other) => one.height - other.height || other.ahead - one.ahead);
    const middleOf = (values: number[]): number => (Math.min(...values) + Math.max(...values)) / 2;
    this.middleHeight = middleOf(storeys.map((storey) => storey.height));
    this.middlePoint = [middleOf(storeys.map((storey) => storey.across)), middleOf(storeys.map((storey) => storey.ahead))];
    this.drawSoon();
  }

  /** The screen point of a point of the building: across, up, ahead, from the middle of the building. */
  private turned([fromLeft, upward, fromNear]: V3): [number, number] {
    const { yaw, pitch } = this.camera, level = upward - this.middleHeight, across = fromLeft - this.middlePoint[0], ahead = fromNear - this.middlePoint[1];
    const right = across * Math.cos(yaw) - ahead * Math.sin(yaw), depth = across * Math.sin(yaw) + ahead * Math.cos(yaw);
    return [right, level * Math.cos(pitch) + depth * Math.sin(pitch)];
  }
  /** No perspective: the floors keep one size, so that the same point of two floors is easy to compare. */
  private project(point: V3): [number, number] {
    const [right, upward] = this.turned(point);
    return [this.middle[0] + right * this.scale, this.middle[1] - upward * this.scale];
  }
  /** A point of a venue's own drawing, in metres of the building. */
  private inBuilding(storey: Storey, [across, upward, ahead]: V3): V3 {
    const extent = extentOf(storey.place);
    return [storey.across + (across - extent.across) * storey.scale, storey.height + upward * storey.scale, storey.ahead + (ahead - extent.ahead) * storey.scale];
  }
  /** The point of a spot, `upward` metres of the building over its floor. */
  private worldOf(storey: Storey, spot: Spot, upward = 0): V3 {
    const [across, ahead] = pointOf(storey.place, spot), point = this.inBuilding(storey, [across, storey.place.ground?.(across, ahead) ?? 0, ahead]);
    return [point[0], point[1] + upward, point[2]];
  }
  /** The corners of the slab of a venue. */
  private slab(storey: Storey): V3[] {
    const extent = extentOf(storey.place);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([across, ahead]): V3 =>
      [storey.across + across! * extent.halfAcross * storey.scale * SLAB, storey.height, storey.ahead + ahead! * extent.halfAhead * storey.scale * SLAB]);
  }
  /** The point of a floor under a screen point, kept on that floor. */
  private spotAt(storey: Storey, horizontal: number, vertical: number): Spot {
    const { yaw, pitch } = this.camera, level = storey.height - this.middleHeight, extent = extentOf(storey.place);
    const right = (horizontal - this.middle[0]) / this.scale, depth = ((this.middle[1] - vertical) / this.scale - level * Math.cos(pitch)) / Math.sin(pitch);
    const across = right * Math.cos(yaw) + depth * Math.sin(yaw) + this.middlePoint[0], ahead = depth * Math.cos(yaw) - right * Math.sin(yaw) + this.middlePoint[1];
    return { floor: storey.floor.id, ...spotOf(storey.place, (across - storey.across) / storey.scale + extent.across, (ahead - storey.ahead) / storey.scale + extent.ahead) };
  }

  /** Sets the scale so that the building fills the canvas in the first view. */
  private fit(width: number, height: number): void {
    const camera = this.camera;
    this.camera = { ...REST };
    const corners = this.storeys.flatMap((storey) => this.slab(storey).flatMap(([across, upward, ahead]) => [this.turned([across, upward, ahead]), this.turned([across, upward + MAST_HEIGHT, ahead])]));
    this.camera = camera;
    const reach = (axis: 0 | 1): number => Math.max(...corners.map((corner) => Math.abs(corner[axis])), 1);
    this.scale = Math.min(width / 2 / reach(0), height / 2 / reach(1)) * 0.94 * camera.nearer;
    this.middle = [width / 2, height / 2];
  }

  drawSoon(): void {
    if (this.waiting) return;
    this.waiting = true;
    requestAnimationFrame(() => { this.waiting = false; this.draw(); });
  }

  private draw(): void {
    const pixelRatio = window.devicePixelRatio || 1, width = Math.round(this.canvas.clientWidth * pixelRatio), height = Math.round(this.canvas.clientHeight * pixelRatio);
    if (!width || !height) return;
    this.canvas.width = width; // also clears it
    this.canvas.height = height;
    this.fit(width, height);
    this.hits = [];
    this.names = [];
    const colours = readColours(this.canvas), all = this.withDrag(), building = this.storeys.map((storey) => storey.floor);
    const placed = placedPerformers(all, building), repeated = repeatedFrequencies(all);
    // the lowest floor first: a floor above covers it
    for (const storey of this.storeys) {
      this.drawFloor(storey, colours, pixelRatio);
      const here = placed.filter((one) => one.spot.floor === storey.floor.id);
      for (const one of here) this.drawPerformer(storey, one, repeated.has(one.frequency), colours, pixelRatio);
      this.withDraggedAntenna().forEach((antenna, place) => { if (antenna.spot?.floor === storey.floor.id) this.drawMast(storey, antenna.name, antenna.spot, place, colours, pixelRatio); });
      for (const group of all) if (group.spot?.floor === storey.floor.id) this.drawGroup(storey, group, group.spot, colours, pixelRatio);
    }
    this.writeNames();
  }

  /** The groups, with the one that is dragged at its new point. */
  private withDrag(): PerformerGroup[] {
    const { hit, spot } = this.held ?? {};
    if (!hit || !spot || hit.antenna !== undefined) return this.all;
    return this.all.map((group) => (group.name !== hit.group ? group : hit.performer === undefined ? { ...group, spot }
      : { ...group, performers: group.performers.map((performer) => (performer.name === hit.performer ? { ...performer, spot } : performer)) }));
  }

  private withDraggedAntenna(): Antenna[] {
    const { hit, spot } = this.held ?? {};
    return !spot || hit?.antenna === undefined ? this.masts : this.masts.map((antenna, place) => (place === hit.antenna ? { ...antenna, spot } : antenna));
  }

  private drawFloor(storey: Storey, colours: Colours, pixelRatio: number): void {
    const context = this.context;
    const project = (point: V3): [number, number] => this.project(this.inBuilding(storey, point)), slab = this.slab(storey).map((corner) => this.project(corner));
    const draw: Draw = {
      context, project, pixelRatio, colours, ppm: () => this.scale * storey.scale, eye: [0, 100, -100],
      font: (pixels, weight = 800) => `${weight} ${Math.max(8 * pixelRatio, pixels).toFixed(0)}px 'Helvetica Neue', Helvetica, Arial, sans-serif`,
      polygon: (points, fill, stroke) => {
        context.beginPath();
        for (const point of points) context.lineTo(...project(point));
        context.closePath();
        context.fillStyle = fill; context.fill();
        if (stroke) { context.strokeStyle = stroke; context.lineWidth = pixelRatio; context.stroke(); }
      },
    };
    // the slab: it shows where the floor is when the venue itself draws little, and the floor below shows through
    context.save();
    context.globalAlpha = 0.75;
    context.beginPath();
    for (const corner of slab) context.lineTo(...corner);
    context.closePath();
    context.fillStyle = colours.board; context.fill();
    context.strokeStyle = colours.legend; context.lineWidth = pixelRatio; context.stroke();
    storey.place.drawFloor(draw);
    context.restore();
    const [horizontal, vertical] = slab[0]!;
    this.say(`${storey.floor.name} · ${storey.place.name}`, horizontal, vertical + 12 * pixelRatio, colours.legend, 11 * pixelRatio, 2, true);
  }

  private say(words: string, horizontal: number, vertical: number, colour: string, pixels: number, order: number, left = false): void {
    this.names.push({ words, horizontal, vertical, colour, pixels, order, left });
  }

  /** Writes the names over all floors, none over another. A name with no room comes back when the person comes nearer. */
  private writeNames(): void {
    const context = this.context, written: [number, number, number, number][] = [];
    for (const { words, horizontal, vertical, colour, pixels, left } of this.names.sort((one, other) => one.order - other.order)) {
      context.font = `800 ${pixels.toFixed(0)}px 'Helvetica Neue', Helvetica, Arial, sans-serif`;
      context.textAlign = left ? 'left' : 'center';
      const width = context.measureText(words).width, start = left ? horizontal : horizontal - width / 2;
      if (written.some(([from, top, to, bottom]) => start < to && start + width > from && vertical - pixels < bottom && vertical > top)) continue;
      written.push([start, vertical - pixels, start + width, vertical]);
      context.lineWidth = pixels / 4;
      context.lineJoin = 'round';
      context.strokeStyle = 'rgba(0,0,0,0.75)';
      context.strokeText(words, horizontal, vertical);
      context.fillStyle = colour;
      context.fillText(words, horizontal, vertical);
    }
  }

  private drawPerformer(storey: Storey, one: Placed, repeated: boolean, colours: Colours, pixelRatio: number): void {
    const context = this.context, [foot, top] = [0, MARK_HEIGHT].map((upward) => this.project(this.worldOf(storey, one.spot, upward)));
    const inPicked = one.group === this.picked, colour = repeated ? REPEATED_COLOUR : inPicked ? colours.pick : one.frequency ? colours.live : colours.off;
    context.strokeStyle = colour; context.lineWidth = pixelRatio;
    context.beginPath(); context.moveTo(...foot!); context.lineTo(...top!); context.stroke();
    context.beginPath(); context.arc(...top!, (inPicked ? 5 : 3.5) * pixelRatio, 0, Math.PI * 2); context.fillStyle = colour; context.fill();
    // one group's words at a time: two hundred names say nothing
    if (inPicked || (one.own && !this.picked)) this.say(`${one.frequency || 'NO MHz'} ${one.name}`, top![0], top![1] - 8 * pixelRatio, colour, 10 * pixelRatio, inPicked ? 1 : 4);
    // in a picked group a performer is moved by itself; elsewhere its mark moves what gives it its place
    this.hits.push({ group: one.group, performer: inPicked || one.own ? one.name : undefined, horizontal: top![0], vertical: top![1], storey });
  }

  private drawMast(storey: Storey, name: string, spot: Spot, antenna: number, colours: Colours, pixelRatio: number): void {
    const foot = this.project(this.worldOf(storey, spot)), top = this.project(this.worldOf(storey, spot, MAST_HEIGHT));
    drawAntenna(this.context, foot, top, 9 * pixelRatio, colours.ink, pixelRatio);
    this.say(name, top[0], top[1] - 12 * pixelRatio, colours.ink, 10 * pixelRatio, 3);
    this.hits.push({ group: '', antenna, horizontal: top[0], vertical: top[1], storey });
  }

  private drawGroup(storey: Storey, group: PerformerGroup, spot: Spot, colours: Colours, pixelRatio: number): void {
    const [horizontal, vertical] = this.project(this.worldOf(storey, spot)), on = group.name === this.picked;
    this.context.beginPath(); this.context.arc(horizontal, vertical, 5 * pixelRatio, 0, Math.PI * 2);
    this.context.strokeStyle = on ? colours.pick : colours.ink; this.context.lineWidth = 2 * pixelRatio; this.context.stroke();
    this.say(`${group.name} (${group.performers.length})`, horizontal, vertical + 16 * pixelRatio, on ? colours.pick : colours.ink, (on ? 12 : 10) * pixelRatio, on ? 0 : 5);
    this.hits.push({ group: group.name, horizontal, vertical, storey });
  }

  /** Where the pointer is, in the pixels of the canvas. The rack zooms its modules, so the box on the screen gives the scale. */
  private at(pointer: PointerEvent): [number, number] {
    const box = this.canvas.getBoundingClientRect();
    return [((pointer.clientX - box.left) / box.width) * this.canvas.width, ((pointer.clientY - box.top) / box.height) * this.canvas.height];
  }
  private zoom(factor: number): void { this.camera.nearer = Math.min(8, Math.max(0.5, this.camera.nearer * factor)); this.drawSoon(); }

  private down(pointer: PointerEvent): void {
    const [horizontal, vertical] = this.at(pointer), reach = (pointer.pointerType === 'touch' ? 24 : 12) * (window.devicePixelRatio || 1);
    this.canvas.setPointerCapture(pointer.pointerId);
    this.fingers.set(pointer.pointerId, [horizontal, vertical]);
    if (this.fingers.size > 1) { this.held = null; return; }
    const distance = (hit: Hit): number => Math.hypot(hit.horizontal - horizontal, hit.vertical - vertical);
    const hit = this.hits.filter((one) => distance(one) <= reach).sort((one, other) => distance(one) - distance(other))[0] ?? null;
    this.held = { hit, start: [horizontal, vertical], last: [horizontal, vertical], moved: false, spot: null };
  }
  private move(pointer: PointerEvent): void {
    const now = this.at(pointer), before = this.fingers.get(pointer.pointerId);
    if (!before) return;
    if (this.fingers.size === 2) {
      const other = [...this.fingers].find(([id]) => id !== pointer.pointerId)![1], spread = (point: [number, number]): number => Math.hypot(point[0] - other[0], point[1] - other[1]) || 1;
      this.zoom(spread(now) / spread(before));
    }
    this.fingers.set(pointer.pointerId, now);
    const held = this.held;
    if (!held) return;
    held.moved ||= Math.hypot(now[0] - held.start[0], now[1] - held.start[1]) > CLICK_DISTANCE * (window.devicePixelRatio || 1);
    if (held.moved && held.hit) held.spot = this.spotAt(held.hit.storey, now[0], now[1]);
    else if (held.moved) {
      this.camera.yaw -= ((now[0] - held.last[0]) / this.canvas.width) * 4;
      this.camera.pitch = Math.min(1.5, Math.max(0.15, this.camera.pitch + ((now[1] - held.last[1]) / this.canvas.height) * 2));
    }
    held.last = now;
    this.drawSoon();
  }
  private up(pointer: PointerEvent, done: boolean): void {
    const held = this.held;
    this.fingers.delete(pointer.pointerId);
    this.held = null;
    if (!held || !done) { this.drawSoon(); return; }
    if (held.hit && held.spot) this.events.move(held.hit, held.spot);
    else if (!held.moved) this.events.pick(held.hit?.group ?? '');
  }
}
