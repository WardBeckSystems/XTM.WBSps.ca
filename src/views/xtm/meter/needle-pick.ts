/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The needle settings of the VU and the PPM: its TYPE (the movement's own, LANCE, KNIFE, BLADE) and its COLOUR (the
 * movement's own, BLACK, WHITE, ORANGE, RED), on every movement (user, 2026-12-13: "needle type and colour is missing
 * here.... there should be black white orange and red"). The picks live on body data-vu-needle-type/-color and
 * data-ppm-needle-type/-color (app/needle-options.ts); a colour tints the body through css/components/meter-stack.css
 * (.xt-needle-tint, --needle).
 *
 * Why a separate file: the round shell (meter-shell.ts) and the MXL square (mxl-square.ts) pick from one place.
 */
import type { NeedleParts } from '../lib/needle';
import { PIMSON_STYLE, FISAM_STYLE } from '../../../../VU.WBSps.ca/web/faces/index';

/** The needle colours. */
export const NEEDLE_COLORS: Record<string, string> = { black: '#141414', white: '#f4f4ef', orange: '#f97316', red: '#dc2626' };

/** Gives a flat pointer up from (px, py): a broad body, a short step, a fine tip on the tick ends (the MXL blade). */
export function squareNeedle(px: number, py: number, len: number, fill: string, line: string): NeedleParts {
  const tip = len * 0.13, step = len * 0.03;
  const yb = py - (len - tip - step), ys = py - (len - tip), yt = py - len;
  const pts = (dx: number) =>
    `${px - 4.6 + dx},${py} ${px + 4.6 + dx},${py} ${px + 3.8 + dx},${yb} ${px + 1.5 + dx},${ys} ${px + 1.1 + dx},${yt} ${px - 1.1 + dx},${yt} ${px - 1.5 + dx},${ys} ${px - 3.8 + dx},${yb}`;
  return {
    shadow: `<polygon points="${pts(3)}" transform="translate(0 4)" fill="rgba(0,0,0,0.38)"/>`,
    body: `<polygon points="${pts(0)}" fill="${fill}"/>
          <line x1="${px}" y1="${py}" x2="${px}" y2="${ys}" stroke="${line}" stroke-width="1.2"/>`
  };
}

/** Reads one pick from the body. */
const pick = (key: string): string => (typeof document !== 'undefined' && document.body?.dataset[key]) || 'auto';

/**
 * Gives the needle of a meter: `own` (the movement's) unless a TYPE is picked, tinted when a COLOUR is picked.
 * (px, py) is the pivot, R the scale radius of the face. Why: the one rule for both shells.
 */
export function pickNeedle(isPpm: boolean, px: number, py: number, R: number, own: NeedleParts): NeedleParts {
  const k = isPpm ? 'ppm' : 'vu';
  const type = pick(`${k}NeedleType`);
  const color = NEEDLE_COLORS[pick(`${k}NeedleColor`)];
  const n = type === 'lance' ? PIMSON_STYLE.vuNeedle(px, py, R)
    : type === 'knife' ? FISAM_STYLE.vuNeedle(px, py, R)
    : type === 'blade' ? squareNeedle(px, py, R + 22, isPpm ? '#ffd600' : '#f4f7ff', isPpm ? '#fffbe6' : '#9fb6e6')
    : own;
  return color ? { shadow: n.shadow, body: `<g class="xt-needle-tint" style="--needle: ${color}">${n.body}</g>` } : n;
}
