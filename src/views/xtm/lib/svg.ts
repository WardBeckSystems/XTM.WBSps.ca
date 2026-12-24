/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SVG (Scalable Vector Graphics) helpers of the dial faces: a polar point, an arc band and a radial tick line.
 *
 * Why: all dial faces (VU (Volume Unit), PPM (Peak Programme Meter), Phase, MXL (Media eXchange Layer)) draw scales around a pivot. One set of helpers gives the same geometry.
 * Used by: views/xtm-view.ts, views/xtm/meter/*, faces/face-types.ts, and the faces of VU, PPM and Phase.
 */

/** A function that gives the x, y of angle a (degrees) at radius r. */
export type PolarFunction = (angle: number, radius: number) => [number, number];
/** A function that gives the SVG path of an arc band. */
export type ArcFunction = (a0: number, a1: number, radius: number, strokeWidth: number, colour: string) => string;

/**
 * Gives a polar function around the pivot (`pivotLeft`, `pivotTop`): angle a in degrees from vertical (plus turn), radius r.
 * Why: each face has its own pivot and a turn for its scale.
 */
export function makePolar(pivotLeft: number, pivotTop: number, turn = 0): PolarFunction {
  return (angle: number, radius: number): [number, number] => {
    const radians = (angle + turn) * Math.PI / 180;
    return [pivotLeft + radius * Math.sin(radians), pivotTop - radius * Math.cos(radians)];
  };
}

/** Gives an arc function: a band from angle a0 to a1 at radius r, stroke width w. Why: scale arcs and colour zones. */
export function makeArc(polar: PolarFunction): ArcFunction {
  return (a0: number, a1: number, radius: number, strokeWidth: number, colour: string): string => {
    const [startLeft, startTop] = polar(a0, radius), [endLeft, endTop] = polar(a1, radius);
    return `<path d="M${startLeft.toFixed(1)} ${startTop.toFixed(1)} A${radius} ${radius} 0 0 1 ${endLeft.toFixed(1)} ${endTop.toFixed(1)}" fill="none" stroke="${colour}" stroke-width="${strokeWidth}"/>`;
  };
}

/** Gives a radial tick line at angle a from radius r1 to r2. Why: the scale ticks. */
export function tickLine(polar: PolarFunction, angle: number, innerRadius: number, outerRadius: number, colour: string, strokeWidth: string | number): string {
  const [startLeft, startTop] = polar(angle, innerRadius), [endLeft, endTop] = polar(angle, outerRadius);
  return `<line x1="${startLeft.toFixed(1)}" y1="${startTop.toFixed(1)}" x2="${endLeft.toFixed(1)}" y2="${endTop.toFixed(1)}" stroke="${colour}" stroke-width="${strokeWidth}"/>`;
}
