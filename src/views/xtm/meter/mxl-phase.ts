/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * The MXL centre unit's phase meter: a COS φ panel meter (user, 2026-12-04: "the phase meter in the middle …
 * centred", from a contact sheet of power-factor meters). A stereo correlation is cos φ, so the dial reads it
 * straight: 1 (in phase) at the middle of the sweep, LEAD to the left, LAG to the right, out to -1 at both ends
 * (the red, out of phase). The side comes from phaseSide (audio/engine/phase-correlation.ts phaseSideBlock).
 *
 * It wears the same housing as the MXL VU / PPM meters (mxl-variants.ts) and steps with them on a logo click, but
 * always centred (user, 2026-12-04: "phase should be centered"): where they wear a quadrant (the pivot in a corner),
 * it wears the DIN square of the same size, its pivot in the middle and 1 at the top.
 * Captioned PHASE (user, 2026-12-05). The VU / PPM meters' size, at the centre unit's left beside the Lissajous
 * meter (mxl-lissajous.ts); the VFD, knobs and keys right of them (shell/center-console.ts).
 */
import { R } from '../layout/wbs-layout';
import { tickLine } from '../lib/svg';
import { VU_RED } from '../faces/vu/vu-scale';
import { mxlSquareGeom, MXL_FULL, widePolar, centreHousingBack, centreHousingFront, faceCentre } from './mxl-square';
import { mxlVariant, MXL_VARIANTS, mxlCosScale, type MxlVariant, type MxlCosScale } from './mxl-variants';

/** Where it sits: the centre unit's left, beside the Lissajous meter, as big as the VU / PPM meters (user,
 *  2026-12-05: "phase the same height and width as the others") */
export const MXL_PHASE = { cx: 1192, cy: 210, side: MXL_FULL } as const;
const ID = 9;
const WHITE = '#ffffff';
/** The widest φ each range shows (a click on the caption steps it): full ±180 deg (cos −1), the contact sheet's
 *  power factor ±60 deg (cos .5, user 2026-12-04: "some scale options") */
const SPAN: Record<MxlCosScale, number> = { full: 180, pf: 60 };
/** φ (deg, LEAD − … + LAG) onto the ±45 deg law the housing widens, pinned at the range's ends */
const lawOf = (sc: MxlCosScale) => (phi: number) => (Math.max(-SPAN[sc], Math.min(SPAN[sc], phi)) * 45) / SPAN[sc];

/** The cos φ marks of each range: labelled, and the minor ones between */
const MARKS: Record<MxlCosScale, { major: number[]; minor: number[] }> = {
  full: { major: [1, 0.9, 0.7, 0.5, 0, -0.5, -1], minor: [0.95, 0.8, 0.6, 0.4, 0.3, 0.2, 0.1, -0.1, -0.2, -0.3, -0.4, -0.6, -0.7, -0.8, -0.9] },
  pf: { major: [1, 0.9, 0.8, 0.7, 0.6, 0.5], minor: [0.98, 0.95, 0.85, 0.75, 0.65, 0.55] },
};
const deg = (c: number) => (Math.acos(c) * 180) / Math.PI;
const label = (c: number) => (c === 1 ? '1' : c === 0 ? '0' : c === -1 ? '−1' : `${c < 0 ? '−' : ''}.${Math.round(Math.abs(c) * 10)}`);

/** The phase meter's housing: the selected one, a quadrant swapped for the centred DIN square */
export function centred(v: MxlVariant): MxlVariant {
  // a quadrant: the DIN square; a bend (round, corner pivot): the round dial of its size
  if (v.housing === 'quad') return MXL_VARIANTS.find((d) => d.housing === 'din')!;
  if (v.housing === 'bend') return MXL_VARIANTS.find((d) => d.housing === 'round' && d.size <= v.size) ?? MXL_VARIANTS[0]!;
  return v;
}

export function renderMxlPhaseMeter(isPowered: boolean): string {
  const v = centred(mxlVariant());
  const sc = mxlCosScale();
  const law = lawOf(sc);
  const S = SPAN[sc];
  const { major, minor } = MARKS[sc];
  const g = mxlSquareGeom(MXL_PHASE.cx, MXL_PHASE.cy, v, MXL_PHASE.side);
  const [qx, qy] = g.pivot;
  const [fx, fy, fw, fh, fr] = g.face;
  const { P, arc } = widePolar(qx, qy, g.turn, g.gain);
  const col = (c: number) => (c < 0 ? VU_RED : WHITE);

  // the engraving about the pivot, radius R, then scaled by k like the VU / PPM meters
  let e = arc(law(-S), law(S), R, 3.8, WHITE);
  if (sc === 'full') e += arc(law(-180), law(-90), R + 4, 10, VU_RED) + arc(law(90), law(180), R + 4, 10, VU_RED);
  for (const side of [-1, 1]) {
    for (const c of major) {
      if (c === 1 && side > 0) continue;
      const a = law(side * deg(c));
      const [tx, ty] = P(a, R + 50);
      e += tickLine(P, a, R, R + 26, col(c), '4.4')
        + `<text x="${tx.toFixed(1)}" y="${(ty + 10).toFixed(1)}" font-size="34" font-weight="700" text-anchor="middle" fill="${col(c)}">${label(c)}</text>`;
    }
    for (const c of minor) e += tickLine(P, law(side * deg(c)), R, R + 14, col(c), '2.4');
  }
  const [lx, ly] = P(law(-S * 0.27), R - 50), [gx, gy] = P(law(S * 0.27), R - 50);
  e += `<text x="${lx.toFixed(1)}" y="${(ly + 8).toFixed(1)}" font-size="24" font-weight="800" letter-spacing="2" text-anchor="middle" fill="${WHITE}">LEAD</text>
    <text x="${gx.toFixed(1)}" y="${(gy + 8).toFixed(1)}" font-size="24" font-weight="800" letter-spacing="2" text-anchor="middle" fill="${WHITE}">LAG</text>`;

  const [mx, my] = faceCentre(g);
  const clip = v.housing === 'round' ? `<circle cx="${mx}" cy="${my}" r="${(fw / 2).toFixed(1)}"/>`
    : `<rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" rx="${fr}"/>`;
  const len = R + 22, tip = len * 0.13;
  const needle = `<polygon points="-4.6,0 4.6,0 1.2,${-(len - tip)} 0.8,${-len} -0.8,${-len} -1.2,${-(len - tip)}" fill="#f4f7ff"/>
      <line x1="0" y1="0" x2="0" y2="${-(len - tip)}" stroke="#9fb6e6" stroke-width="1.2"/>`;
  const rest = law(-S) * g.gain;

  return `<g id="xtm_cosphi" class="mxl-cosphi mxl-${v.name}" data-turn="${g.turn}" data-gain="${g.gain}" data-scale="${sc}">
    <title>PHASE: COS φ, the stereo correlation. 1 in phase at the middle; LEAD left, LAG right; -1 out of phase at the ends</title>
    <clipPath id="xmc${ID}">${clip}</clipPath>
    ${centreHousingBack(ID, g, isPowered, 'PHASE', true)}
    <g class="xt-scale" transform="translate(${qx.toFixed(1)} ${qy.toFixed(1)}) scale(${g.k.toFixed(4)}) translate(${(-qx).toFixed(1)} ${(-qy).toFixed(1)})">${e}</g>
    <g clip-path="url(#xmc${ID})" pointer-events="none"><g transform="translate(${qx.toFixed(1)} ${qy.toFixed(1)}) scale(${g.k.toFixed(4)}) rotate(${g.turn})">
      <g id="xtm_cosphi_needle" transform="rotate(${rest.toFixed(2)})">${needle}</g>
    </g></g>
    <g pointer-events="none">${centreHousingFront(ID, g)}</g>
  </g>`;
}

/**
 * The needle's angle for a correlation and a side: φ = side · acos(corr), with a movement's damping; at rest
 * (the LEAD end) with the power off or nothing playing. Written only when it moved.
 */
export class MxlPhaseNeedle {
  private val = -180;
  private last = 999;
  private el: SVGElement | null = null;
  private gain = 1;
  private law = lawOf('full');

  update(root: ParentNode, corr: number, side: number, on: boolean): void {
    if (!this.el?.isConnected) {
      this.el = root.querySelector<SVGElement>('#xtm_cosphi_needle');
      const grp = root.querySelector('#xtm_cosphi');
      this.gain = Number(grp?.getAttribute('data-gain')) || 1;
      this.law = lawOf(grp?.getAttribute('data-scale') === 'pf' ? 'pf' : 'full');
      this.last = 999;
      if (!this.el) return;
    }
    const target = on && Number.isFinite(corr) ? (side < 0 ? -1 : 1) * deg(Math.max(-1, Math.min(1, corr))) : -180;
    this.val += (target - this.val) * 0.2;
    const ang = this.law(this.val) * this.gain;
    if (Math.abs(ang - this.last) < 0.05) return;
    this.last = ang;
    this.el.setAttribute('transform', `rotate(${ang.toFixed(2)})`);
  }
}
