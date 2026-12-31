/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The XTM (Ward-Beck XTM console) meter view: it builds the SVG (Scalable Vector Graphics) face and updates it at each frame.
 *
 * Why a separate file: this class keeps the DOM (Document Object Model) caches and the change-detection state of the face. The SVG and the
 * work of each frame are in ./xtm/ (layout, library, faces, skins, meter, shell, runtime). app.ts uses this class.
 * The needles move by transforms on the GPU (Graphics Processing Unit). The class changes only the elements that changed, and it does not
 * draw the full DOM again at each frame. This keeps the face at 60 FPS (frames per second) or more.
 *
 * The meters:
 * - Meter 0: channel A VU (Volume Unit) (warm amber dial).
 * - Meter 1: channel A black PPM (Peak Programme Meter) (European black dial with a luminous yellow needle).
 * - Meter 2: channel B VU (warm amber dial).
 * - Meter 3: channel B black PPM (European black dial with a luminous yellow needle).
 * - The centre console: the green WBS (Ward-Beck Systems) frame, the VFD (Vacuum Fluorescent Display), the 8-LED phase bar and the keys.
 */

import type { MeterFrameTelemetry, MeterStyle } from '../types/telemetry';
import type { XtmModel } from '../models/xtm-model';
import * as layout from './xtm/layout/wbs-layout';
import { MCCURDY_WINDOW } from './xtm/layout/mccurdy-layout';
import * as scale from './xtm/lib/scale-math';
import type { PolarFunction, ArcFunction } from './xtm/lib/svg';
import { renderDotMatrix } from './xtm/lib/dot-matrix';
import { renderSevenSegment } from './xtm/lib/seven-seg';
import { renderAlternatePpmFace, alternatePpmFace } from '../../SUB MODULE - PPM.WBSps.ca/web/faces/index';
import { renderMeterShell } from './xtm/meter/meter-shell';
import { updateRandomShatter } from './xtm/meter/shatter';
import { getCenterPlatePath } from './xtm/skins/wbs/center-plate';
import { renderMcCurdyPanel } from './xtm/skins/mccurdy/panel';
import { renderMcCurdyCenter } from './xtm/skins/mccurdy/center';
import { mcRangeText, renderMcRangeDigits } from './xtm/skins/mccurdy/range';
import { buildShellSvg } from './xtm/shell/build-shell';
import { needleAngles, applyNeedleAngles, applyPhaseNeedles } from './xtm/runtime/needles';
import { NeedleLayer } from './xtm/runtime/needle-layer';
import { phaseLedKey, paintPhaseLeds } from '../../SUB MODULE - Phase.WBSps.ca/web/runtime/phase-leds';
import { MxlPhaseNeedle } from '../../SUB MODULE - Phase.WBSps.ca/web/mxl-phase';
import { MxlLissajous } from '../../SUB MODULE - Phase.WBSps.ca/web/mxl-lissajous';
import { Surround51 } from '../../SUB MODULE - POD22.WBSps.ca/web/surround-pods';
import { donateCup } from './donate-cup';
import { cupShelf } from '../app/cup-hours';
import { installKey } from './install-key';
import { paintCores, systemLevels, systemReads } from './system-meters';
import { channels51 } from '../audio/engine/surround';
import { renderLikeBars } from '../app/like-dials';
import { hasSignal, SIGNAL_LOSS_MILLISECONDS } from './xtm/runtime/signal';
import { vfdFrame, renderVfd, modeTitle } from './xtm/runtime/vfd';
import type { ButtonElementBundle } from './xtm/runtime/buttons';
import { queryButtonElements, paintButtons } from './xtm/runtime/buttons';
import { describeSlider } from './xtm/runtime/face-keys';
import { attachPointerEvents } from './xtm/runtime/pointer';
import { attachZeroAdjust } from './xtm/meter/zero-adjust';

/** The WBS logo path, re-exported. Why: older callers import it from this file. */
export { WBS_LOGO_PATH } from './xtm/lib/wbs-logo';
export type { ButtonElementBundle } from './xtm/runtime/buttons';

/**
 * The XTM meter face.
 *
 * Why: the XTM tab shows the four meters and the centre console. app.ts builds it and calls render() at each frame.
 */
export class XtmView {
  container: HTMLElement | null;
  isBuilt: boolean = false;
  private _eventsAttached: boolean = false;

  // The key that the user holds down.
  heldButton: string | null = null;

  // The geometry of the face: the canvas, the meter windows, the pivots and the centre console (see xtm/layout).
  readonly VW: number = layout.VIEW_WIDTH;
  readonly VH: number = layout.VIEW_HEIGHT;
  readonly MW: number = layout.METER_WIDTH;
  readonly MH: number = layout.METER_HEIGHT;
  readonly MX: readonly number[] = layout.METER_CENTRES_LEFT;
  readonly MYc: number = layout.METER_CENTRE_TOP;
  readonly py: number = layout.PIVOT_TOP;
  readonly R: number = layout.SCALE_RADIUS;
  readonly DISP: { readonly left: number; readonly top: number; readonly width: number; readonly height: number } = layout.DISPLAY_WINDOW;
  readonly BX: Record<string, number> = layout.BUTTON_LEFT;
  readonly BW: number = layout.BUTTON_WIDTH;
  readonly BH: number = layout.BUTTON_HEIGHT;
  readonly BY: number = layout.BY;

  currentMeterStyle: MeterStyle = 'pimson';

  /** The PPM ballistics standard from Settings. Why: it selects the PPM face in WBS mode. */
  ppmStandard: string = 'type2';

  // The signal presence, for the 10 s loss-of-signal warning.
  lastAudioTime: number = performance.now();
  hasSignalLost: boolean = false;
  lastSignalLostState: boolean = false;

  // The DOM element caches. Why: the 60 FPS updates must not search the DOM or allocate.
  needleEls: (SVGElement | HTMLElement | null)[] = [null, null, null, null];
  phaseLedEls: (SVGElement | null)[] = [];      // The WBS round lamps.
  phaseLedRectEls: (SVGElement | null)[] = [];  // The McCurdy rectangular segments.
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
  knobSliders: Element[] = [];

  // The state of the VU glass shatter on overload.
  isGlassShattered: boolean = false;
  vuRedStartTime: number = 0;
  vuCleanStartTime: number = 0;
  isHealing: boolean = false;
  lastSensKey: string = '';

  // The change-detection caches. Why: the face changes an element only when its value changes.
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

  /* The 2-digit red 7-segment RANGE readout of the McCurdy mode. */
  readonly MC_WIN = MCCURDY_WINDOW;
  lastMcDigits: string = '';

  // The callbacks of the keys.
  onButtonPressed: ((name: string) => void) | null = null;
  onButtonReleased: ((name: string) => void) | null = null;

  /** Keeps the container. Why: build() draws the face into it later. */
  constructor(containerElement: HTMLElement | null) {
    this.container = containerElement;
  }

  /* ---------------- The rendering helpers (they call the functions in xtm/) ---------------- */
  /** Gives the path of the centre plate. Why: callers of the class use these helpers; the work is in xtm/. */
  getCenterPlatePath(): string { return getCenterPlatePath(); }
  /** Gives the VU scale fraction of a decibels value. */
  vuFrac(decibels: number): number { return scale.vuFraction(decibels); }
  /** Gives the VU needle angle of a scale fraction. */
  vuAngle(fraction: number, isFisam = false): number { return scale.vuAngle(fraction, isFisam); }
  /** Gives the PPM scale fraction of a decibels value. */
  ppmFrac(decibels: number | null): number { return scale.ppmFraction(decibels); }
  /** Gives the PPM needle angle of a scale fraction. */
  ppmAngle(fraction: number, isFisam = false): number { return scale.ppmAngle(fraction, isFisam); }

  /** Gives the SVG of a dot-matrix text. */
  renderDotMatrix(text: string, left: number, top: number, pitch: number, onColor: string, offColor: string): string {
    return renderDotMatrix(text, left, top, pitch, onColor, offColor);
  }

  /** Gives the SVG of the PPM face of the current standard. */
  renderAltPpmFace(polar: PolarFunction, arc: ArcFunction, ink: string, isFisam: boolean): string {
    return renderAlternatePpmFace(alternatePpmFace(this.ppmStandard), polar, arc, ink, isFisam);
  }

  /** Gives the SVG of one meter shell, with the current PPM standard. */
  renderMeterShell(id: number, centreLeft: number, centreTop: number, kind: 'vu' | 'ppm', isPowered: boolean, dialLamp: string, isBlackPpm = false, meterStyle = 'pimson', dialBackground = 'auto'): string {
    return renderMeterShell(id, centreLeft, centreTop, kind, isPowered, dialLamp, isBlackPpm, meterStyle, this.ppmStandard, dialBackground);
  }

  /** Gives the SVG of the McCurdy panel. */
  renderMcCurdyPanel(): string { return renderMcCurdyPanel(); }
  /** Gives the SVG of the McCurdy centre. */
  renderMcCurdyCenter(): string { return renderMcCurdyCenter(); }
  /** Gives the SVG of a 7-segment text in the McCurdy window. */
  renderSevenSeg(text: string): string { return renderSevenSegment(text, this.MC_WIN); }
  /** Gives the text of the McCurdy RANGE readout. */
  mcRangeText(model: XtmModel): string { return mcRangeText(model); }

  /* ---------------- The base SVG shell ---------------- */
  /** Gives the SVG of the full face for the model. Why: build() and render() put it into the container. */
  buildShell(model: XtmModel): string {
    this.currentMeterStyle = model?.meterStyle || 'pimson';
    return buildShellSvg({
      power: model.power,
      dialLamp: model.dialLamp,
      dialBackground: model.dialBackground,
      ppmLamp: model.ppmLamp,
      ppmDialBackground: model.ppmDialBackground,
      meterStyle: model.meterStyle,
      ppmStandard: this.ppmStandard
    });
  }

  /* ---------------- Build ---------------- */
  /** Draws the face and resets the caches. Why: a theme or style change needs a new face. */
  build(model: XtmModel): void {
    if (!this.container) return;

    this.container.innerHTML = this.buildShell(model);
    this.initDom();
    this.lastMcDigits = '';
    this.lastPhaseLed = -999;
    this.lastActiveInput = -999;
    this.lastMcRangeMode = '';
    this.lastMcAttenuatorStep = -999;
    this.lastDrKnobDb = -999;
    this.isBuilt = true;
  }

  /* ---------------- The DOM caches ---------------- */
  /** Finds the elements that the frames change and keeps them. Why: the frames must not search the DOM. */
  initDom(): void {
    if (!this.container) return;
    for (let meterIndex = 0; meterIndex < 4; meterIndex++) {
      this.needleEls[meterIndex] = this.container.querySelector<SVGElement>(`#xtm_needle_${meterIndex}`);
      this.needleGains[meterIndex] = Number(this.container.querySelector(`#xtm_meter_group_${meterIndex}`)?.getAttribute('data-gain')) || 1;
    }
    this.lastAngles.fill(999);
    this.phaseLedEls = [];
    for (let buttonIndex = 0; buttonIndex < 8; buttonIndex++) {
      this.phaseLedEls[buttonIndex] = this.container.querySelector<SVGElement>(`#xphase_led_${buttonIndex}`);
      this.phaseLedRectEls[buttonIndex] = this.container.querySelector<SVGElement>(`#xphase_ledr_${buttonIndex}`);
    }
    this.vfdEl = this.container.querySelector<SVGElement>('#xvfd_group');
    this.modeTitleEl = this.container.querySelector<SVGElement>('#xtm_mode_title');
    queryButtonElements(this.container, this.btnEls);

    this.winkEls = [null];
    this.mcInputEls = [null];
    this.mcJackEls = [null];
    for (let winkIndex = 1; winkIndex <= 4; winkIndex++) {
      this.winkEls.push(this.container.querySelector<SVGElement>(`#wink_btn_${winkIndex}`));
      this.mcInputEls.push(this.container.querySelector<SVGElement>(`#mc_input_btn_${winkIndex}`));
      this.mcJackEls.push(this.container.querySelector<SVGElement>(`#mc_jack_${winkIndex}`));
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
    this.knobSliders = [...this.container.querySelectorAll('.xtm-knob-slider')];

    this.relayer();
    this.attachEvents();
  }

  /** The needles as layers over the dial (runtime/needle-layer.ts, #112). */
  layers = new NeedleLayer();
  /**
   * Builds the needle layers again (or takes them away) and points the needle and crack caches at what is shown.
   * Why: after each build, and when the dual-meter mode (which moves the meter groups) is switched.
   */
  relayer(): void {
    if (!this.container) return;
    const container = this.container;
    this.layers.build(container, this.panelEl as SVGSVGElement | null);
    for (let needleIndex = 0; needleIndex < 4; needleIndex++) this.needleEls[needleIndex] = this.layers.needles[needleIndex] ?? container.querySelector<SVGElement>(`#xtm_needle_${needleIndex}`);
    this.phaseEls = [0, 2].map((needleIndex) => this.layers.phase[needleIndex] ?? container.querySelector<SVGElement>(`#xtm_phase_needle_${needleIndex}`));
    for (const needleIndex of [0, 2]) this.vuShatterEls[needleIndex] = this.layers.shatter[needleIndex] ?? container.querySelector<SVGElement>(`#vu_shatter_${needleIndex}`);
    this.lastAngles.fill(999);
    this.lastPhase = [999, 999];
  }

  /* ---------------- The events ---------------- */
  /** Connects the pointer events one time. Why: the face is built again often, and the events must not double. */
  attachEvents(): void {
    if (this._eventsAttached || !this.container) return;
    this._eventsAttached = true;
    attachPointerEvents(this.container, this);
    // The zero-adjust screws of the four meters (their drag, wheel and reset).
    attachZeroAdjust(this.container);
  }

  /* ---------------- Priority 1: the needles ---------------- */
  /** Moves the four needles and the PHASE needles. Why: the needles are the first job of each frame. */
  updateNeedles(levels: MeterFrameTelemetry, on: boolean = true, isFisam?: boolean): void {
    if (!this.container || !this.isBuilt) return;
    const fisam = isFisam !== undefined ? isFisam : (this.currentMeterStyle === 'fisam' || this.currentMeterStyle === 'sifam');
    applyNeedleAngles(needleAngles(levels, on, fisam), this.lastAngles, this.needleEls, this.needleGains);
    // Find the PHASE needles again when the meters were built again.
    if (!this.phaseEls[0]?.isConnected) {
      this.phaseEls = [0, 2].map((needleIndex) => this.container!.querySelector<SVGElement>(`#xtm_phase_needle_${needleIndex}`));
      this.lastPhase = [999, 999];
    }
    applyPhaseNeedles(levels, on, fisam, this.phaseEls, this.lastPhase, this.needleGains);
  }
  /** The angle gain (data-gain) of each meter. Why: initDom() reads it when the meters are built. */
  needleGains: number[] = [1, 1, 1, 1];
  phaseEls: (SVGElement | HTMLElement | null)[] = [null, null];
  /** The PHASE (COS φ) meter of the MXL (Media eXchange Layer) centre unit. */
  cosPhi = new MxlPhaseNeedle();
  /** The Lissajous meter of the MXL centre unit. */
  lissajous = new MxlLissajous();
  /** The 5.1 strip in the POD-22, or null when the POD-22 is not there. */
  surround: Surround51 | null = null;
  /** The preservation society's coffee cup, right of the 5.1 strip (donate-cup.ts). */
  cup: HTMLElement | null = null;
  footerCup: HTMLElement | null = null;
  /** The coffee counter on top of the POD-22: a cup for each hour here (cup-hours.ts). */
  cupRow: HTMLElement | null = null;
  /** The install key under the cup: the Tap for this computer, the page as an app (install-key.ts). */
  install: HTMLElement | null = null;
  /** The bars of the cores, in the cup's place once the cup is gone (system-meters.ts). */
  cores: HTMLElement | null = null;
  lastPhase: number[] = [999, 999];

  /* ---------------- Priority 2: the other elements ---------------- */
  /** Updates all the elements of the face other than the needles. Why: render() calls it after the needles. */
  renderSecondary(model: XtmModel, levels: MeterFrameTelemetry): void {
    if (!this.container) return;
    // Draw the face again when it is not the face of the model. A theme change can miss isBuilt: the MXL logo left
    // round meters in MXL (user, 2026-12-06).
    if (!this.isBuilt || (model.meterStyle && this.currentMeterStyle !== model.meterStyle)) {
      this.build(model);
    }

    const on = model.power;

    // 2. The phase correlation LEDs (McCurdy mode: all-red rectangular segments in one window).
    const led = on ? levels.phaseLed : -1;
    const mc = document.body.classList.contains('theme-mccurdy') || document.body.classList.contains('theme-mccurdy-dark');
    const ledKey = phaseLedKey(led, mc);
    if (ledKey !== this.lastPhaseLed) {
      this.lastPhaseLed = ledKey;
      paintPhaseLeds(mc ? this.phaseLedRectEls : this.phaseLedEls, led, on, mc);
    }
    // MXL: the PHASE (COS φ) and Lissajous meters in the centre unit (only built in MXL).
    if (this.currentMeterStyle === 'mxl_square') {
      this.cosPhi.update(this.container, levels.phaseCorrelation, levels.phaseSide ?? 1, on && levels.hasAudio);
      this.lissajous.update(this.container, levels.lissajous, on && levels.hasAudio);
    }
    // Wireframe: the Lissajous meter that stands in the centre.
    else if (document.body.classList.contains('theme-wireframe')) this.lissajous.update(this.container, levels.lissajous, on && levels.hasAudio);

    // 2b. The 5.1 strip: the six meter-tap channels of the TAP. If not, the stereo source on L / R.
    if (!this.surround?.connected) { const wrap = document.getElementById('pod22Wrap'); this.surround = wrap ? new Surround51(wrap) : null; } // It is in the POD-22.
    if (!this.cup?.isConnected) { const wrap = document.getElementById('pod22Wrap'); this.cup = wrap ? donateCup(wrap) : null; } // and the cup at its right
    // APK hides the POD-22, so its cup stands in the footer (user, 2026-12-25: "in the APK mode and Like.audio mode, there should be a coffee cup if in free mode")
    if (!this.footerCup?.isConnected) { const logos = document.querySelector('#auxDrawer .drawer-toggle-right'); if (logos) { const host = document.createElement('span'); host.className = 'footer-cup'; logos.before(host); this.footerCup = donateCup(host); } }
    if (!this.cupRow?.isConnected) { const wrap = document.getElementById('pod22Wrap'); this.cupRow = wrap ? cupShelf(wrap) : null; } // a cup for each hour here, on top of it (cup-hours.ts)
    if (!this.install?.isConnected) { const wrap = document.getElementById('pod22Wrap'); this.install = wrap ? installKey(wrap) : null; } // the install key under it
    // The cup filled and gone: the strip's C LFE (Low-Frequency Effects) Ls Rs show the computer, and the cores stand in the cup's place.
    const cupHidden = !!this.cup?.hidden;
    systemReads(cupHidden);
    this.surround?.system(cupHidden);
    if (cupHidden) {
      if (!this.cores?.isConnected) { this.cores = document.createElement('div'); this.cores.className = 'p22-cores'; document.getElementById('pod22Wrap')?.appendChild(this.cores); }
      const five1 = channels51(levels.dbfs[0], levels.dbfs[1]);
      const systemLevelsNow = systemLevels(five1[0]!, five1[1]!) ?? [five1[0]!, five1[1]!, -120, -120, -120, -120];
      this.surround?.render(model, systemLevelsNow, true);
      renderLikeBars(model, systemLevelsNow, true); // Like.audio: the strip's L / R stand between the VU and the PPM of each side
      paintCores(this.cores);
    } else {
      this.cores?.remove();
      const five1 = channels51(levels.dbfs[0], levels.dbfs[1]);
      this.surround?.render(model, five1, on);
      renderLikeBars(model, five1, on);
    }

    // 3. The signal presence and the 10 s loss-of-signal warning.
    const now = performance.now();
    if (hasSignal(levels)) {
      this.lastAudioTime = now;
      this.hasSignalLost = false;
    } else if (now - this.lastAudioTime >= SIGNAL_LOSS_MILLISECONDS) {
      this.hasSignalLost = true;
    }

    // The VFD dot-matrix display: the telemetry in turn, or the 10 s loss-of-signal warning.
    const vfd = vfdFrame(model, levels, now, this.hasSignalLost);
    if ((vfd.text !== this.lastDisplayText || this.hasSignalLost !== this.lastSignalLostState) && this.vfdEl) {
      this.lastDisplayText = vfd.text;
      this.lastSignalLostState = this.hasSignalLost;
      this.vfdEl.innerHTML = renderVfd(vfd);
      this.vfdEl.setAttribute('data-text', vfd.text); // the dots as text
    }

    // The McCurdy RANGE readout. It shows only in McCurdy mode, but it stays current in both modes.
    const mccurdyText = mcRangeText(model);
    if (mccurdyText !== this.lastMcDigits && this.container) {
      const digitGroup = this.container.querySelector<SVGElement>('#xmc_digits');
      if (digitGroup) { digitGroup.innerHTML = renderMcRangeDigits(mccurdyText); this.lastMcDigits = mccurdyText; }
    }

    // 4. The status title.
    const title = modeTitle(model, this.hasSignalLost);
    if (title !== this.lastModeTitle && this.modeTitleEl) {
      this.lastModeTitle = title;
      this.modeTitleEl.textContent = title;
    }

    // 5. Show the key that the user holds down.
    if (this.heldButton !== this.lastHeldButton) {
      this.lastHeldButton = this.heldButton;
      paintButtons(this.btnEls, this.heldButton);
    }

    // 6. The interlocked input selector keys (the WBS wink switches and the McCurdy side switches).
    const activeInput = on ? model.getSelectedInput() : 0;
    if (activeInput !== this.lastActiveInput) {
      this.lastActiveInput = activeInput;
      for (let winkIndex = 1; winkIndex <= 4; winkIndex++) {
        // The WBS wink switches across the bottom.
        const winkElement = this.winkEls[winkIndex];
        if (winkElement) {
          const isOpen = (winkIndex === activeInput);
          winkElement.classList.toggle('wink-open', isOpen);
          winkElement.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
        }
        // The 4 McCurdy switches on the side.
        const inputElement = this.mcInputEls[winkIndex];
        if (inputElement) {
          const isLatched = (winkIndex === activeInput);
          inputElement.classList.toggle('mc-btn-latched', isLatched);
          inputElement.setAttribute('aria-pressed', isLatched ? 'true' : 'false');
        }
        // McCurdy .com: the patched jack.
        const jackElement = this.mcJackEls[winkIndex];
        if (jackElement) {
          jackElement.classList.toggle('mc-jack-active', winkIndex === activeInput);
          jackElement.setAttribute('aria-pressed', winkIndex === activeInput ? 'true' : 'false');
        }
      }
    }

    // 7. The VU glass shatter and its reset.
    // A change of sensitivity (range, level, input, attenuator step) resets it.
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

    // The glass cracks after 20 s of continuous large overload.
    // The overload is a needle held in the red: +3 VU, +8 decibels PPM or a 0 dBFS clip.
    const pastZeroPeak = on && levels.hasAudio && (
      (levels.vuDecibels && (levels.vuDecibels[0] >= 3.0 || levels.vuDecibels[1] >= 3.0)) ||
      (levels.vu && (levels.vu[0] >= 1.0 || levels.vu[1] >= 1.0)) ||
      (levels.ppmDecibels && (levels.ppmDecibels[0] >= 8.0 || levels.ppmDecibels[1] >= 8.0)) ||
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
      // Self-healing: after the overload stops, the cracks heal and fade.
      if (this.isGlassShattered) {
        if (this.vuCleanStartTime === 0) {
          this.vuCleanStartTime = now;
        } else if (!this.isHealing && (now - this.vuCleanStartTime >= 2000)) {
          // After 2.0 s without overload, start the self-healing fade.
          this.isHealing = true;
          this.updateShatterState(false, false);
        } else if (this.isHealing && (now - this.vuCleanStartTime >= 3900)) {
          // The self-healing is complete. Hide the overlay and reset the state.
          this.isGlassShattered = false;
          this.isHealing = false;
          this.vuCleanStartTime = 0;
          this.updateShatterState(false, true);
        }
      }
    }

    // 8. The McCurdy range selector switch and the 31-step attenuator.
    const mcMode = model.mcRangeMode || 'outer';
    const mcStep = model.mcAttenuatorStep ?? 15;
    if (mcMode !== this.lastMcRangeMode || mcStep !== this.lastMcAttenuatorStep) {
      this.lastMcRangeMode = mcMode;
      this.lastMcAttenuatorStep = mcStep;

      // Turn the bat-handle switch (-24° Outer, 0° CAL, +24° Inner).
      const stick = this.container?.querySelector<SVGElement>('#mc_toggle_stick_rotor');
      if (stick) {
        const degrees = mcMode === 'outer' ? -24 : (mcMode === 'inner' ? 24 : 0);
        stick.setAttribute('transform', `rotate(${degrees})`);
      }

      // Colour the silkscreen labels of the switch.
      const outerLabel = this.container?.querySelector<SVGElement>('#mc_toggle_lbl_outer');
      const subOuter = this.container?.querySelector<SVGElement>('#mc_toggle_sub_outer');
      const calibrateLabel = this.container?.querySelector<SVGElement>('#mc_toggle_lbl_cal');
      const innerLabel = this.container?.querySelector<SVGElement>('#mc_toggle_lbl_inner');
      const subInner = this.container?.querySelector<SVGElement>('#mc_toggle_sub_inner');

      const isOuter = mcMode === 'outer';
      const isInner = mcMode === 'inner';
      const isCal = mcMode === 'cal';

      if (outerLabel) outerLabel.setAttribute('fill', isOuter ? '#fbbf24' : '#64748b');
      if (subOuter) {
        subOuter.setAttribute('fill', isOuter ? '#fbbf24' : '#64748b');
        subOuter.setAttribute('fill-opacity', isOuter ? '1' : '0.5');
      }
      if (calibrateLabel) calibrateLabel.setAttribute('fill', isCal ? '#fbbf24' : '#94a3b8');
      if (innerLabel) innerLabel.setAttribute('fill', isInner ? '#fbbf24' : '#64748b');
      if (subInner) {
        subInner.setAttribute('fill', isInner ? '#fbbf24' : '#64748b');
        subInner.setAttribute('fill-opacity', isInner ? '1' : '0.5');
      }

      // Highlight the active scale ring on the main attenuator dial.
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

      // Turn the pointer of the main attenuator knob.
      const rotor = this.container?.querySelector<SVGElement>('#mccurdy_vintage_knob_rotor');
      if (rotor) {
        const cx = rotor.getAttribute('data-cx') || '1600';
        const centreTop = rotor.getAttribute('data-cy') || '186';
        const angle = (mcStep - 15) * 9;
        rotor.setAttribute('transform', `translate(${cx}, ${centreTop}) rotate(${angle.toFixed(1)})`);
      }
    }

    // 9. The locked expanded meters.
    if (this.lastLockedExpanded !== model.isLockedExpanded) {
      this.lastLockedExpanded = model.isLockedExpanded;
      if (this.panelEl) {
        this.panelEl.classList.toggle('xtm-expanded-meters', model.isLockedExpanded);
        this.relayer(); // the dual-meter mode moves the meter groups: SVG needles there
      }
      if (this.lockedBadgeEl) {
        this.lockedBadgeEl.style.opacity = model.isLockedExpanded ? '1' : '0';
      }
    }

    // 10. The auto-range badge and the continuous auto-range.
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

    // A screen reader hears the level that UP and DOWN change: the attenuator's in the McCurdy themes, else the meter's
    // reference level. In POD-33 (tone generator) mode they change the tone's level, so the words come from the display.
    const attenuated = /\btheme-mccurdy/.test(document.body.className);
    const heardDecibels = attenuated ? model.getMcCurdySensitivityDecibels() : model.levelDecibels(model.mode === 'D' ? model.d.lvl : model.a.lvl);
    const heardWords = model.mode === 'S' ? model.getInputSensText().trim() : `${heardDecibels} dB${attenuated ? `, ${mcMode} range` : ''}`;
    for (const slider of this.knobSliders) describeSlider(slider, heardDecibels, heardWords);

    // 11. Turn the pointer and the rotor of the Ward-Beck DR vernier knob (-50 to +30 decibels).
    const currentSensitivityDecibels = model.mode === 'A' ? model.levelDecibels(model.a.lvl) : (model.mode === 'D' ? model.levelDecibels(model.d.lvl) : model.getMcCurdySensitivityDecibels());
    if (this.lastDrKnobDb !== currentSensitivityDecibels) {
      this.lastDrKnobDb = currentSensitivityDecibels;
      const angle = Math.max(-180, Math.min(108, currentSensitivityDecibels * 3.6));
      if (this.drPointerEl) {
        this.drPointerEl.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
      }
      if (this.drRotorEl) {
        this.drRotorEl.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
      }
    }
  }

  /* ---------------- Auto-range ---------------- */
  /** Moves the sensitivity 1 or 2 decibels toward a good level. Why: AUTO RANGE keeps the needles on the scale. */
  private processAutoRange(model: XtmModel, levels: MeterFrameTelemetry): void {
    if (!model.power || !levels.hasAudio) return;
    const loudestVu = Math.max(levels.vuDecibels[0], levels.vuDecibels[1]);
    const loudestPpm = levels.ppmDecibels ? Math.max(levels.ppmDecibels[0], levels.ppmDecibels[1]) : -99;
    const isPeakHot = (levels.peak && (levels.peak[0] || levels.peak[1])) || loudestPpm > 3.0;

    let currentDecibels = model.getActiveReferenceLevel();
    const isMc = typeof document !== 'undefined' && (document.body?.classList.contains('theme-mccurdy') || document.body?.classList.contains('theme-mccurdy-dark'));
    if (isMc) {
      currentDecibels = model.getMcCurdySensitivityDecibels();
    }

    // The auto-range rule (ceiling +30 decibels, floor -50 decibels):
    // If the signal is above +0.5 VU or the peak/PPM is hot, increase the reference level (less gain, at most +30 decibels).
    if ((loudestVu > 0.5 || isPeakHot) && currentDecibels < 30) {
      const step = (loudestVu > 2.0 || isPeakHot) ? 2 : 1;
      const targetDecibels = Math.min(30, currentDecibels + step);
      model.setSensitivityDecibels(targetDecibels);
    } else if (loudestVu < -6.0 && loudestVu > -40.0 && currentDecibels > -50) {
      // If the signal is low (below -6 VU but not silence), decrease the reference level (more gain).
      const step = loudestVu < -12.0 ? 2 : 1;
      const targetDecibels = Math.max(-50, currentDecibels - step);
      model.setSensitivityDecibels(targetDecibels);
    }
  }

  /* ---------------- The VU glass shatter ---------------- */
  /** Draws new random cracks on the two VU meters and shows them. Why: 20 s of overload cracks the glass. */
  private triggerRandomShatter(): void {
    const vuMeters = [0, 2];
    // layout-ok: the read starts the CSS (Cascading Style Sheets) fade-in; two meters, one time per shatter
    for (const id of vuMeters) {
      const element = this.vuShatterEls[id];
      if (element) {
        const cx = parseFloat(element.getAttribute('data-cx') || String(id === 0 ? 373 : 2198));
        const centreTop = parseFloat(element.getAttribute('data-cy') || '210');
        updateRandomShatter(element, cx, centreTop, id);
        element.style.display = 'inline';
        // Start the opacity fade-in.
        void element.getBoundingClientRect();
        element.style.opacity = '1';
      }
    }
  }

  /** Shows, fades or hides the cracks. Why: the shatter, the self-healing and the reset use it. */
  private updateShatterState(shattered: boolean, immediate: boolean = false): void {
    for (const element of this.vuShatterEls) {
      if (element) {
        if (shattered) {
          element.style.display = 'inline';
          element.style.opacity = '1';
        } else if (immediate) {
          element.style.display = 'none';
          element.style.opacity = '0';
        } else {
          // The self-healing fade.
          element.style.opacity = '0';
        }
      }
    }
  }

  /* ---------------- The frame update ---------------- */
  /** Updates the face for one frame: the needles first, then the other elements. Why: app.ts calls it at each frame. */
  render(model: XtmModel, levels: MeterFrameTelemetry): void {
    if (!this.container) return;

    if (!this.isBuilt) {
      this.container.innerHTML = this.buildShell(model);
      this.initDom();
      this.isBuilt = true;
    }

    // 1. The needles first.
    const isFisam = model ? (model.meterStyle === 'fisam' || model.meterStyle === 'sifam') : false;
    this.updateNeedles(levels, model ? model.power : true, isFisam);

    // 2. The other elements after.
    this.renderSecondary(model, levels);
  }
}
