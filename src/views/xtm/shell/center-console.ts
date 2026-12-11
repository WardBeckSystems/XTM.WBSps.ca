/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** Centre console: phase LED row, green plate / McCurdy centre, VFD window and buttons. */
import { DISP, BX, BW } from '../layout/wbs-layout';
import { MC_PHASE_WINDOW } from '../../../../Phase.WBSps.ca/web/skins/mccurdy/phase-window';
import { renderMcCurdyCenter } from '../skins/mccurdy/center';
import { renderPhaseLedRow } from '../../../../Phase.WBSps.ca/web/skins/wbs/phase-leds';
import { renderCenterPlate } from '../skins/wbs/center-plate';
import { renderButtons } from '../skins/wbs/buttons';
import { renderVintageWbsCenter } from '../skins/wbs/vintage-center';
import { renderMonitorKnob, HP_KNOB } from '../controls/monitor-knob';
import { renderMxlPhaseMeter } from '../../../../Phase.WBSps.ca/web/mxl-phase';
import { renderMxlLissajous } from '../../../../Phase.WBSps.ca/web/mxl-lissajous';
import { registerApiHover, type ApiTarget } from '../../../app/api-hover';
import type { XtmModel } from '../../../models/xtm-model';
import type { WebRouter } from '../../../../WebRouter/src';

/**
 * The console's keys and knobs for the card a resting pointer opens (src/app/api-hover.ts). They are the
 * meter's own (LOCAL: the page's audio and display), but for ▲/▼ on the POD-33 while its tone plays, which
 * the TAP's /api/test_tone follows. The MONITOR and HP knobs speak for themselves (controls/monitor-knob.ts).
 */
let hovering = false;
const dB = (v: number) => `${v > 0 ? '+' : ''}${v} dB`;
const isMc = () => document.body.classList.contains('theme-mccurdy') || document.body.classList.contains('theme-mccurdy-dark');

function consoleApi(el: Element): ApiTarget | null {
  if (!el.closest('#xtm_center_console')) return null;
  const knob = el.matches('#instrument-knob, #mccurdy-vintage-knob-assembly');
  const btn = knob ? null : el.matches('[data-btn]') ? el.getAttribute('data-btn') : null;
  if (!knob && !btn) return null;
  const m = (window as unknown as { xtmCtx?: { model?: XtmModel } }).xtmCtx?.model;
  const router = (window as unknown as { xtmWebRouter?: WebRouter | null }).xtmWebRouter;
  const module = 'XTM-4 meter';
  const does = 'The meter\'s front panel: mode, input, reference sensitivity';
  // what the key does, from the console: the front panel's own handler (src/app/model-bindings.ts)
  const press = knob ? 'UP' : btn;
  const local = (control: string, value: string, range: string, path: string): ApiTarget =>
    ({ module, does, control, value, range, method: 'LOCAL', path, js: `xtmCtx.view.onButtonPressed('${press}')` });
  if (!m) return null;
  const on = m.power;

  // ▲ / ▼ and the sensitivity knobs: the reference level, or the POD-33's level in POD-33 mode
  const step = (dir: 1 | -1, control: string, extra = ''): ApiTarget => {
    if (isMc() && m.mode !== 'S') {
      return local(control, dB(m.getMcCurdySensitivityDb()), `RANGE ${m.mcRangeMode}: the 31-step attenuator, 2 dB a step${extra}`, 'the meter\'s sensitivity');
    }
    if (m.mode === 'S' && router) {
      const c = router.pod33Config;
      const levelDb = Math.max(-40, Math.min(0, Math.round(c.levelDb) + dir));
      const range = `level_db: -40 … 0 dBFS, 1 dB a step${extra}`;
      if (router.pod33Engaged) {
        return { module: 'POD-33 tone generator', does: 'The XTM-4\'s TEST GEN: the POD-33 output being played (▲/▼ = level)', control, value: `${c.levelDb} dBFS`, range,
          method: 'POST', path: '/api/test_tone',
          body: { freq: c.freq, freq_r: c.freqR ?? null, level_db: levelDb, channel: c.channelMode, beep_hz: c.beep ?? 0, beep_left: !!c.beepLeft, pps: c.pps ?? 0, restart: true },
          read: '/api/test_tone → level_db' };
      }
      return local(control, `${c.levelDb} dBFS`, range, 'the POD-33\'s level (sent to the TAP\'s /api/test_tone while its tone plays)');
    }
    const lvl = m.mode === 'D' ? m.d.lvl : m.a.lvl;
    return local(control, dB(m.lvlDb(lvl)), `-60 … +30 dB, 1 dB a step${extra}`, `the ${m.mode === 'D' ? 'SYST OUT' : 'CARD IN'} reference sensitivity`);
  };

  if (knob) return step(1, 'SENSITIVITY', '; drag or scroll to turn, Ctrl-click: 0 dB');
  if (btn === 'UP') return step(1, '▲ UP', '; held: repeats');
  if (btn === 'DOWN') return step(-1, '▼ DOWN', '; held: repeats');
  if (btn === 'MODE' || btn === 'RACKS') return local(btn === 'MODE' ? 'MODE' : 'AC', 'the next rack', 'the footer\'s views in order, round to the first', 'steps the racks below the meters');
  if (btn === 'SOURCE') {
    const n = on ? m.getSelectedInput() : 0;
    return local('SOURCE', n ? `INPUT ${n}` : 'none', 'INPUT 1 → 2 → 3 → 4, the empty ones skipped', 'steps the INPUT keys (the router\'s MTR 1-4)');
  }
  if (btn === 'TOGGLE_AUTORANGE') return local('AUTO', m.autoRange ? 'on' : 'off', 'on | off', 'auto-ranging of the meter\'s sensitivity');
  const n = /^INPUT_(\d)$/.exec(btn ?? '')?.[1];
  if (n) {
    return local(el.getAttribute('aria-label') ?? `INPUT ${n}`, el.getAttribute('aria-pressed') === 'true' ? 'on' : 'off',
      'one at a time; hold or right-click: choose; Ctrl-click: a new pick', `plays what the router routes to MTR ${n}`);
  }
  return null;
}

/**
 * MXL: a wider plain blue plate (user, 2026-12-05: "the left and right can compress together. and lisajouse goes
 * center square 2RU tall"). The Lissajous meter (meter/mxl-lissajous.ts) stands in the middle, the unit's full
 * height; PHASE, the COS φ meter (meter/mxl-phase.ts), as big beside it on the left (user, 2026-12-05: "phase the
 * same height and width as the others"). Right of it the VFD at 0.68 over the Audio Eye; MONITOR and HP stand
 * in the black margin left of the meters (css/themes/mxl.css), the keys in a column in the margin right of them at
 * 0.55 (user, 2026-12-05: "the buttons should be vertical now"; 2026-12-10: the margins). The meters only exist in MXL; the meter pairs pull in to meet the plate (MXL_SHIFT).
 */
// 2026-12-10 (user: "the black areas left [and] right of the xtm: knobs on left, buttons on right, eye larger"): the
// keys and knobs leave the plate for the black margins either side of the meters (x 0 … 156 and 3044 … 3200, the
// meters at MXL_SHIFT); the VFD tops the plate's right part and the eye fills the rest below it
const MXL_VFD = 'translate(2008 47) scale(0.68) translate(-1600 -129)';
/** the keys' column: each key (its label's top at y 192, the key's foot at 359) set at MXL_KEY_Y[i] */
const MXL_KEY_X = 3122, MXL_KEY_S = 0.55, MXL_KEY_Y = [16, 114, 212, 310];
const mxlKey = (b: string, i: number) =>
  `translate(${MXL_KEY_X} ${MXL_KEY_Y[i]}) scale(${MXL_KEY_S}) translate(${-((BX[b] ?? 1385) + BW / 2)} -192)`;
/** the plate: x 982 … 2218, the Lissajous square (1402 … 1798) in its middle */
const MXL_PLATE = 'M 994 4 H 2206 A 12 12 0 0 1 2218 16 V 404 A 12 12 0 0 1 2206 416 H 994 A 12 12 0 0 1 982 404 V 16 A 12 12 0 0 1 994 4 Z';

export function renderCenterConsole(on: boolean): string {
  if (!hovering) { hovering = true; registerApiHover(consoleApi); }
  const mxl = document.body.classList.contains('theme-mxl');
  return `<g id="xtm_center_console" class="xtm-center-console">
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
            <rect class="wbs-only" x="${DISP.x}" y="${DISP.y}" width="${DISP.w}" height="${DISP.h}" rx="6" fill="#040605" stroke="#052e16" stroke-width="2.5"/>
            <g class="wbs-only" id="xvfd_group" ${on ? 'filter="url(#xglow)"' : ''}></g>
            </g>
          </g>

          <!-- McCurdy Centre Console Section (McCurdyRadio.ca / .com) -->
          ${renderMcCurdyCenter()}

          <!-- Vintage Ward-Beck Console Section (Ward-Beck.ca - DR Vernier Dial, Skirted Knob, AC Lamp) -->
          ${renderVintageWbsCenter(on)}

          <!-- Mode & Source / Up & Down Front-Panel Buttons -->
          ${mxl ? renderButtons(mxlKey, true) : renderButtons()}

          <!-- MXL: the Audio Eye under the VFD: the meters' Left and Right (the lit input's ring, channels 1 and 2), 330
               square, the plate's right part to itself (user, 2026-12-10: "eye larger and the eye should be displaying the
               Left and Right of the xtm"); drawn by app.ts through the data view's drawEyeFor -->
          ${mxl ? '<foreignObject class="xtm-mxl-eye" x="1843" y="84" width="330" height="330"><canvas xmlns="http://www.w3.org/1999/xhtml" id="xtmMxlEye" width="660" height="660" style="width:100%;height:100%;display:block"></canvas></foreignObject>' : ''}

          <!-- MONITOR level knob beside the input selector (only while the Audio Tap is online) -->
          ${renderMonitorKnob()}
          <!-- HP knob opposite it: the headphones on Cue/HP (the TAP's M475A headphone feed, /api/headphones) -->
          ${renderMonitorKnob(HP_KNOB)}

          <!-- Lock Indicator Badge displayed when middle section locks into place -->
          <g id="xtm_center_locked_badge" class="xtm-center-locked-badge" style="opacity: 0; pointer-events: none; transition: opacity 0.3s ease;">
            <rect x="1540" y="8" width="120" height="26" rx="13" fill="#090b0e" stroke="#22c55e" stroke-width="1.4" opacity="0.95"/>
            <path d="M 1558 21 L 1558 18 A 4 4 0 0 1 1566 18 L 1566 21 M 1556 21 L 1568 21 A 1.2 1.2 0 0 1 1569.2 22.2 L 1569.2 28.8 A 1.2 1.2 0 0 1 1568 30 L 1556 30 A 1.2 1.2 0 0 1 1554.8 28.8 L 1554.8 22.2 A 1.2 1.2 0 0 1 1556 21 Z" fill="none" stroke="#22c55e" stroke-width="1.3"/>
            <text x="1606" y="25" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="11" font-weight="800" fill="#22c55e" text-anchor="middle" letter-spacing="1.5">LOCKED</text>
          </g>
        </g>
      </g>`;
}
