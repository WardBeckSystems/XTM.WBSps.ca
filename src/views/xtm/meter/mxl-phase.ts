/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The MXL centre unit's phase meter: a COS φ panel meter (user, 2026-12-04: "the phase meter in the middle …
 * centred", from a contact sheet of power-factor meters). A stereo correlation is cos φ, so the dial reads it
 * straight: 1 (in phase) at the middle of the sweep, LEAD to the left, LAG to the right, out to -1 at both ends
 * (the red, out of phase). The side comes from phaseSide (audio/engine/phase-correlation.ts phaseSideBlock).
 *
 * It wears the same housing as the MXL VU / PPM meters (mxl-variants.ts) and steps with them on a logo click.
 * In the top half of the centre unit; the VFD and the keys sit smaller below it (shell/center-console.ts).
 */
import { R } from '../layout/wbs-layout';
import { tickLine } from '../lib/svg';
import { VU_RED } from '../faces/vu/vu-scale';
import { mxlSquareGeom, widePolar, centreHousingBack, centreHousingFront, housingBack, housingFront, mxlHousingTransform } from './mxl-square';
import { mxlVariant } from './mxl-variants';

/** Where it sits: the centre unit's middle, the top half */
export const MXL_PHASE = { cx: 1600, cy: 108, side: 204 } as const;
const ID = 9;
const WHITE = '#ffffff';
/** φ (deg, -180 LEAD … +180 LAG) onto the ±45 deg law the housing widens */
const law = (phi: number) => phi / 4;

/** The cos φ marks: labelled, and the minor ones between */
const MAJOR = [1, 0.9, 0.7, 0.5, 0, -0.5, -1];
const MINOR = [0.95, 0.8, 0.6, 0.4, 0.3, 0.2, 0.1, -0.1, -0.2, -0.3, -0.4, -0.6, -0.7, -0.8, -0.9];
const deg = (c: number) => (Math.acos(c) * 180) / Math.PI;
const label = (c: number) => (c === 1 ? '1' : c === 0 ? '0' : c === -1 ? '−1' : `${c < 0 ? '−' : ''}.${Math.round(Math.abs(c) * 10)}`);

export function renderMxlPhaseMeter(isPowered: boolean): string {
  const v = mxlVariant();
  const g = mxlSquareGeom(MXL_PHASE.cx, MXL_PHASE.cy, v, MXL_PHASE.side);
  const [qx, qy] = g.pivot;
  const [fx, fy, fw, fh, fr] = g.face;
  const quad = v.housing === 'quad';
  const { P, arc } = widePolar(qx, qy, g.turn, g.gain);
  const tight = quad; // a 90 deg sweep: fewer labels
  const col = (c: number) => (c < 0 ? VU_RED : WHITE);

  // the engraving about the pivot, radius R, then scaled by k like the VU / PPM meters
  let e = arc(law(-180), law(180), R, 3.8, WHITE);
  e += arc(law(-180), law(-90), R + 4, 10, VU_RED) + arc(law(90), law(180), R + 4, 10, VU_RED);
  for (const side of [-1, 1]) {
    for (const c of MAJOR) {
      if (c === 1 && side > 0) continue;
      if (tight && (c === -0.5 || c === 0.9 || c === 0.7 || c === 0.5)) { e += tickLine(P, law(side * deg(c)), R, R + 16, col(c), '2.6'); continue; }
      const a = law(side * deg(c));
      // a quadrant prints inside its arc (its caption has the corner outside it)
      const [tx, ty] = P(a, tight ? R - 40 : R + 50);
      e += tickLine(P, a, R, R + 26, col(c), '4.4')
        + `<text x="${tx.toFixed(1)}" y="${(ty + 10).toFixed(1)}" font-size="34" font-weight="700" text-anchor="middle" fill="${col(c)}">${label(c)}</text>`;
    }
    for (const c of MINOR) e += tickLine(P, law(side * deg(c)), R, R + 14, col(c), '2.4');
  }
  const [lx, ly] = P(law(-48), tight ? R - 110 : R - 50), [gx, gy] = P(law(48), tight ? R - 110 : R - 50);
  e += `<text x="${lx.toFixed(1)}" y="${(ly + 8).toFixed(1)}" font-size="24" font-weight="800" letter-spacing="2" text-anchor="middle" fill="${WHITE}">LEAD</text>
    <text x="${gx.toFixed(1)}" y="${(gy + 8).toFixed(1)}" font-size="24" font-weight="800" letter-spacing="2" text-anchor="middle" fill="${WHITE}">LAG</text>`;

  const clip = v.housing === 'round' ? `<circle cx="${qx}" cy="${qy}" r="${(fw / 2).toFixed(1)}"/>`
    : `<rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" rx="${fr}"/>`;
  const housing = mxlHousingTransform(g);
  const len = R + 22, tip = len * 0.13;
  const needle = `<polygon points="-4.6,0 4.6,0 1.2,${-(len - tip)} 0.8,${-len} -0.8,${-len} -1.2,${-(len - tip)}" fill="#f4f7ff"/>
      <line x1="0" y1="0" x2="0" y2="${-(len - tip)}" stroke="#9fb6e6" stroke-width="1.2"/>`;
  const rest = law(-180) * g.gain;

  return `<g id="xtm_cosphi" class="mxl-cosphi mxl-${v.name}" data-turn="${g.turn}" data-gain="${g.gain}">
    <title>Phase: COS φ (the stereo correlation). 1 in phase at the middle; LEAD left, LAG right; -1 out of phase at the ends</title>
    <clipPath id="xmc${ID}">${clip}</clipPath>
    ${quad ? `<g transform="${housing}">${housingBack(ID, isPowered, 'COS φ')}</g>` : centreHousingBack(ID, g, isPowered, 'COS φ', true)}
    <g class="xt-scale" transform="translate(${qx.toFixed(1)} ${qy.toFixed(1)}) scale(${g.k.toFixed(4)}) translate(${(-qx).toFixed(1)} ${(-qy).toFixed(1)})">${e}</g>
    <g clip-path="url(#xmc${ID})" pointer-events="none"><g transform="translate(${qx.toFixed(1)} ${qy.toFixed(1)}) scale(${g.k.toFixed(4)}) rotate(${g.turn})">
      <g id="xtm_cosphi_needle" transform="rotate(${rest.toFixed(2)})">${needle}</g>
    </g></g>
    ${quad ? `<g transform="${housing}" pointer-events="none">${housingFront(ID, !!v.cover)}</g>` : `<g pointer-events="none">${centreHousingFront(ID, g)}</g>`}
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

  update(root: ParentNode, corr: number, side: number, on: boolean): void {
    if (!this.el?.isConnected) {
      this.el = root.querySelector<SVGElement>('#xtm_cosphi_needle');
      this.gain = Number(root.querySelector('#xtm_cosphi')?.getAttribute('data-gain')) || 1;
      this.last = 999;
      if (!this.el) return;
    }
    const target = on && Number.isFinite(corr) ? (side < 0 ? -1 : 1) * deg(Math.max(-1, Math.min(1, corr))) : -180;
    this.val += (target - this.val) * 0.2;
    const ang = law(this.val) * this.gain;
    if (Math.abs(ang - this.last) < 0.05) return;
    this.last = ang;
    this.el.setAttribute('transform', `rotate(${ang.toFixed(2)})`);
  }
}
