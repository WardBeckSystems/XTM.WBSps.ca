/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The McCurdyRadio.ca metal trim of a console meter, after the user's photo of a McCurdy PS-876A/48 console (build
 * plan 3b): a bright brushed-aluminium frame with a thin chamfered edge and square corners, a clear smoked acrylic
 * window over a deep navy face with a soft reflection band across its lower third, the small McCurdy badge and the
 * model (VU-1, PPM-1) in white silk-screen at the top of the face, and under it a blue designation strip held in an
 * aluminium channel, its white lettering centred. Side by side the frames butt with a hairline gap, as the modules do.
 *
 * The lettering of the strip is the meter's masking tape (meter-chin.ts): the theme moves the tape onto the strip
 * and letters it in white (css/themes/mccurdy-ca.css). With no tape the strip shows the meter's own designation.
 * The needle, the scale and the ballistics are those of the movement; only the case changes.
 *
 * Why: the McCurdy dark look wears this case in place of the Bakelite bezel (.bezel-mc); meter-shell.ts draws it in
 * that look only, and then gives the meter no window clip, so the frame and the strip reach past the movement's own
 * box (the trim covers the rest). The needle layer lifts it over the needles (runtime/needle-layer.ts).
 * Used by: views/xtm/meter/meter-shell.ts.
 */
import { renderMcCurdyVuBadge } from '../../../../VU.WBSps.ca/web/skins/mccurdy/vu-badge';
import { zeroScrewAttributes, zeroScrewTitle, zeroSlotOpen } from './zero-adjust';

/** The half width of the frame: 625 wide, so two meters 629 apart butt with a hairline gap of 4. */
const FRAME_HALF_WIDTH = 312.5;
/** The top and bottom of the frame around the acrylic window. */
const FRAME_TOP = 6;
const FRAME_BOTTOM = 338;
/** The width of the aluminium band of the frame. */
const FRAME_BAND = 9;
/** The window onto the dial, the same as the Bakelite bezel's (the needle layer clips the needles to it). */
const DIAL_WINDOW = { halfWidth: 274, top: 65, height: 212 } as const;
/** The aluminium channel under the frame and the blue strip it holds. */
const CHANNEL = { top: 342, bottom: 422 } as const;
const STRIP = { halfWidth: 303, top: 352, bottom: 404 } as const;
/** The zero-adjust screw on the navy face below the dial window. */
const SCREW_TOP = 303;
/** White silk-screen ink. */
const SILK_SCREEN = '#f1f5f9';

/** The designation on the strip of each meter when it has no tape (0 VU (Volume Unit) left, 1 PPM (Peak Programme Meter) left, 2 VU right, 3 PPM right). */
const DESIGNATIONS = ['L VU', 'L PPM', 'R VU', 'R PPM'];

/** True in the McCurdy dark look (McCurdyRadio.ca), the one look that wears the trim. Why: meter-shell.ts draws it then. */
export function hasMcCurdyMetalTrim(): boolean {
  return typeof document !== 'undefined' && !!document.body?.classList.contains('theme-mccurdy-dark');
}

/** Gives a closed rectangle as path data (for an even-odd cut-out). */
function rectanglePath(left: number, top: number, width: number, height: number): string {
  return `M ${left} ${top} h ${width} v ${height} h ${-width} Z`;
}

/**
 * Gives the McCurdyRadio.ca crest of vu-badge.ts at (`centreLeft`, 18), with none of its look classes.
 * Why: a copy of the meter by <use> (the settings preview, meters-preview.ts) gets no look rules, and the classes
 * would hide it there.
 */
function crestBadge(centreLeft: number): string {
  const badges = renderMcCurdyVuBadge(centreLeft, 0, SILK_SCREEN, false);
  const start = badges.indexOf('<g class="mc-only mc-ca-only');
  return start < 0 ? '' : badges.slice(start).replace('class="mc-only mc-ca-only ', 'class="');
}

/**
 * Gives the SVG (Scalable Vector Graphics) of the metal trim of meter `meter` centred on `centreLeft`; `isPpm` names
 * its model. Why: meter-shell.ts draws it after the meter's clipped group.
 */
export function renderMcCurdyMetalTrim(meter: number, centreLeft: number, isPpm: boolean): string {
  const outerLeft = centreLeft - FRAME_HALF_WIDTH, outerWidth = 2 * FRAME_HALF_WIDTH;
  const innerLeft = outerLeft + FRAME_BAND, innerTop = FRAME_TOP + FRAME_BAND;
  const innerWidth = outerWidth - 2 * FRAME_BAND, innerHeight = FRAME_BOTTOM - FRAME_TOP - 2 * FRAME_BAND;
  const innerRight = innerLeft + innerWidth, innerBottom = innerTop + innerHeight;
  const windowLeft = centreLeft - DIAL_WINDOW.halfWidth, windowWidth = 2 * DIAL_WINDOW.halfWidth;
  const chamfer = 3;
  const frameId = `mc_metal_frame_${meter}`, faceId = `mc_metal_face_${meter}`, acrylicId = `mc_metal_acrylic_${meter}`;
  const stripId = `mc_metal_strip_${meter}`, channelId = `mc_metal_channel_${meter}`;
  const model = isPpm ? 'PPM-1' : 'VU-1';
  const designation = DESIGNATIONS[meter] ?? '';
  const screw = zeroScrewAttributes(meter);

  return `<g class="mc-metal-trim" data-meter="${meter}">
      <defs>
        <linearGradient id="${frameId}" x1="0" y1="0" x2="0.12" y2="1">
          <stop offset="0" stop-color="#f4f6f8"/><stop offset="0.3" stop-color="#d3d8dd"/><stop offset="0.55" stop-color="#b9bfc5"/>
          <stop offset="0.8" stop-color="#d8dce0"/><stop offset="1" stop-color="#a9afb6"/>
        </linearGradient>
        <linearGradient id="${channelId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#eef1f3"/><stop offset="0.18" stop-color="#c3c9ce"/><stop offset="0.82" stop-color="#b3b9bf"/><stop offset="1" stop-color="#7f868d"/>
        </linearGradient>
        <linearGradient id="${faceId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#13264c"/><stop offset="0.55" stop-color="#0d1c3c"/><stop offset="1" stop-color="#09142c"/>
        </linearGradient>
        <linearGradient id="${acrylicId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity="0.10"/><stop offset="0.2" stop-color="#ffffff" stop-opacity="0.02"/>
          <stop offset="0.64" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.67" stop-color="#ffffff" stop-opacity="0.17"/>
          <stop offset="0.76" stop-color="#ffffff" stop-opacity="0.08"/><stop offset="0.9" stop-color="#ffffff" stop-opacity="0.015"/>
          <stop offset="1" stop-color="#000000" stop-opacity="0.12"/>
        </linearGradient>
        <linearGradient id="${stripId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#173f8f"/><stop offset="0.35" stop-color="#2556b8"/><stop offset="1" stop-color="#1b468f"/>
        </linearGradient>
      </defs>

      <!-- The navy face, the dial window cut out of it -->
      <path fill-rule="evenodd" fill="url(#${faceId})" d="${rectanglePath(innerLeft, innerTop, innerWidth, innerHeight)} ${rectanglePath(windowLeft, DIAL_WINDOW.top, windowWidth, DIAL_WINDOW.height)}"/>
      <rect x="${windowLeft - 1}" y="${DIAL_WINDOW.top - 1}" width="${windowWidth + 2}" height="${DIAL_WINDOW.height + 2}" fill="none" stroke="#040a18" stroke-width="2.2" pointer-events="none"/>
      <line x1="${windowLeft}" y1="${DIAL_WINDOW.top + DIAL_WINDOW.height + 2.4}" x2="${windowLeft + windowWidth}" y2="${DIAL_WINDOW.top + DIAL_WINDOW.height + 2.4}" stroke="#3a5a92" stroke-width="1" stroke-opacity="0.55" pointer-events="none"/>

      <!-- The badge and the model in white silk-screen at the top of the face -->
      <g class="mc-metal-badge" transform="translate(${centreLeft} 18) scale(0.8) translate(${-centreLeft} -18)" pointer-events="none">${crestBadge(centreLeft)}</g>
      <text class="mc-metal-model" x="${centreLeft}" y="59" text-anchor="middle" fill="${SILK_SCREEN}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="14" font-weight="500" letter-spacing="1.2" pointer-events="none">${model}</text>

      <!-- The zero-adjust screw on the face (zero-adjust.ts) -->
      <g transform="translate(${centreLeft} ${SCREW_TOP})"><g${screw ? screw.replace('class="', 'class="trim-screw-interactive ') : ' class="trim-screw-interactive"'}>${zeroScrewTitle(meter)}
        <circle r="15" fill="#050b17" stroke="#2c4470" stroke-width="1.1"/>
        ${zeroSlotOpen(meter, -38)}
          <circle r="12" fill="url(#screwMetal)" stroke="#111214" stroke-width="1"/>
          <rect x="-10.5" y="-1.7" width="21" height="3.4" rx="0.8" fill="#090a0c"/>
          <line x1="-9.8" y1="1.8" x2="9.8" y2="1.8" stroke="#4e525b" stroke-width="0.7"/>
        </g>
      </g></g>

      <!-- The smoked acrylic over the face and dial: a sheen at the top, the reflection band across the lower third,
           and its cut edges catching the light down each side -->
      <rect x="${innerLeft}" y="${innerTop}" width="${innerWidth}" height="${innerHeight}" fill="url(#${acrylicId})" pointer-events="none"/>
      <line x1="${innerLeft + 4}" y1="${innerTop + 3}" x2="${innerLeft + 4}" y2="${innerBottom - 3}" stroke="#ffffff" stroke-opacity="0.42" stroke-width="1.3" pointer-events="none"/>
      <line x1="${innerRight - 4}" y1="${innerTop + 3}" x2="${innerRight - 4}" y2="${innerBottom - 3}" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1.3" pointer-events="none"/>
      <line x1="${innerLeft + 4}" y1="${innerTop + innerHeight * 0.67}" x2="${innerRight - 4}" y2="${innerTop + innerHeight * 0.67}" stroke="#ffffff" stroke-opacity="0.32" stroke-width="1.2" pointer-events="none"/>

      <!-- The brushed-aluminium frame: square corners, a thin chamfer at its inner edge (light above, dark below) -->
      <path fill-rule="evenodd" fill="url(#${frameId})" stroke="#6f767d" stroke-width="0.8" d="${rectanglePath(outerLeft, FRAME_TOP, outerWidth, FRAME_BOTTOM - FRAME_TOP)} ${rectanglePath(innerLeft, innerTop, innerWidth, innerHeight)}" pointer-events="none"/>
      <path d="M ${innerLeft - chamfer} ${innerTop - chamfer} H ${innerRight + chamfer} L ${innerRight} ${innerTop} H ${innerLeft} Z" fill="#fbfcfd" pointer-events="none"/>
      <path d="M ${innerLeft - chamfer} ${innerTop - chamfer} L ${innerLeft} ${innerTop} V ${innerBottom} L ${innerLeft - chamfer} ${innerBottom + chamfer} Z" fill="#e6e9ec" pointer-events="none"/>
      <path d="M ${innerRight + chamfer} ${innerTop - chamfer} L ${innerRight} ${innerTop} V ${innerBottom} L ${innerRight + chamfer} ${innerBottom + chamfer} Z" fill="#8f969d" pointer-events="none"/>
      <path d="M ${innerLeft - chamfer} ${innerBottom + chamfer} L ${innerLeft} ${innerBottom} H ${innerRight} L ${innerRight + chamfer} ${innerBottom + chamfer} Z" fill="#7b8289" pointer-events="none"/>
      <line x1="${outerLeft + 1}" y1="${FRAME_TOP + 1}" x2="${outerLeft + outerWidth - 1}" y2="${FRAME_TOP + 1}" stroke="#ffffff" stroke-opacity="0.85" stroke-width="1" pointer-events="none"/>
      <g stroke="#ffffff" stroke-opacity="0.16" stroke-width="0.6" pointer-events="none">
        <line x1="${outerLeft + 2}" y1="${FRAME_TOP + 3.5}" x2="${outerLeft + outerWidth - 2}" y2="${FRAME_TOP + 3.5}"/>
        <line x1="${outerLeft + 2}" y1="${FRAME_BOTTOM - 4}" x2="${outerLeft + outerWidth - 2}" y2="${FRAME_BOTTOM - 4}"/>
      </g>

      <!-- The aluminium channel and the blue designation strip it holds, a dark seam above it (no needle shows through) -->
      <rect x="${outerLeft}" y="${FRAME_BOTTOM}" width="${outerWidth}" height="${CHANNEL.top - FRAME_BOTTOM}" fill="#0b0f16" pointer-events="none"/>
      <rect x="${outerLeft}" y="${CHANNEL.top}" width="${outerWidth}" height="${CHANNEL.bottom - CHANNEL.top}" fill="url(#${channelId})" stroke="#6f767d" stroke-width="0.8" pointer-events="none"/>
      <rect x="${centreLeft - STRIP.halfWidth - 2}" y="${STRIP.top - 2}" width="${2 * STRIP.halfWidth + 4}" height="${STRIP.bottom - STRIP.top + 4}" fill="#5d646b" pointer-events="none"/>
      <rect class="mc-metal-strip" x="${centreLeft - STRIP.halfWidth}" y="${STRIP.top}" width="${2 * STRIP.halfWidth}" height="${STRIP.bottom - STRIP.top}" fill="url(#${stripId})" pointer-events="none"/>
      <line x1="${centreLeft - STRIP.halfWidth}" y1="${STRIP.bottom + 3}" x2="${centreLeft + STRIP.halfWidth}" y2="${STRIP.bottom + 3}" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1" pointer-events="none"/>
      <text class="mc-metal-designation" x="${centreLeft}" y="${STRIP.bottom - 16.5}" text-anchor="middle" fill="${SILK_SCREEN}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="27" font-weight="500" letter-spacing="2.5" pointer-events="none">${designation}</text>
    </g>`;
}
