/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The McCurdy Radio dual-knob section (Model 023 / SA14023). It has:
 * 1. The 31-step main attenuator knob with two scales (11.25° and 2 decibels for each click).
 * 2. The 2-position range switch (-50 TO +10 and -30 TO +30).
 * Silkscreen guide lines connect the detents of the range switch to the two scales.
 *
 * Why: the knob and the switch are one assembly on the McCurdy Extended Range Level Meter. This file puts the two
 * parts together; each part has its own file.
 * Used by: controls/index.ts.
 */

import { renderMcCurdyDualScale, renderMcCurdyAttenuatorKnob } from './mccurdy-attenuator';
import { renderMcCurdyRangeSwitch } from './mccurdy-range-switch';

/** The options of the dual-knob section (all optional). Why: the callers change only some positions or states. */
export interface McCurdyDualKnobsOptions {
  mainCx?: number;
  mainCy?: number;
  rangeCx?: number;
  rangeCy?: number;
  stepIndex?: number;      // 0..30 (default 15 = the 0 decibels / -20 decibels reference)
  isHighRange?: boolean;   // false = -50 to +10 (outer scale), true = -30 to +30 (inner scale)
  color?: string;
}

/** Gives the SVG (Scalable Vector Graphics) of the dual-knob section. Why: the McCurdy skin shows the attenuator and its range switch together. */
export function renderMcCurdyDualKnobs(options: McCurdyDualKnobsOptions = {}): string {
  const {
    mainCx: mainCentreLeft = 312,
    mainCy: mainCentreTop = 96,
    rangeCx: rangeCentreLeft = 312,
    rangeCy: rangeCentreTop = 226,
    stepIndex = 15,
    isHighRange = false,
    color = '#edeae0'
  } = options;

  // The angle of the attenuator: 31 detents in 337.5° (11.25° for each step).
  // Step 15 = -90° (9 o'clock).
  const angleDegrees = -258.75 + stepIndex * 11.25;

  return `
    <g class="mccurdy-dual-knobs-section" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif">
      <!-- 1. Silkscreen Dual-Concentric Scale Ring around Main Attenuator -->
      ${renderMcCurdyDualScale(mainCentreLeft, mainCentreTop, isHighRange ? 'high' : 'low', color)}

      <!-- 2. Main 31-Step Fluted Attenuator Knob -->
      ${renderMcCurdyAttenuatorKnob(mainCentreLeft, mainCentreTop, angleDegrees)}

      <!-- 3. 2-Position Range Switch & Interconnecting Routing Lines -->
      ${renderMcCurdyRangeSwitch(rangeCentreLeft, rangeCentreTop, isHighRange, color)}
    </g>`;
}
