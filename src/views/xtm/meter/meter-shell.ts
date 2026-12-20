/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The static shell of a meter dial movement: the clipped face plate, the lamp bloom, the VU (Volume Unit) or PPM (Peak Programme Meter) engraving, the
 * skin logos, the turning needle group (id xtm_needle_N), the recess shadows of the chamber and the molded bezel rim.
 *
 * Why: each of the 4 meters of the panel is one movement. This file puts the parts of one movement together; the
 * faces come from the VU and PPM repositories. The masking tape is in meter-chin.ts.
 * Used by: views/xtm/shell/build-shell.ts, views/xtm-view.ts.
 */
import { MW, MH, PY, R } from '../layout/wbs-layout';
import { makePolar, makeArc } from '../lib/svg';
import { renderNeedleGroup } from '../lib/needle';
import { restAngle } from '../lib/scale-math';
import type { FaceCtx } from '../faces/face-types';
import { vuFaceStyle, renderVuScale } from '../../../../VU.WBSps.ca/web/faces/index';
import { renderPpmFace } from '../../../../PPM.WBSps.ca/web/faces/index';
import { dialPalette } from '../skins/dial-palette';
import { lampHasBloom, lampBloomPosition, lampFill } from '../skins/lamps/index';
import { renderWbsFaceLogo } from '../skins/wbs/face-logo';
import { renderMcCurdyVuBadge } from '../../../../VU.WBSps.ca/web/skins/mccurdy/vu-badge';
import { chamberShadows, bezelRim } from './chamber';
import { meterChin } from './meter-chin';
import { renderGlassShatter } from './shatter';
import { renderMxlSquareMeter } from './mxl-square';
import { pickNeedle } from './needle-pick';
import { hasMcCurdyMetalTrim, mcCurdyMetalTrimMarkup } from './mccurdy-metal-trim-loader';
import { SHELL_DEFINITIONS } from '../shell/defs';

/**
 * Gives a fill that a vertical VU can use: for a gradient, a copy of it in a drawing of its own (#ir-face-defs).
 *
 * Why: the gradient is in the drawing of the big meters. A window with only a module or a rack hides that drawing, and
 * a gradient in a hidden drawing paints nothing: the card of each vertical VU was dark (user, 2026-12-16: "the meter
 * looks weird").
 */
function ownFace(fill: string): string {
  const id = /^url\(#(.+)\)$/.exec(fill)?.[1];
  const gradient = id && new RegExp(`<(linear|radial)Gradient id="${id}"[\\s\\S]*?</\\1Gradient>`).exec(SHELL_DEFINITIONS)?.[0];
  if (!gradient) return fill;
  let svg = document.getElementById('ir-face-defs');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as unknown as HTMLElement;
    svg.id = 'ir-face-defs';
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    document.body.append(svg);
  }
  if (!document.getElementById(`ir-face-${id}`)) svg.insertAdjacentHTML('beforeend', gradient.replace(`id="${id}"`, `id="ir-face-${id}"`));
  return `url(#ir-face-${id})`;
}

/**
 * Gives the SVG (Scalable Vector Graphics) of meter `id` at `centreLeft`, `centreTop`: a VU or PPM movement with its lamp, scale, logos, needle and bezel.
 * The style 'mxl_square' gives the MXL (Media eXchange Layer) panel meter in place of it.
 * Why: build-shell.ts calls it for each of the 4 meters.
 */
export function renderMeterShell(id: number, centreLeft: number, centreTop: number, kind: 'vu' | 'ppm', isPowered: boolean,
                                 dialLamp: string, isBlackPpm: boolean, meterStyle: string, ppmStandard: string, dialBackground = 'auto'): string {
  // The MXL square panel meter: corner pivot, 90° sweep, MXL blue face (its own housing, no lamps).
  // Its face is the picked dial, else the picked lamp; MXL BLUE (the MXL theme's default) is its own blue.
  if (meterStyle === 'mxl_square') {
    const background = dialBackground || 'auto';
    const blue = background === 'mxl_blue' || (background === 'auto' && dialLamp === 'mxl_blue');
    const isPpm = kind === 'ppm' || isBlackPpm;
    // A lit PPM wears its lamp as the face, as the VU does (unlit: the black PPM). A filament lamp glows only over a
    // light face: over a dark one it is a brown haze (user, 2026-12-13: "what the heck is this shading????").
    const pal = isPpm && isPowered && background === 'auto' && dialLamp !== 'unlit'
      ? { fill: lampFill(dialLamp), ink: dialLamp === 'dark_night' ? '#f8fafc' : '#141008' }
      : dialPalette(isPpm, isPowered, dialLamp, background);
    const look = blue ? null : { ...pal, bloom: isPowered && lampHasBloom(dialLamp) && pal.ink !== '#f8fafc' };
    return renderMxlSquareMeter(id, centreLeft, centreTop, kind, isPowered, isBlackPpm, ppmStandard, look);
  }
  const left = centreLeft - MW / 2, top = centreTop - MH / 2;
  const pivotLeft = centreLeft, pivotTop = PY;
  const style = vuFaceStyle(meterStyle);
  const isFisam = (meterStyle === 'fisam' || meterStyle === 'sifam');
  const isPpm = (kind === 'ppm' || isBlackPpm);

  const polar = makePolar(pivotLeft, pivotTop);
  const arc = makeArc(polar);
  const isWbsCa = typeof document !== 'undefined' && (document.body?.classList.contains('theme-wbs-ca') || document.body?.classList.contains('theme-wbs-uk'));
  const activeLamp = (isWbsCa && dialLamp === 'amber') ? 'amber_bottom' : dialLamp;
  const { fill: fillGrad, ink } = dialPalette(isPpm, isPowered, activeLamp, dialBackground);
  const context: FaceCtx = { P: polar, arc, ink, isFisam, isSifam: isFisam, x0: left, y0: top };
  // The vertical VUs of the panel kit use this face (user, 2026-12-07: "the vertical meter … should match the creme"):
  // its fill, and if a lamp glows, for the card of insert-rack.ts (css/components/insert-rack.css).
  if (!isPpm && typeof document !== 'undefined') {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--ir-vu-face', ownFace(fillGrad));
    rootStyle.setProperty('--ir-vu-lamp', isPowered && lampHasBloom(activeLamp) ? '1' : '0');
  }

  // The McCurdyRadio.ca look's metal trim reaches past the window, so its meter has no window clip (the trim covers the rest).
  const isMetalTrim = hasMcCurdyMetalTrim();
  let markup = `<g id="xtm_meter_group_${id}" class="xtm-meter-group xtm-meter-${id} meter-style-${meterStyle}">
    <clipPath id="xmc${id}"><rect x="${left}" y="${top}" width="${MW}" height="${MH}" rx="5"/></clipPath>
    <!-- Strict glass-only aperture clip ensuring fractures never spill onto metal chassis or bezel -->
    <clipPath id="xshatter_clip_${id}"><rect x="${left + 6}" y="${top + 6}" width="${MW - 12}" height="${MH - 12}" rx="18"/></clipPath>
    <g${isMetalTrim ? '' : ` clip-path="url(#xmc${id})"`}>
      <!-- Base Dial Plate Background with Rich Radiance Gradient -->
      <rect class="xt-face xt-lamp-${activeLamp}" x="${left}" y="${top}" width="${MW}" height="${MH}" rx="5" fill="${fillGrad}"/>`;

  // The warm filament glow behind the dial scales (two bottom lamps for Ward-Beck.ca, else a bloom at the top).
  if (isPowered && lampHasBloom(activeLamp)) {
    const isBottom = lampBloomPosition(activeLamp) === 'bottom' || isWbsCa;
    if (isBottom) {
      // Two bottom lamps: full-width rects with the left and right radial lamp gradients (smooth, no seam).
      markup += `<rect class="xt-bloom xt-lamp-left" x="${left}" y="${top}" width="${MW}" height="${MH}" fill="url(#xamber_lamp_left)" pointer-events="none"/>`;
      markup += `<rect class="xt-bloom xt-lamp-right" x="${left}" y="${top}" width="${MW}" height="${MH}" fill="url(#xamber_lamp_right)" pointer-events="none"/>`;
    } else {
      const bloomCentreTop = top + 115;
      const bloomRadiusHorizontal = (MW * 0.42).toFixed(1);
      const bloomRadiusVertical = 82;
      const bloomGrad = 'xincand_bloom';
      markup += `<ellipse class="xt-bloom xt-lamp-${activeLamp}" cx="${centreLeft}" cy="${bloomCentreTop}" rx="${bloomRadiusHorizontal}" ry="${bloomRadiusVertical}" fill="url(#${bloomGrad})"/>`;
    }
  }

  // The printed scale is in its own group: a copy of this meter can print another scale (the -1 … +1 of the Phase tab).
  markup += `<g class="xt-scale" data-ink="${ink}">`;
  if (kind === 'vu') {
    markup += style.renderScale ? style.renderScale(context) : renderVuScale(context);
    markup += style.legend(context);
  } else {
    markup += renderPpmFace(context, ppmStandard, isBlackPpm);
  }
  markup += `</g>`;

  // The lower half of the face: the brand logo is always that of the active page theme.
  // A click on a logo selects the next meter style. Control+Alternate+click toggles the dual-meter mode.
  markup += `<g class="wbs-only xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;">
          <title>Click to cycle meter styles (Ward-Beck) | Ctrl+Alt+Click for Dual Meter mode</title>
          ${renderWbsFaceLogo(centreLeft, centreTop, ink)}
        </g>`;
  markup += `<g class="mc-only xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;">
          <title>Click to cycle meter styles (McCurdy) | Ctrl+Alt+Click for Dual Meter mode</title>
          ${renderMcCurdyVuBadge(centreLeft, centreTop, ink, isPpm)}
        </g>`;

  // The turning needle group (the runtime sets its transform).
  const needle = pickNeedle(isPpm, pivotLeft, pivotTop, R, isPpm ? style.ppmNeedle(pivotLeft, pivotTop, R) : style.vuNeedle(pivotLeft, pivotTop, R));
  markup += renderNeedleGroup(id, restAngle(isFisam), pivotLeft, pivotTop, needle);
  // The green needle on the VU meters (each VU face has the 0-100 % modulation scale): short, its tip at those
  // numbers. It shows this channel as a percentage of the stronger channel (runtime/needles.ts).
  if (kind === 'vu' && !isBlackPpm) {
    markup += `<g id="xtm_phase_needle_${id}" class="xtm-phase-needle" transform="rotate(${restAngle(isFisam)} ${pivotLeft} ${pivotTop})" pointer-events="none">
        <title>This channel as a percentage of the stronger one (the stronger reads 100)</title>
        <line x1="${pivotLeft}" y1="${pivotTop}" x2="${pivotLeft}" y2="${pivotTop - (R - 46)}" stroke="#15803d" stroke-width="2.4" stroke-linecap="round"/>
      </g>`;
  }

  markup += chamberShadows(left, top);

  // The broken-glass overlay of the VU meters (meters 0 and 2).
  if (kind === 'vu' && !isBlackPpm) {
    markup += renderGlassShatter(centreLeft, centreTop, id);
  }

  markup += bezelRim(left, top, centreLeft, id);
  // The McCurdyRadio.ca metal trim, under the masking tape, which that look puts on the trim's strip.
  if (isMetalTrim) markup += mcCurdyMetalTrimMarkup(id, centreLeft, isPpm);
  markup += meterChin(id, centreLeft);
  markup += `</g>`; // close clip-path="url(#xmc${id})"
  markup += `</g>`; // close xtm_meter_group_${id}
  return markup;
}
