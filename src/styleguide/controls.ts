/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The control library (controls.html, shown in styleguide.html § 06): one row for each control of the XTM (Ward-Beck XTM console).
 *
 * Why: the user asked for it (user, 2026-12-07: "in the style guide, I would like a name and a demo and a library of
 * all the control elements in a table of the theme"). This file is the entry of controls.html.
 *
 * Each row shows:
 * - the name of the control;
 * - a live demo, drawn by the app's own CSS (Cascading Style Sheets) and builders;
 * - where the control lives (stylesheet, builder);
 * - its states.
 *
 * The theme keys put the page in one of the themes, as the app's setMode does (index.html applyMode).
 * When you add a control to the XTM, add its row here (docs/DESIGN.md).
 *
 * Used by: controls.html (its only script).
 */
import '../../css/xtm.css';
// the tail of the app's CSS, after css/xtm.css and before the themes, as in the app (#45, index.html xtmCssBeforeTail)
import '../../css/xtm-tail.css';
// every theme: the app loads only the one it shows (#45, index.html xtmThemeCss); this page switches between all of them
import '../../css/themes/wbs-ca.css';
import '../../css/themes/wbs-com.css';
import '../../css/themes/mxl.css';
import '../../css/themes/apk.css';
import '../../css/themes/mccurdy-ca.css';
import '../../css/themes/mccurdy-com.css';
import '../../css/themes/wbs-uk.css';
import '../../css/themes/leitch.css';
import '../../css/themes/wireframe.css';
import '../../css/themes/autocad.css';
import { key, group, module, SPACER } from '../modules/wbs-module';
import { dotName, setDotAlarm } from '../views/xtm/lib/dot-name';
import { keyRefused } from '../views/xtm/lib/refused-key';
import { stepHtml, paintStep, type StepOption } from '../views/xtm/lib/dot-step';
import { openDotKeyboard } from '../views/xtm/lib/dot-keyboard';
import { renderDotMatrix } from '../views/xtm/lib/dot-matrix';
import { renderSevenSegment } from '../views/xtm/lib/seven-seg';
import { maskingTape } from '../modules/masking-tape';
import { PG_CAP, installPgDefinitions } from '../modules/pg-fader';
import { SQVU_DEFINITIONS, squareVuSvg } from '../modules/square-vu';
import { renderMonitorKnob, MONITOR_KNOB, HP_KNOB } from '../views/xtm/controls/monitor-knob';
import { renderWinkSwitchCluster } from '../views/xtm/skins/wbs/vintage-center';
import { renderWbsM405FilterToggle, renderWbsM405AcPilot, renderWbsSlottedScrew } from '../views/xtm/controls/wbs-m405-filter';
import { renderWbsM405Knob, renderWbsM405Scale } from '../views/xtm/controls/wbs-m405-knob';
import { renderMcCurdyAttenuatorKnob, renderMcCurdyDualScale } from '../views/xtm/controls/mccurdy-attenuator';
import { renderMcCurdyToggleSwitch } from '../views/xtm/controls/mccurdy-toggle-switch';
import { renderMcCurdyRangeSwitch } from '../views/xtm/controls/mccurdy-range-switch';
import { renderJackSocket } from '../views/xtm/controls/jack-socket';
import { renderPhaseLedRow } from '../../SUB MODULE - Phase.WBSps.ca/web/skins/wbs/phase-leds';
import { installFormNames } from '../core/form-names';
import { panelHtml, installKnobDefinitions } from '../modules/insert-panel';
installFormNames();
import { MC_PHASE_WINDOW } from '../../SUB MODULE - Phase.WBSps.ca/web/skins/mccurdy/phase-window';
import { lookOf } from '../core/looks';
import { Pod22Micro, pairFrame } from '../../SUB MODULE - POD22.WBSps.ca/web/pod22-micro';
import { ELMA_KNOB, PAN_LAW, PUSH_LAW, PICK_LAW, mixStrip } from '../../SUB MODULE - WebRouter/src/ams81';
import { escapeMarkup } from '../core/escape-markup';
import { CONSOLE_FUNCTIONS } from '../core/functions';
import { partlyTitle } from '../modules/partly-lit';
import { markEditableScreens } from '../app/editable-screens';

/** The themes: mode, visible name, body classes. Why: the same classes that index.html applyMode puts on the body. */
const THEMES: [string, string, string[]][] = [
  ['wbs-ca', 'Ward-Beck.ca', ['theme-wbs-ca']],
  ['wbs-dark', 'Ward-Beck.com', ['theme-wbs-dark']],
  ['mxl', 'MXL', ['theme-mxl']],
  ['apk', 'APK.audio', ['theme-apk']],
  ['mccurdy-dark', 'McCurdyRadio.ca', ['theme-mccurdy-dark']],
  ['mccurdy-light', 'McCurdyRadio.com', ['theme-mccurdy']],
  ['wbs-uk', 'British Ward Beck', ['theme-wbs-uk']],
  ['leitch', 'LEITCHclocks.com', ['theme-leitch']],
  ['wireframe', 'Like.audio', ['theme-wireframe']],
  ['autocad', 'GENERIC BLAND', ['theme-autocad']],
];
/** All the theme classes. Why: a theme change removes each of them first. */
const ALL_THEME_CLASSES = THEMES.flatMap(([, , themeClasses]) => themeClasses);

/** One row of the library. Why: the table draws each control from one of these. */
interface Row {
  name: string;
  /** The markup, or a function that fills the cell (for live parts). */
  demo: string | ((cell: HTMLElement) => void);
  css: string;
  builder: string;
  states: string;
}

/** Wraps SVG (Scalable Vector Graphics) that is drawn in the app's own coordinates. refit() fits it to its drawing when it is on the page. Why: the parts are not drawn at 0,0. */
const fit = (inner: string, height = 90) => `<svg class="cl-fit" style="height:${height}px" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
/** Puts a piece of module face behind a part. Why: the theme's plate must show behind the control. */
const plate = (inner: string, width = 0) => `<div class="wbs-mod cl-plate"${width ? ` style="--wbs-mod-w:${width}px;--wbs-mod-max:${width}px"` : ''}>${inner}</div>`;
/** The options of the setting-ring demo. */
const stepOptions: StepOption[] = [['vu', 'VU'], ['ppm', 'PPM'], ['din', 'DIN']];

/** The groups of the library and their rows. Why: the table shows the controls by kind. */
const GROUPS: [string, Row[]][] = [
  ['Keys, buttons and switches', [
    { name: 'Latching key', demo: plate(`<div class="wbs-keys" style="--wbs-keys:3">${key({ label: 'PFL' })}${key({ label: 'ON', on: true })}${key({ label: 'CUT' })}</div>`, 150),
      css: 'css/components/wbs-modules.css (.wbs-key)', builder: 'key() src/modules/wbs-module.ts', states: 'out (shutters at a slit) · latched (green) · pressed · disabled' },
    { name: 'Power key (module name)', demo: plate(`<button class="wbs-key wbs-key-power active">M406</button>`, 110),
      css: 'wbs-modules.css (.wbs-key-power)', builder: 'insert-rack.ts, Generators bit-spitter-batch-panel.ts', states: 'on (green) · off' },
    { name: 'Key gang with legend', demo: plate(group({ title: 'SOURCE', columns: 2, keys: [{ label: 'A', on: true }, { label: 'B' }, { label: 'C' }, { label: 'D' }] }), 110),
      css: 'wbs-modules.css (.wbs-keys, .wbs-mod-grp[data-title])', builder: 'group() src/modules/wbs-module.ts', states: '--wbs-keys columns' },
    { name: 'Scribble strip with keys', demo: plate(group({ strip: true, keys: [{ label: '1 kHz', on: true }, { label: 'PINK' }, { label: 'SWEEP' }] }), 150),
      css: 'wbs-modules.css (.wbs-sels, .wbs-sel)', builder: 'group({strip:true}) / sel() wbs-module.ts', states: 'active (green) · .live (green ring) · disabled' },
    { name: 'Bat-handle toggle', demo: plate(`<div class="wbs-toggles"><button class="wbs-toggle active"><span>L ONLY</span></button><button class="wbs-toggle"><span>R ONLY</span></button></div>`, 220),
      css: 'wbs-modules.css (.wbs-toggle)', builder: 'Generators web/views/generators-view.ts', states: 'up (on) · down (off)' },
    { name: 'Brand lamps', demo: `<div class="rc-brands cl-brands"><span class="wbs-key active">AES67</span><span class="wbs-key">ST 2110</span></div>`,
      css: 'wbs-modules.css (.rc-brands .wbs-key)', builder: 'data-stream-view.ts', states: 'lit · dim' },
    { name: 'Round panel push', demo: `<div class="cl-row"><button class="ir-push ir-push-red active cl-abs" style="width:22px;height:22px"></button><button class="ir-push ir-push-white cl-abs" style="width:22px;height:22px"></button><button class="ir-push ir-push-black cl-abs" style="width:22px;height:22px"></button></div>`,
      css: 'css/components/insert-rack.css (.ir-push)', builder: "panelHtml() kind:'push' src/modules/insert-rack.ts", states: 'red · white · black; pressed' },
    { name: 'Intercom talk key + LED', demo: `<div class="coms-mod cl-row"><button class="ir-push coms-key active cl-abs" style="width:30px;height:30px"><i class="coms-led"></i></button><button class="ir-push coms-key coms-key-white cl-abs" style="width:30px;height:30px"><i class="coms-led"></i></button></div>`,
      css: 'SUB MODULE - COMS.WBSps.ca/web/coms.css (.coms-key, .coms-led)', builder: 'SUB MODULE - COMS.WBSps.ca/web/index.ts', states: 'black · white cap; pressed = red LED' },
    { name: 'Square lamp key', demo: `<div class="cl-row">${['red', 'green', 'amber'].map((colour) => `<button class="ir-led ir-led-${colour} ir-led-sq lit" style="width:22px;height:22px"></button><button class="ir-led ir-led-${colour} ir-led-sq" style="width:22px;height:22px"></button>`).join('')}</div>`,
      css: 'insert-rack.css (.ir-led-sq)', builder: "panelHtml() kind:'led' square; LTC, MXL", states: 'red · green · amber × lit; .ir-pulse' },
    { name: 'M470 lamp key', demo: `<div class="cl-row"><button class="mf-key ir-led ir-led-sq ir-led-green lit"><b>ON</b></button><button class="mf-key ir-led ir-led-sq ir-led-amber lit"><b>PRE</b></button><button class="mf-key ir-led ir-led-sq ir-led-amber"><b>PST</b></button></div>`,
      css: 'SUB MODULE - Faders.WBSps.ca/web/faders.css (.mf-key)', builder: 'key() SUB MODULE - Faders.WBSps.ca/web/M470F.ts', states: 'green · amber × lit; disabled' },
    { name: 'M470 wink key', demo: `<div class="mf-winks"><span class="mf-silk">M1</span><button class="mf-wink mf-wink-red lit"><span class="mf-lens"></span></button><button class="mf-wink mf-wink-green lit"><span class="mf-lens"></span></button><span class="mf-silk">M2</span><span class="mf-silk">1</span><button class="mf-wink lit"><span class="mf-lens"></span></button><button class="mf-wink"><span class="mf-lens"></span></button><span class="mf-silk">2</span></div>`,
      css: 'faders.css (.mf-wink, .mf-lens)', builder: 'wink() / winkRow() SUB MODULE - Faders.WBSps.ca/web/M470F.ts', states: 'yellow · red · green; shutters part left and right; hover peek; wink on press' },
    { name: 'M470 page-turn key', demo: `<div class="cl-row"><button class="mf-turn">FADER</button><button class="mf-turn mf-route">ROUTE</button></div>`,
      css: 'faders.css (.mf-turn)', builder: 'SUB MODULE - Faders.WBSps.ca/web/M470F.ts', states: 'grey · orange on the route page' },
    { name: 'XTM input selector (wink switches)', demo: fit(renderWinkSwitchCluster(true), 70),
      css: 'css/components/panel-hardware.css (.wink-switch) + css/themes/*', builder: 'renderWinkSwitchCluster() src/views/xtm/skins/wbs/vintage-center.ts', states: 'shut · open (neon green) · hover peek · pressed' },
    { name: 'M498 square key', demo: `<div class="dv-m498 cl-m498"><div class="dv-row dv-live"><span class="dv-strip">LIVE</span><span class="dv-sq"></span></div><div class="dv-row dv-open"><span class="dv-strip">OPEN</span><span class="dv-sq"></span></div><div class="dv-row"><span class="dv-strip">IDLE</span><span class="dv-sq"></span></div></div>`,
      css: 'css/components/discovery.css (.dv-sq)', builder: 'discovery-view.ts, bluetooth-view.ts', states: 'idle · live (green) · open (yellow)' },
    { name: 'Router crosspoint', demo: `<div class="cl-row"><button class="wr-matrix-btn" aria-pressed="false"><span class="wr-matrix-led"></span></button><button class="wr-matrix-btn connected" aria-pressed="true"><span class="wr-matrix-led"></span></button><button class="wr-matrix-btn connected wr-signal" aria-pressed="true"><span class="wr-matrix-led"></span></button></div>`,
      css: 'SUB MODULE - WebRouter/src/web-router.css (.wr-matrix-btn)', builder: 'outputCell() SUB MODULE - WebRouter/src/output-module.ts', states: 'open · connected · signal (red LED); aria-pressed = connected' },
    { name: 'LED push button', demo: `<div class="wr-ams-btns">${[['A', ' wr-ams-preset'], ['B', ' wr-ams-preset active'], ['1/2', ' active'], ['3/4', '']].map(([text, extraClass]) => `<button class="wr-ams-btn${extraClass}"><span>${text}</span></button>`).join('')}</div>`,
      css: 'web-router.css (.wr-ams-btn)', builder: 'keys() SUB MODULE - WebRouter/src/rx8.ts, receiver.ts (S482, AMS-81)', states: 'always square · grey, red LED · yellow, white LED · active · flash on store' },
    { name: 'CH ON lamp key', demo: `<div class="cl-row"><button class="wr-chon lit"><span>ON</span></button><button class="wr-chon"><span>ON</span></button></div>`,
      css: 'web-router.css (.wr-chon)', builder: 'mixStrip() SUB MODULE - WebRouter/src/ams81.ts', states: 'lit · dark' },
    { name: 'M405 filter IN / OUT toggle', demo: fit(renderWbsM405FilterToggle(0, 0, true) + `<g transform="translate(60 0)">${renderWbsM405FilterToggle(0, 0, false)}</g>`, 70),
      css: 'inline SVG', builder: 'renderWbsM405FilterToggle() src/views/xtm/controls/wbs-m405-filter.ts', states: 'in · out' },
    { name: 'McCurdy bat toggle', demo: fit(renderMcCurdyToggleSwitch({ angleDegrees: -24 }) + `<g transform="translate(90 0)">${renderMcCurdyToggleSwitch({ angleDegrees: 24 })}</g>`, 80),
      css: 'inline SVG', builder: 'renderMcCurdyToggleSwitch() src/views/xtm/controls/mccurdy-toggle-switch.ts', states: 'MTR · CAL · MON' },
    { name: 'McCurdy range switch', demo: fit(renderMcCurdyRangeSwitch(0, 0, false) + `<g transform="translate(170 0)">${renderMcCurdyRangeSwitch(0, 0, true)}</g>`, 70),
      css: 'inline SVG', builder: 'renderMcCurdyRangeSwitch() src/views/xtm/controls/mccurdy-range-switch.ts', states: 'low · high' },
  ]],
  ['Knobs, faders and wheels', [
    { name: 'PAN, PUSH and PICK silk screens', demo: `<div class="cl-row" style="gap:44px;padding:24px 30px">${[[PAN_LAW, 0], [PUSH_LAW, 90], [PICK_LAW, 90]].map(([law, rot]) => `<div class="wr-pan" style="--rot:${rot}deg">${law}${ELMA_KNOB}</div>`).join('')}</div>`,
      css: 'web-router.css (.wr-panlaw)', builder: 'PAN_LAW, PUSH_LAW, PICK_LAW, pushRot() SUB MODULE - WebRouter/src/ams81.ts', states: 'L 0 R · F 0 B (front, back) · C 0 F (ceiling, floor)' },
    { name: 'Elma knob (pan / aux / sens)', demo: `<div class="cl-row"><div class="wr-pan" style="--rot:-90deg">${ELMA_KNOB}<input type="range" class="wr-mix-pan" min="-1" max="1" step="0.05" value="-0.67"></div><div class="wr-pan" style="--rot:0deg">${ELMA_KNOB}<input type="range" class="wr-mix-pan" min="-1" max="1" step="0.05" value="0"></div><div class="wr-pan" style="--rot:120deg">${ELMA_KNOB}<input type="range" class="wr-mix-pan" min="-1" max="1" step="0.05" value="0.9"></div></div>`,
      css: 'web-router.css (.wr-pan)', builder: 'ELMA_KNOB SUB MODULE - WebRouter/src/ams81.ts', states: '--rot angle' },
    { name: 'Dual concentric knob (M457)', demo: (cell) => {
        installKnobDefinitions();
        const knob = { kind: 'knob' as const, at: [17, 15] as [number, number], minimum: -15, maximum: 15 };
        cell.innerHTML = `<div class="ir-mod" style="width:130px;height:120px;container-type:size;display:flex">${panelHtml({ id: 'M457' }, { width: 34, top: 32, bottom: 0, items: [
          { ...knob, key: 'outer', label: 'outer ring', diameter: 22, scale: [[-15, '-15'], [0, '0'], [15, '+15']] }, { ...knob, key: 'inner', label: 'inner cap', diameter: 11, onRing: true, scale: [] }] }, { outer: 0, inner: 6 })}</div>`;
      },
      css: 'css/components/insert-rack.css (.ir-pknob, .ir-on-ring)', builder: "panelHtml() kind:'knob', the inner one onRing, src/modules/insert-panel.ts; PreMix web/M457.ts", states: 'outer ring (SENSITIVITY, −15 … +15) · inner cap (MIXER LEVEL), each turns by itself' },
    { name: 'P&G fader', demo: (cell) => {
        installPgDefinitions();
        cell.innerHTML = `<div class="pgf cl-pgf" style="--pos:.72"><span class="pgf-scale">${[[1, '+10'], [0.72, '0'], [0.4, '−20'], [0, '∞']].map(([position, label]) => `<b style="--at:${position}">${label}</b>`).join('')}</span><i class="pgf-slot"></i>${PG_CAP}<input type="range" class="pgf-range" min="0" max="1" step="0.001" value="0.72"></div>`;
        const fader = cell.querySelector<HTMLElement>('.pgf')!;
        fader.querySelector('input')!.addEventListener('input', (inputEvent) => fader.style.setProperty('--pos', (inputEvent.target as HTMLInputElement).value));
      },
      css: 'css/components/pg-fader.css (.pgf)', builder: 'PG_CAP + installPgDefinitions() src/modules/pg-fader.ts', states: '--pos 0…1 (drag it); on Ward-Beck.com the R2K taper, FULL and the REF line (--pgf-ref) in place of the dB figures' },
    { name: 'P&G fader cap, by tape colour', demo: (cell) => {
        installPgDefinitions();
        cell.innerHTML = `<div class="cl-row">${['', 'masking', 'white', 'yellow', 'red', 'orange', 'green', 'blue', 'violet'].map((capColour) => `<div class="pgf cl-cap"${capColour ? ` data-cap="${capColour}"` : ''} title="${capColour || 'black (no tape colour)'}" style="--pos:.5"><i class="pgf-slot"></i>${PG_CAP}</div>`).join('')}</div>`;
      },
      css: 'css/components/pg-fader.css (.pgf[data-cap])', builder: 'PG_CAP + pgCapAttribute() src/modules/pg-fader.ts', states: 'black · masking · white (black line) · yellow · red · orange · green · blue · violet. Cupped sides, flat ends that fall sharply, three grooves each side, middle line 3 × a groove' },
    { name: 'AMS-81 fader strip', demo: `<div class="cl-ams">${mixStrip(0, false)}</div>`,
      css: 'web-router.css (.wr-pg, .wr-mix-fader)', builder: 'mixStrip() SUB MODULE - WebRouter/src/ams81.ts', states: '--pos; .wr-mix-none grey' },
    { name: 'Monitor knob', demo: `<div class="cl-row cl-knobs">${fit(renderMonitorKnob(MONITOR_KNOB), 90)}${fit(renderMonitorKnob(HP_KNOB), 90)}</div>`,
      css: 'css/components/monitor-knob.css (.xtm-monitor-knob)', builder: 'renderMonitorKnob() / bindMonitorKnob() src/views/xtm/controls/monitor-knob.ts', states: 'shown only with the Tap online · turning · focus' },
    { name: 'M405 knob + scale', demo: fit(renderWbsM405Scale(0, 0) + renderWbsM405Knob(0, 0, 30), 100),
      css: 'inline SVG', builder: 'renderWbsM405Knob() / renderWbsM405Scale() src/views/xtm/controls/wbs-m405-knob.ts', states: 'angle' },
    { name: 'McCurdy fluted attenuator', demo: fit(renderMcCurdyDualScale(0, 0) + renderMcCurdyAttenuatorKnob(0, 0, -40), 100),
      css: 'inline SVG', builder: 'renderMcCurdyAttenuatorKnob() / renderMcCurdyDualScale() src/views/xtm/controls/mccurdy-attenuator.ts', states: 'angle · low / high range' },
    { name: 'Speaker level slider', demo: `<input type="range" class="wr-level" value="60">`,
      css: 'web-router.css (input.wr-level)', builder: 'WebRouter', states: 'value' },
  ]],
  ['Lamps and LEDs', [
    { name: 'Panel LED', demo: `<div class="cl-row">${['red', 'green', 'amber'].map((colour) => `<span class="ir-led ir-led-${colour} lit cl-led"></span><span class="ir-led ir-led-${colour} cl-led"></span>`).join('')}<span class="ir-led ir-led-green lit ir-pulse cl-led"></span></div>`,
      css: 'insert-rack.css (.ir-led)', builder: "panelHtml() kind:'led' src/modules/insert-rack.ts", states: 'red · green · amber × lit; .ir-pulse (1 PPS)' },
    { name: 'Beat lamps', demo: `<div class="sz-mod cl-sz"><div class="sz-lamps">${[0, 1, 2, 3].map((beat) => `<i data-sz-beat="${beat}"${beat === 0 ? ' class="sz-on"' : ''}><b>${beat + 1}</b></i>`).join('')}</div></div>`,
      css: 'SUB MODULE - Scanalyzers.WBSps.ca/web/scanalyzers.css (.sz-lamps)', builder: 'SUB MODULE - Scanalyzers.WBSps.ca/web/index.ts', states: 'off · amber · downbeat red' },
    { name: 'BPM lamp', demo: `<div class="cl-row"><span class="bpm-lamp lit-green"></span><span class="bpm-lamp"></span></div>`,
      css: 'css/components/bpm.css (.bpm-lamp)', builder: 'BpmModule src/views/bpm-module.ts', states: 'off · green' },
    { name: 'Status LED', demo: `<div class="cl-row"><span class="dv-live"><i class="dv-led cl-dvled"></i></span><span><i class="dv-led cl-dvled"></i></span></div>`,
      css: 'discovery.css (.dv-led)', builder: 'discovery-view.ts; .wr-hw-led hw-outputs.ts', states: 'dark · green' },
    { name: 'AC pilot lamp', demo: fit(renderWbsM405AcPilot(0, 0, true) + `<g transform="translate(40 0)">${renderWbsM405AcPilot(0, 0, false)}</g>`, 40),
      css: 'panel-hardware.css (.wbs-ac-pilot-lamp)', builder: 'renderWbsM405AcPilot() wbs-m405-filter.ts', states: 'powered · off' },
    { name: 'Phase LED row (WBS)', demo: fit(renderPhaseLedRow(), 30),
      css: 'inline SVG', builder: 'renderPhaseLedRow() SUB MODULE - Phase.WBSps.ca/web/skins/wbs/phase-leds.ts; paintPhaseLeds()', states: 'lit position (painted live)' },
    { name: 'Phase window (McCurdy)', demo: fit(MC_PHASE_WINDOW, 30),
      css: 'inline SVG', builder: 'renderMcPhaseWindow() SUB MODULE - Phase.WBSps.ca/web/skins/mccurdy/phase-window.ts', states: 'red segment on · off' },
    { name: 'Router badges', demo: `<div class="cl-row"><span class="wr-badge wr-badge-active">LIVE</span><span class="wr-badge wr-badge-cyan">PTP</span><span class="wr-badge wr-badge-orange">SAP</span></div>`,
      css: 'web-router.css (.wr-badge)', builder: 'WebRouter', states: 'green · cyan · orange · pulse' },
  ]],
  ['Signs, function colours and partly on (XTM #428, #409)', [
    { name: 'Window: read-out, can be changed, offline, error, watch',
      demo: `<div class="cl-col" data-function="input">${dotName('READ OUT', 8)}<button class="dm-name-btn cl-kbd">${dotName('CHANGE', 8)}</button><button class="dm-name-btn cl-kbd" data-sign="offline">${dotName('MIC GONE', 8)}</button><button class="dm-name-btn cl-kbd" data-sign="error">${dotName('NO SYNC', 8)}</button><span data-sign="watch">${dotName('PENDING', 8)}</span></div>`,
      css: 'css/components/function-colours.css ([data-sign]), dot-name.css (.dm-edit, .dm-lead)', builder: 'setSign() src/modules/module-behaviour.ts; src/app/editable-screens.ts draws the `:`', states: 'plain · `:` can be changed · offline: inverted, steady · error: inverted, double edge, blink · watch: pulse' },
    { name: 'Function colours', demo: `<div class="cl-functions">${CONSOLE_FUNCTIONS.map((name) => `<span data-function="${name}">${dotName(name.toUpperCase().slice(0, 8), 8)}</span>`).join('')}</div>`,
      css: 'css/base/tokens.css (--function-*), function-colours.css ([data-function])', builder: 'src/core/functions.ts (CONSOLE_FUNCTIONS, functionOfView)', states: 'input · equalizer · dynamics · effects · auxiliary · group · main · monitor · communication · system' },
    { name: 'Typed field', demo: `<div class="routing-unit cl-col" data-function="equalizer"><input type="text" value="1000" aria-label="A field"><input type="text" value="1000" disabled aria-label="A field that is disabled"><input type="text" value="99999" data-sign="error" aria-label="A field in error"></div>`,
      css: 'css/components/wbs-modules.css (.routing-unit input)', builder: 'any <input> or <textarea> of a face', states: '`:` can be changed · disabled: no sign · error: inverted' },
    { name: 'Lamp signs', demo: `<div class="cl-row" data-function="monitor">${['', 'offline', 'error', 'watch'].map((sign) => `<span class="ir-led ir-led-green${sign ? '' : ' lit'}"${sign ? ` data-sign="${sign}"` : ''} style="width:14px;height:14px;display:inline-block" title="${sign || 'lit'}"></span>`).join('')}</div>`,
      css: 'function-colours.css (.ir-led[data-sign], .wbs-lamp, .sign-lamp)', builder: 'setSign() module-behaviour.ts', states: 'lit · offline: unlit lens, lit rim · error: the rim with a second edge, blinking · watch: pulse' },
    { name: 'Partly on', demo: plate(`<div class="wbs-keys" style="--wbs-keys:3">${key({ label: 'OFF' })}${key({ label: 'ALL', on: 'partly', title: partlyTitle('TALK to all', 3, 5) })}${key({ label: 'ON', on: true })}</div>${group({ strip: true, keys: [{ label: 'SAFE', on: 'partly' }, { label: 'SAFE', on: true }] })}<div class="cl-row"><span class="ir-led ir-led-green partly" style="width:14px;height:14px;display:inline-block"></span><span class="ir-led ir-led-red ir-led-sq partly" style="width:22px;height:22px;display:inline-block"></span><button class="mf-wink mf-wink-green partly" aria-pressed="mixed"><span class="mf-lens"></span></button><button class="sm-tick" role="checkbox" aria-checked="mixed" aria-label="Some picked"></button></div>`, 170),
      css: 'wbs-modules.css ([aria-pressed="mixed"], [aria-checked="mixed"], .partly)', builder: 'litOf() / pressedOf() / litClass() src/modules/partly-lit.ts; key({ on: \'partly\' })', states: 'off · partly: lit with the upper left corner cut away, PARTLY in the tooltip · on' },
  ]],
  ['Dot-matrix screens and digits', [
    { name: 'Dot-matrix name', demo: `<div class="cl-col">${dotName('INPUT 1', 8, '', 'red')}${dotName('ON AIR', 8, '', 'green')}${dotName('MXL', 8, '', 'blue')}${dotName('VTR 2', 8, '', 'yellow')}</div>`,
      css: 'css/components/dot-name.css (.dm-name)', builder: 'dotName() / setDotName() src/views/xtm/lib/dot-name.ts', states: 'red (name) · green (live) · blue · yellow (label); red and yellow take the colour of the function under data-function; 1 or 2 rows' },
    { name: 'Dot alarm', demo: (cell) => { cell.innerHTML = '<div class="cl-alarm"></div><div class="cl-alarm"></div>'; setDotAlarm(cell.firstElementChild, 'NOT MUTED: TAP did not answer', 8); setDotAlarm(cell.lastElementChild, 'NO TAP', 8); },
      css: 'dot-name.css (.dm-alarm), function-colours.css ([data-sign])', builder: 'setDotAlarm() / clearDotAlarm() dot-name.ts', states: 'a fault: the sign error (inverted, double edge, blink) · NO TAP: the sign offline (inverted, steady); message as tooltip' },
    { name: 'Refused key', demo: (cell) => {
        cell.innerHTML = '<div class="cl-row"><button type="button" class="wbs-key" data-cl-refused>TX</button><button type="button" class="wbs-key">PLAY</button></div>';
        keyRefused(cell, '[data-cl-refused]', 'TEST MODE off');
      },
      css: 'dot-name.css (.dm-key-alarm)', builder: 'keyRefused() / paintRefused() src/views/xtm/lib/refused-key.ts', states: 'TEST MODE over a key the Tap refused (409); goes when refused is null' },
    { name: 'Setting ring (BACK / NEXT)', demo: (cell) => {
        cell.innerHTML = plate(stepHtml('SCALE', 'cl'), 150);
        const group = cell.querySelector('.dm-step') ?? cell.firstElementChild!;
        paintStep(group, stepOptions, 'vu', (value) => ({ 'data-v': value }), true);
      },
      css: 'dot-name.css (.dm-step)', builder: 'stepHtml() / paintStep() src/views/xtm/lib/dot-step.ts', states: 'red · green (lit)' },
    { name: 'Dot keyboard', demo: (cell) => {
        cell.innerHTML = `<button class="dm-name-btn cl-kbd">${dotName('NAME ME', 8, '', 'yellow')}</button>`;
        cell.firstElementChild!.addEventListener('click', () => openDotKeyboard({ title: 'NAME', value: 'NAME ME', max: 8, done: () => {} } as any));
      },
      css: 'dot-name.css (.dm-kbd)', builder: 'openDotKeyboard() src/views/xtm/lib/dot-keyboard.ts', states: 'click the screen: QWERTY of square white keys' },
    { name: 'Raw dot matrix', demo: fit(renderDotMatrix('WBS', 0, 0, 4, '#ff3b2f', 'rgba(255,59,47,.08)'), 40),
      css: '—', builder: 'renderDotMatrix() src/views/xtm/lib/dot-matrix.ts', states: 'any colour' },
    { name: '7-segment digits', demo: fit(`<rect x="0" y="0" width="60" height="40" fill="#111"/>${renderSevenSegment('42', { left: 4, top: 4, width: 52, height: 32 })}`, 50),
      css: '—', builder: 'renderSevenSegment() src/views/xtm/lib/seven-seg.ts', states: 'two digits' },
  ]],
  ['Meters', [
    { name: 'Micro POD-22 bars', demo: (cell) => {
        cell.innerHTML = '<div class="cl-pod"></div>';
        const meter = new Pod22Micro(cell.firstElementChild as HTMLElement, ['L', 'R']);
        // Show a slow programme swell, only while the row is on screen (lazy off screen).
        let on = false;
        const tick = (time: number) => {
          if (!on) return;
          const levelLeft = -18 + 8 * Math.sin(time / 900), levelRight = -20 + 9 * Math.sin(time / 700 + 1);
          meter.render({ power: true } as any, pairFrame({ rms: [levelLeft, levelRight], peak: [levelLeft + 8, levelRight + 7] }, 0, 1));
          requestAnimationFrame(tick);
        };
        new IntersectionObserver(([entry]) => { on = !!entry?.isIntersecting; if (on) requestAnimationFrame(tick); }).observe(cell);
      },
      css: 'wbs-modules.css (svg.p22m)', builder: 'Pod22Micro / Pod22Rack8 SUB MODULE - POD22.WBSps.ca/web/pod22-micro.ts', states: 'segments lit live · peak' },
    { name: 'Square VU', demo: `${SQVU_DEFINITIONS}<div class="cl-sqvu">${squareVuSvg()}</div>`,
      css: 'insert-rack.css (.ir-vusq)', builder: 'squareVuSvg() / moveDial() src/modules/square-vu.ts', states: 'needle angle' },
  ]],
  ['Screws, plates and labels', [
    { name: 'Module (top · label · foot)', demo: `<div class="cl-mod">${module({ model: 'M451', label: 'VTR 1', does: 'MONITOR', width: 150, groups: [{ columns: 2, keys: [{ label: 'PFL' }, { label: 'ON', on: true }] }] })}${SPACER}</div>`,
      css: 'wbs-modules.css (.wbs-mod, .wbs-mod-top, .wbs-mod-label, .wbs-mod-does, .wbs-spacer)', builder: 'module() / SPACER src/modules/wbs-module.ts', states: 'brand by theme (WBS · MXL · none for McCurdy)' },
    { name: 'Robertson screw', demo: plate('<i class="wbs-screw cl-screw"></i>', 60),
      css: 'wbs-modules.css (--wbs-screw)', builder: 'module() wbs-module.ts', states: '—' },
    { name: 'Screw as a key', demo: plate('<button class="wbs-screw pl-screw cl-screw"></button>', 60),
      css: 'SUB MODULE - PL400.WBSps.ca/web/pl400.css (.pl-screw); .ir-rx-screw, .lb-screw', builder: 'pl400Html() PL400.ts; receiverScrew() insert-rack.ts', states: 'hover · open (orange / green ring) · error' },
    { name: 'M405 slotted screw', demo: fit(renderWbsSlottedScrew(0, 0, 15) + `<g transform="translate(30 0)">${renderWbsSlottedScrew(0, 0, 75)}</g>`, 30),
      css: 'inline SVG', builder: 'renderWbsSlottedScrew() wbs-m405-filter.ts', states: 'slot angle' },
    { name: 'Jack socket', demo: fit(renderJackSocket(0, 0, 'MON'), 60),
      css: 'mccurdy-panel.css (.mc-jack)', builder: 'renderJackSocket() src/views/xtm/controls/jack-socket.ts', states: 'hover white · patched red' },
    { name: 'Masking tape', demo: maskingTape(null, 'cl-tape', 'VOX'),
      css: 'css/components/masking-tape.css (.mtape)', builder: 'maskingTape() / editTape() src/modules/masking-tape.ts', states: '8 tape colours · editing · pencil' },
    { name: 'Speaker grille', demo: `<div class="coms-stn"><div class="coms-grille" style="width:90px;height:50px"></div></div>`,
      css: 'coms.css (.coms-grille)', builder: 'SUB MODULE - COMS.WBSps.ca/web/index.ts', states: '—' },
  ]],
];

/** The controls that only the app draws live (canvas, paint in each frame): name, builder. Why: the library must name each control. */
const LIVE_ONLY: [string, string][] = [
  ['Big POD-22 strip', 'Pod22View SUB MODULE - POD22.WBSps.ca/web/pod22-view.ts'],
  ['5.1 surround pods', 'Surround51 SUB MODULE - POD22.WBSps.ca/web/surround-pods.ts'],
  ['XTM VU / PPM faces and needles', 'renderVuScale SUB MODULE - VU.WBSps.ca/web/faces, renderPpmFace SUB MODULE - PPM.WBSps.ca/web/faces, renderNeedleGroup src/views/xtm/lib'],
  ['MXL phase meter / Lissajous', 'renderMxlPhaseMeter, renderMxlLissajous SUB MODULE - Phase.WBSps.ca/web/'],
  ['Phase meter', 'PhaseMeter SUB MODULE - Phase.WBSps.ca/web/phase-meter.ts'],
  ['Edgewise / vane VU', "panelHtml() kind:'vu' src/modules/insert-rack.ts"],
  ['Router mini VU pair', 'renderMeterPair SUB MODULE - WebRouter/src/vu-meter.ts'],
  ['Ring eye / radar CRT', 'MeterRing src/views/meter-ring.ts'],
  ['400-series panel knob', "panelHtml() kind:'knob' src/modules/insert-rack.ts"],
  ['M475A level wheel', 'wheelArt() SUB MODULE - Monitor.WBSps.ca/web/headphones-module.ts'],
  ['Sprockets EQ trim', 'trimHtml() SUB MODULE - Sprockets.WBSps.ca/web/M411.ts'],
  ['XTM VFD', 'renderVfd() src/views/xtm/runtime/vfd.ts'],
  ['Timecode split screen', 'tcSplitHtml() SUB MODULE - LTC.WBSps.ca/web/ltc.ts'],
  ['Dot select / stream manager', 'initialiseDotSelects() dot-select.ts, buildStreamManager() stream-manager.ts'],
  ['MICROCOM CRT', 'mountMc3() SUB MODULE - COMS.WBSps.ca/web/mc3.ts'],
  ['PL400 cart', 'pl400Html() SUB MODULE - PL400.WBSps.ca/web/PL400.ts'],
  ['LUFS ambient glow', '.lufs-glow-* SUB MODULE - Loudness.WBSps.ca/web/lufs-glow.css'],
];

/** The CSS of the library page itself. Why: the app's CSS has no styles for the table. */
const PAGE_CSS = `
  html, body { height: auto !important; min-height: 100%; overflow: auto !important; }
  body { margin: 0; padding: 16px; background: var(--bg-deep, #111316); color: var(--ink-primary, #e6eaee); font: 13px/1.4 'Helvetica Neue', Helvetica, Arial, sans-serif; }
  .cl-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
  .cl-head h1 { color: #e6eaee; font-size: 16px; margin: 0 12px 0 0; letter-spacing: .04em; }
  .cl-theme { padding: 5px 10px; border: 1px solid #555; border-radius: 3px; background: #1a1d22; color: #cbd5e1; cursor: pointer; font-weight: 700; font-size: 11px; }
  .cl-guides { color: #94a3b8; font-size: 11px; margin-left: 8px; } .cl-guides a { color: #7dd3fc; font-weight: 700; text-decoration: none; } .cl-guides a:hover { text-decoration: underline; }
  .cl-theme[aria-pressed="true"] { background: #15803d; border-color: #86efac; color: #fff; }
  table.cl { border-collapse: collapse; width: 100%; background: var(--bg-panel, #1a1d22); }
  table.cl th, table.cl td { border: 1px solid var(--border-subtle, #333); padding: 8px 10px; vertical-align: middle; text-align: left; }
  table.cl th { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; }
  table.cl tr.cl-grp th { background: rgba(0,0,0,.25); font-size: 12px; }
  table.cl td.cl-demo { min-width: 220px; background: rgba(0,0,0,.18); }
  table.cl td.cl-lib { font: 11px/1.4 ui-monospace, monospace; }
  table.cl td.cl-lib b { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-weight: 600; opacity: .7; }
  .cl-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .cl-col { display: flex; flex-direction: column; gap: 4px; width: 160px; }
  .cl-abs { position: relative !important; transform: none !important; left: auto !important; top: auto !important; }
  .cl-led { display: inline-block; width: 12px; height: 12px; position: relative; }
  .cl-plate { --wbs-row: 22px; height: auto !important; min-height: 0 !important; padding: 8px !important; display: inline-flex !important; flex-direction: column; }
  .cl-mod { display: flex; height: 300px; }
  .cl-mod .wbs-mod { height: 100%; }
  .cl-m498 { width: 150px; position: relative; height: auto !important; min-height: 0 !important; flex: none !important; }
  .cl-brands { width: 160px; }
  .cl-dvled { display: inline-block; }
  .sz-mod.cl-sz { width: 160px; height: auto; }
  .cl-knobs .xtm-monitor-knob, .cl-knobs .xtm-hp-knob { display: inline !important; }
  .cl-pgf { height: 220px; width: 110px; }
  .cl-cap { --slot-x: 50%; height: 110px; width: 50px; }
  .cl-cap::before, .cl-cap::after { display: none !important; }
  .cl-ams { height: 260px; width: 80px; display: flex; }
  .cl-pod { width: 60px; height: 200px; }
  .cl-sqvu { width: 140px; height: 140px; }
  .cl-alarm { width: 160px; margin-bottom: 6px; }
  .cl-functions { display: grid; grid-template-columns: repeat(5, 100px); gap: 6px; }
  .cl-kbd { all: unset; cursor: pointer; display: block; width: 160px; }
  .cl-screw { display: block; width: 14px; height: 14px; background: var(--wbs-screw) center / contain no-repeat; border: 0; }
  svg.cl-fit { display: block; max-width: 420px; overflow: hidden; }
  .cl-note { color: #cbd5e1; opacity: .8; margin-top: 10px; font-size: 12px; }
`;

/** Sets the viewBox of each fitted SVG to its drawing. Why: the parts are in the app's coordinates. A theme can draw them again, so a theme change calls it again. */
function refit(root: ParentNode): void {
  root.querySelectorAll<SVGSVGElement>('svg.cl-fit').forEach((svgElement) => {
    try {
      const box = svgElement.getBBox();
      if (!box.width || !box.height) return;
      svgElement.setAttribute('viewBox', `${box.x - 2} ${box.y - 2} ${box.width + 4} ${box.height + 4}`);
      svgElement.style.width = `${(parseFloat(svgElement.style.height) * (box.width + 4)) / (box.height + 4)}px`;
    } catch { /* not rendered */ }
  });
}

/** Puts the page in theme `mode`, marks its key and writes ?theme= into the URL (Uniform Resource Locator). Why: the user compares the controls in each theme. */
function applyTheme(mode: string): void {
  document.body.classList.remove(...ALL_THEME_CLASSES);
  const theme = THEMES.find(([themeMode]) => themeMode === mode) ?? THEMES[0]!;
  document.body.classList.add(...theme[2]);
  document.querySelectorAll<HTMLButtonElement>('.cl-theme').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mode === theme[0])));
  try { history.replaceState(null, '', `?theme=${theme[0]}`); } catch { /* file: */ }
  refit(document);
}

/** Draws the table, fills the live demos and starts the theme keys. Why: the page has only an empty #cl-root. */
function build(): void {
  const style = document.createElement('style');
  style.textContent = PAGE_CSS;
  document.head.appendChild(style);
  const root = document.getElementById('cl-root')!;
  const rows = GROUPS.map(([groupName, list]) => `<tr class="cl-grp"><th colspan="4">${escapeMarkup(groupName)}</th></tr>` + list.map((row, rowIndex) => `<tr>
      <td class="cl-name"><b>${escapeMarkup(row.name)}</b></td>
      <td class="cl-demo" data-cl="${escapeMarkup(groupName)}|${rowIndex}">${typeof row.demo === 'string' ? row.demo : ''}</td>
      <td class="cl-lib"><b>CSS</b> ${escapeMarkup(row.css)}<br><b>Builder</b> ${escapeMarkup(row.builder)}</td>
      <td class="cl-states">${escapeMarkup(row.states)}</td></tr>`).join('')).join('');
  const live = LIVE_ONLY.map(([controlName, builder]) => `<tr><td><b>${escapeMarkup(controlName)}</b></td><td class="cl-demo"><i>live in the app</i></td><td class="cl-lib"><b>Builder</b> ${escapeMarkup(builder)}</td><td>drawn per frame</td></tr>`).join('');
  root.innerHTML = `<div class="cl-head"><h1>XTM Control Library</h1>${THEMES.map(([themeMode, themeName]) => `<button class="cl-theme" data-mode="${themeMode}">${escapeMarkup(themeName)}</button>`).join('')}<span class="cl-guides"> Style guides: <a href="https://wbsps.ca/styleguide-realistic.html">REALISTIC</a> · <a href="https://wbsps.ca/realistic-console-3d.html">REALISTIC 3D console</a> · <a href="https://wbsps.ca/styleguide-m600.html">M600</a> · <a href="https://wbsps.ca/styleguide-m482.html">M482</a> · <a href="https://wbsps.ca/styleguide-dr-knob.html">DR knob</a> · <a href="https://wbsps.ca/styleguide-xtm4.html">XTM 4</a></span></div>
    <table class="cl"><thead><tr><th>Name</th><th>Demo</th><th>Library</th><th>States</th></tr></thead><tbody>${rows}
    <tr class="cl-grp"><th colspan="4">Live only (canvas or per-frame paint)</th></tr>${live}</tbody></table>
    <p class="cl-note">Every demo is drawn by the app's own stylesheet and builders: change a control there and it changes here. A new control gets its row in src/styleguide/controls.ts.</p>`;
  GROUPS.forEach(([groupName, list]) => list.forEach((row, rowIndex) => {
    if (typeof row.demo === 'function') {
      const cell = root.querySelector<HTMLElement>(`[data-cl="${CSS.escape(`${groupName}|${rowIndex}`)}"]`);
      if (cell) try { row.demo(cell); } catch (demoError) { cell.textContent = `demo failed: ${(demoError as Error).message}`; }
    }
  }));
  root.querySelector('.cl-head')!.addEventListener('click', (clickEvent) => {
    const button = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('.cl-theme');
    if (button) applyTheme(button.dataset.mode!);
  });
  // the sign `:` of each window that can be changed, as in the app
  markEditableScreens();
  let mode = new URLSearchParams(location.search).get('theme');
  if (!mode) try { mode = localStorage.getItem('xtm.mode'); } catch { /* private */ }
  applyTheme(lookOf(mode) ?? 'wbs-ca'); // ?theme=wbs-com too: the file's name (#153)
  // In styleguide.html § 06, tell the frame the height of the library.
  if (parent !== window) {
    const say = () => parent.postMessage({ clHeight: document.documentElement.scrollHeight }, '*');
    new ResizeObserver(say).observe(document.body);
    say();
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build, { once: true });
else build();
