/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The McCurdy Radio vintage chrome bat-handle toggle switch:
 * - A chrome hexagonal nut, a round bushing and a chamfer ring.
 * - A tapered chrome bat handle with a highlight at the tip.
 * - Silkscreen labels for the positions (for example `MTR` / CAL / MON or IN / OUT).
 * The drawing follows the McCurdy SA14023 Extended Range Meter.
 *
 * Why: the dual-channel centre and the style guide show the same switch.
 * Used by: controls/mccurdy-dual-channel-center.ts, controls/index.ts, styleguide/controls.ts.
 */

/** The options of the toggle switch (all optional). Why: the callers change only the position, the labels or the colour. */
export interface McCurdyToggleOptions {
  cx?: number;
  cy?: number;
  angleDegrees?: number;      // -24° = up/left (`MTR`), 0° = centre (CAL), +24° = down/right (MON)
  topLabel?: string;
  midLabel?: string;
  botLabel?: string;
  color?: string;
}

/** Gives the SVG (Scalable Vector Graphics) of the toggle switch. Why: angleDegrees shows the position of the switch. */
export function renderMcCurdyToggleSwitch(options: McCurdyToggleOptions = {}): string {
  const {
    cx: centreLeft = 0,
    cy: centreTop = 0,
    angleDegrees: angleDegrees = -24,
    topLabel = 'MTR',
    midLabel = 'CAL',
    botLabel = 'MON',
    color = '#edeae0'
  } = options;

  return `
    <g class="mccurdy-toggle-switch-stick" transform="translate(${centreLeft}, ${centreTop})" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="700">
      <!-- Top / Mid / Bottom Silkscreen Labels -->
      ${topLabel ? `<text x="0" y="-32" font-size="8.5" fill="${color}" text-anchor="middle" letter-spacing="0.4">${topLabel}</text>` : ''}
      ${midLabel ? `<text x="14" y="3" font-size="7.5" fill="${color}" fill-opacity="0.65" text-anchor="start" letter-spacing="0.3">${midLabel}</text>` : ''}
      ${botLabel ? `<text x="0" y="34" font-size="8.5" fill="${color}" text-anchor="middle" letter-spacing="0.4">${botLabel}</text>` : ''}

      <!-- Chrome Hex Bushing & Mounting Nut -->
      <polygon points="0,-10 8.6,-5 8.6,5 0,10 -8.6,5 -8.6,-5" fill="url(#chromeMetalGrad)" stroke="#1a252f" stroke-width="1.1" />
      <circle cx="0" cy="0" r="7.5" fill="url(#chromeMetalGrad)" stroke="#1a252f" stroke-width="0.9" />
      <circle cx="0" cy="0" r="4.5" fill="#4a525d" stroke="#1f2328" stroke-width="0.8" />

      <!-- Chrome Bat-Handle Lever Stick -->
      <g transform="rotate(${angleDegrees.toFixed(1)})">
        <!-- Drop Shadow / Ambient Occlusion under Lever -->
        <line x1="1" y1="1" x2="1" y2="-21" stroke="#0f171e" stroke-width="4.8" stroke-linecap="round" opacity="0.6" />
        <!-- Main Chrome Tapered Shaft -->
        <line x1="0" y1="0" x2="0" y2="-20" stroke="#dce1e8" stroke-width="4.5" stroke-linecap="round" />
        <!-- Central Specular Highlight Core -->
        <line x1="0" y1="0" x2="0" y2="-20" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.85" />
        <!-- Dark Chamfer Edge Accent -->
        <line x1="-1.6" y1="0" x2="-1.6" y2="-19" stroke="#5a6068" stroke-width="0.8" stroke-linecap="round" />
        <!-- Chrome Ball Tip -->
        <circle cx="0" cy="-20" r="2.8" fill="#f8fafc" stroke="#6b7280" stroke-width="0.6" />
      </g>
    </g>`;
}
