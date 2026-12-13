/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws one 1/4" phone jack (bushing and bezel) in SVG.
 *
 * Why: the McCurdy jack panel and the style guide draw the same jack. This file holds the one drawing.
 * Used by: controls/mccurdy-jacks.ts, styleguide/controls.ts.
 */

/** Gives the SVG of one jack at jx, jy with its label at the left. Why: each jack of the panel uses it. */
export function renderJackSocket(
  jx: number,
  jy: number,
  label: string,
  color = '#edeae0',
  font = `font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`
): string {
  return `
    <g class="mccurdy-jack-item">
      <!-- 1/4" Jack Bushing & Bezel -->
      <circle cx="${jx}" cy="${jy}" r="16" fill="url(#chromeToggleGrad)" stroke="#383c42" stroke-width="1.2" />
      <circle cx="${jx}" cy="${jy}" r="11" fill="#1b1c1e" stroke="#2c3035" stroke-width="0.8" />
      <circle cx="${jx}" cy="${jy}" r="6.5" fill="#070809" />
      <text x="${jx - 26}" y="${jy + 4}" ${font} font-size="11" font-weight="700" fill="${color}" text-anchor="end">${label}</text>
    </g>`;
}
