/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The needle settings of the VU (Volume Unit) and the PPM (Peak Programme Meter): its TYPE (the movement's own, LANCE, KNIFE, BLADE) and its COLOUR (the
 * movement's own, BLACK, WHITE, ORANGE, RED), on every movement (user, 2026-12-13: "needle type and colour is missing
 * here.... there should be black white orange and red"). The picks live on body data-vu-needle-type/-color and
 * data-ppm-needle-type/-color (app/needle-options.ts); a colour tints the body through css/components/meter-stack.css
 * (.xt-needle-tint, --needle).
 *
 * Why a separate file: the round shell (meter-shell.ts) and the MXL (Media eXchange Layer) square (mxl-square.ts) pick from one place.
 */
import type { NeedleParts } from '../lib/needle';
import { PIMSON_STYLE, FISAM_STYLE } from '../../../../SUB MODULE - VU.WBSps.ca/web/faces/index';

/** The needle colours. */
export const NEEDLE_COLORS: Record<string, string> = { black: '#141414', white: '#f4f4ef', orange: '#f97316', red: '#dc2626' };

/** Gives a flat pointer up from (`pivotLeft`, `pivotTop`): a broad body, a short step, a fine tip on the tick ends (the MXL blade). */
export function squareNeedle(pivotLeft: number, pivotTop: number, length: number, fill: string, line: string): NeedleParts {
  const tip = length * 0.13, step = length * 0.03;
  const stepTop = pivotTop - (length - tip - step), shoulderTop = pivotTop - (length - tip), tipTop = pivotTop - length;
  const points = (halfWidth: number) =>
    `${pivotLeft - 4.6 + halfWidth},${pivotTop} ${pivotLeft + 4.6 + halfWidth},${pivotTop} ${pivotLeft + 3.8 + halfWidth},${stepTop} ${pivotLeft + 1.5 + halfWidth},${shoulderTop} ${pivotLeft + 1.1 + halfWidth},${tipTop} ${pivotLeft - 1.1 + halfWidth},${tipTop} ${pivotLeft - 1.5 + halfWidth},${shoulderTop} ${pivotLeft - 3.8 + halfWidth},${stepTop}`;
  return {
    shadow: `<polygon points="${points(3)}" transform="translate(0 4)" fill="rgba(0,0,0,0.38)"/>`,
    body: `<polygon points="${points(0)}" fill="${fill}"/>
          <line x1="${pivotLeft}" y1="${pivotTop}" x2="${pivotLeft}" y2="${shoulderTop}" stroke="${line}" stroke-width="1.2"/>`
  };
}

/** Reads one pick from the body. */
const pick = (key: string): string => (typeof document !== 'undefined' && document.body?.dataset[key]) || 'auto';

/**
 * Gives the needle of a meter: `own` (the movement's) unless a TYPE is picked, tinted when a COLOUR is picked.
 * (`pivotLeft`, `pivotTop`) is the pivot, `radius` the scale radius of the face. Why: the one rule for both shells.
 */
export function pickNeedle(isPpm: boolean, pivotLeft: number, pivotTop: number, radius: number, own: NeedleParts): NeedleParts {
  const meterKind = isPpm ? 'ppm' : 'vu';
  const type = pick(`${meterKind}NeedleType`);
  const color = NEEDLE_COLORS[pick(`${meterKind}NeedleColor`)];
  const needle = type === 'lance' ? PIMSON_STYLE.vuNeedle(pivotLeft, pivotTop, radius)
    : type === 'knife' ? FISAM_STYLE.vuNeedle(pivotLeft, pivotTop, radius)
    : type === 'blade' ? squareNeedle(pivotLeft, pivotTop, radius + 22, isPpm ? '#ffd600' : '#f4f7ff', isPpm ? '#fffbe6' : '#9fb6e6')
    : own;
  return color ? { shadow: needle.shadow, body: `<g class="xt-needle-tint" style="--needle: ${color}">${needle.body}</g>` } : needle;
}
