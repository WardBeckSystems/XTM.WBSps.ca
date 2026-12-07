/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * The MXL centre unit's second square meter: a Lissajous phase meter (user, 2026-12-05: "add a lissajous phase
 * meter", after LikeDotAudio/APK.softapp.TEST.AUDIO.Goniometer's drawGonio). The X-Y trace of L against R turned
 * 45 deg: mono stands up the M axis, L alone leans to the L diagonal (top left), R alone to the R one, wide
 * stereo fills the circle and out of phase lies along the S axis.
 *
 * It wears the PHASE meter's housing (mxl-phase.ts centred: DIN square, or the round dial of its size), the full
 * height of the unit in its middle; PHASE left of it, the VFD, knobs and keys right (shell/center-console.ts).
 * The trace is the engine's lissajousBlock points (audio/engine/phase-correlation.ts), held at a steady size by a slow gain (the loudest point at 0.8 of the circle, never more than +40 dB), and its
 * last frames stay on the glass, dimmer each frame, as a scope's phosphor does.
 */
import { mxlSquareGeom, MXL_FULL, centreHousingBack, centreHousingFront, faceCentre } from './mxl-square';
import { mxlVariant } from './mxl-variants';
import { centred } from './mxl-phase';

/** Where it sits: the middle of the centre unit, a square the unit's full height (user, 2026-12-05: "lisajouse goes
 *  center square 2RU tall") */
export const MXL_XY = { cx: 1600, cy: 210, side: MXL_FULL } as const;
const ID = 10;
const WHITE = '#ffffff';
/** The phosphor's frames, newest first, and each one's opacity */
const FADE = [0.95, 0.5, 0.26, 0.12];
/** The circle's radius and its centre above the face's middle, as a share of the housing side */
const RING = 0.39; // 1.5 × 0.26, out under the bezel (user, 2026-12-05: "1.5 the graph … it can go under the bezel too")
const LIFT = 0.05;
/** L M R S out by the circle's edge, on their axes, as ghosts (user, 2026-12-05: "closer to edge of circle and ghosts") */
const E = 0.86;

export function renderMxlLissajous(isPowered: boolean): string {
  const v = centred(mxlVariant());
  const g = mxlSquareGeom(MXL_XY.cx, MXL_XY.cy, v, MXL_XY.side);
  const [mx, my] = faceCentre(g);
  const [fx, fy, fw, fh, fr] = g.face;
  const r = RING * g.side, cx = mx, cy = my - LIFT * g.side;
  const d = r * Math.SQRT1_2, fs = (r * 0.2).toFixed(1);
  const t = (x: number, y: number, s: string) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${fs}" font-weight="800" text-anchor="middle" dominant-baseline="central" fill="${WHITE}" opacity="0.3">${s}</text>`;
  const clip = v.housing === 'round' ? `<circle cx="${mx}" cy="${my}" r="${(fw / 2).toFixed(1)}"/>`
    : `<rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" rx="${fr}"/>`;
  const grat = `<g fill="none" stroke="${WHITE}" stroke-width="0.8" opacity="0.45">
      <circle cx="${cx}" cy="${cy}" r="${r}"/>
      <line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}"/><line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}"/>
      <line x1="${cx - d}" y1="${cy - d}" x2="${cx + d}" y2="${cy + d}" stroke-dasharray="2 2"/><line x1="${cx + d}" y1="${cy - d}" x2="${cx - d}" y2="${cy + d}" stroke-dasharray="2 2"/>
    </g>
    ${t(cx, Math.max(cy - r * E, fy + +fs * 0.75), 'M')}${t(cx - d * E, cy - d * E, 'L')}${t(cx + d * E, cy - d * E, 'R')}${t(cx + r * E, cy, 'S')}`;
  const traces = FADE.map((o) => `<path d="" fill="none" stroke="${WHITE}" stroke-width="1.7" stroke-linecap="round" opacity="${o}"/>`).join('');

  return `<g id="xtm_lissajous" class="mxl-lissajous mxl-${v.name}" data-cx="${cx.toFixed(2)}" data-cy="${cy.toFixed(2)}" data-r="${r.toFixed(2)}">
    <title>Lissajous phase: L against R, turned 45 deg. Mono stands up M, L or R alone lean to their diagonal, out of phase lies along S</title>
    <clipPath id="xmc${ID}">${clip}</clipPath>
    ${centreHousingBack(ID, g, isPowered, 'LISSAJOUS', false)}
    <g clip-path="url(#xmc${ID})" pointer-events="none">${grat}</g>
    <g id="xtm_lissajous_trace" clip-path="url(#xmc${ID})" pointer-events="none" style="filter: drop-shadow(0 0 1.5px rgba(255,255,255,0.8))">${traces}</g>
    <g pointer-events="none">${centreHousingFront(ID, g, false)}</g>
  </g>`;
}

/**
 * Draws each frame's trace into the newest path and passes the older ones down (the phosphor); a slow gain keeps
 * the trace's size steady. Silent or off: the spot rests in the middle and the glow fades out.
 */
export class MxlLissajous {
  private paths: SVGPathElement[] = [];
  private cx = 0;
  private cy = 0;
  private r = 1;
  private gain = 1;
  private ds: string[] = FADE.map(() => '');

  update(root: ParentNode, xy: Float32Array | undefined, on: boolean): void {
    if (!this.paths[0]?.isConnected) {
      const grp = root.querySelector('#xtm_lissajous');
      if (!grp) { this.paths = []; return; }
      this.paths = [...grp.querySelectorAll<SVGPathElement>('#xtm_lissajous_trace path')];
      this.cx = Number(grp.getAttribute('data-cx'));
      this.cy = Number(grp.getAttribute('data-cy'));
      this.r = Number(grp.getAttribute('data-r')) || 1;
      this.ds = FADE.map(() => '');
    }
    let d = '';
    if (on && xy && xy.length >= 4) {
      let peak = 0;
      for (let i = 0; i < xy.length; i++) peak = Math.max(peak, Math.abs(xy[i]!));
      // the gain: down at once (no overshoot past the ring), back up slowly; at most +40 dB
      const want = 0.8 / Math.max(peak * Math.SQRT2, 0.01);
      this.gain = want < this.gain ? want : this.gain + (want - this.gain) * 0.05;
      const k = (this.r * this.gain) / Math.SQRT2;
      for (let i = 0; i < xy.length; i += 2) {
        const l = xy[i]!, rr = xy[i + 1]!;
        d += `M${(this.cx + (rr - l) * k).toFixed(1)} ${(this.cy - (l + rr) * k).toFixed(1)}h.1`;
      }
    }
    this.ds.pop();
    this.ds.unshift(d);
    for (let i = 0; i < this.paths.length; i++) this.paths[i]!.setAttribute('d', this.ds[i] ?? '');
  }
}
