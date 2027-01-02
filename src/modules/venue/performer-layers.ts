/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PERFORMERS and ANTENNA layers of a map: who stands where with which frequency, and the antennas that hear them. They
 * are the ones that the AIR SPACE (SUB MODULE - Performers.WBSps.ca/web/air-space-face.ts) put in this venue; here they only show.
 *
 * Why: user, 2027-01-02: "the placement shall then need another layer called performers and another layer called Antenna".
 * Used by: set.ts; drawAntenna also by the AIR SPACE.
 */
import { antennas, floors, placedPerformers, repeatedFrequencies, type Antenna, type Placed } from '../../../SUB MODULE - Performers.WBSps.ca/web/floors';
import { pointOf } from '../../../SUB MODULE - Performers.WBSps.ca/web/spot';
import { CHANGED, groups } from '../../../SUB MODULE - Performers.WBSps.ca/web/store';
import { shows } from './layers';
import type { Draw, Place, V3 } from './set';
import type { Label } from './set-labels';

/** A frequency that more than one performer has. */
export const REPEATED_COLOUR = '#ef4444';

/** What the browser keeps, read again only after a change: the map draws in each frame. */
let kept: { placed: Placed[]; antennas: Antenna[]; venues: Map<string, string>; repeated: Set<string> } | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener(CHANGED, () => { kept = null; });
  // a change in a different window of the console
  window.addEventListener('storage', () => { kept = null; });
}
function read(): NonNullable<typeof kept> {
  if (!kept) {
    const all = groups(), building = floors();
    kept = { placed: placedPerformers(all, building), antennas: antennas(), venues: new Map(building.map((floor) => [floor.id, floor.venue])), repeated: new Set(repeatedFrequencies(all).keys()) };
  }
  return kept;
}

/** Draws an antenna: a mast from `foot` to `top`, with two waves at each side of its top. All in pixels. */
export function drawAntenna(context: CanvasRenderingContext2D, foot: [number, number], top: [number, number], size: number, colour: string, pixelRatio: number): void {
  context.strokeStyle = colour; context.lineWidth = 2 * pixelRatio;
  context.beginPath(); context.moveTo(...foot); context.lineTo(...top); context.stroke();
  context.lineWidth = 1.5 * pixelRatio;
  for (const radius of [size * 0.5, size]) {
    for (const side of [0, Math.PI]) { context.beginPath(); context.arc(...top, radius, side - 0.7, side + 0.7); context.stroke(); }
  }
}

/** Draws the layers that show, and adds the names of what stands there to `names`. */
export function drawPerformerLayers(draw: Draw, place: Place, names: Label[]): void {
  const showPerformers = shows('perf'), showAntennas = shows('ant');
  if (!showPerformers && !showAntennas) return;
  const { context, colours, pixelRatio } = draw, { placed, antennas: masts, venues, repeated } = read(), key = place.store ?? place.key;
  const ends = (spot: { across: number; ahead: number }, height: number): [number, number][] => {
    const [across, ahead] = pointOf(place, spot), ground = place.ground?.(across, ahead) ?? 0;
    return [0, height].map((upward) => draw.project([across, ground + upward, ahead] satisfies V3));
  };
  const say = (text: string, [horizontal, vertical]: [number, number], fill: string): void => {
    names.push({ text, horizontal, vertical: vertical - 8 * pixelRatio, anchorHorizontal: horizontal, anchorVertical: vertical, font: draw.font(7 * pixelRatio), fill, first: false });
  };
  if (showPerformers) for (const one of placed) {
    if (venues.get(one.spot.floor) !== key) continue;
    const [foot, top] = ends(one.spot, place.hmax * 0.4) as [[number, number], [number, number]], colour = repeated.has(one.frequency) ? REPEATED_COLOUR : colours.live;
    context.strokeStyle = colour; context.lineWidth = 1.5 * pixelRatio;
    context.beginPath(); context.moveTo(...foot); context.lineTo(...top); context.stroke();
    context.beginPath(); context.arc(...top, 4 * pixelRatio, 0, Math.PI * 2); context.fillStyle = colour; context.fill();
    say(`${one.name} ${one.frequency}`.trim(), top, colour);
  }
  if (showAntennas) for (const { name, spot } of masts) {
    if (!spot || venues.get(spot.floor) !== key) continue;
    const [foot, top] = ends(spot, place.hmax * 0.8) as [[number, number], [number, number]];
    drawAntenna(context, foot, top, 10 * pixelRatio, colours.pick, pixelRatio);
    say(name, top, colours.pick);
  }
}
