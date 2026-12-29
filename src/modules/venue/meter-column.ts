/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The columns of the placement map as floating VU (Volume Unit) meters.
 *
 * Why: the user asked for it (user, 2026-12-09: "I would like the pillers to be a set of floating vu meters that light
 * up using the lini ams81 vu meter also", "I would like the towers to light up").
 *
 * A column has the sixteen segments of the AMS-81 (POD22.WBSps.ca pod22-micro WIDE_SEGS, with the colours of
 * pod22/colors.ts). They are floating rings up the height of the column (its level). They light to the level of the
 * position, with VU ballistics, and the peak stays 1.5 s.
 *
 * demo.ts holds the DEMO (the pretended event). This file re-exports it, so the old imports stay correct.
 * Used by: the venue kit (set.ts, view.ts, faces.ts) and the STAGE (SUB MODULE - PLACE.STAGE.WBSps.ca/web).
 */

import { segmentColor } from '../../../SUB MODULE - POD22.WBSps.ca/web/pod22/colors';
import { glowPicture, reach, surface, frozen, drop, type DrawingContext } from './glow-pics';

/** The sixteen segments of the AMS-81, bottom first: [label, lit from (VU decibels, 0 VU = −18 dBFS), POD-22 segment p (its colour)]. */
const SEGMENTS: [string, number, number][] = [
  ['-36', -36, 1], ['-28', -28, 3], ['-20', -20, 7], ['-12', -12, 13], ['-10', -10, 15], ['-8', -8, 17], ['-6', -6, 19],
  ['-4', -4, 21], ['-2', -2, 23], ['0', 0, 25], ['+2', 2, 27], ['+4', 4, 29], ['+6', 6, 31], ['+8', 8, 33], ['+12', 12, 37], ['PK', 14.5, 40],
];
/** The dBFS to VU offset: 0 VU = −18 dBFS. */
const VU_REFERENCE_DECIBELS = 18;

export { demoOn, toggleDemo, installDemo, demoScrew, demoDecibels, demoOutputDecibels, demoDecibels as demoDb, demoOutputDecibels as demoOutDb } from './demo';

// ── the meter ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The ballistic state of one meter. */
interface Ballistic { level: number; time: number; peak: number; peakTime: number }
/** The ballistic state of each meter, by key. */
const ballistics = new Map<string, Ballistic>();

/** Gives the level of a meter in VU decibels: it rises and falls as a VU (300 milliseconds), and the peak stays 1.5 s. Why: each column and speaker uses it each frame. */
export function vuOf(key: string, dbfs: number): { vu: number; peak: number } {
  const now = performance.now(), want = Math.max(-60, dbfs + VU_REFERENCE_DECIBELS);
  const state = ballistics.get(key) ?? { level: -60, time: now, peak: -60, peakTime: now };
  state.level += (want - state.level) * (1 - Math.exp(-(now - state.time) / 300)); state.time = now;
  if (want >= state.peak || now - state.peakTime > 1500) { state.peak = want; state.peakTime = now; }
  ballistics.set(key, state);
  return { vu: state.level, peak: state.peak };
}

/** Where and how to draw one column. */
export interface ColumnAt {
  context: CanvasRenderingContext2D; pixelRatio: number;
  /** Its foot and its top on the screen, its radius across and the depth of the rings. */
  footHorizontal: number; footVertical: number; topHorizontal: number; topVertical: number; radiusAcross: number; ringDepth: number;
  /** The VU decibels now and the held peak (vuOf). −60: nothing. */
  vu: number; peak: number;
  /** The rim of an unlit ring (the off colour of the theme), and the colour of the top (picked, live, legend). */
  off: string; cap: string;
  /** The colour of its channel in the console (the tape of the fader strip, #rrggbb). The unlit rings are in this colour, not grey. */
  tint?: string;
  /** No source: the rings are faint. */
  dim?: boolean;
}

/** Gives an rgba() colour from #rrggbb and an alpha. */
const rgba = (colour: string, alpha: number): string => {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
  return match ? `rgba(${parseInt(match[1]!, 16)},${parseInt(match[2]!, 16)},${parseInt(match[3]!, 16)},${alpha})` : colour;
};

/** Makes the path of one ring: from its foot (x0, y0) to its top (x1, y1), r across and e deep. */
function ringPath(context: DrawingContext, footHorizontal: number, footVertical: number, topHorizontal: number, topVertical: number, radius: number, depth: number): void {
  context.beginPath(); context.moveTo(footHorizontal - radius, footVertical); context.lineTo(topHorizontal - radius, topVertical); context.ellipse(topHorizontal, topVertical, radius, depth, 0, Math.PI, 0, true); context.lineTo(footHorizontal + radius, footVertical); context.ellipse(footHorizontal, footVertical, radius, depth, 0, 0, Math.PI); context.closePath();
}

/**
 * Gives the picture of each ring of a column and where it goes (whole pixels), lit as `mask` says (bit i: ring i).
 * Why: drawColumn makes the column's picture from them.
 */
function ringPictures(column: ColumnAt, mask: number): { picture: CanvasImageSource; horizontal: number; vertical: number; width: number; height: number }[] {
  const { pixelRatio: pixelRatio, footHorizontal: footHorizontal, footVertical: footVertical, topHorizontal: topHorizontal, topVertical: topVertical, radiusAcross: radiusAcross, ringDepth: ringDepth } = column, count = SEGMENTS.length;
  const slot = 1 / count, fill = 0.62;
  const out: { picture: CanvasImageSource; horizontal: number; vertical: number; width: number; height: number }[] = [];
  for (let index = 0; index < count; index++) {
    const segment = SEGMENTS[index]![2];
    const lit = (mask & (1 << index)) !== 0;
    const fromFraction = index * slot + slot * (1 - fill) / 2, toFraction = fromFraction + slot * fill;
    const ringFootHorizontal = footHorizontal + (topHorizontal - footHorizontal) * fromFraction, ringFootVertical = footVertical + (topVertical - footVertical) * fromFraction, ringTopHorizontal = footHorizontal + (topHorizontal - footHorizontal) * toFraction, ringTopVertical = footVertical + (topVertical - footVertical) * toFraction;
    // A little narrower up the column, so it looks like a stack of rings.
    const radius = radiusAcross * (1 - 0.18 * fromFraction), depth = ringDepth * (1 - 0.18 * fromFraction);
    // Each ring is a picture (glow-pics.ts, #115): made one time for its shape, its colour and lit or not, and copied
    // in each frame. A lit ring holds its glow (the old shadowBlur of 14 pixels), its colour and its shading; an unlit ring
    // its faint fill and its rim. Its shape is kept to half a pixel, and the picture sits on a whole pixel.
    const toHalfPixel = (value: number) => Math.round(value * 2) / 2;
    const pixelHorizontal = Math.floor(ringFootHorizontal), pixelVertical = Math.floor(ringFootVertical), fractionHorizontal = toHalfPixel(ringFootHorizontal - pixelHorizontal), fractionVertical = toHalfPixel(ringFootVertical - pixelVertical);
    const roundedRadius = Math.max(0.5, toHalfPixel(radius)), roundedDepth = Math.max(0.5, toHalfPixel(depth)), riseHorizontal = toHalfPixel(ringTopHorizontal - ringFootHorizontal), riseVertical = toHalfPixel(ringTopVertical - ringFootVertical);
    const minimumHorizontal = Math.floor(Math.min(0, riseHorizontal) - roundedRadius + fractionHorizontal), minimumVertical = Math.floor(Math.min(0, riseVertical) - roundedDepth + fractionVertical);
    const pictureWidth = Math.ceil(Math.max(0, riseHorizontal) + roundedRadius + fractionHorizontal) - minimumHorizontal + 1, pictureHeight = Math.ceil(Math.max(0, riseVertical) + roundedDepth + fractionVertical) - minimumVertical + 1;
    const originHorizontal = fractionHorizontal - minimumHorizontal, originVertical = fractionVertical - minimumVertical, shape = (pictureContext: DrawingContext) => ringPath(pictureContext, originHorizontal, originVertical, originHorizontal + riseHorizontal, originVertical + riseVertical, roundedRadius, roundedDepth);
    let picture: CanvasImageSource, pad: number;
    if (lit) {
      const colour = segmentColor(segment, 40), blurPixels = Math.round(14 * pixelRatio);
      pad = reach(blurPixels);
      picture = glowPicture(`ring|${roundedRadius}|${roundedDepth}|${riseHorizontal}|${riseVertical}|${fractionHorizontal}|${fractionVertical}|${blurPixels}|${colour}`, pictureWidth, pictureHeight, pad, colour, blurPixels, (pictureContext) => {
        shape(pictureContext); pictureContext.fillStyle = colour; pictureContext.fill();
        pictureContext.shadowBlur = 0; pictureContext.shadowColor = 'transparent';
        const side = pictureContext.createLinearGradient(originHorizontal - roundedRadius, 0, originHorizontal + roundedRadius, 0);
        side.addColorStop(0, 'rgba(0,0,0,0.35)'); side.addColorStop(0.35, 'rgba(255,255,255,0.28)'); side.addColorStop(1, 'rgba(0,0,0,0.45)');
        shape(pictureContext); pictureContext.fillStyle = side; pictureContext.fill();
      });
    } else {
      // In the colour of the console (user, 2026-12-10: "the piller of grey should be coloured to the console").
      const fillColour = column.tint ? rgba(column.tint, column.dim ? 0.14 : 0.3) : column.dim ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.07)';
      const rim = column.tint ?? column.off, alpha = column.dim ? 0.3 : column.tint ? 0.75 : 0.5, lineWidth = 0.8 * pixelRatio;
      pad = Math.ceil(lineWidth) + 1;
      picture = glowPicture(`ring0|${roundedRadius}|${roundedDepth}|${riseHorizontal}|${riseVertical}|${fractionHorizontal}|${fractionVertical}|${fillColour}|${rim}|${alpha}|${lineWidth}`, pictureWidth, pictureHeight, pad, 'transparent', 0, (pictureContext) => {
        shape(pictureContext); pictureContext.fillStyle = fillColour; pictureContext.fill();
        pictureContext.strokeStyle = rim; pictureContext.globalAlpha = alpha; pictureContext.lineWidth = lineWidth; pictureContext.stroke();
      });
    }
    out.push({ picture, horizontal: pixelHorizontal + minimumHorizontal - pad, vertical: pixelVertical + minimumVertical - pad, width: (picture as { width: number }).width, height: (picture as { height: number }).height });
  }
  return out;
}

/**
 * Gives the lit rings of a column at VU level `vu` with the held peak `pk`: bit i is ring i (bottom first).
 * Why: drawColumn keys its picture with it, and a set that skips a frame with no change compares it (#115).
 */
export function litMask(vu: number, peak: number): number {
  let lit = 0;
  for (let index = 0; index < SEGMENTS.length; index++) {
    const from = SEGMENTS[index]![1];
    if (vu >= from || (peak >= from && peak < (SEGMENTS[index + 1]?.[1] ?? 99))) lit |= 1 << index;
  }
  return lit;
}

/** A column's rings as one picture, and where its top left goes. */
interface ColumnPicture { canvas: CanvasImageSource; horizontal: number; vertical: number }
/** The column pictures by key (shape, place, lit rings, colours), the last used last. */
const columns = new Map<string, ColumnPicture>();
/** The most column pictures kept (about 20 kilobytes each). Why: 16 columns × the lit patterns a DEMO shows most often. */
const MOST_COLUMNS = 600;

/**
 * Draws a column as the AMS-81: sixteen rings that float up its height. Each ring is lit in its colour when the level
 * (or the peak) reaches it. The top is a cap to lift it by.
 *
 * Why: the set of each place draws its positions with it. The sixteen rings are one picture for each pattern of lit
 * rings at one place (XTM.WBSps.ca#115, GPU (Graphics Processing Unit) audit 3.8): a frame copies 16 pictures for 16 columns, not 256 rings, and a
 * column is made again only when its lit rings, its place or its colours change.
 */
export function drawColumn(column: ColumnAt): void {
  const { context: context, pixelRatio: pixelRatio, footHorizontal: footHorizontal, footVertical: footVertical, topHorizontal: topHorizontal, topVertical: topVertical, radiusAcross: radiusAcross, ringDepth: ringDepth } = column;
  const lit = litMask(column.vu, column.peak);
  const key = `${footHorizontal}|${footVertical}|${topHorizontal}|${topVertical}|${radiusAcross}|${ringDepth}|${pixelRatio}|${lit}|${column.off}|${column.tint ?? ''}|${column.dim ? 1 : 0}`;
  let picture = columns.get(key);
  if (picture) { columns.delete(key); columns.set(key, picture); }
  else {
    const rings = ringPictures(column, lit);
    let leftEdge = Infinity, topEdge = Infinity, rightEdge = -Infinity, bottomEdge = -Infinity;
    for (const ring of rings) { leftEdge = Math.min(leftEdge, ring.horizontal); topEdge = Math.min(topEdge, ring.vertical); rightEdge = Math.max(rightEdge, ring.horizontal + ring.width); bottomEdge = Math.max(bottomEdge, ring.vertical + ring.height); }
    const [canvas, pictureContext] = surface(Math.max(1, rightEdge - leftEdge), Math.max(1, bottomEdge - topEdge));
    // No 2D context for the picture: the rings are drawn on the set one by one, as before.
    if (!pictureContext) { for (const ring of rings) context.drawImage(ring.picture, ring.horizontal, ring.vertical); }
    else {
      // The rings go on whole pixels, so the picture is the same as the rings drawn on the set one by one.
      for (const ring of rings) pictureContext.drawImage(ring.picture, ring.horizontal - leftEdge, ring.vertical - topEdge);
      picture = { canvas: frozen(canvas), horizontal: leftEdge, vertical: topEdge };
      columns.set(key, picture);
      if (columns.size > MOST_COLUMNS) drop(columns, columns.keys().next().value!);
    }
  }
  if (picture) context.drawImage(picture.canvas, picture.horizontal, picture.vertical);
  // The cap: where the user lifts the column.
  context.beginPath(); context.ellipse(topHorizontal, topVertical, radiusAcross, ringDepth, 0, 0, Math.PI * 2);
  context.fillStyle = 'rgba(0,0,0,0.35)'; context.fill(); context.strokeStyle = column.cap; context.lineWidth = 1.2 * pixelRatio; context.stroke();
}
