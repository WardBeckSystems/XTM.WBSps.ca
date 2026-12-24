/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The types that the dial face renderers share: the context of a face and the VU (Volume Unit) movement style.
 *
 * Why: the meter shell calls the faces in the VU and PPM (Peak Programme Meter) repositories through these types. The types are in the
 * shell, so that a face does not import another module.
 * Used by: views/xtm/meter/meter-shell.ts, mxl-square.ts, and the faces of VU and PPM.
 */
import type { PolarFunction, ArcFunction } from '../lib/svg';
import type { NeedleParts } from '../lib/needle';

/** All that the engraving of a face needs about one meter window. Why: the shell gives it to each face. */
export interface FaceContext {
  /** The polar point around the needle pivot. */
  polar: PolarFunction;
  /** The arc band helper. */
  arc: ArcFunction;
  /** The ink colour of the engraving. */
  ink: string;
  /** True = the Fisam angle span (±50°) in place of ±45°. */
  isFisam: boolean;
  isSifam?: boolean;
  /** The top-left corner of the window. */
  left: number;
  top: number;
}

/** A VU movement style (meterStyle): legends and needle shapes. Why: each style in the VU repository gives one. */
export interface VuFaceStyle {
  readonly isFisam: boolean;
  readonly isSifam?: boolean;
  /** Gives the VU legends on the VU face. */
  legend(context: FaceContext): string;
  /** Gives the VU pointer (`pivotLeft`, `pivotTop` = pivot, `radius` = scale radius). */
  vuNeedle(pivotLeft: number, pivotTop: number, radius: number): NeedleParts;
  /** Gives the PPM pointer of the same movement style. */
  ppmNeedle(pivotLeft: number, pivotTop: number, radius: number): NeedleParts;
  /** Optional: gives a scale of this face variant. */
  renderScale?(context: FaceContext): string;
  /** Optional: gives a face logo of this face variant. */
  faceLogo?(centreLeft: number, centreTop: number, ink: string): string;
}
