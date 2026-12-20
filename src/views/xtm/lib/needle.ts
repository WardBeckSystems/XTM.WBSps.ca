/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws a needle: the turning group (id xtm_needle_N), and the drop shadow that all PPM (Peak Programme Meter) wands share.
 *
 * Why: each dial face draws its own needle shape, but the runtime turns all needles in the same way. The runtime
 * sets the transform of the group with the id xtm_needle_N.
 * Used by: views/xtm/meter/meter-shell.ts, mxl-square.ts, faces/face-types.ts, and the VU (Volume Unit) faces.
 */

/** The shapes of one pointer: the shadow first, the body on top. Why: the group draws the shadow below the body. */
export interface NeedleParts {
  shadow: string;
  body: string;
}

/** Gives the drop shadow of the PPM wand (the luminous yellow wand, all VU styles). Why: all styles share one shadow. */
export function ppmNeedleShadow(pivotLeft: number, pivotTop: number, topVertical: number): string {
  return `
        <line x1="${pivotLeft + 2}" y1="${pivotTop + 2}" x2="${pivotLeft + 2}" y2="${topVertical + 6}" stroke="rgba(0,0,0,0.30)" stroke-width="3.5" stroke-linecap="round"/>
      `;
}

/**
 * Gives the crook of a candy cane at the tip of the needle `body` (its highest point above the pivot), hidden until
 * Peppermint's candy cane mode shows it (Peppermint.WBSps.ca peppermint.css), or '' when the body has no tip to find.
 *
 * Why: the user asked for it (user, 2026-12-20: "peppermint should change the VU meter needles to candy canes").
 */
function caneCrook(pivotLeft: number, pivotTop: number, body: string): string {
  const heights = [...body.matchAll(/\by[12]?="(-?[\d.]+)"/g)].map((found) => Number(found[1])).filter((height) => height < pivotTop);
  if (!heights.length) return '';
  const tip = Math.min(...heights), radius = Math.max(6, (pivotTop - tip) * 0.06);
  return `<path class="xtm-ndl-crook" display="none" d="M ${pivotLeft} ${tip + radius} A ${radius} ${radius} 0 0 0 ${pivotLeft - 2 * radius} ${tip + radius} v ${radius * 0.8}"/>`;
}

/** Gives the turning needle group at the rest angle. Why: the runtime finds it by id and sets its rotate(). */
export function renderNeedleGroup(id: number, restAngle: number, pivotLeft: number, pivotTop: number, parts: NeedleParts): string {
  return `
      <g id="xtm_needle_${id}" transform="rotate(${restAngle} ${pivotLeft} ${pivotTop})">
        ${parts.shadow}
        ${parts.body}
        ${caneCrook(pivotLeft, pivotTop, parts.body)}
      </g>`;
}
