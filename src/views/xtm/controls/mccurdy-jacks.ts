/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The McCurdy Radio jack panel and its markings:
 * - The impedance silkscreen markings: 600 Ω, 10K, 20K.
 * - The broadcast 1/4" phone jacks (INPUT, MON. OUTPUT).
 *
 * Why: the McCurdy skin shows this panel. The panel is one drawing, separate from the knobs and switches.
 * Used by: controls/index.ts.
 */

import { renderJackSocket } from './jack-socket';

/** Gives the SVG (Scalable Vector Graphics) of the jack panel, centred on `centreLeft`, `centreTop`. Why: the McCurdy panel draws it beside the meters. */
export function renderMcCurdyJacks(centreLeft = 120, centreTop = 200, color = '#edeae0'): string {
  const font = `font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`;

  return `
    <g class="mccurdy-jacks-assembly" ${font}>
      <!-- Impedance & Model Silkscreen -->
      <text x="${centreLeft - 80}" y="${centreTop - 52}" font-size="12.5" font-weight="700" fill="${color}">600Ω</text>
      <text x="${centreLeft - 80}" y="${centreTop}" font-size="12.5" font-weight="700" fill="${color}">10K</text>
      <text x="${centreLeft - 80}" y="${centreTop + 52}" font-size="12.5" font-weight="700" fill="${color}">20K</text>

      <!-- Jack Sockets -->
      ${renderJackSocket(centreLeft, centreTop - 52, 'INPUT', color, font)}
      ${renderJackSocket(centreLeft, centreTop, '', color, font)}
      ${renderJackSocket(centreLeft, centreTop + 52, 'MON. OUTPUT', color, font)}
    </g>`;
}
