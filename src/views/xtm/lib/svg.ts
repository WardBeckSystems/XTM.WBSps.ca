/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SVG helpers of the dial faces: a polar point, an arc band and a radial tick line.
 *
 * Why: all dial faces (VU, PPM, Phase, MXL) draw scales around a pivot. One set of helpers gives the same geometry.
 * Used by: views/xtm-view.ts, views/xtm/meter/*, faces/face-types.ts, and the faces of VU, PPM and Phase.
 */

/** A function that gives the x, y of angle a (degrees) at radius r. */
export type PolarFn = (a: number, r: number) => [number, number];
/** A function that gives the SVG path of an arc band. */
export type ArcFn = (a0: number, a1: number, r: number, w: number, col: string) => string;

/**
 * Gives a polar function around the pivot (px, py): angle a in degrees from vertical (plus turn), radius r.
 * Why: each face has its own pivot and a turn for its scale.
 */
export function makePolar(px: number, py: number, turn = 0): PolarFn {
  return (a: number, r: number): [number, number] => {
    const t = (a + turn) * Math.PI / 180;
    return [px + r * Math.sin(t), py - r * Math.cos(t)];
  };
}

/** Gives an arc function: a band from angle a0 to a1 at radius r, stroke width w. Why: scale arcs and colour zones. */
export function makeArc(P: PolarFn): ArcFn {
  return (a0: number, a1: number, r: number, w: number, col: string): string => {
    const [x1, y1] = P(a0, r), [x2, y2] = P(a1, r);
    return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
  };
}

/** Gives a radial tick line at angle a from radius r1 to r2. Why: the scale ticks. */
export function tickLine(P: PolarFn, a: number, r1: number, r2: number, col: string, w: string | number): string {
  const [x1, y1] = P(a, r1), [x2, y2] = P(a, r2);
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${w}"/>`;
}
