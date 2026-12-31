/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The small square VU meter: its SVG (Scalable Vector Graphics) drawing and the movement of its needle.
 *
 * Why: the user asked for it (user, 2026-12-07: "on the M406M, I would like a different VU meter … Small square", "it
 * should be 1.25" wide if the module is 1.6"). The dial has the same light as the vertical VU and the console meters
 * above it (2026-12-07: "the background can be same as the above and the vertical": their card, lamp and glow).
 *
 * The drawing:
 * - A black case and an acrylic hood.
 * - The VU scale −20 … +3, with a red overload arc.
 * - The modulation dots 0 … 100 % below the scale.
 * - The needle on a pivot near the foot.
 * The drawing is 400 × 400. The needle turns about (200, 252), from −45° at −20 VU to +45° at +3 VU. Each mark is
 * where the dial prints it.
 *
 * Why a separate file: many faces show this meter. A panel item (insert-rack.ts PanelVu square) draws it. moveDial
 * moves its needle with the same ballistics as the vane meter.
 * Used by: insert-rack.ts, nielsen-rack.ts, src/styleguide/controls.ts, and the faces of Browser, Faders, PLACE.STAGE
 * and Sprockets.
 */

/** The marks of the dial: [VU (Volume Unit), angle in degrees]. Why: dialAngle interpolates between these marks. */
const MARKS: [number, number][] = [[-20, -45], [-10, -34], [-7, -25], [-5, -16.5], [-3, -6.5], [-2, 0.5], [-1, 8.5], [0, 18], [1, 26.5], [2, 36], [3, 45]];
/** Gives the angle of the needle, in degrees, for a VU value. Why: moveDial and other meter faces aim the needle with it. */
export function dialAngle(vu: number): number {
  if (vu <= MARKS[0][0]) return -48; // At rest, the needle is a little below −20.
  for (let markIndex = 1; markIndex < MARKS.length; markIndex++) {
    const [lowerVu, lowerAngle] = MARKS[markIndex - 1], [upperVu, upperAngle] = MARKS[markIndex];
    if (vu <= upperVu) return lowerAngle + ((vu - lowerVu) / (upperVu - lowerVu)) * (upperAngle - lowerAngle);
  }
  return Math.min(50, 45 + (vu - 3) * 2); // Above +3, the needle goes on to the stop.
}

/** The state of each needle: angle, speed and time. Why: the needle uses the same spring and damping as the vane meter. */
const swings = new WeakMap<Element, { angle: number; speed: number; time: number }>();
/**
 * Moves the needle of a square VU by one frame. Returns true while the needle moves.
 *
 * Why: the meter faces call it in their paint loop. When the needle is at rest, it writes nothing to the DOM (Document Object Model).
 */
export function moveDial(needle: Element, vu: number): boolean {
  const now = performance.now(), swing = swings.get(needle) ?? { angle: -48, speed: 0, time: now };
  const seconds = Math.min(0.05, (now - swing.time) / 1000), to = dialAngle(vu);
  swing.speed = (swing.speed + (to - swing.angle) * 175 * seconds) * Math.exp(-22.5 * seconds);
  swing.angle += swing.speed * seconds;
  swing.time = now;
  swings.set(needle, swing);
  const transform = `rotate(${swing.angle.toFixed(2)} 200 252)`;
  if (needle.getAttribute('transform') !== transform) needle.setAttribute('transform', transform);
  return Math.abs(to - swing.angle) > 0.01 || Math.abs(swing.speed) > 0.01;
}

/** The outline of the dial window. Why: the clip path and the frame of the window use the same path. */
const WINDOW = 'M40 24L360 24L362 215Q362 250 328 250L72 250Q38 250 38 215Z';
/**
 * The gradients of all square VUs. Put them in the document one time (installKnobDefinitions).
 *
 * Why: a gradient in a hidden svg paints nothing, so the definitions must be in the document.
 */
export const SQVU_DEFINITIONS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" id="sqvu-defs"><defs>
<linearGradient id="sqvu-top" x2="0" y2="1"><stop offset="0" stop-color="#3e3324" stop-opacity=".58"/><stop offset=".12" stop-color="#3e3324" stop-opacity=".16"/><stop offset=".22" stop-color="#3e3324" stop-opacity="0"/></linearGradient>
<linearGradient id="sqvu-side"><stop offset="0" stop-color="#3e3324" stop-opacity=".34"/><stop offset=".05" stop-color="#3e3324" stop-opacity="0"/><stop offset=".95" stop-color="#3e3324" stop-opacity="0"/><stop offset="1" stop-color="#3e3324" stop-opacity=".34"/></linearGradient>
<linearGradient id="sqvu-hood" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".35" stop-color="#fff" stop-opacity=".12"/><stop offset=".65" stop-color="#fff" stop-opacity=".55"/><stop offset=".85" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="sqvu-glare" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".4" stop-color="#fff" stop-opacity=".06"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="sqvu-case"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset=".04" stop-color="#000" stop-opacity="0"/><stop offset=".96" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
<radialGradient id="sqvu-hub" cx="42%" cy="38%" r="58%"><stop offset="0" stop-color="#e4e4e4"/><stop offset=".45" stop-color="#9e9e9e"/><stop offset=".8" stop-color="#4e4e4e"/><stop offset="1" stop-color="#242424"/></radialGradient>
<radialGradient id="sqvu-screw" cx="40%" cy="35%" r="60%"><stop offset="0" stop-color="#e8dcc4"/><stop offset=".65" stop-color="#9c8e74"/><stop offset="1" stop-color="#52493a"/></radialGradient>
<clipPath id="sqvu-window"><path d="${WINDOW}"/></clipPath>
</defs></svg>`;

/** The colours of the print on the dial. */
const INK = '#262421', RED = '#d92929';
/** Gives one tick mark of the scale. Why: SCALE has many ticks with the same form. */
const tick = (fromLeft: number, fromTop: number, toLeft: number, toTop: number, strokeWidth: number, colour = INK) => `<line x1="${fromLeft}" y1="${fromTop}" x2="${toLeft}" y2="${toTop}" stroke="${colour}" stroke-width="${strokeWidth}"/>`;
/** The scale: the arc, the red overload arc, the ticks and the modulation dots. */
const SCALE = `<line x1="89.7" y1="141.7" x2="80.5" y2="132.5" stroke="${INK}" stroke-width="3.6"/>`
  + `<path d="M89.7 141.7A156 156 0 0 1 248.2 103.6" fill="none" stroke="${INK}" stroke-width="4.2"/>`
  + `<path d="M248.2 103.6A156 156 0 0 1 310.3 141.7" fill="none" stroke="${RED}" stroke-width="11"/>`
  + tick(89.7, 141.7, 77, 129, 3.2) + tick(100.8, 131.6, 91.9, 120.8, 2.6) + tick(112.8, 122.7, 102.7, 107.8, 3.2)
  + tick(134.1, 110.6, 126.5, 94.3, 3.2) + tick(155.7, 102.4, 150.6, 85.2, 3.2) + tick(182.3, 97, 180.3, 79.1, 3.2)
  + tick(201.4, 96, 201.5, 78, 3.2) + tick(223.1, 97.7, 225.7, 79.9, 3.2) + tick(235.6, 100.1, 238.8, 86.5, 2.6)
  + tick(248.2, 103.6, 253.8, 86.5, 3.4) + tick(258.4, 107.4, 262.2, 98.1, 2.8, RED) + tick(269.6, 112.4, 275.8, 99.9, 3.2, RED)
  + tick(291.7, 125.8, 299.9, 114.5, 3.2, RED) + tick(310.3, 141.7, 320.2, 131.8, 3.4, RED)
  + [[101.1, 158.6], [110.2, 149.2], [120.4, 141], [131.8, 133.9], [144.3, 128.1], [163.2, 121.1], [182.9, 117.1], [202.8, 116], [222.7, 117.9], [241.6, 122.5]]
    .map(([left, top]) => `<circle cx="${left}" cy="${top}" r="2.8" fill="${INK}"/>`).join('');
/** Gives one text item on the dial, turned by `rot` degrees. Why: LETTERS has many numbers on the arc. */
const textAt = (left: number, top: number, text: string, rotation = 0, colour = INK) => `<text x="${left}" y="${top}" fill="${colour}"${rotation ? ` transform="rotate(${rotation} ${left} ${top})"` : ''}>${text}</text>`;
/** The text of the dial: "VU", the VU numbers and the modulation numbers. */
const LETTERS = `<g font-family="Georgia, 'Times New Roman', serif" font-weight="bold" font-size="14.5" text-anchor="middle">${textAt(93, 75, 'VU', -29)}${textAt(315, 84, 'VU', 31, RED)}</g>`
  + `<g font-family="'Trebuchet MS', 'Gill Sans', sans-serif" font-weight="600" font-size="25" text-anchor="middle">`
  + textAt(68, 122, '-20', -45) + textAt(95, 98, '-10', -34) + textAt(120, 84, '-7', -25) + textAt(147, 75, '-5', -16.5) + textAt(178, 69, '-3', -6.5) + textAt(201, 68, '-2')
  + textAt(225, 70, '-1', 8.5) + textAt(253, 77, '0', 18) + textAt(279, 88, '+1', 26.5, RED) + textAt(307, 105, '+2', 36, RED) + textAt(331, 125, '+3', 45, RED) + `</g>`
  + `<g font-family="'Helvetica Neue', Arial, sans-serif" font-weight="700" font-size="13" text-anchor="middle" fill="${INK}">`
  + textAt(113, 170, '0', -43) + textAt(124, 160, '20', -37) + textAt(143, 147, '40', -27) + textAt(170, 136, '60', -15) + textAt(203, 132, '80') + textAt(236, 137, '100', 15) + `</g>`;
/** Gives one screw of the dial with its slot. Why: the dial has two screws with different slots. */
const screw = (left: number, slot: string) => `<g transform="translate(${left} 250)"><circle r="10" fill="url(#sqvu-screw)" stroke="#4a4031" stroke-width="1.2"/><line ${slot} stroke="#4a4031" stroke-width="2.2"/></g>`;

/**
 * Gives the needle of the square VU, at rest.
 * - `cls`: its class. moveDial or setAttribute turns it.
 * - `fill`: its colour.
 * - `len`: its length up from the pivot.
 *
 * Why: some faces show two needles on one dial, so the needle is a separate part.
 */
export const sqvuNeedle = (className = 'ir-vusq-needle', fill = '#1c1c1e', needleLength = 167, id = ''): string => {
  const body = `<rect x="195.5" y="218" width="9" height="14" rx="1.5"/><polygon points="198.2,222 201.8,222 200.7,${252 - needleLength} 199.3,${252 - needleLength}"/>`;
  // The drop shadow is the needle's own static art (XTM.WBSps.ca#112): the shape again, moved as the old feDropShadow
  // (delta x 2.5, delta y 3.5), soft-edged by two wide faint strokes, so turning the needle blurs nothing at each frame.
  const shadow = `<g transform="translate(2.5 3.5)" fill="#3a2e1f" stroke="#3a2e1f" stroke-linejoin="round" pointer-events="none">`
    + `<g fill-opacity="0" stroke-opacity=".05" stroke-width="9">${body}</g><g fill-opacity="0" stroke-opacity=".07" stroke-width="5">${body}</g>`
    + `<g fill-opacity=".12" stroke-opacity=".08" stroke-width="2">${body}</g></g>`;
  return `<g${id ? ` id="${id}"` : ''} class="${className}" transform="rotate(-48 200 252)">${shadow}<rect x="195.5" y="218" width="9" height="14" rx="1.5" fill="#1d1d20"/><polygon points="198.2,222 201.8,222 200.7,${252 - needleLength} 199.3,${252 - needleLength}" fill="${fill}"/></g>`;
};

/**
 * Gives the SVG drawing of the square VU. moveDial turns its needle (.ir-vusq-needle). `needles` (sqvuNeedle) can
 * replace the needle.
 *
 * `short`:
 * - `true`: the bezel below the window is cut in half, and its top is flush (user, 2026-12-09: "the bezel at the
 *   bottom cut the bezel in half as a variant of the meter"; the POD02). The viewBox is 400 × 300 from y 17.
 * - `'crop'`: only the window in a thin rim (user, 2026-12-09: "can we crop these an redice the padding"; the MP8).
 *
 * Why: each face that shows a square VU draws it with this function.
 */
export const squareVuSvg = (needles = sqvuNeedle(), short: boolean | 'crop' = false): string => `<svg viewBox="${short === 'crop' ? '18 16 364 256' : short ? '0 17 400 300' : '0 0 400 400'}" aria-hidden="true">`
  + `<path d="${short === 'crop' ? 'M38 18L362 18Q380 18 380 36L380 254Q380 270 364 270L36 270Q20 270 20 254L20 36Q20 18 38 18Z' : short ? 'M38 18L362 18Q380 18 380 36L381 298Q381 316 363 316L37 316Q19 316 19 298L20 36Q20 18 38 18Z' : 'M38 18L362 18Q380 18 380 36L382 364Q382 382 364 382L36 382Q18 382 18 364L20 36Q20 18 38 18Z'}" fill="url(#sqvu-case)" stroke="#000" stroke-opacity=".45" stroke-width="2"/>` // The case: the plate of the theme shows through, and the edges have shade (user, 2026-12-08: "the `bg` of the square should match the theme").
  + `<path d="M38 19.5L362 19.5" stroke="#48484e" stroke-width="1.5" stroke-linecap="round"/>`
  + `<g clip-path="url(#sqvu-window)">`
  + `<rect class="ir-vu-card" x="30" y="20" width="340" height="235" fill="url(#ir-vu-card)"/><rect class="ir-vu-lamp" x="30" y="20" width="340" height="235" fill="url(#ir-vu-lamp-bot)"/><rect x="30" y="20" width="340" height="235" fill="url(#sqvu-top)"/><rect x="30" y="20" width="340" height="235" fill="url(#sqvu-side)"/>`
  + `<g style="display: var(--sqvu-hub, inline)">` + screw(95, 'y1="-9" y2="9"') + screw(305, 'x1="-9" x2="9"') + `</g>` + SCALE + LETTERS
  + `<g style="display: var(--sqvu-hub, inline)"><circle cx="200" cy="252" r="55" fill="#171718"/><circle cx="200" cy="252" r="42" fill="none" stroke="#3c3c40" stroke-width="5"/><circle cx="200" cy="252" r="32" fill="none" stroke="#2c2c30" stroke-width="3"/>`
  + `<line x1="164" y1="224" x2="184" y2="240" stroke="#4a4a50" stroke-width="7"/><line x1="236" y1="224" x2="216" y2="240" stroke="#4a4a50" stroke-width="7"/>`
  + `<circle cx="200" cy="252" r="24" fill="#252528" stroke="#66666c" stroke-width="2"/></g>`
  + needles
  + `<g style="display: var(--sqvu-hub, inline)"><path d="M207 232L210 218L216 219L213 233Z" fill="#b8b8be" stroke="#3a3a3e"/><circle cx="200" cy="252" r="15" fill="url(#sqvu-hub)" stroke="#1f1f22" stroke-width="1.5"/><circle cx="200" cy="252" r="8" fill="none" stroke="#55555a" stroke-width="1.2"/></g>`
  + `<path d="M40 24L360 24L360 44L40 44Z" fill="url(#sqvu-hood)"/><line x1="40" y1="34.5" x2="360" y2="34.5" stroke="#fff" stroke-opacity=".65" stroke-width="2.2"/>`
  + `<polygon points="40,24 256,24 140,250 40,250" fill="url(#sqvu-glare)"/></g>`
  + `<path d="${WINDOW}" fill="none" stroke="#111113" stroke-width="3.5"/><path d="M38 215Q38 251.5 72 251.5L328 251.5Q362 251.5 362 215" fill="none" stroke="#3a3a40" stroke-width="1.2"/></svg>`;
