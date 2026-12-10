/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * WBS XTM Pure Precision Visualizer & SVG Renderer
 * High-performance 60+ FPS architecture with GPU-accelerated needle transforms
 * and direct DOM element updates (zero full-DOM teardown on animation frames).
 * Meters:
 *   - Meter 0: Channel A VU (Warm Amber dial)
 *   - Meter 1: Channel A Black PPM (European Black dial with Luminous Yellow needle)
 *   - Meter 2: Channel B VU (Warm Amber dial)
 *   - Meter 3: Channel B Black PPM (European Black dial with Luminous Yellow needle)
 *   - Center Console: Green WBS highlight frame, VFD display, 8-LED Phase bar,
 *     and interactive buttons.
 *
 * The SVG and per-frame work live in ./xtm/ (layout, lib, faces, skins, meter,
 * shell, runtime); this class owns the DOM caches and change-detection state.
 */

import type { MeterFrameTelemetry, MeterStyle } from '../types/telemetry';
import type { XtmModel } from '../models/xtm-model';
import * as L from './xtm/layout/wbs-layout';
import { MC_WIN } from './xtm/layout/mccurdy-layout';
import * as scale from './xtm/lib/scale-math';
import type { PolarFn, ArcFn } from './xtm/lib/svg';
import { renderDotMatrix } from './xtm/lib/dot-matrix';
import { renderSevenSeg } from './xtm/lib/seven-seg';
import { renderAltPpmFace, altPpmFace } from '../../PPM.WBSps.ca/web/faces/index';
import { renderMeterShell } from './xtm/meter/meter-shell';
import { updateRandomShatter } from './xtm/meter/shatter';
import { getCenterPlatePath } from './xtm/skins/wbs/center-plate';
import { renderMcCurdyPanel } from './xtm/skins/mccurdy/panel';
import { renderMcCurdyCenter } from './xtm/skins/mccurdy/center';
import { mcRangeText, renderMcRangeDigits } from './xtm/skins/mccurdy/range';
import { buildShellSvg } from './xtm/shell/build-shell';
import { needleAngles, applyNeedleAngles, applyPhaseNeedles } from './xtm/runtime/needles';
import { phaseLedKey, paintPhaseLeds } from '../../Phase.WBSps.ca/web/runtime/phase-leds';
import { MxlPhaseNeedle } from '../../Phase.WBSps.ca/web/mxl-phase';
import { MxlLissajous } from '../../Phase.WBSps.ca/web/mxl-lissajous';
import { Surround51 } from '../../POD22.WBSps.ca/web/surround-pods';
import { channels51 } from '../audio/engine/surround';
import { hasSignal, SIGNAL_LOSS_MS } from './xtm/runtime/signal';
import { vfdFrame, renderVfd, modeTitle } from './xtm/runtime/vfd';
import type { ButtonElementBundle } from './xtm/runtime/buttons';
import { queryButtonEls, paintButtons } from './xtm/runtime/buttons';
import { attachPointerEvents } from './xtm/runtime/pointer';

export { WBS_LOGO_PATH } from './xtm/lib/wbs-logo';
export type { ButtonElementBundle } from './xtm/runtime/buttons';

export class XtmView {
  container: HTMLElement | null;
  isBuilt: boolean = false;
  private _eventsAttached: boolean = false;

  // Button tracking
  heldButton: string | null = null;

  // Responsive canvas geometry, meter windows, pivots and centre console (see xtm/layout)
  readonly VW: number = L.VW;
  readonly VH: number = L.VH;
  readonly MW: number = L.MW;
  readonly MH: number = L.MH;
  readonly MX: readonly number[] = L.MX;
  readonly MYc: number = L.MYc;
  readonly py: number = L.PY;
  readonly R: number = L.R;
  readonly DISP: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } = L.DISP;
  readonly BX: Record<string, number> = L.BX;
  readonly BW: number = L.BW;
  readonly BH: number = L.BH;
  readonly BY: number = L.BY;

  currentMeterStyle: MeterStyle = 'pimson';

  /** PPM ballistics standard chosen in Settings; selects the PPM face in WBS mode. */
  ppmStandard: string = 'type2';

  // Signal presence tracking for 10-second loss of signal warning
  lastAudioTime: number = performance.now();
  hasSignalLost: boolean = false;
  lastSignalLostState: boolean = false;

  // DOM Element Caches for zero-allocation 60 FPS updates
  needleEls: (SVGElement | null)[] = [null, null, null, null];
  phaseLedEls: (SVGElement | null)[] = [];      // WBS round lamps
  phaseLedRectEls: (SVGElement | null)[] = [];  // McCurdy rectangular segments
  vfdEl: SVGElement | null = null;
  modeTitleEl: SVGElement | null = null;
  btnEls: Record<string, ButtonElementBundle> = {};
  winkEls: (SVGElement | null)[] = [null, null, null, null, null];
  mcInputEls: (SVGElement | null)[] = [null, null, null, null, null];
  mcJackEls: (SVGElement | null)[] = [null, null, null, null, null];
  vuShatterEls: (SVGElement | null)[] = [null, null, null, null];

  panelEl: SVGElement | null = null;
  lockedBadgeEl: SVGElement | null = null;
  drAutoBadgeEl: SVGElement | null = null;
  drPointerEl: SVGElement | null = null;
  drRotorEl: SVGElement | null = null;

  // VU Meter Overload Glass Shatter State
  isGlassShattered: boolean = false;
  vuRedStartTime: number = 0;
  vuCleanStartTime: number = 0;
  isHealing: boolean = false;
  lastSensKey: string = '';

  // Change detection caches
  lastAngles: [number, number, number, number] = [-999, -999, -999, -999];
  lastPhaseLed: number = -999;
  lastDisplayText: string = '';
  lastModeTitle: string = '';
  lastHeldButton: string | null = null;
  lastActiveInput: number = -999;
  lastMcRangeMode: string = '';
  lastMcAttenuatorStep: number = -999;
  lastLockedExpanded: boolean = false;
  lastAutoRangeState: boolean = false;
  lastAutoRangeTime: number = 0;
  lastDrKnobDb: number = -999;

  /* 2-digit red 7-segment RANGE readout for McCurdy mode */
  readonly MC_WIN = MC_WIN;
  lastMcDigits: string = '';

  // Callbacks
  onButtonPressed: ((name: string) => void) | null = null;
  onButtonReleased: ((name: string) => void) | null = null;

  constructor(containerEl: HTMLElement | null) {
    this.container = containerEl;
  }

  /* ---------------- Rendering helpers (delegates to xtm/) ---------------- */
  getCenterPlatePath(): string { return getCenterPlatePath(); }
  vuFrac(db: number): number { return scale.vuFrac(db); }
  vuAngle(p: number, isFisam = false): number { return scale.vuAngle(p, isFisam); }
  ppmFrac(db: number | null): number { return scale.ppmFrac(db); }
  ppmAngle(q: number, isFisam = false): number { return scale.ppmAngle(q, isFisam); }

  renderDotMatrix(text: string, x: number, y: number, pitch: number, onColor: string, offColor: string): string {
    return renderDotMatrix(text, x, y, pitch, onColor, offColor);
  }

  renderAltPpmFace(P: PolarFn, arc: ArcFn, ink: string, isFisam: boolean): string {
    return renderAltPpmFace(altPpmFace(this.ppmStandard), P, arc, ink, isFisam);
  }

  renderMeterShell(id: number, cx: number, cy: number, kind: 'vu' | 'ppm', isPowered: boolean, dialLamp: string, isBlackPpm = false, meterStyle = 'pimson', dialBg = 'auto'): string {
    return renderMeterShell(id, cx, cy, kind, isPowered, dialLamp, isBlackPpm, meterStyle, this.ppmStandard, dialBg);
  }

  renderMcCurdyPanel(): string { return renderMcCurdyPanel(); }
  renderMcCurdyCenter(): string { return renderMcCurdyCenter(); }
  renderSevenSeg(text: string): string { return renderSevenSeg(text, this.MC_WIN); }
  mcRangeText(model: XtmModel): string { return mcRangeText(model); }

  /* ---------------- Build Complete Base SVG Shell ---------------- */
  buildShell(model: XtmModel): string {
    this.currentMeterStyle = model?.meterStyle || 'pimson';
    return buildShellSvg({
      power: model.power,
      dialLamp: model.dialLamp,
      dialBg: model.dialBg,
      ppmLamp: model.ppmLamp,
      ppmDialBg: model.ppmDialBg,
      meterStyle: model.meterStyle,
      ppmStandard: this.ppmStandard
    });
  }

  /* ---------------- Explicit Shell Build Method ---------------- */
  build(model: XtmModel): void {
    if (!this.container) return;

    this.container.innerHTML = this.buildShell(model);
    this.initDom();
    this.lastMcDigits = '';
    this.lastPhaseLed = -999;
    this.lastActiveInput = -999;
    this.lastMcRangeMode = '';
    this.lastMcAttenuatorStep = -999;
    this.isBuilt = true;
  }

  /* ---------------- Fast Direct DOM Binding ---------------- */
  initDom(): void {
    if (!this.container) return;
    for (let i = 0; i < 4; i++) {
      this.needleEls[i] = this.container.querySelector<SVGElement>(`#xtm_needle_${i}`);
      this.needleGains[i] = Number(this.container.querySelector(`#xtm_meter_group_${i}`)?.getAttribute('data-gain')) || 1;
    }
    this.lastAngles.fill(999);
    this.phaseLedEls = [];
    for (let i = 0; i < 8; i++) {
      this.phaseLedEls[i] = this.container.querySelector<SVGElement>(`#xphase_led_${i}`);
      this.phaseLedRectEls[i] = this.container.querySelector<SVGElement>(`#xphase_ledr_${i}`);
    }
    this.vfdEl = this.container.querySelector<SVGElement>('#xvfd_group');
    this.modeTitleEl = this.container.querySelector<SVGElement>('#xtm_mode_title');
    queryButtonEls(this.container, this.btnEls);

    this.winkEls = [null];
    this.mcInputEls = [null];
    this.mcJackEls = [null];
    for (let i = 1; i <= 4; i++) {
      this.winkEls.push(this.container.querySelector<SVGElement>(`#wink_btn_${i}`));
      this.mcInputEls.push(this.container.querySelector<SVGElement>(`#mc_input_btn_${i}`));
      this.mcJackEls.push(this.container.querySelector<SVGElement>(`#mc_jack_${i}`));
    }

    this.vuShatterEls = [
      this.container.querySelector<SVGElement>('#vu_shatter_0'),
      null,
      this.container.querySelector<SVGElement>('#vu_shatter_2'),
      null
    ];

    this.panelEl = this.container.querySelector<SVGElement>('#xtm_master_panel');
    this.lockedBadgeEl = this.container.querySelector<SVGElement>('#xtm_center_locked_badge');
    this.drAutoBadgeEl = this.container.querySelector<SVGElement>('#dr_auto_badge');
    this.drPointerEl = this.container.querySelector<SVGElement>('#wbs_vintage_knob_pointer');
    this.drRotorEl = this.container.querySelector<SVGElement>('#wbs_vintage_knob_rotor');

    this.attachEvents();
  }

  /* ---------------- Event Delegation Attached Once ---------------- */
  attachEvents(): void {
    if (this._eventsAttached || !this.container) return;
    this._eventsAttached = true;
    attachPointerEvents(this.container, this);
  }

  /* ---------------- Priority 1: Needle Processing ---------------- */
  updateNeedles(levels: MeterFrameTelemetry, on: boolean = true, isFisam?: boolean): void {
    if (!this.container || !this.isBuilt) return;
    const fisam = isFisam !== undefined ? isFisam : (this.currentMeterStyle === 'fisam' || this.currentMeterStyle === 'sifam');
    applyNeedleAngles(needleAngles(levels, on, fisam), this.lastAngles, this.needleEls, this.needleGains);
    // PHASE needles: looked up again whenever the meters were rebuilt
    if (!this.phaseEls[0]?.isConnected) {
      this.phaseEls = [0, 2].map((i) => this.container!.querySelector<SVGElement>(`#xtm_phase_needle_${i}`));
      this.lastPhase = [999, 999];
    }
    applyPhaseNeedles(levels, on, fisam, this.phaseEls, this.lastPhase, this.needleGains);
  }
  /** each meter's angle gain (data-gain), read when the meters are built */
  needleGains: number[] = [1, 1, 1, 1];
  phaseEls: (SVGElement | null)[] = [null, null];
  cosPhi = new MxlPhaseNeedle();
  lissajous = new MxlLissajous();
  surround: Surround51 | null = null;
  lastPhase: number[] = [999, 999];

  /* ---------------- Priority 2: Secondary Visual Elements ---------------- */
  renderSecondary(model: XtmModel, levels: MeterFrameTelemetry): void {
    if (!this.container) return;
    // drawn again whenever the face drawn is not the model's (a theme change that slipped past isBuilt: the MXL logo
    // left round meters in MXL, user 2026-12-06)
    if (!this.isBuilt || (model.meterStyle && this.currentMeterStyle !== model.meterStyle)) {
      this.build(model);
    }

    const on = model.power;

    // 2. Phase Correlation LEDs (McCurdy mode: all-red rectangular segments in one window)
    const led = on ? levels.phaseLed : -1;
    const mc = document.body.classList.contains('theme-mccurdy') || document.body.classList.contains('theme-mccurdy-dark');
    const ledKey = phaseLedKey(led, mc);
    if (ledKey !== this.lastPhaseLed) {
      this.lastPhaseLed = ledKey;
      paintPhaseLeds(mc ? this.phaseLedRectEls : this.phaseLedEls, led, on, mc);
    }
    // MXL: the PHASE (COS φ) and Lissajous meters in the centre unit (only built in MXL)
    if (this.currentMeterStyle === 'mxl_square') {
      this.cosPhi.update(this.container, levels.phaseCorrelation, levels.phaseSide ?? 1, on && levels.hasAudio);
      this.lissajous.update(this.container, levels.lissajous, on && levels.hasAudio);
    }

    // 2b. The 5.1 strip: the TAP's six meter-tap channels, else the stereo source on L / R
    if (!this.surround?.connected) { const w = document.getElementById('pod22Wrap'); this.surround = w ? new Surround51(w) : null; } // in the POD-22
    this.surround?.render(model, channels51(levels.dbfs[0], levels.dbfs[1]), on);

    // 3. Signal Presence Tracking & 10s Loss of Signal Warning
    const now = performance.now();
    if (hasSignal(levels)) {
      this.lastAudioTime = now;
      this.hasSignalLost = false;
    } else if (now - this.lastAudioTime >= SIGNAL_LOSS_MS) {
      this.hasSignalLost = true;
    }

    // VFD Dot-Matrix Display: Alternating telemetry or 10s Loss of Signal warning
    const vfd = vfdFrame(model, levels, now, this.hasSignalLost);
    if ((vfd.txt !== this.lastDisplayText || this.hasSignalLost !== this.lastSignalLostState) && this.vfdEl) {
      this.lastDisplayText = vfd.txt;
      this.lastSignalLostState = this.hasSignalLost;
      this.vfdEl.innerHTML = renderVfd(vfd);
    }

    // McCurdy RANGE readout (only visible in McCurdy mode, kept current in both)
    const mcTxt = mcRangeText(model);
    if (mcTxt !== this.lastMcDigits && this.container) {
      const g = this.container.querySelector<SVGElement>('#xmc_digits');
      if (g) { g.innerHTML = renderMcRangeDigits(mcTxt); this.lastMcDigits = mcTxt; }
    }

    // 4. Status Title
    const title = modeTitle(model, this.hasSignalLost);
    if (title !== this.lastModeTitle && this.modeTitleEl) {
      this.lastModeTitle = title;
      this.modeTitleEl.textContent = title;
    }

    // 5. Button Press Visual Feedback
    if (this.heldButton !== this.lastHeldButton) {
      this.lastHeldButton = this.heldButton;
      paintButtons(this.btnEls, this.heldButton);
    }

    // 6. Selector Switch Interlocking Snap-Up State (WBS Wink Switches & McCurdy Side Switches)
    const activeInput = on ? model.getSelectedInput() : 0;
    if (activeInput !== this.lastActiveInput) {
      this.lastActiveInput = activeInput;
      for (let i = 1; i <= 4; i++) {
        // WBS Wink Switches across the bottom
        const wEl = this.winkEls[i];
        if (wEl) {
          const isOpen = (i === activeInput);
          wEl.classList.toggle('wink-open', isOpen);
          wEl.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
        }
        // McCurdy 4 switches across the side
        const mEl = this.mcInputEls[i];
        if (mEl) {
          const isLatched = (i === activeInput);
          mEl.classList.toggle('mc-btn-latched', isLatched);
          mEl.setAttribute('aria-pressed', isLatched ? 'true' : 'false');
        }
        // McCurdy .com: the patched jack
        const jEl = this.mcJackEls[i];
        if (jEl) {
          jEl.classList.toggle('mc-jack-active', i === activeInput);
          jEl.setAttribute('aria-pressed', i === activeInput ? 'true' : 'false');
        }
      }
    }

    // 7. VU Meter Glass Shatter & Sensitivity Reset Handling
    // Resets whenever sensitivity changes (range, level, input, attenuator step)
    const sensKey = `${model.mode}_${model.a.lvl}_${model.d.lvl}_${activeInput}_${model.mcAttenuatorStep}_${model.mcRangeMode}`;
    if (this.lastSensKey !== sensKey) {
      this.lastSensKey = sensKey;
      if (this.isGlassShattered || this.isHealing) {
        this.isGlassShattered = false;
        this.isHealing = false;
        this.updateShatterState(false, true);
      }
      this.vuRedStartTime = 0;
      this.vuCleanStartTime = 0;
    }

    // Glass Cracking Overload Detection: sustained extreme volume overload for 20 seconds
    // Volume threshold increased: requires sustained pinning in the red (+3 VU / +8 dB PPM / 0 dBFS clip)
    const pastZeroPeak = on && levels.hasAudio && (
      (levels.vuDb && (levels.vuDb[0] >= 3.0 || levels.vuDb[1] >= 3.0)) ||
      (levels.vu && (levels.vu[0] >= 1.0 || levels.vu[1] >= 1.0)) ||
      (levels.ppmDb && (levels.ppmDb[0] >= 8.0 || levels.ppmDb[1] >= 8.0)) ||
      (levels.ppm && (levels.ppm[0] >= 0.833 || levels.ppm[1] >= 0.833)) ||
      (levels.dbfs && (levels.dbfs[0] >= 0 || levels.dbfs[1] >= 0))
    );

    if (pastZeroPeak) {
      this.vuCleanStartTime = 0;
      this.isHealing = false;
      if (this.vuRedStartTime === 0) {
        this.vuRedStartTime = now;
      } else if (!this.isGlassShattered && (now - this.vuRedStartTime >= 20000)) {
        this.isGlassShattered = true;
        this.triggerRandomShatter();
      }
    } else {
      this.vuRedStartTime = 0;
      // Procedural Self-Healing: when out of overload, the glass fractures heal and dissolve away
      if (this.isGlassShattered) {
        if (this.vuCleanStartTime === 0) {
          this.vuCleanStartTime = now;
        } else if (!this.isHealing && (now - this.vuCleanStartTime >= 2000)) {
          // Out of overload for 2.0s -> start smooth self-healing fade
          this.isHealing = true;
          this.updateShatterState(false, false);
        } else if (this.isHealing && (now - this.vuCleanStartTime >= 3900)) {
          // Self-healing complete: hide overlay and reset state
          this.isGlassShattered = false;
          this.isHealing = false;
          this.vuCleanStartTime = 0;
          this.updateShatterState(false, true);
        }
      }
    }

    // 8. McCurdy Range Selector Switch & 31-Step Attenuator Sync
    const mcMode = model.mcRangeMode || 'outer';
    const mcStep = model.mcAttenuatorStep ?? 15;
    if (mcMode !== this.lastMcRangeMode || mcStep !== this.lastMcAttenuatorStep) {
      this.lastMcRangeMode = mcMode;
      this.lastMcAttenuatorStep = mcStep;

      // Update bat-handle switch stick (-24° Outer, 0° CAL, +24° Inner)
      const stick = this.container?.querySelector<SVGElement>('#mc_toggle_stick_rotor');
      if (stick) {
        const deg = mcMode === 'outer' ? -24 : (mcMode === 'inner' ? 24 : 0);
        stick.setAttribute('transform', `rotate(${deg})`);
      }

      // Update silkscreen toggle labels
      const lblOuter = this.container?.querySelector<SVGElement>('#mc_toggle_lbl_outer');
      const subOuter = this.container?.querySelector<SVGElement>('#mc_toggle_sub_outer');
      const lblCal = this.container?.querySelector<SVGElement>('#mc_toggle_lbl_cal');
      const lblInner = this.container?.querySelector<SVGElement>('#mc_toggle_lbl_inner');
      const subInner = this.container?.querySelector<SVGElement>('#mc_toggle_sub_inner');

      const isOuter = mcMode === 'outer';
      const isInner = mcMode === 'inner';
      const isCal = mcMode === 'cal';

      if (lblOuter) lblOuter.setAttribute('fill', isOuter ? '#fbbf24' : '#64748b');
      if (subOuter) {
        subOuter.setAttribute('fill', isOuter ? '#fbbf24' : '#64748b');
        subOuter.setAttribute('fill-opacity', isOuter ? '1' : '0.5');
      }
      if (lblCal) lblCal.setAttribute('fill', isCal ? '#fbbf24' : '#94a3b8');
      if (lblInner) lblInner.setAttribute('fill', isInner ? '#fbbf24' : '#64748b');
      if (subInner) {
        subInner.setAttribute('fill', isInner ? '#fbbf24' : '#64748b');
        subInner.setAttribute('fill-opacity', isInner ? '1' : '0.5');
      }

      // Highlight active scale ring on main attenuator dial
      const scaleOuter = this.container?.querySelector<SVGElement>('#mc_scale_outer_group');
      const scaleInner = this.container?.querySelector<SVGElement>('#mc_scale_inner_group');
      if (scaleOuter) {
        scaleOuter.style.transition = 'opacity 0.2s ease';
        scaleOuter.style.opacity = isOuter ? '1' : '0.35';
      }
      if (scaleInner) {
        scaleInner.style.transition = 'opacity 0.2s ease';
        scaleInner.style.opacity = isInner ? '1' : '0.35';
      }

      // Update main attenuator knob rotor pointer position
      const rotor = this.container?.querySelector<SVGElement>('#mccurdy_vintage_knob_rotor');
      if (rotor) {
        const cx = rotor.getAttribute('data-cx') || '1600';
        const cy = rotor.getAttribute('data-cy') || '186';
        const angle = (mcStep - 15) * 9;
        rotor.setAttribute('transform', `translate(${cx}, ${cy}) rotate(${angle.toFixed(1)})`);
      }
    }

    // 9. Locked Expanded Meters State
    if (this.lastLockedExpanded !== model.isLockedExpanded) {
      this.lastLockedExpanded = model.isLockedExpanded;
      if (this.panelEl) {
        this.panelEl.classList.toggle('xtm-expanded-meters', model.isLockedExpanded);
      }
      if (this.lockedBadgeEl) {
        this.lockedBadgeEl.style.opacity = model.isLockedExpanded ? '1' : '0';
      }
    }

    // 10. Auto-Range Indicator Badge & Continuous Auto-Range Adaptation
    if (this.lastAutoRangeState !== model.autoRange) {
      this.lastAutoRangeState = model.autoRange;
      if (this.drAutoBadgeEl) {
        this.drAutoBadgeEl.style.display = model.autoRange ? 'inline' : 'none';
      }
    }

    if (model.autoRange && on && levels.hasAudio) {
      if (now - this.lastAutoRangeTime >= 350) {
        this.lastAutoRangeTime = now;
        this.processAutoRange(model, levels);
      }
    }

    // 11. Vintage Ward-Beck DR Vernier Knob Pointer & Rotor Rotation (-50 to +30 dB)
    const currentSensDb = model.mode === 'A' ? model.lvlDb(model.a.lvl) : (model.mode === 'D' ? model.lvlDb(model.d.lvl) : model.getMcCurdySensitivityDb());
    if (this.lastDrKnobDb !== currentSensDb) {
      this.lastDrKnobDb = currentSensDb;
      const angle = Math.max(-180, Math.min(108, currentSensDb * 3.6));
      if (this.drPointerEl) {
        this.drPointerEl.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
      }
      if (this.drRotorEl) {
        this.drRotorEl.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
      }
    }
  }

  /* ---------------- Auto-Range Sensitivity Processor ---------------- */
  private processAutoRange(model: XtmModel, levels: MeterFrameTelemetry): void {
    if (!model.power || !levels.hasAudio) return;
    const maxVu = Math.max(levels.vuDb[0], levels.vuDb[1]);
    const maxPpm = levels.ppmDb ? Math.max(levels.ppmDb[0], levels.ppmDb[1]) : -99;
    const isPeakHot = (levels.peak && (levels.peak[0] || levels.peak[1])) || maxPpm > 3.0;

    let currentDb = model.getActiveReferenceLevel();
    const isMc = typeof document !== 'undefined' && (document.body?.classList.contains('theme-mccurdy') || document.body?.classList.contains('theme-mccurdy-dark'));
    if (isMc) {
      currentDb = model.getMcCurdySensitivityDb();
    }

    // Auto-range rule (ceiling +30 dB, floor -50 dB):
    // If signal pins VU meter (> +0.5 VU) or peak/PPM is hot, increase reference level (less gain, up to +30 dB)
    if ((maxVu > 0.5 || isPeakHot) && currentDb < 30) {
      const step = (maxVu > 2.0 || isPeakHot) ? 2 : 1;
      const targetDb = Math.min(30, currentDb + step);
      model.setSensitivityDb(targetDb);
    } else if (maxVu < -6.0 && maxVu > -40.0 && currentDb > -50) {
      // If signal is low (< -6 VU but not silence), decrease reference level (more gain)
      const step = maxVu < -12.0 ? 2 : 1;
      const targetDb = Math.max(-50, currentDb - step);
      model.setSensitivityDb(targetDb);
    }
  }

  /* ---------------- VU Meter Shattered Glass Fracture Control ---------------- */
  private triggerRandomShatter(): void {
    const vus = [0, 2];
    for (const id of vus) {
      const el = this.vuShatterEls[id];
      if (el) {
        const cx = parseFloat(el.getAttribute('data-cx') || String(id === 0 ? 373 : 2198));
        const cy = parseFloat(el.getAttribute('data-cy') || '210');
        updateRandomShatter(el, cx, cy, id);
        el.style.display = 'inline';
        // Trigger opacity fade-in
        void el.getBoundingClientRect();
        el.style.opacity = '1';
      }
    }
  }

  private updateShatterState(shattered: boolean, immediate: boolean = false): void {
    for (const el of this.vuShatterEls) {
      if (el) {
        if (shattered) {
          el.style.display = 'inline';
          el.style.opacity = '1';
        } else if (immediate) {
          el.style.display = 'none';
          el.style.opacity = '0';
        } else {
          // Self-healing fade
          el.style.opacity = '0';
        }
      }
    }
  }

  /* ---------------- Unified 60 FPS Direct Update Engine ---------------- */
  render(model: XtmModel, levels: MeterFrameTelemetry): void {
    if (!this.container) return;

    if (!this.isBuilt) {
      this.container.innerHTML = this.buildShell(model);
      this.initDom();
      this.isBuilt = true;
    }

    // 1. NEEDLES PROCESSED FIRST
    const isFisam = model ? (model.meterStyle === 'fisam' || model.meterStyle === 'sifam') : false;
    this.updateNeedles(levels, model ? model.power : true, isFisam);

    // 2. SECONDARY PROCESSING AFTER
    this.renderSecondary(model, levels);
  }
}
