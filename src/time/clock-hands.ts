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
function renderVuNeedleGeometry(L: number, bulbScale = 1.0, color = VU_ORANGE): { body: string; shadow: string } {
  const tipY = -L;
  const py = 0;
  const b1 = tipY + 6 * bulbScale;
  const b2 = tipY + 10 * bulbScale;
  const b3 = tipY + 16 * bulbScale;
  const b4 = tipY + 20 * bulbScale;
  const b5 = tipY + 24 * bulbScale;
  const b6 = tipY + 28 * bulbScale;
  const b7 = tipY + 30 * bulbScale;

  const wMax = 5.8 * bulbScale;
  const wMid = 3.6 * bulbScale;
  const wShaft = 1.2;

  // The VU needle outline, from wbsOrangeVuNeedle.
  const pathD = `
    M 0 ${tipY}
    L 0.6 ${b1}
    C 1.2 ${b2}, ${wMax} ${b3}, ${wMax} ${b4}
    C ${wMax} ${b5}, ${wMid} ${b6}, 1.2 ${b7}
    L ${wShaft} ${py}
    L -${wShaft} ${py}
    L -1.2 ${b7}
    C -${wMid} ${b6}, -${wMax} ${b5}, -${wMax} ${b4}
    C -${wMax} ${b3}, -1.2 ${b2}, -0.6 ${b1}
    Z`;

  const tailY = 22 * bulbScale;
  const tailR = 6.8 * bulbScale;

  const shadowD = `
    M 2 ${tipY + 3}
    L 2.6 ${b1 + 3}
    C 3.2 ${b2 + 3}, ${wMax + 2} ${b3 + 3}, ${wMax + 2} ${b4 + 3}
    C ${wMax + 2} ${b5 + 3}, ${wMid + 2} ${b6 + 3}, 3.2 ${b7 + 3}
    L ${wShaft + 2} ${py + 3}
    L ${-wShaft + 2} ${py + 3}
    L ${-1.2 + 2} ${b7 + 3}
    C ${-wMid + 2} ${b6 + 3}, ${-wMax + 2} ${b5 + 3}, ${-wMax + 2} ${b4 + 3}
    C ${-wMax + 2} ${b3 + 3}, 0.8 ${b2 + 3}, 1.4 ${b1 + 3}
    Z`;

  const shadow = `
    <g opacity="0.35">
      <path d="${shadowD}" fill="#000000" />
      <circle cx="2" cy="${tailY + 3}" r="${tailR}" fill="#000000" />
    </g>
  `;

  const body = `
    <path d="${pathD}" fill="${color}" />
    <!-- Center Specular Spine Highlight -->
    <line x1="0" y1="${tailY - 2}" x2="0" y2="${tipY + 4}" stroke="rgba(255,255,255,0.48)" stroke-width="0.9" />
    <!-- Rear Counterweight Disc -->
    <circle cx="0" cy="${tailY}" r="${tailR}" fill="${color}" />
    <circle cx="0" cy="${tailY}" r="${tailR * 0.4}" fill="#111317" opacity="0.6" />
  `;

  return { body, shadow };
}

/** Gives the SVG of the three hands and the centre hub, each at 0°. Why: clock-renderer.ts turns the groups #clockHourHand, #clockMinuteHand and #clockSecondHand. */
export function renderClockHands(theme: ClockTheme): string {
  // The hour hand: L = 110, with a slightly wider bulb.
  const hourHand = renderVuNeedleGeometry(110, 1.15, VU_ORANGE);

  // The minute hand: L = 168, to the arc of the scale.
  const minHand = renderVuNeedleGeometry(168, 1.0, VU_ORANGE);

  return `
    <!-- Rotating Hour Hand Group (VU Meter Needle Profile) -->
    <g id="clockHourHand" transform="rotate(0 0 0)">
      ${hourHand.shadow}
      ${hourHand.body}
    </g>

    <!-- Rotating Minute Hand Group (VU Meter Needle Profile) -->
    <g id="clockMinuteHand" transform="rotate(0 0 0)">
      ${minHand.shadow}
      ${minHand.body}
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
