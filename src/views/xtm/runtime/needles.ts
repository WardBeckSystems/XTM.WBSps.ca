/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Turns the needles at each frame. It writes the transform directly and skips a needle when its angle did not move.
 *
 * Why: the view runs at the frame rate. A write only on a change keeps the cost low. The PHASE needles of the VU
 * meters are also here, because they are needles of the same meters.
 * Used by: views/xtm-view.ts.
 */
import type { MeterFrameTelemetry } from '../../../types/telemetry';
import { MX, PY } from '../layout/wbs-layout';
import { vuAngle, ppmAngle, restAngle, vuFrac } from '../lib/scale-math';
import { isLayerNeedle, turnLayer } from './needle-layer';
import { zeroOffset } from '../meter/zero-adjust';

/**
 * Turns one needle: a needle layer by CSS rotate (the compositor turns it, needle-layer.ts), an SVG needle group by
 * its transform attribute about the pivot (mx, PY). Why: the themes not yet on layers keep the SVG needles.
 */
function turn(el: SVGElement | HTMLElement, ang: number, mx: number): void {
  if (isLayerNeedle(el)) turnLayer(el, ang, PY);
  else el.setAttribute('transform', `rotate(${ang.toFixed(2)} ${mx} ${PY})`);
}

/** Gives the target angles of meters 0..3 (VU A, PPM A, VU B, PPM B); the rest angle when off. Why: the view calls it at each frame. */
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
export function phasePosition(corr: number, hasAudio: boolean): number {
  if (!hasAudio || !isFinite(corr)) return 0;
  return Math.max(0, Math.min(1, 0.75 + 0.25 * corr));
}

/**
 * Gives the positions of the green needles on the two VU meters (meter 0 = A, meter 2 = B): each channel as a
 * percentage of the stronger channel. The stronger channel always shows 100 %, the other its part (half the level =
 * 50 %). Equal channels both show 100 %. With no audio, both are at rest.
 * Why: the green needles compare the two channels.
 */
export function relativePositions(vuA: number, vuB: number, hasAudio: boolean): [number, number] {
  const a = Math.max(0, vuA || 0), b = Math.max(0, vuB || 0), top = Math.max(a, b);
  if (!hasAudio || top < 1e-3) return [0, 0];
  return [a / top, b / top];
}

/** Turns the two green needles (meters 0 and 2) when their angle changes. Why: the view calls it at each frame. */
export function applyPhaseNeedles(levels: MeterFrameTelemetry, on: boolean, fisam: boolean, els: (SVGElement | HTMLElement | null)[], last: number[], gains: readonly number[] = []): void {
  const rel = on ? relativePositions(levels?.vu?.[0] ?? 0, levels?.vu?.[1] ?? 0, !!levels?.hasAudio) : [0, 0];
  [0, 2].forEach((id, k) => {
    const p = rel[k]!;
    // On the percentage scale of the face: 100 % = 0 VU, p % = 20·log10(p) VU.
    // The meter's zero-adjust screw moves its whole movement, the green needle too (meter/zero-adjust.ts).
    const ang = ((p > 0.01 ? vuAngle(vuFrac(20 * Math.log10(p)), fisam) : restAngle(fisam)) + zeroOffset(id)) * (gains[id] ?? 1);
    if (Math.abs(ang - (last[k] ?? 999)) < 0.01) return;
    last[k] = ang;
    const el = els[k];
    if (el) turn(el, ang, MX[id] ?? 0);
  });
}

/**
 * Writes the changed angles to the needle groups and updates lastAngles. The zero offset of a meter (its zero-adjust
 * screw) is added to its angle, then the gain of the meter (data-gain of its group) multiplies it.
 * Why: the MXL round and DIN housings move wider than the ±45° law.
 */
export function applyNeedleAngles(angles: readonly number[], lastAngles: number[], needleEls: (SVGElement | HTMLElement | null)[], gains: readonly number[] = []): void {
  for (let i = 0; i < 4; i++) {
    // The zero-adjust screw of the meter moves its resting point and every reading with it (meter/zero-adjust.ts).
    const ang = (angles[i]! + zeroOffset(i)) * (gains[i] ?? 1);
    const lastAng = lastAngles[i]!;
    if (Math.abs(ang - lastAng) > 0.005) {
      lastAngles[i] = ang;
      const el = needleEls[i];
      const mx = MX[i] ?? 0;
      if (el) turn(el, ang, mx);
    }
  }
}
