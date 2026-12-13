/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws a needle: the turning group (id xtm_needle_N), and the drop shadow that all PPM wands share.
 *
 * Why: each dial face draws its own needle shape, but the runtime turns all needles in the same way. The runtime
 * sets the transform of the group with the id xtm_needle_N.
 * Used by: views/xtm/meter/meter-shell.ts, mxl-square.ts, faces/face-types.ts, and the VU faces.
 */

/** The shapes of one pointer: the shadow first, the body on top. Why: the group draws the shadow below the body. */
export interface NeedleParts {
  shadow: string;
  body: string;
}

/** Gives the drop shadow of the PPM wand (the luminous yellow wand, all VU styles). Why: all styles share one shadow. */
export function ppmNeedleShadow(px: number, py: number, topY: number): string {
  return `
        <line x1="${px + 2}" y1="${py + 2}" x2="${px + 2}" y2="${topY + 6}" stroke="rgba(0,0,0,0.30)" stroke-width="3.5" stroke-linecap="round"/>
      `;
}

/** Gives the turning needle group at the rest angle. Why: the runtime finds it by id and sets its rotate(). */
export function renderNeedleGroup(id: number, restAng: number, px: number, py: number, n: NeedleParts): string {
  return `
      <g id="xtm_needle_${id}" transform="rotate(${restAng} ${px} ${py})">
        ${n.shadow}
        ${n.body}
      </g>`;
}
