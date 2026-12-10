/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Static meter dial movement shell: clipped face plate, lamp bloom, VU or PPM
 * engraving, skin logos, rotating needle group (id xtm_needle_N), chamber recess
 * shadows and molded bezel rim.
 */
import { MW, MH, PY, R } from '../layout/wbs-layout';
import { makePolar, makeArc } from '../lib/svg';
import { renderNeedleGroup } from '../lib/needle';
import { restAngle } from '../lib/scale-math';
import type { FaceCtx } from '../faces/face-types';
import { vuFaceStyle, renderVuScale } from '../../../../VU.WBSps.ca/web/faces/index';
import { renderPpmFace } from '../../../../PPM.WBSps.ca/web/faces/index';
import { dialPalette } from '../skins/dial-palette';
import { lampHasBloom, lampBloomPos } from '../skins/lamps/index';
import { renderWbsFaceLogo } from '../skins/wbs/face-logo';
import { renderMcCurdyVuBadge } from '../../../../VU.WBSps.ca/web/skins/mccurdy/vu-badge';
import { chamberShadows, bezelRim } from './chamber';
import { chinClick, chinHtml, tapeStore } from '../../../modules/masking-tape';

/** The tapes on the main meters' black (user, 2026-12-08: "If the user clicks here they can Add a piece of Masking
 *  tape to the meter"): the Ward-Beck.ca bezel's skirt, left of the zero screw; a click on the bare black puts one on. */
const meterTapes = tapeStore('xtm.meters');
let chinsWired = false;
function meterChin(id: number, cx: number): string {
  if (!chinsWired && typeof document !== 'undefined') {
    chinsWired = true;
    document.addEventListener('click', (e) => {
      if ((e.target as Element).closest?.('[data-chin]')?.getAttribute('data-chin')?.startsWith('meter')) chinClick(e, meterTapes);
    }, true);
  }
  // the skirt: seam y 292 … foot 386, the screw at (cx, 339) r 14 (chamber.ts bezel-wbs)
  return `<g class="xt-chin"><foreignObject x="${cx - 292}" y="300" width="262" height="78">${chinHtml(meterTapes, `meter${id}`, '', 'xt-chinbox')}</foreignObject></g>`;
}
import { renderGlassShatter } from './shatter';
import { renderMxlSquareMeter } from './mxl-square';

export function renderMeterShell(id: number, cx: number, cy: number, kind: 'vu' | 'ppm', isPowered: boolean,
                                 dialLamp: string, isBlackPpm: boolean, meterStyle: string, ppmStandard: string, dialBg = 'auto'): string {
  // MXL square panel meter: corner pivot, 90 deg sweep, MXL blue face (its own housing, no lamps)
  if (meterStyle === 'mxl_square') return renderMxlSquareMeter(id, cx, cy, kind, isPowered, isBlackPpm, ppmStandard);
  const x0 = cx - MW / 2, y0 = cy - MH / 2;
  const px = cx, py = PY;
  const style = vuFaceStyle(meterStyle);
  const isFisam = (meterStyle === 'fisam' || meterStyle === 'sifam');
  const isPpm = (kind === 'ppm' || isBlackPpm);

  const P = makePolar(px, py);
  const arc = makeArc(P);
  const isWbsCa = typeof document !== 'undefined' && document.body?.classList.contains('theme-wbs-ca');
  const activeLamp = (isWbsCa && dialLamp === 'amber') ? 'amber_bottom' : dialLamp;
  const { fill: fillGrad, ink } = dialPalette(isPpm, isPowered, activeLamp, dialBg);
  const ctx: FaceCtx = { P, arc, ink, isFisam, isSifam: isFisam, x0, y0 };
  // The panel kit's vertical VUs wear this face (user, 2026-12-07: "the vertical meter … should match the creme"):
  // its fill and whether a lamp glows, for insert-rack.ts's card (css/components/insert-rack.css)
  if (!isPpm && typeof document !== 'undefined') {
    const r = document.documentElement.style;
    r.setProperty('--ir-vu-face', fillGrad);
    r.setProperty('--ir-vu-lamp', isPowered && lampHasBloom(activeLamp) ? '1' : '0');
  }

  let s = `<g id="xtm_meter_group_${id}" class="xtm-meter-group xtm-meter-${id} meter-style-${meterStyle}">
    <clipPath id="xmc${id}"><rect x="${x0}" y="${y0}" width="${MW}" height="${MH}" rx="5"/></clipPath>
    <!-- Strict glass-only aperture clip ensuring fractures never spill onto metal chassis or bezel -->
    <clipPath id="xshatter_clip_${id}"><rect x="${x0 + 6}" y="${y0 + 6}" width="${MW - 12}" height="${MH - 12}" rx="18"/></clipPath>
    <g clip-path="url(#xmc${id})">
      <!-- Base Dial Plate Background with Rich Radiance Gradient -->
      <rect class="xt-face xt-lamp-${activeLamp}" x="${x0}" y="${y0}" width="${MW}" height="${MH}" rx="5" fill="${fillGrad}"/>`;

  // Warm incandescent filament halo glow behind dial scales (dual bottom lamps for Ward-Beck.ca or top filament bloom)
  if (isPowered && lampHasBloom(activeLamp)) {
    const isBottom = lampBloomPos(activeLamp) === 'bottom' || isWbsCa;
    if (isBottom) {
      // Dual bottom lamps: full-width rects with left & right radial lamp gradients (smooth & seamless)
      s += `<rect class="xt-bloom xt-lamp-left" x="${x0}" y="${y0}" width="${MW}" height="${MH}" fill="url(#xamber_lamp_left)" pointer-events="none"/>`;
      s += `<rect class="xt-bloom xt-lamp-right" x="${x0}" y="${y0}" width="${MW}" height="${MH}" fill="url(#xamber_lamp_right)" pointer-events="none"/>`;
    } else {
      const bloomCy = y0 + 115;
      const bloomRx = (MW * 0.42).toFixed(1);
      const bloomRy = 82;
      const bloomGrad = 'xincand_bloom';
      s += `<ellipse class="xt-bloom xt-lamp-${activeLamp}" cx="${cx}" cy="${bloomCy}" rx="${bloomRx}" ry="${bloomRy}" fill="url(#${bloomGrad})"/>`;
    }
  }

  // The printed scale in its own group: a copy of this meter can print another (the Phase tab's -1 … +1)
  s += `<g class="xt-scale" data-ink="${ink}">`;
  if (kind === 'vu') {
    s += style.renderScale ? style.renderScale(ctx) : renderVuScale(ctx);
    s += style.legend(ctx);
  } else {
    s += renderPpmFace(ctx, ppmStandard, isBlackPpm);
  }
  s += `</g>`;

  // Lower half of the face: Brand logos ALWAYS correspond to the active page theme!
  // Clicking either logo cycles the meter styles. Ctrl+Alt+Click toggles Dual Meter only mode.
  s += `<g class="wbs-only xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;">
          <title>Click to cycle meter styles (Ward-Beck) | Ctrl+Alt+Click for Dual Meter mode</title>
          ${renderWbsFaceLogo(cx, cy, ink)}
        </g>`;
  s += `<g class="mc-only xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;">
          <title>Click to cycle meter styles (McCurdy) | Ctrl+Alt+Click for Dual Meter mode</title>
          ${renderMcCurdyVuBadge(cx, cy, ink, isPpm)}
        </g>`;

  // Hardware-accelerated rotating needle assembly
  const needle = isPpm ? style.ppmNeedle(px, py, R) : style.vuNeedle(px, py, R);
  s += renderNeedleGroup(id, restAngle(isFisam), px, py, needle);
  // Green needle on the VU meters (every VU face has the 0-100% modulation scale): short, its tip at
  // those numbers; this channel as a percentage of the stronger one (runtime/needles.ts)
  if (kind === 'vu' && !isBlackPpm) {
    s += `<g id="xtm_phase_needle_${id}" class="xtm-phase-needle" transform="rotate(${restAngle(isFisam)} ${px} ${py})" pointer-events="none">
        <title>This channel as a percentage of the stronger one (the stronger reads 100)</title>
        <line x1="${px}" y1="${py}" x2="${px}" y2="${py - (R - 46)}" stroke="#15803d" stroke-width="2.4" stroke-linecap="round"/>
      </g>`;
  }

  s += chamberShadows(x0, y0);

  // VU Meter Shattered Glass Fracture Overlay (for VU meters 0 and 2)
  if (kind === 'vu' && !isBlackPpm) {
    s += renderGlassShatter(cx, cy, id);
  }

  s += bezelRim(x0, y0, cx);
  s += meterChin(id, cx);
  s += `</g>`; // close clip-path="url(#xmc${id})"
  s += `</g>`; // close xtm_meter_group_${id}
  return s;
}
