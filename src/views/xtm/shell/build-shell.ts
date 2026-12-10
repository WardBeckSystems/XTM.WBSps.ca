/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** Complete base SVG shell for the XTM-4 front panel (both skins, all four meters). */
import { VW, VH, MX, MYc } from '../layout/wbs-layout';
import { SHELL_DEFS } from './defs';
import { renderCenterConsole } from './center-console';
import { renderMeterShell } from '../meter/meter-shell';
import { renderMcCurdyPanel } from '../skins/mccurdy/panel';
import { renderWbsCanvas, CHANNEL_A_FRAME, CHANNEL_B_FRAME, MXL_SHIFT } from '../skins/wbs/frames';

export interface ShellOptions {
  power: boolean;
  dialLamp: string;
  dialBg?: string;
  ppmLamp?: string;
  ppmDialBg?: string;
  meterStyle: string;
  ppmStandard: string;
}

export function buildShellSvg(o: ShellOptions): string {
  const on = o.power;
  const dialBg = o.dialBg || 'auto';
  const ppmLamp = o.ppmLamp || 'unlit';
  const ppmDialBg = o.ppmDialBg || 'auto';
  // MXL: no channel frames; the meters sit evenly either side of the centre unit (skins/wbs/frames.ts). A wrapper carries the move, so
  // the meter keeps its own coordinates (needles about MX, meterArt's copies of meter 0)
  const mxl = document.body.classList.contains('theme-mxl');
  const meter = (id: number, fallbackX: number, kind: 'vu' | 'ppm') => {
    const lamp = kind === 'ppm' ? ppmLamp : o.dialLamp;
    const bg = kind === 'ppm' ? ppmDialBg : dialBg;
    const m = renderMeterShell(id, MX[id] ?? fallbackX, MYc, kind, on, lamp, kind === 'ppm', o.meterStyle, o.ppmStandard, bg);
    return mxl ? `<g class="xtm-mxl-shift" transform="translate(${MXL_SHIFT[id] ?? 0} 0)">${m}</g>` : m;
  };

  return `<svg class="xtm-master-panel" id="xtm_master_panel" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Ward-Beck Systems XTM Master Visualizer" style="width:100%;display:block;border-radius:0">
      ${SHELL_DEFS}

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
