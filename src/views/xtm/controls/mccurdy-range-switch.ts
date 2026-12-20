/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The McCurdy Radio 2-position range switch (Model 023 / SA14023):
 * - A small light-grey skirt and a yellow cap.
 * - Two positions: -35° (-50 TO +10) and +35° (-30 TO +30).
 * - Silkscreen lines connect the detents of the switch to the two scales.
 *
 * Why: the dual-knob section, the dual-channel centre and the style guide show the same switch.
 * Used by: controls/mccurdy-dual-knobs.ts, controls/mccurdy-dual-channel-center.ts, controls/index.ts,
 * styleguide/controls.ts.
 */

/** Gives the SVG (Scalable Vector Graphics) of the range switch at `centreLeft`, `centreTop`. Why: isHighRange selects the position and lights its label. */
export function renderMcCurdyRangeSwitch(centreLeft: number, centreTop: number, isHighRange = false, color = '#edeae0'): string {
  const font = `font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`;
  const angleDegrees = isHighRange ? 35 : -35;
  const activeColor = '#facc15';

  return `
    <g class="mccurdy-range-switch-assembly">
      <!-- RANGE SWITCH Header & Position Labels (Positioned Directly Below the Big Knob) -->
      <g ${font} font-weight="700">
        <text x="${centreLeft}" y="${centreTop - 54}" font-size="11.5" fill="${color}" text-anchor="middle" letter-spacing="0.8">RANGE SWITCH</text>
        <text x="${centreLeft - 48}" y="${centreTop - 38}" font-size="10.8" fill="${!isHighRange ? activeColor : color}" fill-opacity="${!isHighRange ? '1' : '0.5'}" text-anchor="middle" letter-spacing="0.5">-50 TO +10</text>
        <text x="${centreLeft + 48}" y="${centreTop - 38}" font-size="10.8" fill="${isHighRange ? activeColor : color}" fill-opacity="${isHighRange ? '1' : '0.5'}" text-anchor="middle" letter-spacing="0.5">-30 TO +30</text>

        <!-- Silkscreened Routing Lines Going UP into the Dual Scales Above -->
        <path d="M ${centreLeft - 16},${centreTop - 22} L ${centreLeft - 24},${centreTop - 32} L ${centreLeft - 38},${centreTop - 32} A 18,18 0 0 1 ${centreLeft - 50},${centreTop - 48} L ${centreLeft - 50},${centreTop - 68}"
              fill="none" stroke="${!isHighRange ? activeColor : color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
              stroke-opacity="${!isHighRange ? '1' : '0.45'}" />
        <path d="M ${centreLeft + 16},${centreTop - 22} L ${centreLeft + 24},${centreTop - 32} L ${centreLeft + 36},${centreTop - 32} A 18,18 0 0 0 ${centreLeft + 34},${centreTop - 48} L ${centreLeft + 34},${centreTop - 68}"
              fill="none" stroke="${isHighRange ? activeColor : color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
              stroke-opacity="${isHighRange ? '1' : '0.45'}" />
      </g>

      <!-- Knob Body Assembly -->
      <g filter="url(#smallKnobShadow)">
        <circle cx="${centreLeft}" cy="${centreTop}" r="32" fill="url(#lightGreySkirt)" stroke="#8c8a81" stroke-width="1.1" />
        <circle cx="${centreLeft}" cy="${centreTop}" r="24" fill="none" stroke="#9e9b91" stroke-width="0.9" />

        <!-- Parallax Rotor -->
        <g transform="translate(${(centreLeft - 2.2).toFixed(1)}, ${(centreTop + 3.2).toFixed(1)})">
          <g transform="rotate(${angleDegrees})">
            <!-- Small Barrel Body (r=22) -->
            <circle cx="0" cy="0" r="22" fill="url(#lightGreyBarrel)" stroke="#68665f" stroke-width="1.0" />
            <line x1="0" y1="-17" x2="0" y2="-23" stroke="#42413d" stroke-width="2.0" stroke-linecap="round" />

            <!-- Yellow Bezel & Cap (r=18 / 15.5) -->
            <g transform="translate(-1.2, 1.8)">
              <circle cx="0" cy="0" r="18" fill="url(#yellowRimGrad)" stroke="#8a6c08" stroke-width="1.0" />
              <circle cx="0" cy="0" r="15.5" fill="url(#yellowCapGrad)" stroke="#9c7a0b" stroke-width="1.0" />
              <!-- Hollow Black Triangle Pointer -->
              <polygon points="0,-15 -5,8 5,8" fill="none" stroke="#161719" stroke-width="2.0" stroke-linejoin="round" />
            </g>
          </g>
        </g>
      </g>
    </g>`;
}
