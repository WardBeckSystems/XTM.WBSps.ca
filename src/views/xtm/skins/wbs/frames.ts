/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WBS (Ward-Beck Systems) skin: the canvas background and the channel frames.
 * - Ward-Beck.com: a dark canvas and green channel frames.
 * - Ward-Beck.ca: an anodized aluminium chassis (M600) with top and bottom rail lips.
 * - MXL (Media eXchange Layer): no channel frames; MXL_SHIFT moves the meters.
 *
 * Why: the background and the frames are the skin, not the meters. This file holds them for the shell.
 * Used by: views/xtm/shell/build-shell.ts, views/xtm/shell/defs.ts.
 */
import { VIEW_WIDTH, VIEW_HEIGHT } from '../../layout/wbs-layout';

/** The gradient of the green panel. Why: the shell `<defs>` holds it for the green parts of the WBS skin. */
export const GREEN_PANEL_GRADIENT = `<linearGradient id="xgreen_panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#22c55e"/>
          <stop offset="25%" stop-color="#16a34a"/>
          <stop offset="75%" stop-color="#15803d"/>
          <stop offset="100%" stop-color="#166534"/>
        </linearGradient>`;

/** Gives the SVG (Scalable Vector Graphics) of the canvas: the dark canvas (.com) and the aluminium chassis (.ca). Why: CSS (Cascading Style Sheets) shows one of them for each theme. */
export function renderWbsCanvas(): string {
  return `
    <!-- Modern Dark Canvas (Ward-Beck.com) -->
    <rect class="wbs-only wbs-dark-canvas" width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}" fill="#0f1114"/>

    <!-- Vintage Ward-Beck M600 Anodized Brushed Aluminum Chassis (Ward-Beck.ca) -->
    <g class="wbs-ca-only" id="wbs-ca-broadcast-chassis">
      <!-- Warm Anodized Aluminum Faceplate Base (MF-6B standard #C6C3B3) -->
      <rect width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}" fill="url(#aluPlate)"/>

      <!-- M600 Anodized Extruded Aluminum Top Rail Lip (MF-6B Standard) -->
      <rect x="0" y="0" width="${VIEW_WIDTH}" height="18" fill="url(#extrusionBevel)" stroke="#5C5A50" stroke-width="1"/>
      <line x1="0" y1="18" x2="${VIEW_WIDTH}" y2="18" stroke="#8C897B" stroke-width="1.2"/>
      <line x1="0" y1="19.5" x2="${VIEW_WIDTH}" y2="19.5" stroke="#FFFFFF" stroke-opacity="0.4" stroke-width="0.8"/>

      <!-- M600 Anodized Extruded Aluminum Bottom Rail Lip -->
      <line x1="0" y1="410.5" x2="${VIEW_WIDTH}" y2="410.5" stroke="#8C897B" stroke-width="1.2"/>
      <rect x="0" y="412" width="${VIEW_WIDTH}" height="18" fill="url(#extrusionBevel)" stroke="#5C5A50" stroke-width="1"/>
      <line x1="0" y1="412" x2="${VIEW_WIDTH}" y2="412" stroke="#D4D2C5" stroke-width="1.2"/>
    </g>`;
}

/** The green frame and the LEFT label around meters 0 and 1. Why: the WBS skin groups each channel in a frame. */
export const CHANNEL_A_FRAME = `<path d="M 630 414 H 49 A 14 14 0 0 1 35 400 V 30 A 14 14 0 0 1 49 16 H 1326 A 14 14 0 0 1 1340 30 V 400 A 14 14 0 0 1 1326 414 H 745"
            fill="none" stroke="#22c55e" stroke-width="2.5" opacity="0.85" class="wbs-only wbs-frame-green"/>
      <text class="wbs-only wbs-frame-green" x="687.5" y="414" dominant-baseline="central" font-size="18" font-weight="900" fill="#22c55e" text-anchor="middle" letter-spacing="3" font-family="'Arial Narrow', Arial, sans-serif">LEFT</text>`;

/** The green frame and the RIGHT label around meters 2 and 3. */
export const CHANNEL_B_FRAME = `<path d="M 2455 414 H 1874 A 14 14 0 0 1 1860 400 V 30 A 14 14 0 0 1 1874 16 H 3151 A 14 14 0 0 1 3165 30 V 400 A 14 14 0 0 1 3151 414 H 2570"
            fill="none" stroke="#22c55e" stroke-width="2.5" opacity="0.85" class="wbs-only wbs-frame-green"/>
      <text class="wbs-only wbs-frame-green" x="2512.5" y="414" dominant-baseline="central" font-size="18" font-weight="900" fill="#22c55e" text-anchor="middle" letter-spacing="3" font-family="'Arial Narrow', Arial, sans-serif">RIGHT</text>`;

/**
 * The X shift of each meter in the MXL theme.
 * - MXL has no channel frames (user, 2026-12-05: "lose the border around the meter").
 * - The meters have the full height of the unit (meter/mxl-square.ts MXL_FULL) and stand with no gap (user,
 *   2026-12-05: "close the gap"): each meter of a pair against the other, and against the plate of the centre unit
 *   (x 982 … 2218, shell/center-console.ts). The centres are 388, 784 | 2416, 2812.
 * Why: build-shell.ts moves each meter by this value in the MXL theme.
 */
// Each pair then moves 34 units (≈ 20 pixels in a 1900 pixels window) away from the centre unit (user, 2026-12-05: "some space
// between the Left PPM (Peak Programme Meter) and the RIGHT VU (Volume Unit) and the center sections just 20 pixels of buffer").
export const MXL_SHIFT: readonly number[] = [15 - 34, -218 - 34, 218 + 34, -15 + 34];
