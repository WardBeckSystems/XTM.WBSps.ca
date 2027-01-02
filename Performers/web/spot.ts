/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Where a spot (-1 to 1, left to right and near to far) is on the floor of a venue. Each venue has its own pan and its own
 * size; this finds its edges, so a spot keeps its place when the venue of a floor changes.
 * Used by: ./air-space.ts and the PERFORMERS and ANTENNA layers of the maps (src/modules/venue/performer-layers.ts).
 */
import type { Place } from '../../src/modules/venue/set';

/** The middle and half the size of a floor, in the metres of the drawing. */
export interface Extent { across: number; ahead: number; halfAcross: number; halfAhead: number }
const known = new WeakMap<Place, Extent>();

export function extentOf(place: Place): Extent {
  let extent = known.get(place);
  if (!extent) {
    // a pan far outside comes back at the edge
    const edges = [[-9, 0], [9, 0], [0, -9], [0, 9], [-9, -9], [9, -9], [-9, 9], [9, 9]].map(([across, ahead]) => place.toWorld(...place.clamp(across!, ahead!)));
    const acrossEdges = edges.map(([across]) => across), aheadEdges = edges.map(([, ahead]) => ahead);
    const [left, right, near, far] = [Math.min(...acrossEdges), Math.max(...acrossEdges), Math.min(...aheadEdges), Math.max(...aheadEdges)];
    known.set(place, extent = { across: (left + right) / 2, ahead: (near + far) / 2, halfAcross: (right - left) / 2 || 1, halfAhead: (far - near) / 2 || 1 });
  }
  return extent;
}

/** The point of a spot on the floor: across and ahead, kept on the floor. */
export function pointOf(place: Place, spot: { across: number; ahead: number }): [number, number] {
  const extent = extentOf(place);
  return place.toWorld(...place.clamp(...place.fromWorld(extent.across + spot.across * extent.halfAcross, extent.ahead + spot.ahead * extent.halfAhead)));
}

/** The spot of a point: the inverse. */
export function spotOf(place: Place, across: number, ahead: number): { across: number; ahead: number } {
  const extent = extentOf(place), [onAcross, onAhead] = place.toWorld(...place.clamp(...place.fromWorld(across, ahead)));
  return { across: (onAcross - extent.across) / extent.halfAcross, ahead: (onAhead - extent.ahead) / extent.halfAhead };
}
