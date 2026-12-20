/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws the hour, minute and second hands of the studio clock as meter needles.
 *
 * Why: the clock must look like a Ward-Beck Systems VU (Volume Unit) meter. The hour and minute hands use the VU needle shape:
 * a thin shaft into a teardrop bulb, a knife-edge tip, a centre highlight, a rear counterweight and a pivot hub.
 * The second hand is a yellow PPM (Peak Programme Meter) wand. A separate file, because the hands turn in each frame and the dial does not.
 *
 * Used by: clock-renderer.ts.
 */

import type { ClockTheme } from './types';

/** The orange of the Ward-Beck VU needle (R244 G144 B44). */
const VU_ORANGE = '#f4902c';
/** The yellow of the PPM wand (the second hand). */
const PPM_YELLOW = '#facc15';

/**
 * Gives the SVG (Scalable Vector Graphics) of a VU needle (the M405 / Pimson movement) with its shadow. The tip is at y = -L, the pivot at y = 0.
 *
 * Why: the hour and minute hands use the same needle shape in two sizes (`bulbScale`).
 */
function renderVuNeedleGeometry(length: number, bulbScale = 1.0, color = VU_ORANGE): { body: string; shadow: string } {
  const tipPosition = -length;
  const pivotPosition = 0;
  const bulbStep1 = tipPosition + 6 * bulbScale;
  const bulbStep2 = tipPosition + 10 * bulbScale;
  const bulbStep3 = tipPosition + 16 * bulbScale;
  const bulbStep4 = tipPosition + 20 * bulbScale;
  const bulbStep5 = tipPosition + 24 * bulbScale;
  const bulbStep6 = tipPosition + 28 * bulbScale;
  const bulbStep7 = tipPosition + 30 * bulbScale;

  const widestHalfWidth = 5.8 * bulbScale;
  const middleHalfWidth = 3.6 * bulbScale;
  const shaftHalfWidth = 1.2;

  // The VU needle outline, from wbsOrangeVuNeedle.
  const bodyPath = `
    M 0 ${tipPosition}
    L 0.6 ${bulbStep1}
    C 1.2 ${bulbStep2}, ${widestHalfWidth} ${bulbStep3}, ${widestHalfWidth} ${bulbStep4}
    C ${widestHalfWidth} ${bulbStep5}, ${middleHalfWidth} ${bulbStep6}, 1.2 ${bulbStep7}
    L ${shaftHalfWidth} ${pivotPosition}
    L -${shaftHalfWidth} ${pivotPosition}
    L -1.2 ${bulbStep7}
    C -${middleHalfWidth} ${bulbStep6}, -${widestHalfWidth} ${bulbStep5}, -${widestHalfWidth} ${bulbStep4}
    C -${widestHalfWidth} ${bulbStep3}, -1.2 ${bulbStep2}, -0.6 ${bulbStep1}
    Z`;

  const tailPosition = 22 * bulbScale;
  const tailRadius = 6.8 * bulbScale;

  const shadowPath = `
    M 2 ${tipPosition + 3}
    L 2.6 ${bulbStep1 + 3}
    C 3.2 ${bulbStep2 + 3}, ${widestHalfWidth + 2} ${bulbStep3 + 3}, ${widestHalfWidth + 2} ${bulbStep4 + 3}
    C ${widestHalfWidth + 2} ${bulbStep5 + 3}, ${middleHalfWidth + 2} ${bulbStep6 + 3}, 3.2 ${bulbStep7 + 3}
    L ${shaftHalfWidth + 2} ${pivotPosition + 3}
    L ${-shaftHalfWidth + 2} ${pivotPosition + 3}
    L ${-1.2 + 2} ${bulbStep7 + 3}
    C ${-middleHalfWidth + 2} ${bulbStep6 + 3}, ${-widestHalfWidth + 2} ${bulbStep5 + 3}, ${-widestHalfWidth + 2} ${bulbStep4 + 3}
    C ${-widestHalfWidth + 2} ${bulbStep3 + 3}, 0.8 ${bulbStep2 + 3}, 1.4 ${bulbStep1 + 3}
    Z`;

  const shadow = `
    <g opacity="0.35">
      <path d="${shadowPath}" fill="#000000" />
      <circle cx="2" cy="${tailPosition + 3}" r="${tailRadius}" fill="#000000" />
    </g>
  `;

  const body = `
    <path d="${bodyPath}" fill="${color}" />
    <!-- Center Specular Spine Highlight -->
    <line x1="0" y1="${tailPosition - 2}" x2="0" y2="${tipPosition + 4}" stroke="rgba(255,255,255,0.48)" stroke-width="0.9" />
    <!-- Rear Counterweight Disc -->
    <circle cx="0" cy="${tailPosition}" r="${tailRadius}" fill="${color}" />
    <circle cx="0" cy="${tailPosition}" r="${tailRadius * 0.4}" fill="#111317" opacity="0.6" />
  `;

  return { body, shadow };
}

/** Gives the SVG of the three hands and the centre hub, each at 0°. Why: clock-renderer.ts turns the groups #clockHourHand, #clockMinuteHand and #clockSecondHand. */
export function renderClockHands(theme: ClockTheme): string {
  // The hour hand: L = 110, with a slightly wider bulb.
  const hourHand = renderVuNeedleGeometry(110, 1.15, VU_ORANGE);

  // The minute hand: L = 168, to the arc of the scale.
  const minuteHand = renderVuNeedleGeometry(168, 1.0, VU_ORANGE);

  return `
    <!-- Rotating Hour Hand Group (VU Meter Needle Profile) -->
    <g id="clockHourHand" transform="rotate(0 0 0)">
      ${hourHand.shadow}
      ${hourHand.body}
    </g>

    <!-- Rotating Minute Hand Group (VU Meter Needle Profile) -->
    <g id="clockMinuteHand" transform="rotate(0 0 0)">
      ${minuteHand.shadow}
      ${minuteHand.body}
    </g>

    <!-- Rotating Second Hand Group (Master PPM Sweep Wand with Balance Disc) -->
    <g id="clockSecondHand" transform="rotate(0 0 0)">
      <!-- Drop Shadow -->
      <g transform="translate(2, 3)" opacity="0.32">
        <line x1="0" y1="44" x2="0" y2="-192" stroke="#000000" stroke-width="2.6" stroke-linecap="round" />
        <circle cx="0" cy="34" r="7" fill="#000000" />
      </g>
      <!-- Second Hand Body: Luminous Yellow Sweep Wand -->
      <line x1="0" y1="42" x2="0" y2="-190" stroke="${PPM_YELLOW}" stroke-width="2.2" stroke-linecap="round" />
      <line x1="0" y1="32" x2="0" y2="-188" stroke="#ffffff" stroke-width="0.8" stroke-opacity="0.6" />
      <!-- Arrowhead Spade Pointer Tip -->
      <polygon points="-3,-172 0,-191 3,-172 0,-168" fill="${PPM_YELLOW}" />
      <!-- Sparkles of Clocking: Luminous Escapement & Atomic Pulse Glints -->
      <g id="clockSweepSparkles" transform="translate(0, -191)">
        <!-- 4-Pointed Star Sparkle (Main) -->
        <path class="clock-sparkle-star" d="M 0,-7.5 Q 0,0 7.5,0 Q 0,0 0,7.5 Q 0,0 -7.5,0 Q 0,0 0,-7.5 Z" fill="#ffffff" />
        <!-- Diagonal Star Sparkle -->
        <path class="clock-sparkle-diag" d="M -4,-4 Q 0,0 4,-4 Q 0,0 4,4 Q 0,0 -4,4 Q 0,0 -4,-4 Z" fill="${PPM_YELLOW}" opacity="0.85" />
        <!-- Concentric Glint Core -->
        <circle cx="0" cy="0" r="1.8" fill="#ffffff" />
        <!-- Starlight Glint Ray Flares -->
        <line x1="0" y1="-11" x2="0" y2="11" stroke="#ffffff" stroke-width="0.7" stroke-opacity="0.9" />
        <line x1="-11" y1="0" x2="11" y2="0" stroke="#ffffff" stroke-width="0.7" stroke-opacity="0.9" />
      </g>
      <!-- Rear Counterweight Disc -->
      <circle cx="0" cy="34" r="6.5" fill="${PPM_YELLOW}" />
      <circle cx="0" cy="34" r="2.8" fill="#111317" />
    </g>

    <!-- Multi-Tiered Simpson/Sifam Meter Concentric Center Hub -->
    <g id="clockCenterHub" pointer-events="none">
      <!-- Outer Matte Collar -->
      <circle cx="0" cy="0" r="13" fill="url(#clockBossGrad)" stroke="#1a1c22" stroke-width="1.2" />
      <!-- Metallic Stepped Washer -->
      <circle cx="0" cy="0" r="8" fill="#2d3748" stroke="#4a5568" stroke-width="0.8" />
      <!-- Center Concentric Pivot Pin -->
      <circle cx="0" cy="0" r="4.2" fill="${VU_ORANGE}" />
      <circle cx="0" cy="0" r="1.8" fill="#ffffff" opacity="0.85" />
    </g>
  `;
}
