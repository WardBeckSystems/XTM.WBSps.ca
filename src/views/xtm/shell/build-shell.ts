/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Builds the base SVG (Scalable Vector Graphics) of the XTM-4 front panel (both skins, all four meters).
 *
 * Why: the view builds the whole panel again when the power, the lamp or the style changes. This file puts the
 * parts (definitions, canvas, frames, meters, centre console) in their order.
 * Used by: views/xtm-view.ts.
 */
import { VIEW_WIDTH, VIEW_HEIGHT, METER_CENTRES_LEFT, METER_CENTRE_TOP } from '../layout/wbs-layout';
import { SHELL_DEFINITIONS } from './defs';
import { renderCenterConsole } from './center-console';
import { renderMeterShell } from '../meter/meter-shell';
import { renderMcCurdyPanel } from '../skins/mccurdy/panel';
import { renderWbsCanvas, CHANNEL_A_FRAME, CHANNEL_B_FRAME, MXL_SHIFT } from '../skins/wbs/frames';

/** The settings of the model that change the shell. Why: the view gives them from the model. */
export interface ShellOptions {
  power: boolean;
  dialLamp: string;
  dialBackground?: string;
  ppmLamp?: string;
  ppmDialBackground?: string;
  meterStyle: string;
  ppmStandard: string;
}

/** Gives the SVG of the whole panel. Why: the view puts it into its container. */
export function buildShellSvg(options: ShellOptions): string {
  const on = options.power;
  const dialBackground = options.dialBackground || 'auto';
  const ppmLamp = options.ppmLamp || 'unlit';
  const ppmDialBackground = options.ppmDialBackground || 'auto';
  // MXL (Media eXchange Layer): no channel frames. The meters stand evenly on each side of the centre unit (skins/wbs/frames.ts). A wrapper group
  // holds the move, so the meter keeps its own coordinates (the needles around `METER_CENTRES_LEFT`, the copies of meter 0 in meterArt).
  const mxl = document.body.classList.contains('theme-mxl');
  // British Ward Beck: VU (Volume Unit) VU PPM (Peak Programme Meter) PPM across the desk (user, 2026-12-13: "in the BWB mode the meters should sit like this",
  // "VU VU PPM PPM"): meter 1 (PPM A) and meter 2 (VU B) trade places, by the same wrapper group as MXL's move.
  // The four stand with the same 50 between each and at the ends, the centre unit (580) between the pairs (user,
  // 2026-12-13: "the meters all 4 should be centered equal space between them"): centres 340, 970, 2230, 2860.
  const ukShift = document.body.classList.contains('theme-wbs-uk') ? [340 - METER_CENTRES_LEFT[0]!, 2230 - METER_CENTRES_LEFT[1]!, 970 - METER_CENTRES_LEFT[2]!, 2860 - METER_CENTRES_LEFT[3]!] : null;
  /** Gives one meter shell (VU or PPM), in the shift group when the theme moves the meters (MXL, British Ward Beck). */
  const meter = (id: number, fallbackLeft: number, kind: 'vu' | 'ppm') => {
    const lamp = kind === 'ppm' ? ppmLamp : options.dialLamp;
    const background = kind === 'ppm' ? ppmDialBackground : dialBackground;
    const meterMarkup = renderMeterShell(id, METER_CENTRES_LEFT[id] ?? fallbackLeft, METER_CENTRE_TOP, kind, on, lamp, kind === 'ppm', options.meterStyle, options.ppmStandard, background);
    const shift = mxl ? MXL_SHIFT[id] ?? 0 : ukShift ? ukShift[id] ?? 0 : null;
    return shift === null ? meterMarkup : `<g class="xtm-mxl-shift" transform="translate(${shift} 0)">${meterMarkup}</g>`;
  };

  return `<svg class="xtm-master-panel" id="xtm_master_panel" viewBox="0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}" role="img" aria-label="Ward-Beck Systems XTM Master Visualizer" style="width:100%;display:block;border-radius:0">
      ${SHELL_DEFINITIONS}

      <!-- Seamless Borderless Canvas -->
      ${renderWbsCanvas()}
      ${renderMcCurdyPanel()}

      <!-- Channel A Signature Green Console Frame -->
      <g id="xtm_channel_a_frame" class="xtm-channel-frame">
        ${mxl ? '' : CHANNEL_A_FRAME}
      </g>

      <!-- Channel A Pair: Meter 0 (VU) + Meter 1 (PPM) -->
      ${meter(0, 373, 'vu')}
      ${meter(1, 1002, 'ppm')}

      <!-- Center Console Section -->
      ${renderCenterConsole(on)}

      <!-- Channel B Signature Green Console Frame -->
      <g id="xtm_channel_b_frame" class="xtm-channel-frame">
        ${mxl ? '' : CHANNEL_B_FRAME}
      </g>

      <!-- Channel B Pair: Meter 2 (VU) + Meter 3 (PPM) -->
      ${meter(2, 2198, 'vu')}
      ${meter(3, 2827, 'ppm')}
    </svg>`;
}
