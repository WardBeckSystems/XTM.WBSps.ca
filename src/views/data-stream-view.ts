/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Data Stream view (footer tab "data"): the Audio Flux Capacitor, the MXL rings, the layered Linux audio pipeline
 * and the X67 transmitters (the EBU DMF / MXL continuous circular ring buffers).
 *
 * Why a separate file: this view owns the rings poll of the TAP and gives the ring data to the eyes, the transmitter
 * modules and the moved modules. app.ts uses it.
 * - flux-capacitor.ts draws the eyes. tx-names.ts holds the transmitter names and groups.
 * - pipeline-graph.ts draws the pipeline. watermark-box.ts, bpm-module.ts and meter-ring.ts are parts of it.
 * - The routing is in the Web Router submodule (tab "routing"). The POD-33, M452S and CBC panels are in
 *   generators-view.ts (tab "generators").
 */

import { setDotName, setDotAlarm } from './xtm/lib/dot-name';

/** The widths of the HUD screens, in characters: a value, and the detail under it. */
const HUD_VAL = 13, HUD_SUB = 20;
/** The HUD readings of the eye change at most this often, in ms (#76). Why: a dot screen drawn at each frame is a style recalc at each frame. */
const HUD_MS = 250;
import { openDotKeyboard } from './xtm/lib/dot-keyboard';
import { TX_NAMES_KEY, TX_GROUPS_KEY, TX_GROUPS, TX_NAMES, txGroup } from './tx-names';

/** The group of a transmitter, re-exported. Why: callers import it from this file. */
export { txGroup } from './tx-names';

import type { AppContext } from '../app/app-context';
import type { XtmModel } from '../models/xtm-model';
import { inputAssignment, inputCaption, inputFlowId } from '../app/input-assign';
import {
  getActiveXmxlInstances,
  onXmxlInstancesChanged,
  watchXmxl,
  connectXmxlStream,
  setSelectedXmxlInstance,
  type XmxlInstance,
} from '../audio/engine/sources/xmxl-discovery';
import { PipelineGraph } from './pipeline-graph';
import { WatermarkBox } from './watermark-box';
import { BpmModule } from './bpm-module';
import { PhaseMeter } from '../../Phase.WBSps.ca/web/phase-meter';
import { measuredPhase } from '../../Phase.WBSps.ca/web/dsp/phase-reading';
import { mountVisualizers } from '../../Visualizers.WBSps.ca/web';
import { ComputerModule } from '../../Computer.WBSps.ca/web';
import { Pod22Rack8 } from '../../POD22.WBSps.ca/web/pod22-micro';
import { MeterRing } from './meter-ring';
import { flashCopyResult } from './copy-flash';
import { FluxCapacitor } from '../../FluxCapacitor.WBSps.ca/web/flux-capacitor';
import { drawQuadFlux } from '../../FluxCapacitor.WBSps.ca/web/quad-flux';
import { type MeterArt, Tx8 } from '../../WebRouter/src';
import { FILTER_FACES } from '../../Filters.WBSps.ca/web';
import { ECHO_FACES } from '../../Echo.WBSps.ca/web';
import { TRIM_FACES } from '../../Trim.WBSps.ca/web';
import { SHUFFLER_FACES } from '../../Channel-Shuffler.WBSps.ca/web';
import { LONG_DELAY_FACES } from '../../Long-Delay.WBSps.ca/web';
import { COMPRESSOR_FACES } from '../../Compressor.WBSps.ca/web';
import { module as wbsModule } from '../modules/wbs-module';
import { registerApiHover, type ApiTarget } from '../app/api-hover';
import { tapAt } from '../core/tap-base';
import { whenMounted } from '../app/lazy-mount';
import { isShown, onShown, putAttr, putText, ShownTimer } from '../modules/visible-loop';

/**
 * The view of the data tab.
 *
 * Why: the user must see the MXL rings, the pipeline and the transmitters of the TAP, live.
 */
/**
 * Puts a reading of the CLOCK module on its screen: two rows of 24 big letters, cut at the spaces, a path after its
 * last folder ("/dev/shm/mxl/" over "domain-wbs-dmf-01").
 *
 * Why: the readings were cut off at 16 small letters (user, 2026-12-13: CLOCK two modules wide, readouts larger, the
 * full text).
 */
function clockDots(el: Element | null, text: string): void {
  const t = text.includes(' ') ? text : text.replace(/^(.*\/)(.+)$/, '$1 $2');
  setDotName(el, t, 24, 'red', 2);
}

export class DataStreamView {
  container: HTMLElement | null;
  ctx: AppContext | null = null;
  isBuilt: boolean = false;

  // The Audio Flux Capacitor.
  eyeCanvas: HTMLCanvasElement | null = null;
  cachedWaveform: any = null;
  // The real MXL ring state, polled from /api/mxl/rings (no data is made up).
  mxlRings: { flows: any[]; ntp_sec?: number } | null = null;
  mxlRingsAt: number = 0;
  /** The number of polls in a row with no answer. Why: NO TAP shows only after a few, never before the first answer can come. */
  ringsDown = 0;
  genGridKey: string = '';

  // The XMXL instances and the flow discovery.
  detectedInstances: XmxlInstance[] = [];
  selectedPort: number = 8467;
  selectedInstanceId: string = 'xmxl-8467';
  selectedFlowId: string = 'wbs-flow-master-stereo';
  activeXmxlDisconnect: (() => void) | null = null;
  liveMxlTelemetry: any = null;
  unsubscribeXmxl?: () => void;
  graph: PipelineGraph | null = null;
  flowRingsKey = '';
  /** The answers that the transmitter cards were last made from (rings time, AES67 time, old or not). Why: make the cards again only when it changes (#88). */
  private flowStamp = '';
  // The AES67 transmitter of each MXL flow (GET/POST /api/aes67 on the TAP).
  aes67: Record<string, any> = {};
  /**
   * The keys of each transmitter that the cards, lamps and titles read (`?fields=`; the SDP is asked alone on a copy).
   *
   * Why: the whole answer is about 330 kB, 70 % of it the SDPs and paths, and the cards ask each second (XTM#42).
   */
  static readonly AES67_FIELDS = 'flow_id,name,label,running,error,multicast_ip,port,ttl,source_ip,encoding,sample_rate,channels,ptime_ms,payload_type,packets,underruns,rate_ppm,engine,mirror_of';
  aes67At = 0;
  /**
   * The AES67 polls in a row with no answer. Why (#43): the TX keys went away when the last answer was 3 s old, so a
   * hidden view (its polls stop) or a slow answer on a busy machine built all transmitter cards again twice (keys off,
   * then on). Now only three failed polls take them away, as NO TAP (ringsDown).
   */
  aes67Down = 0;
  /** The flows on the ring cards, including the idle Tap placeholder. */
  private flowCards: any[] = [];
  /** The VU meter of the console (set by the host). Why: the phase meters use its art. */
  meterArt: (() => MeterArt | null) | null = null;
  ringsHost: HTMLElement | null = null;
  /** The TX-8 modules (WebRouter/src/tx8.ts): a box-less holder put first in the transmitters' bay after each redraw of it. */
  private tx8Set: HTMLElement | null = null;

  /** Finds an element in the data tab, then in the MXL ring card that moved into the Transmitters tab. */
  private $(sel: string): HTMLElement | null {
    return (this.container?.querySelector(sel) ?? this.ringsHost?.querySelector(sel) ?? null) as HTMLElement | null;
  }
  /** The /api/mxl answer: the domain, the SHM base and the definition of each flow (for the connection info). */
  mxlInfo: any = null;

  // The ring buffer state.
  ringHead: number = 0;
  /** The default ring length in frames: 10.0 s at 48 kHz (Float32). */
  readonly RING_CAPACITY: number = 480000;
  /** The default quantum in frames. */
  readonly QUANTUM: number = 256;

  /** Keeps the container and starts the XMXL watch. Why: build() draws into the container later. */
  constructor(containerEl: HTMLElement | null) {
    this.container = containerEl;
    watchXmxl(containerEl);
  }

  /** Draws the tab, moves its modules to their racks and starts the polls. Why: app.ts calls it once. */
  build(ctx: AppContext): void {
    this.ctx = ctx;
    this.eyeHosts.forEach((h) => this.hearWhileShown(h)); // Hosts watched before the build hear from now on.
    if (!this.container) return;
    this.container.innerHTML = this.renderHtml();
    // The MXL ring buffers are in their own tab: Transmitters (#mxlStage).
    const ringsHost = document.getElementById('mxlRingsStage');
    const buffer = this.container.querySelector('.rc-data-buffer');
    if (ringsHost && buffer) { ringsHost.appendChild(buffer); this.ringsHost = ringsHost; }
    // The TX-8s first in the transmitters' rack (XTM.WBSps.ca#49): each transmitter's on / off key and lamp. The holder
    // has no box (display: contents), so its modules are pieces of the bay; the poll runs while the bay shows.
    const txBay = this.$('#rcFlowRings');
    if (txBay && !this.tx8Set) {
      this.tx8Set = document.createElement('div');
      this.tx8Set.className = 'wr-tx8-set';
      this.tx8Set.style.display = 'contents';
      txBay.prepend(this.tx8Set);
      new Tx8(this.tx8Set, { shownBy: txBay });
    }
    this.cacheNeedles();
    const wm = this.container.querySelector('#rcWatermarkBox') as HTMLElement | null;
    if (wm) new WatermarkBox(wm, () => (this.mxlRings?.flows ?? []).filter((f: any) => !f.idle));
    this.placeModules(); // After the needles and the watermark box are bound, so that they stay bound when they move.
    this.initXmxlBinding();
    this.startRingsPoll();
    if (!this.hoverOn) { this.hoverOn = true; registerApiHover((el) => this.apiOf(el)); }
    const graphEl = this.container.querySelector('#rcPipelineGraph') as HTMLElement | null;
    // A click on a pipeline card clips the test point there. The eye follows it.
    if (graphEl) {
      this.graph = new PipelineGraph(graphEl, (on) => { if (on) this.setFlow('wbs-test-point'); });
      // The graph is a rack of its own: the MXL tab (#pipelineStage; user, 2026-12-04: "all this should be on a
      // tab called MXL").
      const pipeCol = this.container.querySelector('.rc-pipeline-col') as HTMLElement | null;
      const deck = document.querySelector('#pipelineStage .rc-top-monitoring-deck');
      if (pipeCol && deck) deck.appendChild(pipeCol);
      this.graph.start();
      this.updateXmxlBar();
    }
    this.isBuilt = true;
  }

  /** Shows a specific MXL flow. Why: the Web Router gives one when the POD-33 / M452S engage. */
  setFlow(flowId: string): void {
    this.selectedFlowId = flowId;
    this.updateXmxlBar();
  }

  /** Finds the eye canvas and connects its audio. */
  private cacheNeedles(): void {
    if (!this.container) return;
    this.eyeCanvas = this.container.querySelector('#rcEyeCanvas') as HTMLCanvasElement | null;
    // The eye hears the metered blocks while it is on screen (as the VISUALIZERS do). No tap when it is off screen.
    const audio = (this.ctx as any)?.audio;
    if (this.eyeCanvas) this.hearWhileShown(this.eyeCanvas);
  }
  /** The eyes on screen. Why: the metered blocks feed the meter ring while one of them shows (one tap for all). */
  private eyesShown = new Set<Element>();
  /** Connects the metered blocks to the meter ring while the element shows. */
  private hearWhileShown(el: Element): void {
    const audio = (this.ctx as any)?.audio;
    if (!audio?.blockTaps) return;
    onShown(el, (on) => {
      if (on) this.eyesShown.add(el); else this.eyesShown.delete(el);
      if (this.eyesShown.size) audio.blockTaps.add(this.meterRing.push); else audio.blockTaps.delete(this.meterRing.push);
    });
  }

  /** The phase meter in the Ref Tones rack, after the REF modules of the POD-33 (user, 2026-12-03). */
  private phaseMeter: PhaseMeter | null = null;
  /**
   * The small phase meter in the data tab, after the NETWORK AoIP module of the pipeline (user, 2026-12-03).
   *
   * Why: the Ward-Beck.ca and McCurdyRadio.ca themes have no phase meter on the console face (the .com XTM and ATS
   * faces have one).
   */
  private rxPhaseMeter: PhaseMeter | null = null;

  /**
   * Moves the parts of the data tab that are modules in other racks (docs/MODULE-CONTRACT.md).
   *
   * Why: the user put these modules in other racks:
   * - The phase correlation goes into the Ref Tones rack (the VU meter of the console, printed again -1 … +1,
   *   phase-meter.ts).
   * - The clock and the ring status go into the Timing rack.
   * - The Nielsen watermark goes beside the phase meter of the data tab.
   * Other views build these bays, maybe after this view, so the function waits for them.
   */
  private placeModules(): void {
    // The clock and ring values go on red dot-matrix screens, as on each module (user, 2026-12-04: "should be dot matrix").
    document.querySelectorAll('.rc-telemetry-box:not(.wm-box) .rc-telemetry-item strong').forEach((el) => clockDots(el, el.textContent ?? ''));
    const mod = (model: string, ...kids: (Element | null)[]) => {
      const m = document.createElement('section');
      m.className = 'wbs-mod rc-moved-mod';
      m.innerHTML = `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">${model}</div>`;
      kids.forEach((k) => k && m.appendChild(k));
      return m;
    };
    /** Writes the model number top right. */
    const model = (m: HTMLElement, no: string) => { m.querySelector('.wbs-mod-top > span:last-child')!.textContent = no; return m; };
    const spacer = () => { const sp = document.createElement('i'); sp.className = 'wbs-spacer'; sp.setAttribute('aria-hidden', 'true'); return sp; };
    let phaseMod: HTMLElement | null = null;
    if (this.meterArt) {
      this.phaseMeter = new PhaseMeter(this.meterArt);
      // In the meter slot of the kit, so that it is level with the meters of the REF modules beside it.
      const slot = document.createElement('div');
      slot.className = 'wbs-mod-meter rc-pod-vu';
      slot.appendChild(this.phaseMeter.el);
      phaseMod = model(mod('PHASE', slot), 'M438');
      phaseMod.classList.add('rc-phase-mod');
      phaseMod.title = 'Phase correlation: −1 out of phase · 0 unrelated · +1 mono';
    }
    let rxPhaseMod: HTMLElement | null = null;
    if (this.meterArt) {
      this.rxPhaseMeter = new PhaseMeter(this.meterArt);
      const slot = document.createElement('div');
      slot.className = 'wbs-mod-meter';
      slot.appendChild(this.rxPhaseMeter.el);
      rxPhaseMod = model(mod('PHASE', slot), 'M438');
      rxPhaseMod.classList.add('rc-phase-mod', 'rc-phase-rx');
      rxPhaseMod.title = 'Phase correlation: −1 out of phase · 0 unrelated · +1 mono';
    }
    const boxes = [...(this.container?.querySelectorAll('.rc-pipeline-telemetry-row > .rc-telemetry-box:not(.wm-box)') ?? [])];
    const wm = this.container?.querySelector('#rcWatermarkBox') ?? null;
    // A view built on its first show (src/app/lazy-mount.ts, #39): the bay is looked for after that build.
    const later = (sel: string, put: (bay: Element) => void) => {
      let tries = 0;
      const find = () => {
        const bay = document.querySelector(sel);
        if (bay) put(bay); else if (++tries < 300) requestAnimationFrame(find);
      };
      whenMounted(document.querySelector(sel.split(' ')[0]!), find);
    };
    // Three modules wide, with its meter at the centre of the face (css/components/wbs-modules.css).
    if (phaseMod) later('#reftonesStage .rc-pod33-panel.wbs-bay', (bay) => {
      // Before the two Shepard diagonals (user, 2026-12-16: "the two beside the phase meter").
      const next = bay.querySelector('.rc-shep');
      if (next) next.before(phaseMod!, spacer()); else bay.append(spacer(), phaseMod!);
    });
    const deck = this.container?.querySelector('.rc-top-monitoring-deck');
    // Nielsen goes beside the phase meter in the ANALYZERS data tab (user, 2026-12-07; it was in the Logging rack).
    // The pair starts a tab of its own, because DATA 2 is full with the visualizers and PHASE alone.
    if (rxPhaseMod) { rxPhaseMod.setAttribute('data-rack-break', 'page'); deck?.appendChild(rxPhaseMod); }
    deck?.appendChild(model(mod('NIELSEN', wm), 'M458N'));
    // CM444 COMPUTER comes after it (user, 2026-12-12: "under data i would like CM444 … how is the dsp load spread").
    deck?.appendChild(new ComputerModule().el);
    // The visualizers of the Scanalyzer, live, after the eye (user, 2026-12-05: "this should be in the data tab").
    const eyeCol = this.container?.querySelector('.rc-eye-col');
    if (eyeCol) mountVisualizers(eyeCol);
    const clockMod = model(mod('CLOCK', ...boxes), 'M319');
    clockMod.classList.add('tm-clock-mod');
    clockMod.dataset.rackUnits = '2'; // two modules wide (user, 2026-12-13); css/components/timing.css
    later('#timingStage .tm-timing.wbs-bay', (bay) => bay.append(spacer(), clockMod));
    // The tempo of a flow, in the Logging rack (user, 2026-12-04).
    const bpm = new BpmModule(() => (this.mxlRings?.flows ?? []).filter((f: any) => !f.idle));
    const bpmMod = model(mod('BPM', bpm.el), 'M752B');
    bpmMod.classList.add('bpm-mod');
    later('#loggingStage .lg-bay', (bay) => bay.append(spacer(), bpmMod));
  }

  /** Gives the HTML of the data tab. */
  private renderHtml(): string {
    return `
      <div class="routing-console-rack">
        <!-- TOP STUDIO MONITORING DECK: AUDIO FLUX CAPACITOR + DUAL STUDIO ANALOG VU METERS -->
        <div class="rc-top-monitoring-deck">
          <!-- LEFT PANE: Audio Flux Capacitor Visualizer & Phase Correlation Bar -->
          <!-- a module like the rest: CM-510, the theme's plate (user, 2026-12-09: "this needs a module # CM-510", "it also
               is a not aluminum colored") -->
          <div class="rc-deck-col rc-eye-col wbs-mod" data-rack-units="3" style="--rack-units:3" aria-label="CM-510 Audio Flux Capacitor">
            <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>CM-510</span></div>
            <!-- INPUT 1-4 rings across the top, the big eye under them -->
            <!-- no INPUT 1-4 eyes here: the scope always shows what the meters show (user, 2026-12-01) -->

            <div class="rc-eye-canvas-container">
              <canvas id="rcEyeCanvas" width="440" height="440" class="rc-eye-canvas"></canvas>
            </div>

            <!-- Telemetry HUD: the readings on dot-matrix screens, their names silk-screened on the plate (user,
                 2026-12-06: "this should be in dot matrix with silk screen"); filled by hudDots() -->
            <div class="rc-eye-hud-grid">
              <div class="rc-eye-hud-card"><div class="rc-eye-hud-label">NTP TIME UTC</div><div class="rc-eye-hud-val" id="rcEyeNtpClock"></div><div class="rc-eye-hud-sub" id="rcEyeTaiNs"></div></div>
              <div class="rc-eye-hud-card"><div class="rc-eye-hud-label"><i class="rc-eye-key rc-eye-key-meter"></i>METER READ HEAD</div><div class="rc-eye-hud-val" id="rcEyeSec10"></div><div class="rc-eye-hud-sub" id="rcEyeMeterLag"></div></div>
              <div class="rc-eye-hud-card"><div class="rc-eye-hud-label"><i class="rc-eye-key rc-eye-key-write"></i>WRITE HEAD</div><div class="rc-eye-hud-val" id="rcEyeHeadIndex"></div><div class="rc-eye-hud-sub" id="rcEyeHeadSec"></div></div>
              <div class="rc-eye-hud-card"><div class="rc-eye-hud-label">BUFFER &amp; SHM</div><div class="rc-eye-hud-val" id="rcEyeBufVal"></div><div class="rc-eye-hud-sub" id="rcEyeBufSub"></div></div>
              <div class="rc-eye-hud-card"><div class="rc-eye-hud-label">QUANTUM</div><div class="rc-eye-hud-val" id="rcEyeQVal"></div><div class="rc-eye-hud-sub" id="rcEyeQSub"></div></div>
              <div class="rc-eye-hud-card"><div class="rc-eye-hud-label">SLIP RATE</div><div class="rc-eye-hud-val" id="rcEyeSlip"></div><div class="rc-eye-hud-sub" id="rcEyeSlipSub"></div></div>
            </div>
            <div class="wbs-mod-does">AUDIO FLUX CAPACITOR</div>
          </div>

          <!-- RIGHT PANE: 4-Layer Linux Audio Pipeline & Topology Grid -->
          <div class="rc-deck-col rc-pipeline-col">
            <!-- Live signal-flow graph (pipeline-graph.ts): ALSA → PipeWire → MXL → AoIP + PTP band -->
            <div class="rc-pipeline-graph" id="rcPipelineGraph"></div>

            <!-- Pipeline Stream Telemetry Details -->
            <div class="rc-pipeline-telemetry-row">
              <div class="rc-telemetry-box">
                <div class="rc-telemetry-box-title">STREAM CLOCK &amp; TIMING</div>
                <div class="rc-telemetry-box-body">
                  <div class="rc-telemetry-item"><span>Clock Master:</span> <strong class="rc-tone-cyan" id="rcClockMaster">—</strong></div>
                  <div class="rc-telemetry-item"><span>Sampling Clock:</span> <strong>48,000 Hz Continuous</strong></div>
                </div>
              </div>
              <div class="rc-telemetry-box">
                <div class="rc-telemetry-box-title">ZERO-COPY RING STATUS</div>
                <div class="rc-telemetry-box-body">
                  <div class="rc-telemetry-item"><span>SHM Domain:</span> <strong class="rc-tone-accent">/dev/shm/mxl/domain-wbs-dmf-01</strong></div>
                  <div class="rc-telemetry-item"><span>Buffer Overruns:</span> <strong class="rc-tone-ok">0 Overruns / 0 Drops</strong></div>
                </div>
              </div>
              <div class="rc-telemetry-box wm-box" id="rcWatermarkBox"></div>
            </div>
          </div>
        </div>

        <!-- MXL CONTINUOUS CIRCULAR RING BUFFER -->
        <div class="rc-data-buffer">
            <!-- Top: Continuous Circular Ring Buffer -->
            <div class="rc-buffer-card">
              <!-- One EBU DMF ring buffer per MXL flow the engine writes, each with copyable connection info -->
              <div class="rc-tx-bay wbs-bay" id="rcFlowRings"></div>

            </div>
        </div>
      </div>
    `;
  }

  /** Presses the INPUT key of a small ring. Why: app.ts connects it, so that a click on a ring selects that input. */
  onSelectInput: ((n: number) => void) | null = null;
  /** The model of the last frame. */
  private model: XtmModel | null = null;

  /** Updates the eye, the HUD, the phase meters and the transmitters for one frame. Why: the frame loop calls it at 60 FPS. */
  render(_model: XtmModel, levels: any): void {
    if (!this.isBuilt || !this.container) return;
    this.model = _model;

    // Move the buffer write head (from the live telemetry of the local XMXL instance, when there is one).
    const eyeFlow = this.getEyeFlow();
    if (eyeFlow) {
      this.ringHead = eyeFlow.write_head;
    } else if (this.liveMxlTelemetry && typeof this.liveMxlTelemetry.mxl_write_head === 'number') {
      this.ringHead = this.liveMxlTelemetry.mxl_write_head % this.RING_CAPACITY;
    }

    // Find the active theme for the colours.
    const isMcDark = document.body.classList.contains('theme-mccurdy-dark');
    const isMcLight = document.body.classList.contains('theme-mccurdy') || document.body.classList.contains('theme-mccurdy-light');
    const isWbsCa = (document.body.classList.contains('theme-wbs-ca') || document.body.classList.contains('theme-wbs-uk'));

    let ringColor0 = '#38bdf8';
    let ringColor1 = '#f97316';
    if (isMcDark) {
      ringColor0 = '#3892d4'; // McCurdy slate blue.
      ringColor1 = '#f59e0b'; // McCurdy warm amber.
    } else if (isMcLight) {
      ringColor0 = '#1e3a5f'; // McCurdy navy.
      ringColor1 = '#b91c1c'; // McCurdy burgundy.
    } else if (isWbsCa) {
      ringColor0 = '#f97316'; // WBS vintage orange.
      ringColor1 = '#d97706'; // WBS vintage amber.
    }

    // The Audio Flux Capacitor: the last 15 s of the selected flow.
    // Lazy: draw it only while the eye is on screen.
    if (this.eyeCanvas && isShown(this.eyeCanvas)) {
      this.drawScanalyzerEye(this.eyeCanvas, eyeFlow, isMcDark, isMcLight, isWbsCa, false);
    }
    // The HUD readings: at most every HUD_MS (#76). Why: the clock and the heads change at each frame, and each new
    // text draws its dot screen again (a new <svg> of 16 × 35 dots, then a style recalc of the page) 60 times a second;
    // no one reads a number that fast.
    const now = performance.now();
    if (this.eyeCanvas && isShown(this.eyeCanvas) && now - this.hudAt >= HUD_MS) {
      this.hudAt = now;

      // A reading on its screen: the value large (green = live, red = a number), with its detail small and red under it.
      const hud = (id: string, t: string, colour: 'green' | 'red' = 'red') =>
        setDotName(this.container?.querySelector('#' + id) ?? null, t.toUpperCase(), id.endsWith('Sub') || /Ns|Lag|Sec$/.test(id) ? HUD_SUB : HUD_VAL, colour);
      // No header: the flow line is drawn in the hub of the eye (next frame) and is its tooltip.
      const setLabel = (t: string) => { this.eyeLabel = t; if (this.eyeCanvas) this.eyeCanvas.title = t; };
      hud('rcEyeNtpClock', new Date().toISOString().slice(11, 23), 'green');
      hud('rcEyeTaiNs', 'TAI SYNCED 0 ns');
      hud('rcEyeSlip', '0.00 ppm', 'green');
      hud('rcEyeSlipSub', 'SMPTE 2059-1');
      if (eyeFlow) {
        const sr = eyeFlow.sample_rate || 48000;
        const len = eyeFlow.buffer_length || this.RING_CAPACITY;
        const lag = (eyeFlow.write_head - eyeFlow.meter_head + len) % len;
        hud('rcEyeSec10', `#${eyeFlow.meter_head}`);
        hud('rcEyeMeterLag', `${(eyeFlow.meter_head / sr).toFixed(3)}s lag ${(lag / sr * 1000).toFixed(1)}ms`);
        hud('rcEyeHeadIndex', `#${eyeFlow.write_head}`);
        hud('rcEyeHeadSec', `${(eyeFlow.write_head / sr).toFixed(3)}s of ${(len / sr).toFixed(1)}s`);
        // The buffer and quantum of the selected signal.
        const ch = eyeFlow.channel_count || 2;
        const q = eyeFlow.packet_frames || eyeFlow.quantum || 0;
        hud('rcEyeBufVal', `${len >= 1000 ? `${len / 1000}k` : len} fr ${(len / sr).toFixed(1)}s`, 'green');
        hud('rcEyeBufSub', `${(len * ch * 4 / 1e6).toFixed(2)}MB ${ch}ch F32 ${eyeFlow.shm_path ? 'SHM' : eyeFlow.kind === 'meter' ? 'VU RING' : 'TAP RING'}`);
        hud('rcEyeQVal', q ? `${q} frames` : '-');
        hud('rcEyeQSub', q ? `${(q / sr * 1000).toFixed(2)}ms @ ${sr / 1000}kHz` : `${sr / 1000}kHz`);
        setLabel(eyeFlow.kind === 'testpoint'
          ? `${eyeFlow.label} · ${eyeFlow.source || ''} · ring ${eyeFlow.buffer_length / eyeFlow.packet_frames <= 64 ? `10 × ${eyeFlow.packet_frames} fr` : `${(eyeFlow.ring_ms / 1000).toFixed(0)} s`} (${eyeFlow.ring_frames.toLocaleString()} fr)${eyeFlow.status !== 'running' ? ' · ' + String(eyeFlow.status).toUpperCase() : ''}`
          : `${String(eyeFlow.label).replace(/\s*\([^)]*\)\s*$/, '')} · ${eyeFlow.channel_count}ch @ ${sr / 1000}kHz`);
      } else {
        hud('rcEyeSec10', '-');
        hud('rcEyeHeadIndex', '-');
        hud('rcEyeHeadSec', 'NO RING DATA');
        setLabel(this.ringsFresh() ? 'no test point' : 'NO TAP · start the Ward-Beck Audio Tap (port 8467)');
      }
    }

    // The phase: only a measured correlation; without one the needle rests.
    const phase = measuredPhase(levels);
    this.phaseMeter?.set(phase);
    this.rxPhaseMeter?.set(phase);

    this.renderFlowRings([ringColor0, ringColor1], isMcDark, isMcLight, isWbsCa);

  }

  /** Follows the XMXL instances that discovery finds. */
  private initXmxlBinding(): void {
    if (this.unsubscribeXmxl) this.unsubscribeXmxl();
    this.unsubscribeXmxl = onXmxlInstancesChanged((instances) => {
      this.detectedInstances = instances;
      this.updateXmxlBar();
    });
  }

  /** Gives the found nodes to the pipeline graph and connects the SSE stream of :8467. */
  private updateXmxlBar(): void {
    if (!this.container) return;
    // The pipeline graph draws the found nodes and flows as signals.
    this.graph?.setLocal(this.detectedInstances, this.selectedFlowId, (instId, flowId) => {
      const inst = this.detectedInstances.find((i) => i.id === instId);
      if (!inst) return;
      if (instId !== this.selectedInstanceId) this.switchXmxlInstance(inst.port, instId);
      this.selectedFlowId = flowId;
      this.updateXmxlBar();
      this.meterFlow(inst.port, flowId);
    });

    const curInst = (this.selectedInstanceId ? this.detectedInstances.find((i) => i.id === this.selectedInstanceId) : null) || this.detectedInstances.find((i) => i.port === this.selectedPort) || this.detectedInstances[0];

    // Connect the SSE stream when it is not connected and instance 8467 is active.
    if (!this.activeXmxlDisconnect && curInst && curInst.port === 8467) {
      this.activeXmxlDisconnect = connectXmxlStream(curInst, (d: any) => {
        this.liveMxlTelemetry = d;
      });
    }
  }

  /** Routes a flow onto the console meters. Why: only the local host at :8467 carries real audio. */
  private meterFlow(port: number, flowId: string): void {
    if (port !== 8467 || !flowId) return;
    window.dispatchEvent(new CustomEvent('xtm:meter-flow', { detail: { port, flowId } }));
  }

  /** Selects another XMXL instance and connects its stream. */
  private switchXmxlInstance(port: number, instId?: string): void {
    this.selectedPort = port;
    if (instId) {
      this.selectedInstanceId = instId;
      setSelectedXmxlInstance(instId);
    } else {
      setSelectedXmxlInstance(`xmxl-${port}`);
    }
    if (this.activeXmxlDisconnect) {
      this.activeXmxlDisconnect();
      this.activeXmxlDisconnect = null;
    }
    const inst = (instId ? this.detectedInstances.find((i) => i.id === instId) : null) || this.detectedInstances.find((i) => i.port === port);
    if (inst && inst.flows && inst.flows.length > 0) {
      this.selectedFlowId = inst.flows[0].flowId;
    }
    if (inst && inst.port === 8467) {
      this.activeXmxlDisconnect = connectXmxlStream(inst, (d: any) => {
        this.liveMxlTelemetry = d;
      });
    }
    this.updateXmxlBar();
  }

  /** The other places that draw ring eyes (the receivers tab). */
  private eyeHosts: HTMLElement[] = [];
  /** Adds a place that draws ring eyes. Why: the rings are polled while it shows. */
  watchEyes(host: HTMLElement): void {
    if (this.eyeHosts.includes(host)) return;
    this.eyeHosts.push(host);
    this.ringTimers.forEach((t) => t.watch(host));
    this.hearWhileShown(host);
  }

  /**
   * Draws the compact ring eye of one flow into a canvas, or an idle dial when the flow has no ring. `chans`: only
   * the first channels (2 = Left and Right, the own pair of the XTM, for the eye of the MXL face).
   *
   * Why: other views (the receivers, the MXL face) draw eyes with the rings of this view.
   */
  drawEyeFor(canvas: HTMLCanvasElement, flowId: string, chans = 0): void {
    let f = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows.find((x: any) => x.flow_id === flowId) : null;
    // No live ring for the input (a shared tab, a sound card, no Tap yet): show what the meters hear, as the eye of the
    // data tab does (user, 2026-12-10: "the eagle is gone").
    if (!f || f.idle || !f.channels?.some((c: any) => c?.max?.some((v: number) => v !== 0)))
      f = this.meterRing.update(this.ctx?.audio, 'VU meter') ?? f;
    if (f && chans > 0 && (f.channel_count ?? 0) > chans) f = { ...f, channel_count: chans, channels: (f.channels ?? []).slice(0, chans) };
    const b = document.body.classList;
    this.drawScanalyzerEye(canvas, f ?? null, b.contains('theme-mccurdy-dark'), b.contains('theme-mccurdy') || b.contains('theme-mccurdy-light'), (b.contains('theme-wbs-ca') || b.contains('theme-wbs-uk')), true, '');
  }

  /**
   * Draws the stereo eye of a player's own flow (its first two channels) into a canvas; no ring gives an empty dial.
   * Unlike drawEyeFor it never falls back to the inputs' meters: a cart that is silent shows silence.
   * Why: the PL400 cart players have one each (user, 2026-12-17: "these all should have audio eyes").
   */
  drawStereoEyeFor(canvas: HTMLCanvasElement, flowId: string): void {
    let f = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows.find((x: any) => x.flow_id === flowId) : null;
    if (f && (f.channel_count ?? 0) > 2) f = { ...f, channel_count: 2, channels: (f.channels ?? []).slice(0, 2) };
    const b = document.body.classList;
    this.drawScanalyzerEye(canvas, f && !f.idle ? f : null, b.contains('theme-mccurdy-dark'), b.contains('theme-mccurdy') || b.contains('theme-mccurdy-light'), (b.contains('theme-wbs-ca') || b.contains('theme-wbs-uk')), true, '');
  }

  /** The flows that an eight-channel eye drew, with the time. Why: the poll asks for their steps while one shows. */
  private quadAsked = new Map<string, number>();
  /** Draws the eight-channel eye of `flowId` (quad-flux.ts) into a canvas; no ring gives an empty dial. Why: the S482 audio monitors have one each. */
  drawQuadEyeFor(canvas: HTMLCanvasElement, flowId: string): void {
    this.quadAsked.set(flowId, performance.now());
    const f = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows.find((x: any) => x.flow_id === flowId) : null;
    drawQuadFlux(canvas, f && !f.idle && f.channels?.length ? f : null);
  }

  /** Gives the peak / RMS (dBFS) of each channel of a flow from the rings poll, or null when the TAP is silent or the flow is idle. */
  flowLevels(flowId: string): { peak: number[]; rms: number[] } | null {
    const f = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows.find((x: any) => x.flow_id === flowId) : null;
    if (!f || f.idle || !Array.isArray(f.channels)) return null;
    return { peak: f.channels.map((c: any) => c?.peak_db ?? -120), rms: f.channels.map((c: any) => c?.rms_db ?? -120) };
  }

  /**
   * The poll timers: the rings (10 a second while an eye shows, 4 a second for the transmitter bars alone), the AES67 senders (each second) and the flow definitions (each 5 s).
   *
   * Why: lazy. They poll only while a ring shows (the data or transmitters tab, or an eye host). If not, they load the
   * TAP for nothing, and from a public page each poll is a Local Network Access request.
   */
  private ringTimers: ShownTimer[] = [];
  /** Gives the flows whose rings an eye on screen draws: the lit input, and the test point while it is clipped in. */
  private eyeWants(): string[] {
    // isShown: the state that the IntersectionObserver keeps (#88: checkVisibility made a style recalc in each poll).
    const shown = [this.container, ...this.eyeHosts].some((h) => !!h?.isConnected && isShown(h.querySelector('canvas:not([data-rx-eye])')));
    const now = performance.now();
    const asked = [...this.quadAsked].filter(([, at]) => now - at < 1000).map(([id]) => id);
    if (!shown) return asked;
    const lit = this.model?.power ? this.model.getSelectedInput() : 0;
    const id = lit ? inputFlowId(inputAssignment(lit)) : null;
    const tp = (this.mxlRings?.flows ?? []).find((f: any) => f.kind === 'testpoint')?.flow_id;
    return [id, this.selectedFlowId === 'wbs-test-point' ? tp : null, ...asked].filter((v): v is string => !!v);
  }
  /** Starts the rings, AES67 and definitions polls. */
  private startRingsPoll(): void {
    if (this.ringTimers.length) return;
    // One request at a time (user, 2026-12-09: "when I go to transmitters I see no tap for a few seconds then it
    // sometimes connects"). Requests each 100 ms wait behind the six browser connections to the TAP and come back late,
    // and a late answer looks like no TAP.
    let asking = false;
    let askedAt = -Infinity;
    const poll = () => {
      if (!this.container || !this.container.isConnected || asking) return;
      // 10 a second only while an eye draws the 360 steps. The transmitter bars alone: 4 a second (#88).
      const wants = this.eyeWants();
      if (!wants.length && performance.now() - askedAt < 240) return;
      askedAt = performance.now();
      asking = true;
      const port = this.selectedPort || 8467;
      // Lazy flow (user, 2026-12-07: "lazy load... = lazy flow", "the request for the flow has to be made", "flow grows
      // dynamically as load shows"). Ask for the 360 steps only for the rings that an eye on screen draws (the lit
      // input, the test point). For each other flow, ask only for its heads and peak / RMS (the transmitter bars). An
      // eye that comes on screen makes the request wider. An eye that goes off makes it narrower.
      fetch(`${tapAt(port)}/api/mxl/rings?bins=360&full=${encodeURIComponent(wants.join(','))}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.flows)) {
            this.mxlRings = d;
            this.mxlRingsAt = performance.now();
            this.ringsDown = 0;
          } else this.ringsDown++;
        })
        .catch(() => { this.ringsDown++; })
        .finally(() => { asking = false; });
    };
    // The flow definitions change rarely: domain, SHM paths, quantum (for the connection info).
    const info = () => {
      if (!this.container || !this.container.isConnected) return;
      fetch(`${tapAt(this.selectedPort)}/api/mxl`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) this.mxlInfo = d; })
        .catch(() => {});
    };
    const aes = () => {
      if (!this.container || !this.container.isConnected) return;
      fetch(`${tapAt(this.selectedPort)}/api/aes67?fields=${DataStreamView.AES67_FIELDS}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d && Array.isArray(d.transmitters)) { this.aes67Down = 0; this.setAes67(d); } else this.aes67Down++; })
        .catch(() => { this.aes67Down++; });
    };
    this.ringTimers = [new ShownTimer(100, poll), new ShownTimer(5000, info), new ShownTimer(1000, aes)];
    for (const h of [this.container, this.ringsHost, ...this.eyeHosts]) if (h) this.ringTimers.forEach((t) => t.watch(h));
  }

  /** Keeps the AES67 answer and shows the PTP leader. */
  private setAes67(d: any): void {
    this.aes67 = Object.fromEntries(d.transmitters.map((t: any) => [t.flow_id, t]));
    this.aes67At = performance.now();
    // The PTP leader that the AES67 SDPs name. Without PTP, the streams use the (NTP) clock of this machine.
    const cm = document.getElementById('rcClockMaster'); // It is a module in the Receivers bay now.
    const l = d.ptp_leader;
    const text = l ? `PTP domain ${l.domain} GM ${l.identity}` : 'system clock (NTP)';
    clockDots(cm, text);
  }

  /** Gives the output flow of a rack module (as insert-rack.ts and racks.rs of the TAP name it). */
  static rackFlowId(id: string): string { return `wbs-rack-${id.toLowerCase().replace('.', '-')}`; }
  /**
   * Gives a short label: "M452S Bit Spitter (8 ch, 44.1 kHz)" → "Bit Spitter 8 ch, 44.1 kHz"; "Ward-Beck Master Bus (Float32 5.1)" → "Master Bus 5.1".
   * The model number goes. A flow of the Bit Spitters (known by its id) loses any number; by its text, the number of today
   * (M452S, M452F, M452M) and the one of a Tap from before 2026-12-17 (ABS-1).
   */
  static shortLabel(l: string, id = ''): string {
    const no = /^wbs-flow-(bit-spitter|batch)/.test(id) ? /^[A-Z]+-?\d+[A-Z]? / : /^(ABS-1|M452[SFM]) /;
    return l.replace(/^Ward-Beck /, '').replace(no, '').replace(/^WBS /, '').replace('Float32 ', '').replace(' (', ' ').replace(')', '').trim();
  }

  /** The generator panel (generators tab) that feeds each MXL flow. */
  static readonly GEN_PANELS: Record<string, string> = {
    'wbs-flow-ref-tone': '.rc-pod-panel',
    'wbs-flow-bit-spitter': '.wbs-bitset',
  };

  /** Opens the generators tab at the generator of a flow. Why: a click on the flow card of a generator goes to it. */
  private showGenerator(flowId: string): void {
    const sel = DataStreamView.GEN_PANELS[flowId];
    if (!sel) return;
    (window as any).setLowerUnitMode?.('generators');
    const panel = document.querySelector(`#generatorsStage ${sel}`) as HTMLElement | null;
    if (!panel) return;
    requestAnimationFrame(() => {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      panel.classList.remove('gen-flash');
      void panel.offsetWidth; // Start the animation again.
      panel.classList.add('gen-flash');
      window.setTimeout(() => panel.classList.remove('gen-flash'), 1600);
    });
  }

  /** Gives the AES67 transmitter of a flow, if the TAP has one (gone after three AES67 polls with no answer). */
  private aes67For(flowId: string): any | null {
    return this.aes67Down < 3 ? this.aes67[flowId] ?? null : null;
  }

  /** Starts or stops the AES67 transmitter of the flow (multicast RTP + SAP on the network). Why: the TX key. */
  private toggleAes67(btn: HTMLButtonElement): void {
    const id = btn.dataset.aes67Tx || '';
    const t = this.aes67For(id);
    if (!t) return;
    btn.disabled = true;
    fetch(`${tapAt(this.selectedPort)}/api/aes67`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ flow_id: id, enabled: !t.running, fields: DataStreamView.AES67_FIELDS }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && Array.isArray(d.transmitters)) this.setAes67(d); })
      .catch(() => {})
      .finally(() => { btn.disabled = false; });
  }

  /** True after the API hover is registered. */
  private hoverOn = false;

  /** Gives the Audio Tap API of a transmitter control. Why: a resting pointer opens a card with it (src/app/api-hover.ts). */
  private apiOf(el: Element): ApiTarget | null {
    const h = el as HTMLElement, d = h.dataset;
    const ours = d.aes67Tx !== undefined || d.aes67Sdp !== undefined || d.flowCopy !== undefined || d.txPop !== undefined;
    if (!ours || !h.closest('#rcFlowRings')) return null;
    const id = h.closest<HTMLElement>('[data-flow-ring]')?.dataset.flowRing;
    if (!id) return null;
    const f = this.flowCards.find((x: any) => x.flow_id === id);
    const tx = this.aes67For(id);
    const module = `${String(f?.label ?? '').split(' · ')[0] || 'X67'} Transmitter`;
    const does = `MXL flow ${id}${tx ? `, sent as AES67 to ${tx.multicast_ip}:${tx.port} (SAP announced while on)` : ''}`;
    const read = (k: string) => `/api/aes67 → transmitters[flow_id = ${id}].${k}`;
    if (d.aes67Tx !== undefined) {
      return { module, does, control: 'TX', value: tx?.running ? `on air${tx.error ? `, ${tx.error}` : ''}` : 'off', range: 'enabled: true | false',
        method: 'POST', path: '/api/aes67', body: { flow_id: id, enabled: !tx?.running }, read: read('running') };
    }
    if (d.aes67Sdp !== undefined) {
      return { module, does, control: 'SDP', value: tx ? `${tx.encoding} · ${tx.channels} ch · ${tx.sample_rate} Hz` : '—', range: 'click copies it (ts-refclk names the PTP leader)',
        method: 'GET', path: '/api/aes67', read: read('sdp') };
    }
    if (d.flowCopy !== undefined) {
      return { module, does, control: 'ID', value: id, range: 'click copies the MXL flow ID', method: 'GET', path: `/api/mxl/flow/${id}/levels`, read: '/api/mxl → flows[].flow_id' };
    }
    if (d.txPop !== undefined) {
      const name = h.textContent?.trim() ?? '';
      if (!tx) return { module, does, control: 'NAME', value: name, method: 'LOCAL', path: 'click opens the details (no AES67 transmitter for this flow yet)' };
      return { module, does, control: 'NAME', value: tx.name ?? name, range: 'any text; null = back to the default (click opens the details)',
        method: 'POST', path: '/api/aes67', body: { flow_id: id, name: tx.name ?? name }, read: read('name') };
    }
    return { module, does, control: 'RING', value: f?.idle ? 'idle' : `${f?.channel_count ?? 2} ch`, method: 'LOCAL',
      path: DataStreamView.GEN_PANELS[id] ? 'click opens its generator' : 'click shows the flow in the Audio Flux Capacitor', read: '/api/mxl/rings → flows[]' };
  }

  /**
   * Copies the AES67 SDP of the flow, asked of the TAP for this one transmitter (`?fields=sdp&flow=`).
   *
   * Why: the SDP key. The poll leaves the SDPs out (XTM#42); a TAP that sends them anyway (an older one) is read as is.
   */
  private copyAes67Sdp(btn: HTMLElement): void {
    const id = btn.dataset.aes67Sdp || '';
    if (!this.aes67For(id)) return;
    const done = (ok: boolean) => { btn.textContent = ok ? '✓' : '✕'; setTimeout(() => { btn.textContent = 'SDP'; }, 1500); };
    fetch(`${tapAt(this.selectedPort)}/api/aes67?fields=sdp&flow=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const sdp = (d?.transmitters ?? []).find((x: any) => x.flow_id === id)?.sdp;
        if (!sdp) return done(false);
        navigator.clipboard?.writeText(sdp).then(() => done(true), () => done(false)) ?? done(false);
      })
      .catch(() => done(false));
  }

  /** Tells if the last rings answer is less than 2 s old. */
  private ringsFresh(): boolean {
    return !!this.mxlRings && performance.now() - this.mxlRingsAt < 2000;
  }

  /**
   * Gives the flow of the big eye: the ring of the lit INPUT (what the XTM-4 plays: "if it glows, it goes"). An input
   * with no ring (tab, sound card) uses the VU meter ring, then the test point clipped in the pipeline.
   */
  private getEyeFlow(): any | null {
    const lit = this.model?.power ? this.model.getSelectedInput() : 0;
    const rings = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows : [];
    // A test point clipped in the pipeline shows its own ring.
    if (this.selectedFlowId === 'wbs-test-point') {
      const tp = rings.find((f: any) => f.kind === 'testpoint');
      if (tp) return tp;
    }
    // The Tap ring of the lit input while it carries audio. If not, the own ring of the VU meter
    // (what the meters hear, kept in the browser: no Tap needed).
    const id = lit ? inputFlowId(inputAssignment(lit)) : null;
    const input = id ? rings.find((f: any) => f.flow_id === id) : null;
    if (input && !input.idle && input.channels?.some((c: any) => c?.max?.some((v: number) => v !== 0))) return input;
    const meter = this.meterRing.update(this.ctx?.audio, `VU meter${lit ? ' · ' + inputCaption(lit) : ''}`);
    return meter || input || rings.find((f: any) => f.kind === 'testpoint') || null;
  }
  /** The browser ring of the VU meter audio. */
  private meterRing = new MeterRing();

  /** Draws the X67 transmitter modules: one card for each MXL flow, with its bars, names and AES67 keys. */
  private renderFlowRings(colors: string[], isMcDark: boolean, isMcLight: boolean, isWbsCa: boolean): void {
    const grid = this.$('#rcFlowRings') as HTMLElement | null;
    if (!grid) return;
    // The cards change only with a new rings or AES67 answer, or when one of them goes old (#88: before, the list was
    // made and sorted again in each frame). Hidden and nothing new: no work. The cards are still made while hidden
    // when an answer comes, because the tabs pair with the groups that they write (lower-unit-switcher.ts).
    const fresh = this.ringsFresh();
    const stamp = `${fresh ? this.mxlRingsAt : 0}|${this.aes67At}|${this.aes67Down >= 3}|${this.ringsDown >= 3}`;
    const shown = isShown(grid);
    if (stamp === this.flowStamp) {
      if (shown) this.paintFlowRings(grid, this.flowCards);
      return;
    }
    this.flowStamp = stamp;
    const live: any[] = fresh && this.mxlRings ? this.mxlRings.flows : [];
    // The transmitters of the router, in its order (X67-1 … 6), each with its AES67 sender.
    // A transmitter that the TAP has not made yet keeps its place as an idle card.
    const TX: [string, string][] = [
      ['wbs-flow-master-stereo', 'X67-1 · Repeater'],
      ['wbs-flow-ref-tone', 'X67-2 · POD-33 1 kHz'],
      ['wbs-flow-ref-tone-low', 'X67-3 · POD-33 400 / 100 Hz'],
      ['wbs-flow-bit-spitter', 'X67-4 · Bit Spitter'],
      ['wbs-network-ams81', 'X67-5 · Network loop out'],
      ['wbs-moip-ams81', 'X67-6 · MoIP loop out'],
    ];
    // Then a transmitter for each other flow that this TAP writes (user, 2026-12-03: "a bunch more transmitters for all
    // the bit spitters and the filters and the compressors"): the 5.1 twin of X67-1, each Bit Spitter and
    // test-signal flow, then each FILTERS and COMPRESSOR module (idle until it receives). X67-7 and up, ten in a rack.
    const fixed = new Set(TX.map(([id]) => id));
    const gensAll = live.filter((f) => !fixed.has(f.flow_id) && (f.kind === 'generator' || f.kind === 'program'));
    // Keep a group together, so that its numbers are in sequence (groups in the order that they first come).
    // The group of each flow one time, and the place of each group in a Map (#88: not indexOf in the comparator).
    const groupOf = new Map<any, string>(gensAll.map((f) => [f, txGroup(f.flow_id, f.label)]));
    const order = new Map<string, number>();
    for (const g of groupOf.values()) if (!order.has(g)) order.set(g, order.size);
    const gens = gensAll.sort((a, b) => order.get(groupOf.get(a)!)! - order.get(groupOf.get(b)!)!).map((f) => f.flow_id);
    const racks = [...FILTER_FACES, ...COMPRESSOR_FACES, ...ECHO_FACES, ...TRIM_FACES, ...SHUFFLER_FACES, ...LONG_DELAY_FACES].filter((m) => !m.follows).map((m) => m.id); // Meter modules have no DSP and no flow.
    // Find each flow by id one time in each frame, not again for each transmitter (2026-12-10: per frame).
    const byId = new Map<string, any>(live.map((f) => [f.flow_id, f]));
    const extra: [string, string][] = [
      ...gens.map((id): [string, string] => [id, DataStreamView.shortLabel(byId.get(id)?.label ?? id, id)]),
      ...racks.map((id): [string, string] => [DataStreamView.rackFlowId(id), id]),
    ];
    this.rackNames = new Map(racks.map((id) => {
      const fid = DataStreamView.rackFlowId(id);
      const out = byId.get(fid)?.label as string | undefined;
      return [fid, out ? `${id} ${out.split('.').pop()}` : id];
    }));
    for (const [id, name] of extra) TX.push([id, `X67-${TX.length + 1} · ${name}`]);
    const flows: any[] = live.length ? TX.map(([id, name]) => {
      const f = byId.get(id);
      return f ? { ...f, label: name } : { flow_id: id, label: name, idle: true,
        channel_count: 2, sample_rate: 48000, write_head: 0, buffer_length: this.RING_CAPACITY, channels: [] };
    }) : [];
    this.flowCards = flows;
    const noTap = !flows.length && this.ringsDown >= 3;
    const key = (noTap ? 'down|' : '') + flows.map((f) => `${f.flow_id}:${f.channel_count}:${f.idle ? 'idle' : ''}:${this.aes67For(f.flow_id) ? 'aes67' : ''}`).join('|');
    if (key !== this.flowRingsKey) {
      this.flowRingsKey = key;
      const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
      grid.innerHTML = flows.length === 0
        ? (noTap ? '<div class="rc-gen-empty rc-no-tap"></div>' : '') // The yellow alarm (filled below) when the TAP has not answered.
        : (() => {
          // Four transmitters in a module, one above the other, full height (user, 2026-12-06: "rebuild the
          // transmitters page … remove all Audio flux capacitors from the transmitter modules … put 4 tx per module now").
          // Each has its micro POD-22 bars (pairs as a set, any channel count) and its yellow name.
          const half = (f: any, i: number) => `<div class="rc-tx-half${f.idle ? ' idle' : ''}" data-flow-ring="${esc(f.flow_id)}" title="${esc(`${f.label}\n${f.idle ? (f.flow_id.startsWith('wbs-rack-') ? 'Receives nothing yet: pick its source on its FILTERS / COMPRESSOR module' : 'Not made by this TAP yet: restart the TAP') : DataStreamView.GEN_PANELS[f.flow_id] ? 'Click to open its generator' : 'Click to show in the Audio Flux Capacitor'}\nThe meter: its details (TX, SDP, ID, the standards)`)}">
              <div class="wbs-mod-meter rc-tx-meter" data-tx-pop="${i}" aria-expanded="false">${
              // One bar for each channel, for each count (also mono and stereo; no VU, because four in a module leave no space).
              `<div class="rc-tx-bars" data-tx-bars="${esc(f.flow_id)}">${Array.from({ length: Math.ceil((f.channel_count || 2) / 2) }, (_, p) => `<span class="rc-tx-pair">${[2 * p, 2 * p + 1].filter((c) => c < (f.channel_count || 2)).map((c) => `<div class="rc-tx-bar" data-meter-ch="${c}"></div>`).join('')}</span>`).join('')}</div>`}</div>
              <!-- the name on yellow dot matrix, the user's to give (user, 2026-12-05: "the label of the transmitter
                   should be yellow dot so it can be edited"); where it comes from in silkscreen under it (user,
                   2026-12-06: "their origin comes from a silkscreened output") -->
              <span class="rc-flow-ring-name" id="rcFlowName${i}" data-tx-name="${esc(f.flow_id)}" role="button" tabindex="0" title="Name this transmitter"></span>
              <span class="rc-tx-silk" id="rcFlowSilk${i}"></span>
              <!-- the transmitter's details pop out over its half (from its meter) -->
              <div class="rc-tx-pop" id="rcTxPop${i}" hidden>
              <div class="wbs-keys rc-flow-ring-head${this.aes67For(f.flow_id) ? ' rc-aes67-tx' : ''}" style="--wbs-keys:${this.aes67For(f.flow_id) ? 3 : 1}"${this.aes67For(f.flow_id) ? ` data-aes67="${esc(f.flow_id)}"` : ''}>
                ${this.aes67For(f.flow_id) ? `
                <button type="button" class="wbs-key rc-aes67-btn" data-aes67-tx="${esc(f.flow_id)}" title="AES67 on the network (SAP + Bonjour)">TX</button>
                <button type="button" class="wbs-key" data-aes67-sdp="${esc(f.flow_id)}" title="Copy AES67 SDP (ts-refclk names the PTP leader)" aria-label="Copy AES67 SDP for ${esc(f.label)}">SDP</button>` : ''}
                <button type="button" class="wbs-key" data-flow-copy="${esc(f.flow_id)}" title="Copy MXL flow ID ${esc(f.flow_id)}\n\n${esc(this.connectionInfo(f))}" aria-label="Copy MXL flow ID for ${esc(f.label)}">ID</button>
              </div>
              <div class="wbs-keys rc-brands" style="--wbs-keys:2" data-brands="${esc(f.flow_id)}" aria-label="Standards ${esc(f.label)} is on">${DataStreamView.BRANDS.map(([k, l]) =>
                `<span class="wbs-key" data-brand="${k}">${l}</span>`).join('')}</div>
              </div></div>`;
          const out: string[] = [];
          // A module with less than four keeps each transmitter in its quarter. The rest stay empty. Nothing stretches.
          const empty = '<div class="rc-tx-half rc-tx-empty" aria-hidden="true"></div>';
          // By group (user, 2026-12-06: "MXL67 should be by Group"). A group starts a module. Its first module shows its
          // name on a yellow screen (the user can change it), with the transmitters under it.
          const groups = new Map<string, number[]>();
          flows.forEach((f, i) => { const g = txGroup(f.flow_id, f.label); groups.set(g, [...(groups.get(g) ?? []), i]); });
          // The tabs have the names of their groups. lower-unit-switcher.ts pairs a tab with the source rack of its first
          // group in two racks. Until the first layout of the rack, there is one tab for each group (then rack-ratio.ts
          // names the tabs by the groups on each).
          const stage = grid.closest<HTMLElement>('.meter-unit');
          if (stage && !stage.dataset.rackPageGroups) {
            stage.dataset.rackPageNames = [...groups.keys()].map((g) => (TX_GROUPS[g] ?? g).toUpperCase()).join('|');
            stage.dataset.rackPageGroups = [...groups.keys()].join('|');
          }
          // The first module of a group gives its name to the rack (rack-ratio.ts data-rack-group). The next group fills
          // the space that it leaves. A tab has the names of the groups on it.
          for (const [g, idx] of groups) {
            for (let j = 0; j < idx.length; j += 4) {
              const four = idx.slice(j, j + 4);
              const tag = j === 0 ? (h: string) => h.replace(/^(\s*<\w+)/, `$1 data-rack-group="${esc(g)}" data-rack-group-name="${esc((TX_GROUPS[g] ?? g).toUpperCase())}"`) : (h: string) => h;
              out.push(tag(wbsModule({
                model: String(flows[four[0]].label).split(' · ')[0], // The number of the first (the numbers of the others are in their titles).
                cls: `rc-tx-mod rc-tx-quad${four.every((i) => flows[i].idle) ? ' idle' : ''}`,
                body: `<span class="rc-tx-group${j ? ' rc-tx-group-more' : ''}" data-tx-group="${esc(g)}" role="button" tabindex="0" title="${esc(`${g}: name this group`)}"></span>`
                  + four.map((i) => half(flows[i], i)).join('') + empty.repeat(4 - four.length),
              })));
            }
          }
          return out.join('');
        })();
      if (this.tx8Set) grid.prepend(this.tx8Set); // The TX-8s stay first (the innerHTML above took them out).
      grid.querySelectorAll<HTMLElement>('[data-tx-group]').forEach((el) => {
        const g = el.dataset.txGroup!;
        setDotName(el, (TX_GROUPS[g] ?? g).toUpperCase(), 8, 'yellow');
        el.addEventListener('click', () => openDotKeyboard({
          title: `${g} GROUP NAME`, value: TX_GROUPS[g] ?? '', max: 8, words: Object.values(TX_GROUPS),
          done: (v) => {
            if (v) TX_GROUPS[g] = v; else delete TX_GROUPS[g];
            try { localStorage.setItem(TX_GROUPS_KEY, JSON.stringify(TX_GROUPS)); } catch {}
            setDotName(el, (TX_GROUPS[g] ?? g).toUpperCase(), 8, 'yellow');
          },
        }));
      });
      grid.querySelectorAll('[data-flow-ring]').forEach((card) => {
        card.addEventListener('click', (e) => {
          const t = e.target as HTMLElement;
          // The name: the dot keyboard. The name is kept in this browser ("" = back to the name of what feeds it).
          const nm = t.closest<HTMLElement>('[data-tx-name]');
          if (nm) {
            const id = nm.dataset.txName!;
            openDotKeyboard({
              title: `${String(flows.find((f) => f.flow_id === id)?.label ?? id).split(' · ')[0]} NAME`, value: TX_NAMES[id] ?? '', max: 16,
              words: Object.values(TX_NAMES),
              done: (v) => {
                if (v) TX_NAMES[id] = v; else delete TX_NAMES[id];
                try { localStorage.setItem(TX_NAMES_KEY, JSON.stringify(TX_NAMES)); } catch {}
              },
            });
            return;
          }
          const popBtn = t.closest<HTMLElement>('[data-tx-pop]');
          if (popBtn) {
            const pop = card.querySelector<HTMLElement>('.rc-tx-pop');
            const open = !!pop?.hidden;
            grid.querySelectorAll<HTMLElement>('.rc-tx-pop').forEach((p) => { p.hidden = true; });
            grid.querySelectorAll('[data-tx-pop]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
            if (pop) pop.hidden = !open;
            popBtn.setAttribute('aria-expanded', String(open));
            return;
          }
          if (t.closest('.rc-tx-pop')) {
            const tx0 = t.closest('[data-aes67-tx], [data-aes67-sdp], [data-flow-copy]');
            if (!tx0) return; // A click on the pop-out itself does nothing else.
          }
          const tx = t.closest('[data-aes67-tx]') as HTMLElement | null;
          if (tx) { this.toggleAes67(tx as HTMLButtonElement); return; }
          const sdp = t.closest('[data-aes67-sdp]') as HTMLElement | null;
          if (sdp) { this.copyAes67Sdp(sdp); return; }
          if (t.closest('.rc-aes67-addr')) return;
          const copy = t.closest('[data-flow-copy]') as HTMLElement | null;
          if (copy) { this.copyConnectionInfo(copy); return; }
          if ((card as HTMLElement).classList.contains('idle')) return;
          this.selectedFlowId = (card as HTMLElement).dataset.flowRing || this.selectedFlowId;
          this.showGenerator(this.selectedFlowId);
          this.updateXmxlBar();
          this.meterFlow(this.selectedPort || 8467, this.selectedFlowId);
        });
      });
      // The small micro POD-22 at its own scale, in pairs (1 2 · 3 4) with PK +6 0 −6 −12 −36 (as the 5.1 strip).
      this.txBars = new Map([...grid.querySelectorAll<HTMLElement>('[data-tx-bars]')].map((h) => [h.dataset.txBars!, new Pod22Rack8(h, 8, true)]));
      // No flows: the Tap is not running (the yellow alarm, with the message as its tooltip).
      setDotAlarm(grid.querySelector('.rc-no-tap'), 'NO TAP: start the Ward-Beck Audio Tap (port 8467)', 8);
    }
    // Lazy: draw the meters and names of the cards only while the transmitters are on screen.
    if (shown) this.paintFlowRings(grid, flows);
  }

  /** Draws the names, bars, brand lamps and AES67 strips of the transmitter cards. Why: each frame while they show; the cards themselves change only with a new answer. */
  private paintFlowRings(grid: HTMLElement, flows: any[]): void {
    const eyeId = this.getEyeFlow()?.flow_id;
    flows.forEach((f, i) => {
      // The name of the transmitter is what feeds it (the router names it; the SDP carries it).
      const nameEl = grid.querySelector(`#rcFlowName${i}`);
      const txName = this.aes67For(f.flow_id)?.name as string | undefined;
      // The transmitter of a rack module: its module and what it does ("M462A Equalized"), with the source in the title.
      const rack = this.rackNames.get(f.flow_id);
      const shown = rack ?? txName ?? String(f.label).split(' · ').slice(1).join(' · '); // The model is on the top of the module.
      // Yellow: the user's name for it (8 on a line, two lines), dark until named. Its origin is in silkscreen.
      setDotName(nameEl, (TX_NAMES[f.flow_id] ?? '').toUpperCase(), 8, 'yellow', 2);
      const silk = grid.querySelector<HTMLElement>(`#rcFlowSilk${i}`);
      if (silk) putText(silk, shown.toUpperCase());
      grid.querySelector(`[data-flow-ring="${CSS.escape(f.flow_id)}"]`)?.classList.toggle('active', f.flow_id === eyeId);
      this.txBars.get(f.flow_id)?.render(f.idle || !Array.isArray(f.channels) ? null
        : { peak: f.channels.map((c: any) => c?.peak_db ?? -120), rms: f.channels.map((c: any) => c?.rms_db ?? -120) });
      this.paintBrands(grid, f);
      const tx = this.aes67For(f.flow_id);
      const strip = tx ? grid.querySelector(`[data-aes67="${CSS.escape(f.flow_id)}"]`) as HTMLElement | null : null;
      if (tx && strip) {
        strip.classList.toggle('on', !!tx.running);
        strip.classList.toggle('fault', !!tx.error);
        const addr = strip.querySelector('.rc-aes67-addr');
        const a = `${tx.multicast_ip}:${tx.port}`;
        if (addr && addr.textContent !== a) addr.textContent = a;
        const btn = strip.querySelector('.rc-aes67-btn') as HTMLElement | null;
        if (btn) btn.classList.toggle('active', !!tx.running);
        strip.title = [
          `AES67 ${tx.label} → ${a} (TTL ${tx.ttl}, source ${tx.source_ip})`,
          `${tx.encoding} · ${tx.sample_rate} Hz · ${tx.channels} ch · ${tx.ptime_ms} ms · PT ${tx.payload_type} · SAP ${tx.running ? 'announced' : 'silent'}`,
          tx.running ? `${Number(tx.packets).toLocaleString()} packets · ${tx.underruns} underruns · ${tx.rate_ppm >= 0 ? '+' : ''}${tx.rate_ppm} ppm` : 'Off: TX starts it (multicast on the network)',
          tx.error ? `Error: ${tx.error}` : '',
        ].filter(Boolean).join('\n');
      }
    });
  }

  /** The standards that a transmitter can be on (brand lamps on its module). */
  static readonly BRANDS: [string, string][] = [['mxl', 'MXL'], ['aes67', 'AES67'], ['st2110', 'ST 2110-30'], ['sap', 'SAP'], ['ipmx', 'IPMX'], ['gst', 'GST']];

  /** Lights each brand lamp while it is true for the flow. The title of the lamp tells why. */
  private paintBrands(grid: HTMLElement, f: any): void {
    const host = grid.querySelector(`[data-brands="${CSS.escape(f.flow_id)}"]`);
    if (!host) return;
    const tx = this.aes67For(f.flow_id);
    const twin = Object.values(this.aes67 ?? {}).find((t: any) => t.mirror_of === f.flow_id) as any;
    const on = !!tx?.running;
    const fmt = tx ? `${tx.encoding} · ${tx.sample_rate / 1000} kHz · ${tx.channels} ch · ${tx.ptime_ms} ms` : '';
    const st2110 = on && /^L(24|16)$/.test(tx.encoding) && tx.sample_rate === 48000 && [1, 0.125].includes(+tx.ptime_ms);
    const lamps: Record<string, [boolean, string]> = {
      mxl: [!f.idle, f.idle ? 'MXL: no ring yet' : `MXL ring ${f.flow_id} · ${f.channel_count} ch @ ${f.sample_rate / 1000} kHz`],
      aes67: [on, tx ? `AES67 ${on ? 'on the wire' : 'off'}: ${tx.multicast_ip}:${tx.port} · ${fmt}` : 'AES67: no transmitter'],
      st2110: [st2110, st2110 ? `SMPTE ST 2110-30 (level ${+tx.ptime_ms === 1 ? 'A' : 'C'}): ${fmt}` : 'ST 2110-30: off, or the format is not 2110-30'],
      sap: [on, on ? `SAP announced on ${'239.255.255.255:9875'}` : 'SAP: not announced'],
      ipmx: [!!twin?.running, twin ? `IPMX (ipMXL-67-30-gst): ${twin.running ? `on ${twin.multicast_ip}:${twin.port}` : 'off'}` : 'IPMX: no ipMXL-67-30-gst twin'],
      gst: [!!twin?.running || tx?.engine === 'gst', twin ? `GStreamer engine: ${twin.running ? 'running' : 'off'}` : 'GStreamer: not used'],
    };
    host.querySelectorAll<HTMLElement>('[data-brand]').forEach((el) => {
      const [lit, why] = lamps[el.dataset.brand!] ?? [false, ''];
      el.classList.toggle('active', lit);
      if (el.title !== why) el.title = why;
    });
  }

  /** The micro POD-22 bars of each transmitter, by flow: one bar for each channel. */
  private txBars = new Map<string, Pod22Rack8>();
  /** The output flow of a rack → the name of its card. */
  private rackNames = new Map<string, string>();

  /** Gives all that a reader needs to attach to a flow: the SHM ring files, the format, the clock and the HTTP taps of the TAP. */
  private connectionInfo(f: any): string {
    const domain = this.mxlInfo?.domain_id || 'domain-wbs-dmf-01';
    const base = this.mxlInfo?.shm_base_dir || '/dev/shm/mxl';
    const def = this.mxlInfo?.flows?.find((d: any) => d.flow_id === f.flow_id) ?? {};
    const shm = def.shm_path || `${base}/${domain}/${f.flow_id}`;
    const sr = f.sample_rate || 48000, len = f.buffer_length || this.RING_CAPACITY, q = def.quantum || this.QUANTUM;
    const http = `${tapAt(this.selectedPort)}/api/mxl/flow/${f.flow_id}`;
    return [
      `MXL flow     ${f.label}`,
      `Flow ID      ${f.flow_id}`,
      `Domain       ${domain}  (${base}/${domain})`,
      `SHM ring     ${shm}/ring.data   (header: ring.header, definition: flow_def.json)`,
      `Format       ${def.media_type || 'audio/float32'} · ${f.channel_count} ch · ${sr} Hz`,
      `Ring         ${len.toLocaleString()} frames (${(len / sr).toFixed(1)} s) · quantum ${q} (${(q / sr * 1000).toFixed(2)} ms)`,
      `Clock        SMPTE 2059-1 TAI`,
      `PCM          ${http}/pcm?since=<cursor>&max=<frames>   (planar Float32 LE)`,
      `Levels       ${http}/levels`,
      `Slice        ${http}/slice?tail=<frame>&count=${q}`,
    ].join('\n');
  }

  /** Copies the MXL flow ID, shows a tick or a cross for 1.5 s, then puts back the drawn label. Why: the ID key. */
  private copyConnectionInfo(btn: HTMLElement): void {
    const f = this.flowCards.find((x: any) => x.flow_id === btn.dataset.flowCopy);
    if (!f) return;
    const text = f.flow_id;
    const done = (ok: boolean) => flashCopyResult(btn, ok);
    navigator.clipboard?.writeText(text).then(() => done(true), () => done(false)) ?? done(false);
  }

  /** Draws four small rings: the MXL buffers of INPUT 1-4 on the switcher, with the pressed one lit. */
  private renderGeneratorGrid(isMcDark: boolean, isMcLight: boolean, isWbsCa: boolean): void {
    const grid = this.container?.querySelector('#rcGenGrid') as HTMLElement | null;
    if (!grid) return;
    const all: any[] = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows : [];
    // An input with no MXL ring (browser tab, a sound card, pink noise) keeps its place as an idle dial.
    const inputs = [1, 2, 3, 4].map((n) => {
      const id = inputFlowId(inputAssignment(n));
      return { n, caption: inputCaption(n), flow: (id && all.find((f) => f.flow_id === id)) || null };
    });
    const flows = inputs.map((x) => x.flow ?? { flow_id: '', channel_count: 2, channels: [] });
    const key = inputs.map((x) => `${x.caption}:${x.flow?.flow_id ?? '-'}:${x.flow?.channel_count ?? 0}`).join('|');
    if (key !== this.genGridKey) {
      this.genGridKey = key;
      grid.innerHTML = inputs.map(({ n, caption, flow: f }, i) => `
          <button type="button" class="rc-gen-card${f ? '' : ' idle'}" data-gen-input="${n}" title="INPUT ${n} · ${caption}${f ? `\n${f.label}` : '\nNo MXL ring for this input'}">
            <canvas class="rc-gen-ring" id="rcGenRing${i}" width="132" height="132"></canvas>
            <div class="rc-gen-meter" id="rcGenMeter${i}">
              ${Array.from({ length: f?.channel_count ?? 0 }, (_, c) => `
                <div class="rc-gen-ch"><span class="rc-gen-chl">${c + 1}</span><div class="rc-gen-bar"><div class="rc-gen-rms"></div><div class="rc-gen-pk"></div></div><span class="rc-gen-db">—</span></div>`).join('')}
            </div>
            <div class="rc-gen-name">${n} · ${caption}</div>
          </button>`).join('');
      grid.querySelectorAll('[data-gen-input]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          this.onSelectInput?.(Number((e.currentTarget as HTMLElement).dataset.genInput));
        });
      });
    }
    const lit = this.model?.power ? this.model.getSelectedInput() : 0;
    const dbToPct = (db: number) => Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
    flows.forEach((f, i) => {
      const cv = grid.querySelector(`#rcGenRing${i}`) as HTMLCanvasElement | null;
      if (cv) this.drawScanalyzerEye(cv, f.flow_id ? f : null, isMcDark, isMcLight, isWbsCa, true, '');
      grid.querySelector(`[data-gen-input="${i + 1}"]`)?.classList.toggle('active', lit === i + 1);
      const rows = grid.querySelectorAll(`#rcGenMeter${i} .rc-gen-ch`);
      rows.forEach((row, c) => {
        const ch = f.channels[c];
        if (!ch) return;
        (row.querySelector('.rc-gen-rms') as HTMLElement).style.clipPath = `inset(0 ${100 - dbToPct(ch.rms_db)}% 0 0)`;
        (row.querySelector('.rc-gen-pk') as HTMLElement).style.left = `${dbToPct(ch.peak_db)}%`;
        (row.querySelector('.rc-gen-db') as HTMLElement).textContent = ch.peak_db <= -119 ? '-∞' : ch.peak_db.toFixed(1);
        row.classList.toggle('over', ch.peak_db > -1);
      });
    });
  }

  /** Draws an eye with the FluxCapacitor of this view. Why: the eye keeps its PTP turn between frames. */
  private drawScanalyzerEye(
    canvas: HTMLCanvasElement,
    flow: any | null,
    isMcDark = false,
    isMcLight = false,
    isWbsCa = false,
    compact = false,
    label = this.eyeLabel
  ): void {
    this.eye.draw(canvas, flow, isMcDark, isMcLight, isWbsCa, compact, label);
  }

  /** The flow line drawn in the hub of the big eye. */
  private eyeLabel = '';
  /** The time of the last HUD draw (performance.now()). Why: render() draws the HUD at most every HUD_MS (#76). */
  private hudAt = -Infinity;

  /** The eye drawer of this view (flux-capacitor.ts). */
  private eye = new FluxCapacitor();

}
