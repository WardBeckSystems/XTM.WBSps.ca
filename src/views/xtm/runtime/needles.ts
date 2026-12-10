/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** Per-frame needle rotation: direct transform writes, skipped when the angle has not moved. */
import type { MeterFrameTelemetry } from '../../../types/telemetry';
import { MX, PY } from '../layout/wbs-layout';
import { vuAngle, ppmAngle, restAngle, vuFrac } from '../lib/scale-math';

/** Target angles for meters 0..3 (VU A, PPM A, VU B, PPM B) */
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
 * PHASE needle position, 0..1 of the VU scale: 1 in phase (correlation +1), 0.5 out of phase (-1),
 * in between by the correlation (uncorrelated 0.75), 0 with nothing.
 */
export function phasePosition(corr: number, hasAudio: boolean): number {
  if (!hasAudio || !isFinite(corr)) return 0;
  return Math.max(0, Math.min(1, 0.75 + 0.25 * corr));
}

/**
 * The green needles on the two VU meters (meters 0 = A, 2 = B): each channel as a percentage of the
 * stronger one. The stronger always reads 100%, the other its share (half the level = 50%); equal
 * channels both read 100; nothing, both rest.
 */
export function relativePositions(vuA: number, vuB: number, hasAudio: boolean): [number, number] {
  const a = Math.max(0, vuA || 0), b = Math.max(0, vuB || 0), top = Math.max(a, b);
  if (!hasAudio || top < 1e-3) return [0, 0];
  return [a / top, b / top];
}

export function applyPhaseNeedles(levels: MeterFrameTelemetry, on: boolean, fisam: boolean, els: (SVGElement | null)[], last: number[], gains: readonly number[] = []): void {
  const rel = on ? relativePositions(levels?.vu?.[0] ?? 0, levels?.vu?.[1] ?? 0, !!levels?.hasAudio) : [0, 0];
  [0, 2].forEach((id, k) => {
    const p = rel[k]!;
    // on the face's percentage scale: 100% = 0 VU, p% = 20·log10(p) VU
    const ang = (p > 0.01 ? vuAngle(vuFrac(20 * Math.log10(p)), fisam) : restAngle(fisam)) * (gains[id] ?? 1);
    if (Math.abs(ang - (last[k] ?? 999)) < 0.01) return;
    last[k] = ang;
    els[k]?.setAttribute('transform', `rotate(${ang.toFixed(2)} ${MX[id] ?? 0} ${PY})`);
  });
}

/**
 * Write changed angles to the needle groups; updates lastAngles in place. A meter's gain (its group's data-gain:
 * the MXL round and DIN housings sweep wider than the +-45 deg law) multiplies its angle.
 */
export function applyNeedleAngles(angles: readonly number[], lastAngles: number[], needleEls: (SVGElement | null)[], gains: readonly number[] = []): void {
  for (let i = 0; i < 4; i++) {
    const ang = angles[i]! * (gains[i] ?? 1);
    const lastAng = lastAngles[i]!;
    if (Math.abs(ang - lastAng) > 0.005) {
      lastAngles[i] = ang;
      const el = needleEls[i];
      const mx = MX[i] ?? 0;
      if (el) {
        el.setAttribute('transform', `rotate(${ang.toFixed(2)} ${mx} ${PY})`);
      }
    }
  }
}
