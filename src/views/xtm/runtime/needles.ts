/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Turns the needles at each frame. It writes the transform directly and skips a needle when its angle did not move.
 *
 * Why: the view runs at the frame rate. A write only on a change keeps the cost low. The PHASE needles of the VU (Volume Unit)
 * meters are also here, because they are needles of the same meters.
 * Used by: views/xtm-view.ts.
 */
import type { MeterFrameTelemetry } from '../../../types/telemetry';
import { METER_CENTRES_LEFT, PIVOT_TOP } from '../layout/wbs-layout';
import { vuAngle, ppmAngle, restAngle, vuFraction } from '../lib/scale-math';
import { isLayerNeedle, turnLayer } from './needle-layer';
import { zeroOffset } from '../meter/zero-adjust';

/**
 * Turns one needle: a needle layer by CSS (Cascading Style Sheets) rotate (the compositor turns it, needle-layer.ts), an SVG (Scalable Vector Graphics) needle group by
 * its transform attribute about the pivot (`pivotLeft`, `PIVOT_TOP`). Why: the themes not yet on layers keep the SVG needles.
 */
function turn(element: SVGElement | HTMLElement, angle: number, pivotLeft: number): void {
  if (isLayerNeedle(element)) turnLayer(element, angle, PIVOT_TOP);
  else element.setAttribute('transform', `rotate(${angle.toFixed(2)} ${pivotLeft} ${PIVOT_TOP})`);
}

/** Gives the target angles of meters 0..3 (VU A, PPM (Peak Programme Meter) A, VU B, PPM B); the rest angle when off. Why: the view calls it at each frame. */
export function needleAngles(levels: MeterFrameTelemetry, on: boolean, fisam: boolean): [number, number, number, number] {
  const vu = levels?.vu ?? [0, 0];
  const ppm = levels?.ppm ?? [-0.12, -0.12];
  const restVu = restAngle(fisam);
  const restPpm = restAngle(fisam);
  return [
    on ? vuAngle(vu[0] ?? 0, fisam) : restVu,
    on ? ppmAngle(ppm[0] ?? -0.12, fisam) : restPpm,
    on ? vuAngle(vu[1] ?? 0, fisam) : restVu,
    on ? ppmAngle(ppm[1] ?? -0.12, fisam) : restPpm
  ];
}

/**
 * Gives the position of the PHASE needle, 0..1 of the VU scale: 1 = in phase (correlation +1), 0.5 = out of phase
 * (-1), between them by the correlation (0.75 = no correlation), 0 = no audio.
 * Why: the VU meter shows the phase on its own scale.
 */
export function phasePosition(correlation: number, hasAudio: boolean): number {
  if (!hasAudio || !isFinite(correlation)) return 0;
  return Math.max(0, Math.min(1, 0.75 + 0.25 * correlation));
}

/**
 * Gives the positions of the green needles on the two VU meters (meter 0 = A, meter 2 = B): each channel as a
 * percentage of the stronger channel. The stronger channel always shows 100 %, the other its part (half the level =
 * 50 %). Equal channels both show 100 %. With no audio, both are at rest.
 * Why: the green needles compare the two channels.
 */
export function relativePositions(firstVu: number, secondVu: number, hasAudio: boolean): [number, number] {
  const first = Math.max(0, firstVu || 0), second = Math.max(0, secondVu || 0), top = Math.max(first, second);
  if (!hasAudio || top < 1e-3) return [0, 0];
  return [first / top, second / top];
}

/** Turns the two green needles (meters 0 and 2) when their angle changes. Why: the view calls it at each frame. */
export function applyPhaseNeedles(levels: MeterFrameTelemetry, on: boolean, fisam: boolean, elements: (SVGElement | HTMLElement | null)[], last: number[], gains: readonly number[] = []): void {
  const relative = on ? relativePositions(levels?.vu?.[0] ?? 0, levels?.vu?.[1] ?? 0, !!levels?.hasAudio) : [0, 0];
  [0, 2].forEach((id, index) => {
    const position = relative[index]!;
    // On the percentage scale of the face: 100 % = 0 VU, p % = 20·log10(p) VU.
    // The meter's zero-adjust screw moves its whole movement, the green needle too (meter/zero-adjust.ts).
    const angle = ((position > 0.01 ? vuAngle(vuFraction(20 * Math.log10(position)), fisam) : restAngle(fisam)) + zeroOffset(id)) * (gains[id] ?? 1);
    if (Math.abs(angle - (last[index] ?? 999)) < 0.01) return;
    last[index] = angle;
    const element = elements[index];
    if (element) turn(element, angle, METER_CENTRES_LEFT[id] ?? 0);
  });
}

/**
 * Writes the changed angles to the needle groups and updates lastAngles. The zero offset of a meter (its zero-adjust
 * screw) is added to its angle, then the gain of the meter (data-gain of its group) multiplies it.
 * Why: the MXL (Media eXchange Layer) round and DIN housings move wider than the ±45° law.
 */
export function applyNeedleAngles(angles: readonly number[], lastAngles: number[], needleElements: (SVGElement | HTMLElement | null)[], gains: readonly number[] = []): void {
  for (let needleIndex = 0; needleIndex < 4; needleIndex++) {
    // The zero-adjust screw of the meter moves its resting point and every reading with it (meter/zero-adjust.ts).
    const angle = (angles[needleIndex]! + zeroOffset(needleIndex)) * (gains[needleIndex] ?? 1);
    const lastAngle = lastAngles[needleIndex]!;
    if (Math.abs(angle - lastAngle) > 0.005) {
      lastAngles[needleIndex] = angle;
      const element = needleElements[needleIndex];
      const pivotLeft = METER_CENTRES_LEFT[needleIndex] ?? 0;
      if (element) turn(element, angle, pivotLeft);
    }
  }
}
