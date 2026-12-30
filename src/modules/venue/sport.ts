/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shared parts of the SPORTS (the SPORTS drop-up of the footer): BOBSLEIGH, TENNIS, PING PONG, HOCKEY, BOXING,
 * SWIMMING. Each sport is its own repository PLACE.<NAME>.WBSps.ca that draws its floor.
 *
 * Why: the user asked for them (user, 2026-12-08: "I would like a bob slaigh run", "I would like tennis", "I would like
 * ping pong", "a gaggle of sports venues"). All sports share this:
 * - The pan is as in the ARENA, around the listener. The angle is the direction. The distance changes only the delay
 *   and the level.
 * - A position is late by its distance across the real size of the venue (343 m/s, shown while it moves).
 * - The outdoor sports are quieter with distance. The indoor sports are in their room.
 * The TAP does the other half: SUB MODULE - ENGINE.PLACE.WBSps.ca/rust/venues pan.rs Sport (with the same sizes).
 *
 * Why a separate file: the sport repositories import the shared drawing and pan from here. Used by: pick.ts and the
 * faces of PLACE.BOBSLEIGH, BOXING, HOCKEY, PINGPONG, SWIMMING and TENNIS.
 */

import type { Place, V3, Draw } from './set';
import type { Format } from './client';
import { textPicture } from './glow-pics';

/** The speed of sound, in m/s. */
export const SOUND = 343;
/** The speakers of each format: [name, azimuth in degrees, channel]. */
export const AZ: Record<Format, [string, number, number][]> = {
  '2.0': [['L', -90, 0], ['R', 90, 1]],
  '4.0': [['L', -45, 0], ['R', 45, 1], ['Ls', -135, 2], ['Rs', 135, 3]],
  '5.1': [['L', -30, 0], ['R', 30, 1], ['C', 0, 2], ['Ls', -110, 4], ['Rs', 110, 5]],
};

/**
 * The floor of a sport in drawing metres: half across (A), half into the screen (B), its centre (ZC). `real`: the real
 * venue (the Sport of the TAP: half across and half into it, in metres). `near`: the distance of the level reference
 * (0: never quieter).
 */
export interface Size { halfAcross: number; halfAhead: number; centreAhead: number; real: [number, number]; near?: number }

/** Gives the point of the pan (x, y) on the floor of a sport. */
export const at = (size: Size, across: number, depth: number): V3 => [across * size.halfAcross, 0, size.centreAhead + depth * size.halfAhead];
/** Gives an oval of k times the size of the floor, at height y. */
export const oval = (size: Size, scale: number, height: number, count = 90): V3[] => Array.from({ length: count }, (_, index) => {
  const angle = (index / count) * Math.PI * 2;
  return [Math.sin(angle) * size.halfAcross * scale, height, size.centreAhead + Math.cos(angle) * size.halfAhead * scale];
});
/** Gives a rectangle on the floor (or at height y), centred at (X, Z), w across, d into the screen. */
export const rectangle = (across: number, ahead: number, width: number, aheadLength: number, height = 0): V3[] =>
  [[across - width / 2, height, ahead - aheadLength / 2], [across + width / 2, height, ahead - aheadLength / 2], [across + width / 2, height, ahead + aheadLength / 2], [across - width / 2, height, ahead + aheadLength / 2]];

/** Draws a line through points on the floor. Why: the sports draw their marks with it. */
export function line(draw: Draw, points: V3[], colour: string, width = 1, close = false): void {
  const { context: context, project: project, pixelRatio: pixelRatio } = draw;
  context.strokeStyle = colour; context.lineWidth = width * pixelRatio;
  context.beginPath();
  points.forEach((point, index) => { const [horizontal, vertical] = project(point); if (index) context.lineTo(horizontal, vertical); else context.moveTo(horizontal, vertical); });
  if (close) context.closePath();
  context.stroke();
}

/** Gives a ring on the floor, radius r metres, around (X, Z). */
export const circle = (across: number, ahead: number, radius: number, height = 0, count = 40): V3[] =>
  Array.from({ length: count }, (_, index) => { const angle = (index / count) * Math.PI * 2; return [across + Math.sin(angle) * radius, height, ahead + Math.cos(angle) * radius]; });

/** Draws the listener (the head, its nose to FRONT) at (X, Z), and writes FRONT at frontZ. */
export function listener(draw: Draw, across: number, ahead: number, frontAhead: number, height = 0): void {
  const { context: context, project: project, colours: colours, font, ppm: pixelsPerMetre } = draw;
  const [headHorizontal, headVertical] = project([across, height, ahead]), scale = pixelsPerMetre(ahead), headRadius = 0.45 * scale;
  context.fillStyle = colours.ink; context.beginPath(); context.ellipse(headHorizontal, headVertical, headRadius, headRadius * 0.5, 0, 0, Math.PI * 2); context.fill();
  const [noseHorizontal, noseVertical] = project([across, height, ahead + 0.8]);
  context.beginPath(); context.moveTo(noseHorizontal, noseVertical); context.lineTo(headHorizontal - headRadius * 0.5, headVertical - headRadius * 0.1); context.lineTo(headHorizontal + headRadius * 0.5, headVertical - headRadius * 0.1); context.closePath(); context.fill();
  const [frontHorizontal, frontVertical] = project([0, 0.4, frontAhead]);
  // A picture (#106): while the camera moves the floor is drawn on the set's canvas, where a text restyles the page.
  textPicture(context, 'FRONT', frontHorizontal, frontVertical, font(0.7 * pixelsPerMetre(frontAhead)), colours.ink, 'bottom');
}

/** Draws tiers of seats around the floor, from k0 to k1 of its size, going up (the top tier first, so the far side is behind). */
export function stands(draw: Draw, size: Size, fromScale: number, toScale: number, tiers: number, rise: number): void {
  for (let index = tiers; index >= 1; index--) draw.polygon(oval(size, fromScale + ((toScale - fromScale) * index) / tiers, rise * index), index % 2 ? draw.colours.seat : draw.colours.edge);
}

/** The distance (m), the delay (milliseconds) and the loss (decibels) of a position: the same as delay_s and distance_gain in the TAP. */
const metres = (size: Size, across: number, depth: number) => { const reach = Math.hypot(across, depth), shrink = reach > 1 ? 1 / reach : 1; return Math.hypot(across * shrink * size.real[0], depth * shrink * size.real[1]); };
export const lateMilliseconds = (size: Size, across: number, depth: number) => (metres(size, across, depth) / SOUND) * 1000;
export const downDecibels = (size: Size, across: number, depth: number) => (size.near ? 20 * Math.log10(Math.max(metres(size, across, depth), size.near) / size.near) : 0);

/** Gives the Place of a sport: the round pan of the ARENA over its oval floor, with its speakers around the edge at `spk` of its size. Why: each sport repository makes its Place with it. */
export function sport(size: Size, place: Pick<Place, 'key' | 'name' | 'cameraHeight' | 'cameraDepth' | 'hmax' | 'radius' | 'fit' | 'home' | 'drawFloor'> & Partial<Place>, speakerScale = 1.15, speakerHeight = 3): Place {
  return {
    format0: '5.1',
    clamp: (across, depth) => { const reach = Math.hypot(across, depth); return reach > 1 ? [across / reach, depth / reach] : [across, depth]; },
    toWorld: (across, depth) => [across * size.halfAcross, size.centreAhead + depth * size.halfAhead],
    fromWorld: (across, ahead) => [across / size.halfAcross, (ahead - size.centreAhead) / size.halfAhead],
    speakers: (format) => AZ[format].map(([speakerName, azimuth, channel]) => { const angle = (azimuth * Math.PI) / 180; return [speakerName, Math.sin(angle) * size.halfAcross * speakerScale, speakerHeight, size.centreAhead + Math.cos(angle) * size.halfAhead * speakerScale, channel]; }),
    moving: (position) => (size.near ? `${Math.round(lateMilliseconds(size, position.x, position.y))} ms −${downDecibels(size, position.x, position.y).toFixed(0)} dB` : `${Math.round(lateMilliseconds(size, position.x, position.y))} ms`),
    ...place,
  };
}

/** Draws tiers of seats around a rectangular floor (the court, the pool), from k0 to k1 of its size, going up. */
export function boxStands(draw: Draw, size: Size, fromScale: number, toScale: number, tiers: number, rise: number): void {
  for (let index = tiers; index >= 1; index--) {
    const scale = fromScale + ((toScale - fromScale) * index) / tiers;
    draw.polygon(rectangle(0, size.centreAhead, 2 * size.halfAcross * scale, 2 * size.halfAhead * scale, rise * index), index % 2 ? draw.colours.seat : draw.colours.edge);
  }
}

/** Gives smooth points through marks (Catmull-Rom), `per` points for each span. Why: the bobsleigh run is a smooth curve. */
export function smooth(points: V3[], per = 10): V3[] {
  const out: V3[] = [];
  for (let index = 0; index < points.length - 1; index++) {
    const before = points[Math.max(0, index - 1)], start = points[index], end = points[index + 1], after = points[Math.min(points.length - 1, index + 2)];
    for (let step = 0; step < per; step++) {
      const fraction = step / per, fractionSquared = fraction * fraction, fractionCubed = fractionSquared * fraction;
      out.push([0, 1, 2].map((axis) => 0.5 * (2 * start[axis] + (-before[axis] + end[axis]) * fraction + (2 * before[axis] - 5 * start[axis] + 4 * end[axis] - after[axis]) * fractionSquared + (-before[axis] + 3 * start[axis] - 3 * end[axis] + after[axis]) * fractionCubed)) as V3);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
