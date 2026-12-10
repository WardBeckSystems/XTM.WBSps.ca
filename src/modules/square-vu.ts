/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The small square VU (user, 2026-12-07: "on the M406M, I would like a different VU meter … Small square", "it should be
 * 1.25" wide if the module is 1.6"): a black case, the dial lit as the vertical VU's and the console's meters above
 * (2026-12-07: "the background can be same as the above and the vertical": their card, lamp and glow) under an acrylic hood, the VU scale −20 … +3 with its
 * red overload arc and the 0 … 100 % modulation dots under it, the needle on a pivot well at the foot. Drawn 400 × 400;
 * the needle turns about (200, 252), −45° at −20 VU to +45° at +3, each mark where the dial prints it.
 * A panel item (insert-rack.ts PanelVu square) draws it; moveDial swings its needle with the vane's ballistics.
 */

/** VU → the needle's angle, the dial's own marks */
const MARKS: [number, number][] = [[-20, -45], [-10, -34], [-7, -25], [-5, -16.5], [-3, -6.5], [-2, 0.5], [-1, 8.5], [0, 18], [1, 26.5], [2, 36], [3, 45]];
export function dialAngle(vu: number): number {
  if (vu <= MARKS[0][0]) return -48; // pinned a hair under −20 at rest
  for (let i = 1; i < MARKS.length; i++) {
    const [v0, a0] = MARKS[i - 1], [v1, a1] = MARKS[i];
    if (vu <= v1) return a0 + ((vu - v0) / (v1 - v0)) * (a1 - a0);
  }
  return Math.min(50, 45 + (vu - 3) * 2); // into the stop past +3
}

/** the needle's swing: where it is and how fast it moves, per meter (the same spring and damping as the vane) */
const swings = new WeakMap<Element, { a: number; v: number; t: number }>();
/** Moves a square VU's needle a frame on; true while it still moves (at rest, nothing is written) */
export function moveDial(needle: Element, vu: number): boolean {
  const now = performance.now(), st = swings.get(needle) ?? { a: -48, v: 0, t: now };
  const dt = Math.min(0.05, (now - st.t) / 1000), to = dialAngle(vu);
  st.v = (st.v + (to - st.a) * 175 * dt) * Math.exp(-22.5 * dt);
  st.a += st.v * dt;
  st.t = now;
  swings.set(needle, st);
  const t = `rotate(${st.a.toFixed(2)} 200 252)`;
  if (needle.getAttribute('transform') !== t) needle.setAttribute('transform', t);
  return Math.abs(to - st.a) > 0.01 || Math.abs(st.v) > 0.01;
}

const WINDOW = 'M40 24L360 24L362 215Q362 250 328 250L72 250Q38 250 38 215Z';
/** one gradient set for every square VU, once in the document (installKnobDefs): a gradient in a hidden svg paints nothing */
export const SQVU_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" id="sqvu-defs"><defs>
<linearGradient id="sqvu-top" x2="0" y2="1"><stop offset="0" stop-color="#3e3324" stop-opacity=".58"/><stop offset=".12" stop-color="#3e3324" stop-opacity=".16"/><stop offset=".22" stop-color="#3e3324" stop-opacity="0"/></linearGradient>
<linearGradient id="sqvu-side"><stop offset="0" stop-color="#3e3324" stop-opacity=".34"/><stop offset=".05" stop-color="#3e3324" stop-opacity="0"/><stop offset=".95" stop-color="#3e3324" stop-opacity="0"/><stop offset="1" stop-color="#3e3324" stop-opacity=".34"/></linearGradient>
<linearGradient id="sqvu-hood" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".35" stop-color="#fff" stop-opacity=".12"/><stop offset=".65" stop-color="#fff" stop-opacity=".55"/><stop offset=".85" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="sqvu-glare" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".4" stop-color="#fff" stop-opacity=".06"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="sqvu-case"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset=".04" stop-color="#000" stop-opacity="0"/><stop offset=".96" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
<radialGradient id="sqvu-hub" cx="42%" cy="38%" r="58%"><stop offset="0" stop-color="#e4e4e4"/><stop offset=".45" stop-color="#9e9e9e"/><stop offset=".8" stop-color="#4e4e4e"/><stop offset="1" stop-color="#242424"/></radialGradient>
<radialGradient id="sqvu-screw" cx="40%" cy="35%" r="60%"><stop offset="0" stop-color="#e8dcc4"/><stop offset=".65" stop-color="#9c8e74"/><stop offset="1" stop-color="#52493a"/></radialGradient>
<filter id="sqvu-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="2.5" dy="3.5" stdDeviation="2.2" flood-color="#3a2e1f" flood-opacity=".32"/></filter>
<clipPath id="sqvu-window"><path d="${WINDOW}"/></clipPath>
</defs></svg>`;

const INK = '#262421', RED = '#d92929';
const tick = (x1: number, y1: number, x2: number, y2: number, w: number, c = INK) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}"/>`;
const SCALE = `<line x1="89.7" y1="141.7" x2="80.5" y2="132.5" stroke="${INK}" stroke-width="3.6"/>`
  + `<path d="M89.7 141.7A156 156 0 0 1 248.2 103.6" fill="none" stroke="${INK}" stroke-width="4.2"/>`
  + `<path d="M248.2 103.6A156 156 0 0 1 310.3 141.7" fill="none" stroke="${RED}" stroke-width="11"/>`
  + tick(89.7, 141.7, 77, 129, 3.2) + tick(100.8, 131.6, 91.9, 120.8, 2.6) + tick(112.8, 122.7, 102.7, 107.8, 3.2)
  + tick(134.1, 110.6, 126.5, 94.3, 3.2) + tick(155.7, 102.4, 150.6, 85.2, 3.2) + tick(182.3, 97, 180.3, 79.1, 3.2)
  + tick(201.4, 96, 201.5, 78, 3.2) + tick(223.1, 97.7, 225.7, 79.9, 3.2) + tick(235.6, 100.1, 238.8, 86.5, 2.6)
  + tick(248.2, 103.6, 253.8, 86.5, 3.4) + tick(258.4, 107.4, 262.2, 98.1, 2.8, RED) + tick(269.6, 112.4, 275.8, 99.9, 3.2, RED)
  + tick(291.7, 125.8, 299.9, 114.5, 3.2, RED) + tick(310.3, 141.7, 320.2, 131.8, 3.4, RED)
  + [[101.1, 158.6], [110.2, 149.2], [120.4, 141], [131.8, 133.9], [144.3, 128.1], [163.2, 121.1], [182.9, 117.1], [202.8, 116], [222.7, 117.9], [241.6, 122.5]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="${INK}"/>`).join('');
const t = (x: number, y: number, s: string, rot = 0, c = INK) => `<text x="${x}" y="${y}" fill="${c}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}>${s}</text>`;
const LETTERS = `<g font-family="Georgia, 'Times New Roman', serif" font-weight="bold" font-size="14.5" text-anchor="middle">${t(93, 75, 'VU', -29)}${t(315, 84, 'VU', 31, RED)}</g>`
  + `<g font-family="'Trebuchet MS', 'Gill Sans', sans-serif" font-weight="600" font-size="25" text-anchor="middle">`
  + t(68, 122, '-20', -45) + t(95, 98, '-10', -34) + t(120, 84, '-7', -25) + t(147, 75, '-5', -16.5) + t(178, 69, '-3', -6.5) + t(201, 68, '-2')
  + t(225, 70, '-1', 8.5) + t(253, 77, '0', 18) + t(279, 88, '+1', 26.5, RED) + t(307, 105, '+2', 36, RED) + t(331, 125, '+3', 45, RED) + `</g>`
  + `<g font-family="'Helvetica Neue', Arial, sans-serif" font-weight="700" font-size="13" text-anchor="middle" fill="${INK}">`
  + t(113, 170, '0', -43) + t(124, 160, '20', -37) + t(143, 147, '40', -27) + t(170, 136, '60', -15) + t(203, 132, '80') + t(236, 137, '100', 15) + `</g>`;
const screw = (x: number, slot: string) => `<g transform="translate(${x} 250)"><circle r="10" fill="url(#sqvu-screw)" stroke="#4a4031" stroke-width="1.2"/><line ${slot} stroke="#4a4031" stroke-width="2.2"/></g>`;

/** The square VU's needle at rest: `cls` its class (turned by moveDial or setAttribute), `fill` its colour, `len` its reach up from the pivot */
export const sqvuNeedle = (cls = 'ir-vusq-needle', fill = '#1c1c1e', len = 167, id = ''): string =>
  `<g${id ? ` id="${id}"` : ''} class="${cls}" transform="rotate(-48 200 252)" filter="url(#sqvu-shadow)"><rect x="195.5" y="218" width="9" height="14" rx="1.5" fill="#1d1d20"/><polygon points="198.2,222 201.8,222 200.7,${252 - len} 199.3,${252 - len}" fill="${fill}"/></g>`;

/** The square VU's drawing; its needle (.ir-vusq-needle) turned by moveDial, or `needles` (sqvuNeedle) in its place */
/** `short`: the variant with the bezel under the window cut in half, its top flush (user, 2026-12-09: "the bezel at the
 *  bottom cut the bezel in half as a variant of the meter"; the POD02) — viewBox 400 × 300 from y 17 */
/** `'crop'`: just the window in a thin rim (user, 2026-12-09: "can we crop these an redice the padding"; the MP8) */
export const squareVuSvg = (needles = sqvuNeedle(), short: boolean | 'crop' = false): string => `<svg viewBox="${short === 'crop' ? '18 16 364 256' : short ? '0 17 400 300' : '0 0 400 400'}" aria-hidden="true">`
  + `<path d="${short === 'crop' ? 'M38 18L362 18Q380 18 380 36L380 254Q380 270 364 270L36 270Q20 270 20 254L20 36Q20 18 38 18Z' : short ? 'M38 18L362 18Q380 18 380 36L381 298Q381 316 363 316L37 316Q19 316 19 298L20 36Q20 18 38 18Z' : 'M38 18L362 18Q380 18 380 36L382 364Q382 382 364 382L36 382Q18 382 18 364L20 36Q20 18 38 18Z'}" fill="url(#sqvu-case)" stroke="#000" stroke-opacity=".45" stroke-width="2"/>` // the case: the theme's plate showing through, its edges shaded (user, 2026-12-08: "the bg of the square should match the theme")
  + `<path d="M38 19.5L362 19.5" stroke="#48484e" stroke-width="1.5" stroke-linecap="round"/>`
  + `<g clip-path="url(#sqvu-window)">`
  + `<rect class="ir-vu-card" x="30" y="20" width="340" height="235" fill="url(#ir-vu-card)"/><rect class="ir-vu-lamp" x="30" y="20" width="340" height="235" fill="url(#ir-vu-lamp-bot)"/><rect x="30" y="20" width="340" height="235" fill="url(#sqvu-top)"/><rect x="30" y="20" width="340" height="235" fill="url(#sqvu-side)"/>`
  + screw(95, 'y1="-9" y2="9"') + screw(305, 'x1="-9" x2="9"') + SCALE + LETTERS
  + `<circle cx="200" cy="252" r="55" fill="#171718"/><circle cx="200" cy="252" r="42" fill="none" stroke="#3c3c40" stroke-width="5"/><circle cx="200" cy="252" r="32" fill="none" stroke="#2c2c30" stroke-width="3"/>`
  + `<line x1="164" y1="224" x2="184" y2="240" stroke="#4a4a50" stroke-width="7"/><line x1="236" y1="224" x2="216" y2="240" stroke="#4a4a50" stroke-width="7"/>`
  + `<circle cx="200" cy="252" r="24" fill="#252528" stroke="#66666c" stroke-width="2"/>`
  + needles
  + `<path d="M207 232L210 218L216 219L213 233Z" fill="#b8b8be" stroke="#3a3a3e"/><circle cx="200" cy="252" r="15" fill="url(#sqvu-hub)" stroke="#1f1f22" stroke-width="1.5"/><circle cx="200" cy="252" r="8" fill="none" stroke="#55555a" stroke-width="1.2"/>`
  + `<path d="M40 24L360 24L360 44L40 44Z" fill="url(#sqvu-hood)"/><line x1="40" y1="34.5" x2="360" y2="34.5" stroke="#fff" stroke-opacity=".65" stroke-width="2.2"/>`
  + `<polygon points="40,24 256,24 140,250 40,250" fill="url(#sqvu-glare)"/></g>`
  + `<path d="${WINDOW}" fill="none" stroke="#111113" stroke-width="3.5"/><path d="M38 215Q38 251.5 72 251.5L328 251.5Q362 251.5 362 215" fill="none" stroke="#3a3a40" stroke-width="1.2"/></svg>`;
