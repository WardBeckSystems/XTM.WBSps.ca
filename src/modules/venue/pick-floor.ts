/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drawing of a picked field: it makes the Place that the set draws, from the data of the field (its size, its
 * sound and its floor shapes). Nothing is drawn by hand.
 *
 * Why: a field is data, so one function must draw each shape kind.
 * Why a separate file: pick.ts is the rack and the drop-up; this file is the floor. pick.ts re-exports placeOf.
 * Used by: pick.ts.
 */

import type { Place, Draw, V3, Colours } from './set';
import { sport, line, listener, smooth, stands, boxStands, type Size } from './sport';
import type { Field, Paint, Shape, FloorPoint } from './pick-field';
import { textPicture } from './glow-pics';

/** The size of the drawing: each field fits a floor of approximately this many metres across. */
const SPAN = 12;

/** Gives the Place that the set draws for a field. Why: PickView makes the rack of a field with it. */
export function placeOf(key: 'sports' | 'places', field: Field): Place {
  const scale = SPAN / Math.max(field.half[0], field.half[1]);
  // How far the floor goes (stands, hills, a chart), in metres.
  const points: FloorPoint[] = [];
  for (const floorShape of field.floor) {
    if ('pts' in floorShape) points.push(...floorShape.pts);
    if ('at' in floorShape && 'size' in floorShape && floorShape.t !== 'text') points.push([floorShape.at[0] - floorShape.size[0] / 2, floorShape.at[1] - floorShape.size[1] / 2], [floorShape.at[0] + floorShape.size[0] / 2, floorShape.at[1] + floorShape.size[1] / 2]);
    if (floorShape.t === 'circle') points.push([floorShape.at[0] - floorShape.r, floorShape.at[1] - (floorShape.rz ?? floorShape.r)], [floorShape.at[0] + floorShape.r, floorShape.at[1] + (floorShape.rz ?? floorShape.r)]);
    if (floorShape.t === 'track') { const halfLength = floorShape.straight / 2 + floorShape.r + floorShape.width, halfWidth = floorShape.r + floorShape.width; points.push(floorShape.along === 'z' ? [floorShape.at[0] - halfWidth, floorShape.at[1] - halfLength] : [floorShape.at[0] - halfLength, floorShape.at[1] - halfWidth], floorShape.along === 'z' ? [floorShape.at[0] + halfWidth, floorShape.at[1] + halfLength] : [floorShape.at[0] + halfLength, floorShape.at[1] + halfWidth]); }
    if (floorShape.t === 'stands') points.push([-field.half[0] * floorShape.to, -field.half[1] * floorShape.to], [field.half[0] * floorShape.to, field.half[1] * floorShape.to]);
  }
  points.push([-field.half[0], -field.half[1]], [field.half[0], field.half[1]]);
  const left = Math.min(...points.map((point) => point[0])), right = Math.max(...points.map((point) => point[0]));
  const near = Math.min(...points.map((point) => point[1])), far = Math.max(...points.map((point) => point[1]));
  // A floor much bigger than the field (a map around its microphones) is limited to three times the field.
  const cap = (value: number, limit: number) => Math.max(-3 * limit, Math.min(3 * limit, value));
  const size: Size = { halfAcross: field.half[0] * scale, halfAhead: field.half[1] * scale, centreAhead: 14 + Math.max(0, -cap(near, field.half[1]) * scale - 13), real: [field.half[0], field.half[1]], near: field.near || undefined };
  const toWorld = (across: number, ahead: number, base = 0): V3 => [across * scale, base * scale, size.centreAhead + ahead * scale];
  const tall = Math.max(...field.floor.map((floorShape) => ('h' in floorShape ? floorShape.h + (floorShape.y ?? 0) : 0)), 0) * scale;
  return sport(size, {
    key, name: field.name, store: `${key}.${field.key}`,
    cameraHeight: 13 * (field.cam ?? 1), cameraDepth: 12, hmax: 3, radius: 0.4,
    // A field that is two times longer than its width (a course, a range, a nave) is seen from its side. Its length
    // goes across the screen (FRONT to the right), so it is not a thin line in the distance.
    yaw0: field.half[1] >= 2 * field.half[0] ? -Math.PI / 2 : 0,
    fit: [toWorld(cap(left, field.half[0]), 0), toWorld(cap(right, field.half[0]), 0), [0, Math.min(tall, 8), size.centreAhead + cap(far, field.half[1]) * scale], toWorld(0, cap(near, field.half[1]))],
    home: (position) => { const mark = field.home[position % 16]; return mark ? [mark[0], mark[1]] : [0, 0]; },
    who: (position) => field.home[(position - 1) % 16]?.[2] ?? '',
    spot: (channel) => { const row = field.patch?.find((patchRow) => patchRow.ch === channel); return row ? [row.x, row.y] : null; },
    drawFloor: (draw) => { for (const floorShape of field.floor) shape(draw, floorShape, size, toWorld, scale); listener(draw, 0, size.centreAhead, size.centreAhead + size.halfAhead * 1.06); },
  });
}

/** Gives the colour of a Paint: a theme colour for @name, else the Paint. */
const paint = (colours: Colours, colour: Paint | undefined): string => (colour?.startsWith('@') ? (colours as unknown as Record<string, string>)[colour.slice(1)] ?? colour : colour ?? '');

/** Gives a ribbon `w` wide through points (the left edge out, the right edge back). */
function ribbon(points: V3[], width: number): V3[] {
  const leftEdge: V3[] = [], rightEdge: V3[] = [];
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)], after = points[Math.min(points.length - 1, index + 1)];
    const deltaAcross = after[0] - before[0], deltaAhead = after[2] - before[2], span = Math.hypot(deltaAcross, deltaAhead) || 1;
    const normalAcross = (-deltaAhead / span) * width / 2, normalAhead = (deltaAcross / span) * width / 2;
    leftEdge.push([point[0] + normalAcross, point[1], point[2] + normalAhead]); rightEdge.push([point[0] - normalAcross, point[1], point[2] - normalAhead]);
  });
  return [...leftEdge, ...rightEdge.reverse()];
}

/** Gives a stadium shape (two straights, two bends) around (centre x, cz): a is half the straight, r the radius, n the points of a bend. */
function stadium(toWorld: (across: number, ahead: number, base?: number) => V3, centreAcross: number, centreAhead: number, halfStraight: number, radius: number, along: 'x' | 'z', count = 24): V3[] {
  const out: V3[] = [];
  for (const [offsetAcross, startAngle] of [[halfStraight, -Math.PI / 2], [-halfStraight, Math.PI / 2]] as const) {
    for (let index = 0; index <= count; index++) {
      const angle = startAngle + (index / count) * Math.PI, across = offsetAcross + Math.cos(angle) * radius, ahead = Math.sin(angle) * radius;
      out.push(along === 'z' ? toWorld(centreAcross + ahead, centreAhead + across) : toWorld(centreAcross + across, centreAhead + ahead));
    }
  }
  return out;
}

/** Draws one shape of a floor. */
function shape(draw: Draw, floorShape: Shape, size: Size, toWorld: (across: number, ahead: number, base?: number) => V3, scale: number): void {
  const { colours: colours, polygon: polygon } = draw;
  const base = 'y' in floorShape ? floorShape.y ?? 0 : 0;
  const lineWidth = 'w' in floorShape ? floorShape.w ?? 1 : 1;
  const fillStroke = (points: V3[], fill?: Paint, stroke?: Paint) => {
    if (fill) polygon(points, paint(colours, fill), stroke ? paint(colours, stroke) : undefined);
    else if (stroke) line(draw, points, paint(colours, stroke), lineWidth, true);
  };
  switch (floorShape.t) {
    case 'rect': {
      const [across, ahead] = floorShape.at, [width, aheadSize] = floorShape.size;
      fillStroke([toWorld(across - width / 2, ahead - aheadSize / 2, base), toWorld(across + width / 2, ahead - aheadSize / 2, base), toWorld(across + width / 2, ahead + aheadSize / 2, base), toWorld(across - width / 2, ahead + aheadSize / 2, base)], floorShape.fill, floorShape.stroke);
      break;
    }
    case 'poly': fillStroke(floorShape.pts.map(([across, ahead]) => toWorld(across, ahead, base)), floorShape.fill, floorShape.stroke); break;
    case 'line': {
      let points = floorShape.pts.map(([across, ahead]) => toWorld(across, ahead, base));
      if (floorShape.smooth) points = smooth(points);
      line(draw, points, paint(colours, floorShape.stroke), lineWidth, !!floorShape.close);
      break;
    }
    case 'circle': {
      const count = 48, points = Array.from({ length: count }, (_, index) => { const angle = (index / count) * Math.PI * 2; return toWorld(floorShape.at[0] + Math.sin(angle) * floorShape.r, floorShape.at[1] + Math.cos(angle) * (floorShape.rz ?? floorShape.r), base); });
      fillStroke(points, floorShape.fill, floorShape.stroke);
      break;
    }
    case 'track': {
      const along = floorShape.along ?? 'x', halfStraight = floorShape.straight / 2;
      polygon(stadium(toWorld, floorShape.at[0], floorShape.at[1], halfStraight, floorShape.r + floorShape.width, along), paint(colours, floorShape.fill));
      if (floorShape.lanes && floorShape.stroke) for (let index = 1; index < floorShape.lanes; index++) line(draw, stadium(toWorld, floorShape.at[0], floorShape.at[1], halfStraight, floorShape.r + (floorShape.width * index) / floorShape.lanes, along), paint(colours, floorShape.stroke), 0.6, true);
      polygon(stadium(toWorld, floorShape.at[0], floorShape.at[1], halfStraight, floorShape.r, along), paint(colours, floorShape.infield ?? '@field'), floorShape.stroke ? paint(colours, floorShape.stroke) : undefined);
      break;
    }
    case 'box': {
      const [across, ahead] = floorShape.at, [width, aheadSize] = floorShape.size, height = floorShape.h, left = across - width / 2, right = across + width / 2, near = ahead - aheadSize / 2, far = ahead + aheadSize / 2;
      const fillColour = paint(colours, floorShape.fill), strokeColour = floorShape.stroke ? paint(colours, floorShape.stroke) : undefined;
      // The far face, the sides, the near face, the top (the camera is in front of the field).
      polygon([toWorld(left, far, base), toWorld(right, far, base), toWorld(right, far, base + height), toWorld(left, far, base + height)], fillColour, strokeColour);
      polygon([toWorld(left, near, base), toWorld(left, far, base), toWorld(left, far, base + height), toWorld(left, near, base + height)], fillColour, strokeColour);
      polygon([toWorld(right, near, base), toWorld(right, far, base), toWorld(right, far, base + height), toWorld(right, near, base + height)], fillColour, strokeColour);
      polygon([toWorld(left, near, base), toWorld(right, near, base), toWorld(right, near, base + height), toWorld(left, near, base + height)], fillColour, strokeColour);
      polygon([toWorld(left, near, base + height), toWorld(right, near, base + height), toWorld(right, far, base + height), toWorld(left, far, base + height)], paint(colours, floorShape.top ?? floorShape.fill), strokeColour);
      break;
    }
    case 'wall': {
      const fillColour = paint(colours, floorShape.fill), strokeColour = floorShape.stroke ? paint(colours, floorShape.stroke) : undefined;
      for (let index = 0; index < floorShape.pts.length - 1; index++) {
        const [from, to] = [floorShape.pts[index], floorShape.pts[index + 1]];
        polygon([toWorld(from[0], from[1], base), toWorld(to[0], to[1], base), toWorld(to[0], to[1], base + floorShape.h), toWorld(from[0], from[1], base + floorShape.h)], fillColour, strokeColour);
      }
      break;
    }
    case 'path': {
      const points = floorShape.pts.map(([across, ahead]) => toWorld(across, ahead));
      const smoothed = smooth(floorShape.close ? [...points, points[0]] : points, 8);
      polygon(ribbon(smoothed, floorShape.width * scale), paint(colours, floorShape.fill), floorShape.stroke ? paint(colours, floorShape.stroke) : undefined);
      break;
    }
    case 'lanes': {
      const [across, ahead] = floorShape.at, [width, aheadSize] = floorShape.size;
      for (let index = 1; index < floorShape.n; index++) {
        if (floorShape.along === 'x') { const laneAhead = ahead - aheadSize / 2 + (aheadSize * index) / floorShape.n; line(draw, [toWorld(across - width / 2, laneAhead), toWorld(across + width / 2, laneAhead)], paint(colours, floorShape.stroke), lineWidth); }
        else { const laneAcross = across - width / 2 + (width * index) / floorShape.n; line(draw, [toWorld(laneAcross, ahead - aheadSize / 2), toWorld(laneAcross, ahead + aheadSize / 2)], paint(colours, floorShape.stroke), lineWidth); }
      }
      break;
    }
    case 'grid': {
      const [across, ahead] = floorShape.at, [width, aheadSize] = floorShape.size;
      for (let offset = -width / 2; offset <= width / 2 + 1e-6; offset += floorShape.step) line(draw, [toWorld(across + offset, ahead - aheadSize / 2), toWorld(across + offset, ahead + aheadSize / 2)], paint(colours, floorShape.stroke), lineWidth);
      for (let offset = -aheadSize / 2; offset <= aheadSize / 2 + 1e-6; offset += floorShape.step) line(draw, [toWorld(across - width / 2, ahead + offset), toWorld(across + width / 2, ahead + offset)], paint(colours, floorShape.stroke), lineWidth);
      break;
    }
    case 'stands':
      if (floorShape.shape === 'box') boxStands(draw, size, floorShape.from, floorShape.to, floorShape.tiers, floorShape.rise * scale); else stands(draw, size, floorShape.from, floorShape.to, floorShape.tiers, floorShape.rise * scale);
      break;
    case 'text': {
      const [textHorizontal, textVertical] = draw.project(toWorld(floorShape.at[0], floorShape.at[1], base));
      // A picture (#106): while the camera moves the floor is drawn on the set's canvas, where a text restyles the page.
      textPicture(draw.context, floorShape.s, textHorizontal, textVertical, draw.font(Math.min(22 * draw.pixelRatio, floorShape.size * scale * draw.ppm(toWorld(floorShape.at[0], floorShape.at[1])))), paint(colours, floorShape.fill ?? '@ink'), 'middle');
      break;
    }
  }
}
