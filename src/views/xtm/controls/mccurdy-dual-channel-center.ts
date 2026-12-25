/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The centre section of the McCurdy dual-channel 19" 2U panel.
 * The source is wbs_mccurdy_dual_channel_19_2u_metering_panel.html:
 * - A thin frame of folded sheet metal.
 * - The 31-step attenuator knob with two concentric scales (14 flutes, grooves, yellow cap, hollow triangle pointer).
 * - The chrome bat-handle toggle switch at the upper right.
 * - The 2-position range switch (-50 TO +10 and -30 TO +30) below the knob, with its guide lines.
 * - The blue "1 INPUT 2" block of two phone jacks. The jacks are the MODE and SOURCE buttons.
 *
 * Why: the McCurdy centre console shows these parts as one panel. This file puts the parts together.
 * Used by: controls/index.ts.
 */

import { renderMcCurdyDualScale, renderMcCurdyAttenuatorKnob } from './mccurdy-attenuator';
import { renderMcCurdyRangeSwitch } from './mccurdy-range-switch';
import { renderMcCurdyToggleSwitch } from './mccurdy-toggle-switch';

/** The options of the dual-channel centre (all optional). Why: the callers change only some positions or states. */
export interface DualChannelCenterOptions {
  cx?: number;
  cy?: number;
  stepIndex?: number;      // 0..30 (default 15 = the 0 decibels / -20 decibels reference)
  isHighRange?: boolean;   // false = -50 to +10 (outer scale), true = -30 to +30 (inner scale)
  toggleAngle?: number;    // -24° = `MTR`, 0° = CAL, +24° = MON
  color?: string;
}

/** Gives the SVG (Scalable Vector Graphics) of the dual-channel centre section. Why: the McCurdy skin shows it between the two meter pairs. */
export function renderMcCurdyDualChannelCenter(options: DualChannelCenterOptions = {}): string {
  const {
    cx: centreLeft = 760,
    cy: centreTop = 130,
    stepIndex = 15,
    isHighRange = false,
    toggleAngle = -24,
    color = '#edeae0'
  } = options;

  // Left column, top: the 31-step attenuator knob.
  const knobCentreLeft = centreLeft - 74;
  const knobCentreTop = centreTop - 36;

  // Left column, bottom: the 2-position range switch, below the big knob.
  const rangeCentreLeft = knobCentreLeft;
  const rangeCentreTop = knobCentreTop + 130;

  // Right column, top: the chrome bat-handle toggle switch.
  const stickCentreLeft = centreLeft + 88;
  const stickCentreTop = centreTop - 36;

  // The angle of the attenuator rotor.
  const angleDegrees = -258.75 + stepIndex * 11.25;

  return `
    <g class="mccurdy-dual-channel-center" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif">
      <!-- Folded Sheet Metal Bezel Frame -->
      <rect x="${centreLeft - 184}" y="${centreTop - 112}" width="368" height="226" rx="6" fill="none" stroke="${color}" stroke-width="0.9" stroke-opacity="0.32" />

      <!-- Silkscreen Dual-Concentric Scale around Attenuator -->
      ${renderMcCurdyDualScale(knobCentreLeft, knobCentreTop, isHighRange ? 'high' : 'low', color)}

      <!-- 31-Step Detailed Attenuator Knob -->
      ${renderMcCurdyAttenuatorKnob(knobCentreLeft, knobCentreTop, angleDegrees)}

      <!-- 2-Position Range Switch Cluster (Positioned Directly BELOW the Big Knob) -->
      ${renderMcCurdyRangeSwitch(rangeCentreLeft, rangeCentreTop, isHighRange, color)}

      <!-- Chrome Bat-Handle Toggle Switch / Stick (Upper Right) -->
      ${renderMcCurdyToggleSwitch({ cx: stickCentreLeft, cy: stickCentreTop, angleDegrees: toggleAngle, topLabel: 'MTR', midLabel: 'CAL', botLabel: 'MON', color })}

      <!-- Blue 1 INPUT 2 Dual Phone Jack Block (Lower Right) -->
      <g id="blue-input-jack-block" transform="translate(${centreLeft + 18}, ${centreTop + 32})">
        <rect x="0" y="0" width="140" height="70" rx="5" fill="url(#blueJackPanelGrad)" stroke="#163b59" stroke-width="1.4" />
        <line x1="2" y1="1.5" x2="138" y2="1.5" stroke="#7ac0f5" stroke-width="0.9" stroke-opacity="0.7" />

        <!-- Header Labels: 1   INPUT   2 -->
        <text x="35" y="16" font-size="9.5" font-weight="700" fill="#091624" text-anchor="middle">1</text>
        <text x="70" y="16" font-size="9.2" font-weight="700" fill="#091624" text-anchor="middle" letter-spacing="0.5">INPUT</text>
        <text x="105" y="16" font-size="9.5" font-weight="700" fill="#091624" text-anchor="middle">2</text>

        <!-- Jack 1 -->
        <g class="xtm-btn mc-jack" data-btn="MODE" style="cursor:pointer" role="button" tabindex="0" aria-label="MODE" transform="translate(35, 42)">
          <circle cx="0" cy="0" r="17" fill="url(#chromeMetalGrad)" stroke="#152636" stroke-width="1.1" />
          <circle cx="0" cy="0" r="11" fill="#1b242e" stroke="#0a121a" stroke-width="0.9" />
          <circle cx="0" cy="0" r="6" fill="#06090c" />
        </g>

        <!-- Jack 2 -->
        <g class="xtm-btn mc-jack" data-btn="SOURCE" style="cursor:pointer" role="button" tabindex="0" aria-label="SOURCE" transform="translate(105, 42)">
          <circle cx="0" cy="0" r="17" fill="url(#chromeMetalGrad)" stroke="#152636" stroke-width="1.1" />
          <circle cx="0" cy="0" r="11" fill="#1b242e" stroke="#0a121a" stroke-width="0.9" />
          <circle cx="0" cy="0" r="6" fill="#06090c" />
        </g>
      </g>
    </g>`;
}
