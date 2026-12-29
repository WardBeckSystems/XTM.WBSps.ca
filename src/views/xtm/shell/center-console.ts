/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws the centre console: the phase LED row, the green plate or the McCurdy centre, the VFD (Vacuum Fluorescent Display) window, the buttons,
 * the knobs, and in the MXL (Media eXchange Layer) theme the plate with PHASE, the Lissajous meter and the Audio Flux Capacitor.
 *
 * Why: the centre console is the part between the two meter pairs. It is the same for all skins; CSS (Cascading Style Sheets) shows the
 * parts of each skin. The API (Application Programming Interface) card of its keys is in console-api.ts.
 * Used by: views/xtm/shell/build-shell.ts.
 */
import { DISPLAY_WINDOW, BUTTON_LEFT, BUTTON_WIDTH } from '../layout/wbs-layout';
import { MC_PHASE_WINDOW } from '../../../../SUB MODULE - Phase.WBSps.ca/web/skins/mccurdy/phase-window';
import { renderMcCurdyCenter } from '../skins/mccurdy/center';
import { renderPhaseLedRow } from '../../../../SUB MODULE - Phase.WBSps.ca/web/skins/wbs/phase-leds';
import { renderCenterPlate } from '../skins/wbs/center-plate';
import { renderButtons } from '../skins/wbs/buttons';
import { renderVintageWbsCenter } from '../skins/wbs/vintage-center';
import { renderMonitorKnob, HP_KNOB } from '../controls/monitor-knob';
import { renderDeskClock } from '../controls/desk-clock';
import { renderMxlPhaseMeter } from '../../../../SUB MODULE - Phase.WBSps.ca/web/mxl-phase';
import { renderMxlLissajous } from '../../../../SUB MODULE - Phase.WBSps.ca/web/mxl-lissajous';
import { registerApiHover } from '../../../app/api-hover';
import { consoleApi } from './console-api';

/** True after the first draw registered consoleApi with the API card. */
let hovering = false;

/**
 * The transform of the VFD in the MXL theme.
 * - MXL has a wider plain blue plate (user, 2026-12-05: "the left and right can compress together. and lisajouse goes
 *   center square 2RU tall").
 * - The Lissajous meter (SUB MODULE - Phase.WBSps.ca/web/mxl-lissajous.ts) stands in the middle, with the full height of the unit.
 * - PHASE, the COS φ meter (SUB MODULE - Phase.WBSps.ca/web/mxl-phase.ts), has the same size, at its left (user, 2026-12-05:
 *   "phase the same height and width as the others").
 * - At its right, the VFD at 0.68 is above the Audio Flux Capacitor.
 * - MONITOR and HP stand in the black margin at the left of the meters (css/themes/mxl.css). The keys are in a column
 *   at 0.55 in the margin at the right (user, 2026-12-05: "the buttons should be vertical now"; 2026-12-10: the margins).
 * - These meters exist only in MXL. The meter pairs move in to meet the plate (MXL_SHIFT).
 */
// 2026-12-10 (user: "the black areas left [and] right of the xtm: knobs on left, buttons on right, eye larger"): the
// keys and knobs move from the plate to the black margins on each side of the meters (x 0 … 156 and 3044 … 3200, the
// meters at MXL_SHIFT). The VFD is at the top of the right part of the plate; the eye fills the rest below it.
const MXL_VFD = 'translate(2008 47) scale(0.68) translate(-1600 -129)';
/** The column of keys in MXL: each key (the top of its label at y 192, its foot at 359) goes to MXL_KEY_Y[i]. */
const MXL_KEY_LEFT = 3122, MXL_KEY_SCALE = 0.55, MXL_KEY_TOPS = [16, 114, 212, 310];
/** Gives the transform of key b (index i) in the MXL column. */
const mxlKey = (keyName: string, keyIndex: number) =>
  `translate(${MXL_KEY_LEFT} ${MXL_KEY_TOPS[keyIndex]}) scale(${MXL_KEY_SCALE}) translate(${-((BUTTON_LEFT[keyName] ?? 1385) + BUTTON_WIDTH / 2)} -192)`;
/** The MXL plate: x 982 … 2218, with the Lissajous square (1402 … 1798) in its middle. */
const MXL_PLATE = 'M 994 4 H 2206 A 12 12 0 0 1 2218 16 V 404 A 12 12 0 0 1 2206 416 H 994 A 12 12 0 0 1 982 404 V 16 A 12 12 0 0 1 994 4 Z';

/**
 * Gives the SVG (Scalable Vector Graphics) of the centre console. The first call registers the API card of its keys.
 * Why: build-shell.ts draws it between the two meter pairs.
 */
export function renderCenterConsole(on: boolean): string {
  if (!hovering) { hovering = true; registerApiHover(consoleApi); }
  const mxl = document.body.classList.contains('theme-mxl');
  return `<g id="xtm_center_console" class="xtm-center-console">
        <!-- wireframe: what the pointer is over while the Lissajous stands in; under the controls, so that they take the clicks -->
        <rect class="wf-hover" x="1240" y="4" width="720" height="412" fill="transparent"/>
        <!-- Correlation Phase Row Assembly (translates down when meters expand) -->
        <g id="xtm_phase_row_assembly" class="xtm-phase-row-assembly" style="transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.3, 1);">
          ${MC_PHASE_WINDOW}

          <!-- Modern Ward-Beck Console Section (Ward-Beck.com); MXL: its plate, PHASE and the Lissajous meter -->
          ${mxl ? `<path d="${MXL_PLATE}" fill="#2654b4"/>${renderMxlPhaseMeter(on)}${renderMxlLissajous(on)}` : `<g class="wbs-modern-only">
            <text class="xt-deg" x="1390" y="48" font-size="16" font-weight="700" fill="#718096" text-anchor="middle">0°</text>
            ${renderPhaseLedRow()}
            <text class="xt-deg" x="1812" y="48" font-size="16" font-weight="700" fill="#718096" text-anchor="middle">180°</text>
          </g>`}
        </g>

        <!-- Center Controls Group (locks in place with preserved settings) -->
        <g id="xtm_center_controls_group" class="xtm-center-controls-group" style="transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.3, 1), opacity 0.3s ease;">
          <g class="wbs-modern-only">
            <!-- Center Console Signature Solid Green Plate Stencil (Borders just the shape with scalloped notches) -->
            ${mxl ? '' : renderCenterPlate()}

            <!-- Center VFD Dot-Matrix Display Cutout Window -->
            <g${mxl ? ` transform="${MXL_VFD}"` : ''}>
            <rect class="wbs-only" x="${DISPLAY_WINDOW.left}" y="${DISPLAY_WINDOW.top}" width="${DISPLAY_WINDOW.width}" height="${DISPLAY_WINDOW.height}" rx="6" fill="#040605" stroke="#052e16" stroke-width="2.5"/>
            <g class="wbs-only" id="xvfd_group" ${on ? 'filter="url(#xglow)"' : ''}></g>
            </g>
          </g>

          <!-- McCurdy Centre Console Section (McCurdyRadio.ca / .com) -->
          ${renderMcCurdyCenter()}

          <!-- Vintage Ward-Beck Console Section (Ward-Beck.ca - DR Vernier Dial, Skirted Knob, AC Lamp) -->
          ${renderVintageWbsCenter(on)}

          <!-- Mode & Source / Up & Down Front-Panel Buttons -->
          ${mxl ? renderButtons(mxlKey, true) : renderButtons()}

          <!-- MXL: the Audio Flux Capacitor under the VFD: the meters' Left and Right (the lit input's ring, channels 1 and 2), 330
               square, the plate's right part to itself (user, 2026-12-10: "eye larger and the eye should be displaying the
               Left and Right of the xtm"); drawn by app.ts through the data view's drawEyeFor -->
          ${mxl ? '<foreignObject class="xtm-mxl-eye" x="1843" y="84" width="330" height="330"><canvas xmlns="http://www.w3.org/1999/xhtml" id="xtmMxlEye" width="660" height="660" style="width:100%;height:100%;display:block"></canvas></foreignObject>' : ''}

          <!-- MONITOR level knob beside the input selector (only while the Audio Tap is online) -->
          ${renderMonitorKnob()}
          <!-- HP knob opposite it: the headphones on Cue/HP (the TAP's M475A headphone feed, /api/headphones) -->
          ${renderMonitorKnob(HP_KNOB)}
          <!-- MXL: the tiny LEITCH desk clock under the knobs, blue face, swivels 10° each way (controls/desk-clock.ts) -->
          ${mxl ? renderDeskClock() : ''}

          <!-- Lock Indicator Badge displayed when middle section locks into place -->
          <g id="xtm_center_locked_badge" class="xtm-center-locked-badge" style="opacity: 0; pointer-events: none; transition: opacity 0.3s ease;">
            <rect x="1540" y="8" width="120" height="26" rx="13" fill="#090b0e" stroke="#22c55e" stroke-width="1.4" opacity="0.95"/>
            <path d="M 1558 21 L 1558 18 A 4 4 0 0 1 1566 18 L 1566 21 M 1556 21 L 1568 21 A 1.2 1.2 0 0 1 1569.2 22.2 L 1569.2 28.8 A 1.2 1.2 0 0 1 1568 30 L 1556 30 A 1.2 1.2 0 0 1 1554.8 28.8 L 1554.8 22.2 A 1.2 1.2 0 0 1 1556 21 Z" fill="none" stroke="#22c55e" stroke-width="1.3"/>
            <text x="1606" y="25" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="11" font-weight="800" fill="#22c55e" text-anchor="middle" letter-spacing="1.5">LOCKED</text>
          </g>
        </g>

        <!-- Wireframe: a Lissajous meter stands over the controls, which come back under the pointer (user, 2026-12-25:
             "this should fade away and a lisajous should fade in to replace it"). css/themes/wireframe.css shows it. -->
        ${mxl ? '' : `<g class="wf-lissajous-unit"><g class="wf-lissajous" pointer-events="none">${renderMxlLissajous(on)}</g></g>`}
      </g>`;
}
