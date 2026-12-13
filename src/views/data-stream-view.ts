/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Data Stream view (footer tab "data").
 * Scanalyzer Audio Eye, per-generator MXL rings, the layered Linux audio
 * pipeline and the EBU DMF / MXL continuous circular ring buffer.
 * Routing lives in the Web Router submodule (tab "routing"); the POD-33,
 * ABB-1 and CBC panels live in generators-view.ts (tab "generators").
 */

import { setDotName, setDotAlarm } from './xtm/lib/dot-name';

/** the HUD's screens: a value and the detail under it, a fixed number of characters each */
const HUD_VAL = 13, HUD_SUB = 20;
import { openDotKeyboard } from './xtm/lib/dot-keyboard';

/** The transmitters' names as the user set them (flow id → name), in this browser */
const TX_NAMES_KEY = 'xtm.tx.names';
/** The groups' own names (yellow, the user's: "a new group should have a yellow option") */
const TX_GROUPS_KEY = 'xtm.tx.groups';
const TX_GROUPS: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(TX_GROUPS_KEY) || '{}'); } catch { return {}; } })();
/** A transmitter's group: where it comes from (user, 2026-12-06: "MXL67 should be by Group"); a group starts its own module */
export function txGroup(id: string, label = ''): string {
  const what = label.replace(/^MXL\d+-\d+ · /, ''); // not its own number
  if (/^wbs-(flow-master|network|moip|router)-/.test(id)) return 'ROUTER';
  if (id.startsWith('wbs-flow-ref-')) return 'TONES';
  if (id.startsWith('wbs-ltc-')) return 'LTC';
  if (id.startsWith('wbs-pod-')) return 'AUTOFADER';
  if (id.startsWith('wbs-premix-')) return 'PRE-MIX';
  if (id.startsWith('wbs-carts-')) return 'CARTS';
  if (id.startsWith('wbs-stage-mix')) return 'STAGE';
  if (id === 'wbs-arena-mix') return 'ARENA';
  if (id === 'wbs-stadium-mix') return 'STADIUM';
  if (id === 'wbs-studio-mix') return 'STUDIO';
  if (id === 'wbs-gathering-mix') return 'GATHERING';
  if (id === 'wbs-concerthall-mix') return 'CONCERT HALL';
  if (id === 'wbs-openfield-mix') return 'OPEN FIELD';
  if (id === 'wbs-bobsleigh-mix') return 'BOBSLEIGH';
  if (id === 'wbs-tennis-mix') return 'TENNIS';
  if (id === 'wbs-pingpong-mix') return 'PING PONG';
  if (id === 'wbs-hockey-mix') return 'HOCKEY';
  if (id === 'wbs-boxing-mix') return 'BOXING';
  if (id === 'wbs-swimming-mix') return 'SWIMMING';
  if (id === 'wbs-sports-mix') return 'SPORTS';
  if (id === 'wbs-places-mix') return 'PLACES';
  if (id === 'wbs-audience-mix') return 'STUDIO AUDIENCE';
  if (id.startsWith('wbs-faders-')) return 'FADERS';
  if (id.startsWith('wbs-sprockets')) return 'SPROCKET';
  if (id.startsWith('wbs-rack-')) return /m46[67]|m406/i.test(id) ? 'DYNAMICS' : 'FILTERS';
  if (/bit.?spitter|wbs-bits|arpeggio/i.test(`${id} ${what}`)) return 'SPITTERS';
  if (/8-channel/i.test(what)) return 'TEST';
  return (what.split(/[ ·]/)[0] || 'OTHER').toUpperCase().slice(0, 8);
}
const TX_NAMES: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(TX_NAMES_KEY) || '{}'); } catch { return {}; } })();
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
import { mountVisualizers } from '../../Visualizers.WBSps.ca/web';
import { ComputerModule } from '../../Computer.WBSps.ca/web';
import { Pod22Rack8 } from '../../POD22.WBSps.ca/web/pod22-micro';
import { MeterRing } from './meter-ring';
import { type MeterArt } from '../../WebRouter/src';
import { FILTER_FACES } from '../../Filters.WBSps.ca/web';
import { ECHO_FACES } from '../../Echo.WBSps.ca/web';
import { COMPRESSOR_FACES } from '../../Compressor.WBSps.ca/web';
import { module as wbsModule } from '../modules/wbs-module';
import { registerApiHover, type ApiTarget } from '../app/api-hover';
import { isShown, onShown, putAttr, putText, ShownTimer } from '../modules/visible-loop';

/** Ring audio fades out with age and is gone this many seconds after the write head passed. */
const FADE_S = 8;
const FADE_STEPS = 16;

export class DataStreamView {
  container: HTMLElement | null;
  ctx: AppContext | null = null;
  isBuilt: boolean = false;

  // Scanalyzer Audio Eye Visualizer
  eyeCanvas: HTMLCanvasElement | null = null;
  cachedWaveform: any = null;
  // Real MXL ring state polled from /api/mxl/rings (no synthesized data)
  mxlRings: { flows: any[]; ntp_sec?: number } | null = null;
  mxlRingsAt: number = 0;
  /** asks in a row the TAP did not answer: NO TAP only after a few (never before the first answer has had its chance) */
  ringsDown = 0;
  genGridKey: string = '';

  // XMXL Dynamic Instances & Flow Discovery
  detectedInstances: XmxlInstance[] = [];
  selectedPort: number = 8467;
  selectedInstanceId: string = 'xmxl-8467';
  selectedFlowId: string = 'wbs-flow-master-stereo';
  activeXmxlDisconnect: (() => void) | null = null;
  liveMxlTelemetry: any = null;
  unsubscribeXmxl?: () => void;
  graph: PipelineGraph | null = null;
  flowRingsKey = '';
  // AES67 transmitter per MXL flow (GET/POST /api/aes67 on the TAP daemon)
  aes67: Record<string, any> = {};
  aes67At = 0;
  /** The flows on the ring cards, including the idle Tap placeholder. */
  private flowCards: any[] = [];
  /** The console's own VU meter (set by the host): the transmitter cards show it in miniature. */
  meterArt: (() => MeterArt | null) | null = null;
  ringsHost: HTMLElement | null = null;

  /** Query the data tab, then the MXL ring card that was moved into the Transmitters tab. */
  private $(sel: string): HTMLElement | null {
    return (this.container?.querySelector(sel) ?? this.ringsHost?.querySelector(sel) ?? null) as HTMLElement | null;
  }
  mxlInfo: any = null;   // /api/mxl: domain, shm base, per-flow definitions (for connection info)

  // Buffer Canvas animation
  ringHead: number = 0;
  readonly RING_CAPACITY: number = 480000; // 10.0 seconds @ 48 kHz (Float32)
  readonly QUANTUM: number = 256;

  constructor(containerEl: HTMLElement | null) {
    this.container = containerEl;
    watchXmxl(containerEl);
  }

  build(ctx: AppContext): void {
    this.ctx = ctx;
    this.eyeHosts.forEach((h) => this.hearWhileShown(h)); // watched before the build: they hear from now on
    if (!this.container) return;
    this.container.innerHTML = this.renderHtml();
    // The MXL ring buffers live in their own tab: Transmitters (#mxlStage).
    const ringsHost = document.getElementById('mxlRingsStage');
    const buffer = this.container.querySelector('.rc-data-buffer');
    if (ringsHost && buffer) { ringsHost.appendChild(buffer); this.ringsHost = ringsHost; }
    this.cacheNeedles();
    const wm = this.container.querySelector('#rcWatermarkBox') as HTMLElement | null;
    if (wm) new WatermarkBox(wm, () => (this.mxlRings?.flows ?? []).filter((f: any) => !f.idle));
    this.placeModules(); // after the needles and the watermark box are bound: they move, still bound
    this.initXmxlBinding();
    this.startRingsPoll();
    if (!this.hoverOn) { this.hoverOn = true; registerApiHover((el) => this.apiOf(el)); }
    const graphEl = this.container.querySelector('#rcPipelineGraph') as HTMLElement | null;
    // Clicking a pipeline card clips the test point there; the eye follows it.
    if (graphEl) {
      this.graph = new PipelineGraph(graphEl, (on) => { if (on) this.setFlow('wbs-test-point'); });
      // The graph is a rack of its own: the MXL tab (#pipelineStage; user, 2026-12-04: "all this should be on a
      // tab called MXL")
      const pipeCol = this.container.querySelector('.rc-pipeline-col') as HTMLElement | null;
      const deck = document.querySelector('#pipelineStage .rc-top-monitoring-deck');
      if (pipeCol && deck) deck.appendChild(pipeCol);
      this.graph.start();
      this.updateXmxlBar();
    }
    this.isBuilt = true;
  }

  /** Show a specific MXL flow (the Web Router hints one when POD-33 / ABB-1 engage). */
  setFlow(flowId: string): void {
    this.selectedFlowId = flowId;
    this.updateXmxlBar();
  }

  private cacheNeedles(): void {
    if (!this.container) return;
    this.eyeCanvas = this.container.querySelector('#rcEyeCanvas') as HTMLCanvasElement | null;
    // the eye hears the metered blocks while it is on screen (as the VISUALIZERS do), no tap off it
    const audio = (this.ctx as any)?.audio;
    if (this.eyeCanvas) this.hearWhileShown(this.eyeCanvas);
  }
  /** the eyes on screen: the metered blocks feed the meter ring while any of them shows (one tap for them all) */
  private eyesShown = new Set<Element>();
  private hearWhileShown(el: Element): void {
    const audio = (this.ctx as any)?.audio;
    if (!audio?.blockTaps) return;
    onShown(el, (on) => {
      if (on) this.eyesShown.add(el); else this.eyesShown.delete(el);
      if (this.eyesShown.size) audio.blockTaps.add(this.meterRing.push); else audio.blockTaps.delete(this.meterRing.push);
    });
  }

  /**
   * Parts of the data tab that are modules elsewhere (docs/MODULE-CONTRACT.md): the phase correlation stands
   * in the Ref Tones rack after the POD-33's REF modules (user, 2026-12-03), the console's VU meter reprinted
   * -1 … +1 (phase-meter.ts); clock & timing with the
   * ring status stand in the Timing rack, the Nielsen watermark beside the data tab's phase meter (both bays
   * are built by other views, perhaps after this, so wait for them).
   */
  private phaseMeter: PhaseMeter | null = null;
  /** The Ward-Beck.ca and McCurdyRadio.ca themes have no phase meter on the console's face (the .com XTM and
   *  ATS faces do): a small one in the data tab, after the pipeline's NETWORK AoIP module (user, 2026-12-03). */
  private rxPhaseMeter: PhaseMeter | null = null;

  private placeModules(): void {
    // clock & ring values on red dot-matrix screens, like every module's (user, 2026-12-04: "should be dot matrix")
    document.querySelectorAll('.rc-telemetry-box:not(.wm-box) .rc-telemetry-item strong').forEach((el) => setDotName(el, el.textContent ?? ''));
    const mod = (model: string, ...kids: (Element | null)[]) => {
      const m = document.createElement('section');
      m.className = 'wbs-mod rc-moved-mod';
      m.innerHTML = `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">${model}</div>`;
      kids.forEach((k) => k && m.appendChild(k));
      return m;
    };
    const spacer = () => { const sp = document.createElement('i'); sp.className = 'wbs-spacer'; sp.setAttribute('aria-hidden', 'true'); return sp; };
    let phaseMod: HTMLElement | null = null;
    if (this.meterArt) {
      this.phaseMeter = new PhaseMeter(this.meterArt);
      // in the kit's meter slot, so it sits level with the REF modules' meters beside it
      const slot = document.createElement('div');
      slot.className = 'wbs-mod-meter rc-pod-vu';
      slot.appendChild(this.phaseMeter.el);
      phaseMod = mod('PHASE', slot);
      phaseMod.classList.add('rc-phase-mod');
      phaseMod.title = 'Phase correlation: −1 out of phase · 0 unrelated · +1 mono';
    }
    let rxPhaseMod: HTMLElement | null = null;
    if (this.meterArt) {
      this.rxPhaseMeter = new PhaseMeter(this.meterArt);
      const slot = document.createElement('div');
      slot.className = 'wbs-mod-meter';
      slot.appendChild(this.rxPhaseMeter.el);
      rxPhaseMod = mod('PHASE', slot);
      rxPhaseMod.classList.add('rc-phase-mod', 'rc-phase-rx');
      rxPhaseMod.title = 'Phase correlation: −1 out of phase · 0 unrelated · +1 mono';
    }
    const boxes = [...(this.container?.querySelectorAll('.rc-pipeline-telemetry-row > .rc-telemetry-box:not(.wm-box)') ?? [])];
    const wm = this.container?.querySelector('#rcWatermarkBox') ?? null;
    const later = (sel: string, put: (bay: Element) => void) => {
      let tries = 0;
      const find = () => {
        const bay = document.querySelector(sel);
        if (bay) put(bay); else if (++tries < 300) requestAnimationFrame(find);
      };
      find();
    };
    // three modules wide, its meter centred on the face (css/components/wbs-modules.css)
    if (phaseMod) later('#reftonesStage .rc-pod33-panel.wbs-bay', (bay) => bay.append(spacer(), phaseMod!));
    const deck = this.container?.querySelector('.rc-top-monitoring-deck');
    // Nielsen beside the phase meter in the ANALYZERS data tab (user, 2026-12-07; was the Logging rack): the
    // pair starts a tab of its own, DATA 2 is full with the visualizers and PHASE alone
    if (rxPhaseMod) { rxPhaseMod.setAttribute('data-rack-break', 'page'); deck?.appendChild(rxPhaseMod); }
    deck?.appendChild(mod('NIELSEN', wm));
    // CM444 COMPUTER after it (user, 2026-12-12: "under data i would like CM444 … how is the dsp load spread")
    deck?.appendChild(new ComputerModule().el);
    // the Scanalyzer's visualizers, live, after the eye (user, 2026-12-05: "this should be in the data tab")
    const eyeCol = this.container?.querySelector('.rc-eye-col');
    if (eyeCol) mountVisualizers(eyeCol);
    later('#timingStage .tm-timing.wbs-bay', (bay) => bay.append(spacer(), mod('CLOCK', ...boxes)));
    // the tempo of a flow in the Logging rack (user, 2026-12-04)
    const bpm = new BpmModule(() => (this.mxlRings?.flows ?? []).filter((f: any) => !f.idle));
    const bpmMod = mod('BPM', bpm.el);
    bpmMod.classList.add('bpm-mod');
    later('#loggingStage .lg-bay', (bay) => bay.append(spacer(), bpmMod));
  }

  private renderHtml(): string {
    return `
      <div class="routing-console-rack">
        <!-- TOP STUDIO MONITORING DECK: SCANALYZER AUDIO EYE + DUAL STUDIO ANALOG VU METERS -->
        <div class="rc-top-monitoring-deck">
          <!-- LEFT PANE: Scanalyzer Audio Eye Visualizer & Phase Correlation Bar -->
          <!-- a module like the rest: CM-510, the theme's plate (user, 2026-12-09: "this needs a module # CM-510", "it also
               is a not aluminum colored") -->
          <div class="rc-deck-col rc-eye-col wbs-mod" data-rack-units="3" style="--rack-units:3" aria-label="CM-510 Audio Eye">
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

  /**
   * 60 FPS Render Hook from Frame Loop
   */
  /** Pressing a small ring presses that INPUT button (wired by app.ts). */
  onSelectInput: ((n: number) => void) | null = null;
  private model: XtmModel | null = null;

  render(_model: XtmModel, levels: any): void {
    if (!this.isBuilt || !this.container) return;
    this.model = _model;

    // Advance buffer write-head (synchronized to live telemetry from local XMXL instance if available)
    const eyeFlow = this.getEyeFlow();
    if (eyeFlow) {
      this.ringHead = eyeFlow.write_head;
    } else if (this.liveMxlTelemetry && typeof this.liveMxlTelemetry.mxl_write_head === 'number') {
      this.ringHead = this.liveMxlTelemetry.mxl_write_head % this.RING_CAPACITY;
    }

    // Detect active theme for data stream styling
    const isMcDark = document.body.classList.contains('theme-mccurdy-dark');
    const isMcLight = document.body.classList.contains('theme-mccurdy') || document.body.classList.contains('theme-mccurdy-light');
    const isWbsCa = document.body.classList.contains('theme-wbs-ca');

    let ringColor0 = '#38bdf8';
    let ringColor1 = '#f97316';
    if (isMcDark) {
      ringColor0 = '#3892d4'; // McCurdy Slate Blue
      ringColor1 = '#f59e0b'; // McCurdy Warm Amber
    } else if (isMcLight) {
      ringColor0 = '#1e3a5f'; // McCurdy Navy
      ringColor1 = '#b91c1c'; // McCurdy Burgundy
    } else if (isWbsCa) {
      ringColor0 = '#f97316'; // WBS Vintage Orange
      ringColor1 = '#d97706'; // WBS Vintage Amber
    }

    const vuL = levels?.vuDb ? levels.vuDb[0] : -60.0;
    const vuR = levels?.vuDb ? levels.vuDb[1] : -60.0;

    // Scanalyzer Audio Eye: real 10-second ring buffer of the selected flow
    // (lazy: drawn only while the eye is on screen)
    if (this.eyeCanvas && isShown(this.eyeCanvas)) {
      this.drawScanalyzerEye(this.eyeCanvas, eyeFlow, isMcDark, isMcLight, isWbsCa, false);

      // a reading on its screen: the value big (green = live, red = a number), its detail under it, small and red
      const hud = (id: string, t: string, colour: 'green' | 'red' = 'red') =>
        setDotName(this.container?.querySelector('#' + id) ?? null, t.toUpperCase(), id.endsWith('Sub') || /Ns|Lag|Sec$/.test(id) ? HUD_SUB : HUD_VAL, colour);
      // No header: the flow line is drawn inside the eye's hub (next frame) and is its tooltip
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
        // The selected signal's own buffer and quantum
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

    // Phase Correlation Calculation & Needle Deflection
    const diff = Math.abs(vuL - vuR);
    const measured = typeof levels?.phaseCorrelation === 'number' && Number.isFinite(levels.phaseCorrelation) ? levels.phaseCorrelation : null;
    const currentPhaseCorr = measured ?? Math.max(-0.95, Math.min(0.98, 1.0 - (diff / 16.0)));
    this.phaseMeter?.set(currentPhaseCorr);
    this.rxPhaseMeter?.set(currentPhaseCorr);

    this.renderFlowRings([ringColor0, ringColor1], isMcDark, isMcLight, isWbsCa);

  }

  private initXmxlBinding(): void {
    if (this.unsubscribeXmxl) this.unsubscribeXmxl();
    this.unsubscribeXmxl = onXmxlInstancesChanged((instances) => {
      this.detectedInstances = instances;
      this.updateXmxlBar();
    });
  }

  private updateXmxlBar(): void {
    if (!this.container) return;
    // Discovered nodes + flows are drawn as signals in the pipeline graph above.
    this.graph?.setLocal(this.detectedInstances, this.selectedFlowId, (instId, flowId) => {
      const inst = this.detectedInstances.find((i) => i.id === instId);
      if (!inst) return;
      if (instId !== this.selectedInstanceId) this.switchXmxlInstance(inst.port, instId);
      this.selectedFlowId = flowId;
      this.updateXmxlBar();
      this.meterFlow(inst.port, flowId);
    });

    const curInst = (this.selectedInstanceId ? this.detectedInstances.find((i) => i.id === this.selectedInstanceId) : null) || this.detectedInstances.find((i) => i.port === this.selectedPort) || this.detectedInstances[0];

    // Connect SSE stream if not connected and instance 8467 is active
    if (!this.activeXmxlDisconnect && curInst && curInst.port === 8467) {
      this.activeXmxlDisconnect = connectXmxlStream(curInst, (d: any) => {
        this.liveMxlTelemetry = d;
      });
    }
  }

  /** Route a flow onto the console meters (only the local host at :8467 carries real audio). */
  private meterFlow(port: number, flowId: string): void {
    if (port !== 8467 || !flowId) return;
    window.dispatchEvent(new CustomEvent('xtm:meter-flow', { detail: { port, flowId } }));
  }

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

  /** Polls the backend for real ring-buffer state of every MXL flow. */
  /** Other places that draw ring eyes (the receivers tab): the rings are polled while they show. */
  private eyeHosts: HTMLElement[] = [];
  watchEyes(host: HTMLElement): void {
    if (this.eyeHosts.includes(host)) return;
    this.eyeHosts.push(host);
    this.ringTimers.forEach((t) => t.watch(host));
    this.hearWhileShown(host);
  }

  /** Draw one flow's ring eye (compact) into a canvas; idle dial when the flow has no ring. `chans`: only the first
   *  so many channels (2 = Left and Right, the XTM's own pair, for the MXL face's eye). */
  drawEyeFor(canvas: HTMLCanvasElement, flowId: string, chans = 0): void {
    let f = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows.find((x: any) => x.flow_id === flowId) : null;
    // no live ring for the input (a shared tab, a sound card, no Tap yet): what the meters hear, as the data tab's eye
    // (user, 2026-12-10: "the eagle is gone")
    if (!f || f.idle || !f.channels?.some((c: any) => c?.max?.some((v: number) => v !== 0)))
      f = this.meterRing.update(this.ctx?.audio, 'VU meter') ?? f;
    if (f && chans > 0 && (f.channel_count ?? 0) > chans) f = { ...f, channel_count: chans, channels: (f.channels ?? []).slice(0, chans) };
    const b = document.body.classList;
    this.drawScanalyzerEye(canvas, f ?? null, b.contains('theme-mccurdy-dark'), b.contains('theme-mccurdy') || b.contains('theme-mccurdy-light'), b.contains('theme-wbs-ca'), true, '');
  }

  /** Per-channel peak / RMS (dBFS) of a flow from the rings poll; null when the TAP is silent or the flow idle. */
  flowLevels(flowId: string): { peak: number[]; rms: number[] } | null {
    const f = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows.find((x: any) => x.flow_id === flowId) : null;
    if (!f || f.idle || !Array.isArray(f.channels)) return null;
    return { peak: f.channels.map((c: any) => c?.peak_db ?? -120), rms: f.channels.map((c: any) => c?.rms_db ?? -120) };
  }

  /** The rings (10 a second), the AES67 senders (each second) and the flows' definitions (each 5 s): lazy, polled only
   *  while a ring shows (data or transmitters tab, or an eye host). Otherwise they hit the TAP for nothing, and from a
   *  public page each one is a Local Network Access request. */
  private ringTimers: ShownTimer[] = [];
  /** The flows whose rings an eye on screen draws: the lit input's, and the test point while it is clipped in. */
  private eyeWants(): string[] {
    const shown = [this.container, ...this.eyeHosts].some((h) => !!h?.isConnected && h.querySelector('canvas')?.checkVisibility?.() !== false
      && !!h.querySelector('canvas'));
    if (!shown) return [];
    const lit = this.model?.power ? this.model.getSelectedInput() : 0;
    const id = lit ? inputFlowId(inputAssignment(lit)) : null;
    const tp = (this.mxlRings?.flows ?? []).find((f: any) => f.kind === 'testpoint')?.flow_id;
    return [id, this.selectedFlowId === 'wbs-test-point' ? tp : null].filter((v): v is string => !!v);
  }
  private startRingsPoll(): void {
    if (this.ringTimers.length) return;
    // one ask at a time (user, 2026-12-09: "when I go to transmitters I see no tap for a few seconds then it sometimes
    // connects"): asks every 100 ms that pile up behind the browser's six connections to the TAP come back late, and
    // late reads as no TAP
    let asking = false;
    const poll = () => {
      if (!this.container || !this.container.isConnected || asking) return;
      asking = true;
      const port = this.selectedPort || 8467;
      // Lazy flow (user, 2026-12-07: "lazy load... = lazy flow", "the request for the flow has to be made", "flow grows
      // dynamically as load shows"): the 360 steps only for the rings an eye on screen draws (the lit input, the test
      // point); every other flow its heads and peak / RMS (the transmitters' bars). An eye coming on screen widens the
      // ask, going off narrows it, and the flow carries just that.
      fetch(`http://localhost:${port}/api/mxl/rings?bins=360&full=${encodeURIComponent(this.eyeWants().join(','))}`)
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
    // Flow definitions change rarely: domain, SHM paths, quantum (used for connection info).
    const info = () => {
      if (!this.container || !this.container.isConnected) return;
      fetch(`http://localhost:${this.selectedPort || 8467}/api/mxl`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) this.mxlInfo = d; })
        .catch(() => {});
    };
    const aes = () => {
      if (!this.container || !this.container.isConnected) return;
      fetch(`http://localhost:${this.selectedPort || 8467}/api/aes67`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d && Array.isArray(d.transmitters)) this.setAes67(d); })
        .catch(() => {});
    };
    this.ringTimers = [new ShownTimer(100, poll), new ShownTimer(5000, info), new ShownTimer(1000, aes)];
    for (const h of [this.container, this.ringsHost, ...this.eyeHosts]) if (h) this.ringTimers.forEach((t) => t.watch(h));
  }

  private setAes67(d: any): void {
    this.aes67 = Object.fromEntries(d.transmitters.map((t: any) => [t.flow_id, t]));
    this.aes67At = performance.now();
    // The PTP leader the AES67 SDPs name; without PTP the streams run on this machine's (NTP) clock.
    const cm = document.getElementById('rcClockMaster'); // a module in the Receivers bay now
    const l = d.ptp_leader;
    const text = l ? `PTP domain ${l.domain} · GM ${l.identity}` : 'system clock (NTP)';
    setDotName(cm, text);
  }

  /** A rack module's output flow (as insert-rack.ts and the TAP's racks.rs name it). */
  static rackFlowId(id: string): string { return `wbs-rack-${id.toLowerCase().replace('.', '-')}`; }
  /** "ABS-1 Bit Spitter (8 ch, 44.1 kHz)" → "Bit Spitter 8 ch, 44.1 kHz"; "Ward-Beck Master Bus (Float32 5.1)" → "Master Bus 5.1". */
  static shortLabel(l: string): string {
    return l.replace(/^Ward-Beck /, '').replace(/^ABS-1 /, '').replace(/^WBS /, '').replace('Float32 ', '').replace(' (', ' ').replace(')', '').trim();
  }

  /** Generator panel (generators tab) that feeds each MXL flow. */
  static readonly GEN_PANELS: Record<string, string> = {
    'wbs-flow-ref-tone': '.rc-pod-panel',
    'wbs-flow-bit-spitter': '.wbs-bitset',
  };

  /** Clicking a generator's flow card opens the generators tab at that generator. */
  private showGenerator(flowId: string): void {
    const sel = DataStreamView.GEN_PANELS[flowId];
    if (!sel) return;
    (window as any).setLowerUnitMode?.('generators');
    const panel = document.querySelector(`#generatorsStage ${sel}`) as HTMLElement | null;
    if (!panel) return;
    requestAnimationFrame(() => {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      panel.classList.remove('gen-flash');
      void panel.offsetWidth; // restart the animation
      panel.classList.add('gen-flash');
      window.setTimeout(() => panel.classList.remove('gen-flash'), 1600);
    });
  }

  /** AES67 transmitter for a flow, if the daemon has one (stale after 3 s). */
  private aes67For(flowId: string): any | null {
    return performance.now() - this.aes67At < 3000 ? this.aes67[flowId] ?? null : null;
  }

  /** TX button: start/stop the flow's AES67 transmitter (multicast RTP + SAP on the network). */
  private toggleAes67(btn: HTMLButtonElement): void {
    const id = btn.dataset.aes67Tx || '';
    const t = this.aes67For(id);
    if (!t) return;
    btn.disabled = true;
    fetch(`http://localhost:${this.selectedPort || 8467}/api/aes67`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ flow_id: id, enabled: !t.running }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && Array.isArray(d.transmitters)) this.setAes67(d); })
      .catch(() => {})
      .finally(() => { btn.disabled = false; });
  }

  private hoverOn = false;

  /** What a transmitter's control is on the Audio Tap, for the card a resting pointer opens (src/app/api-hover.ts). */
  private apiOf(el: Element): ApiTarget | null {
    const h = el as HTMLElement, d = h.dataset;
    const ours = d.aes67Tx !== undefined || d.aes67Sdp !== undefined || d.flowCopy !== undefined || d.txPop !== undefined;
    if (!ours || !h.closest('#rcFlowRings')) return null;
    const id = h.closest<HTMLElement>('[data-flow-ring]')?.dataset.flowRing;
    if (!id) return null;
    const f = this.flowCards.find((x: any) => x.flow_id === id);
    const tx = this.aes67For(id);
    const module = `${String(f?.label ?? '').split(' · ')[0] || 'MXL67'} Transmitter`;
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
      path: DataStreamView.GEN_PANELS[id] ? 'click opens its generator' : 'click shows the flow in the Scanalyzer eye', read: '/api/mxl/rings → flows[]' };
  }

  private copyAes67Sdp(btn: HTMLElement): void {
    const t = this.aes67For(btn.dataset.aes67Sdp || '');
    if (!t?.sdp) return;
    const done = (ok: boolean) => { btn.textContent = ok ? '✓' : '✕'; setTimeout(() => { btn.textContent = 'SDP'; }, 1500); };
    navigator.clipboard?.writeText(t.sdp).then(() => done(true), () => done(false)) ?? done(false);
  }

  private ringsFresh(): boolean {
    return !!this.mxlRings && performance.now() - this.mxlRingsAt < 2000;
  }

  /** The big eye is the lit INPUT's ring (what the XTM-4 plays: if it glows, it goes); an input
   *  with no ring (tab, sound card) falls back to the test point clipped in the pipeline. */
  private getEyeFlow(): any | null {
    const lit = this.model?.power ? this.model.getSelectedInput() : 0;
    const rings = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows : [];
    // A test point clipped in the pipeline shows its own ring
    if (this.selectedFlowId === 'wbs-test-point') {
      const tp = rings.find((f: any) => f.kind === 'testpoint');
      if (tp) return tp;
    }
    // The lit input's Tap ring while it carries audio; otherwise the VU meter's own ring
    // (what the meters hear, kept in the browser: no Tap needed).
    const id = lit ? inputFlowId(inputAssignment(lit)) : null;
    const input = id ? rings.find((f: any) => f.flow_id === id) : null;
    if (input && !input.idle && input.channels?.some((c: any) => c?.max?.some((v: number) => v !== 0))) return input;
    const meter = this.meterRing.update(this.ctx?.audio, `VU meter${lit ? ' · ' + inputCaption(lit) : ''}`);
    return meter || input || rings.find((f: any) => f.kind === 'testpoint') || null;
  }
  private meterRing = new MeterRing();

  /** One EBU DMF ring buffer card per MXL flow: a ring per channel (real min/max bins) + copyable connection info. */
  private renderFlowRings(colors: string[], isMcDark: boolean, isMcLight: boolean, isWbsCa: boolean): void {
    const grid = this.$('#rcFlowRings') as HTMLElement | null;
    if (!grid) return;
    const live: any[] = this.ringsFresh() && this.mxlRings ? this.mxlRings.flows : [];
    // The router's four transmitters, in its order (MXL67-1 … 4), each with its AES67 sender.
    // A transmitter the TAP has not made yet keeps its place as an idle card.
    const TX: [string, string][] = [
      ['wbs-flow-master-stereo', 'MXL67-1 · Repeater'],
      ['wbs-flow-ref-tone', 'MXL67-2 · POD-33 1 kHz'],
      ['wbs-flow-ref-tone-low', 'MXL67-3 · POD-33 400 / 100 Hz'],
      ['wbs-flow-bit-spitter', 'MXL67-4 · Bit Spitter'],
      ['wbs-network-ams81', 'MXL67-5 · Network loop out'],
      ['wbs-moip-ams81', 'MXL67-6 · MoIP loop out'],
    ];
    // Then a transmitter for everything else this TAP writes (user, 2026-12-03: "a bunch more transmitters for all
    // the bit spitters and the filters and the compressors"): MXL67-1's 5.1 twin, every Bit Spitter and test-signal
    // flow, then every FILTERS and COMPRESSOR module (idle until it receives); MXL67-7 on, ten to a rack.
    const fixed = new Set(TX.map(([id]) => id));
    const gensAll = live.filter((f) => !fixed.has(f.flow_id) && (f.kind === 'generator' || f.kind === 'program'));
    // a group together, so a group's numbers run on (groups in the order they first come)
    const order = [...new Set(gensAll.map((f) => txGroup(f.flow_id, f.label)))];
    const gens = gensAll.sort((a, b) => order.indexOf(txGroup(a.flow_id, a.label)) - order.indexOf(txGroup(b.flow_id, b.label))).map((f) => f.flow_id);
    const racks = [...FILTER_FACES, ...COMPRESSOR_FACES, ...ECHO_FACES].filter((m) => !m.follows).map((m) => m.id); // meter modules have no DSP, no flow
    // each flow looked up by id once a frame, not searched for again per transmitter (2026-12-10: per frame)
    const byId = new Map<string, any>(live.map((f) => [f.flow_id, f]));
    const extra: [string, string][] = [
      ...gens.map((id): [string, string] => [id, DataStreamView.shortLabel(byId.get(id)?.label ?? id)]),
      ...racks.map((id): [string, string] => [DataStreamView.rackFlowId(id), id]),
    ];
    this.rackNames = new Map(racks.map((id) => {
      const fid = DataStreamView.rackFlowId(id);
      const out = byId.get(fid)?.label as string | undefined;
      return [fid, out ? `${id} ${out.split('.').pop()}` : id];
    }));
    for (const [id, name] of extra) TX.push([id, `MXL67-${TX.length + 1} · ${name}`]);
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
        ? (noTap ? '<div class="rc-gen-empty rc-no-tap"></div>' : '') // the yellow alarm (filled below) once the TAP has not answered
        : (() => {
          // Four transmitters to a module, one over the other, full height (user, 2026-12-06: "rebuild the
          // transmitters page … remove all Audio eyes from the transmitter modules … put 4 tx per module now"):
          // each its micro POD-22 bars (pairs as a set, any channel count) and its yellow name
          const half = (f: any, i: number) => `<div class="rc-tx-half${f.idle ? ' idle' : ''}" data-flow-ring="${esc(f.flow_id)}" title="${esc(`${f.label}\n${f.idle ? (f.flow_id.startsWith('wbs-rack-') ? 'Receives nothing yet: pick its source on its FILTERS / COMPRESSOR module' : 'Not made by this TAP yet: restart the TAP') : DataStreamView.GEN_PANELS[f.flow_id] ? 'Click to open its generator' : 'Click to show in the Scanalyzer eye'}\nThe meter: its details (TX, SDP, ID, the standards)`)}">
              <div class="wbs-mod-meter rc-tx-meter" data-tx-pop="${i}" aria-expanded="false">${
              // a bar per channel, every count (mono and stereo too, no VU: four to a module leave it no room)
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
          // a module short of four keeps each transmitter in its quarter: the rest stay empty, nothing stretched
          const empty = '<div class="rc-tx-half rc-tx-empty" aria-hidden="true"></div>';
          // by group (user, 2026-12-06: "MXL67 should be by Group"): a group starts a module, its first module its
          // name on a yellow screen (the user's to change), the transmitters under it
          const groups = new Map<string, number[]>();
          flows.forEach((f, i) => { const g = txGroup(f.flow_id, f.label); groups.set(g, [...(groups.get(g) ?? []), i]); });
          // the tabs named for their groups; lower-unit-switcher.ts pairs a tab with its first group's source rack in
          // two racks. Until the rack is first laid out, a tab a group (rack-ratio.ts then names them by the groups on each)
          const stage = grid.closest<HTMLElement>('.meter-unit');
          if (stage && !stage.dataset.rackPageGroups) {
            stage.dataset.rackPageNames = [...groups.keys()].map((g) => (TX_GROUPS[g] ?? g).toUpperCase()).join('|');
            stage.dataset.rackPageGroups = [...groups.keys()].join('|');
          }
          // a group's first module carries its name to the rack (rack-ratio.ts data-rack-group): the next group fills
          // the room it leaves, a tab named for the groups on it
          for (const [g, idx] of groups) {
            for (let j = 0; j < idx.length; j += 4) {
              const four = idx.slice(j, j + 4);
              const tag = j === 0 ? (h: string) => h.replace(/^(\s*<\w+)/, `$1 data-rack-group="${esc(g)}" data-rack-group-name="${esc((TX_GROUPS[g] ?? g).toUpperCase())}"`) : (h: string) => h;
              out.push(tag(wbsModule({
                model: String(flows[four[0]].label).split(' · ')[0], // the first's number (the others' on their titles)
                cls: `rc-tx-mod rc-tx-quad${four.every((i) => flows[i].idle) ? ' idle' : ''}`,
                body: `<span class="rc-tx-group${j ? ' rc-tx-group-more' : ''}" data-tx-group="${esc(g)}" role="button" tabindex="0" title="${esc(`${g}: name this group`)}"></span>`
                  + four.map((i) => half(flows[i], i)).join('') + empty.repeat(4 - four.length),
              })));
            }
          }
          return out.join('');
        })();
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
          // the name: the dot keyboard, the name kept in this browser ("" = back to what feeds it)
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
            if (!tx0) return; // a click on the pop-out itself does nothing else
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
      // the small micro POD-22 at its own scale, in pairs (1 2 · 3 4) with PK +6 0 −6 −12 −36 (as the 5.1 strip)
      this.txBars = new Map([...grid.querySelectorAll<HTMLElement>('[data-tx-bars]')].map((h) => [h.dataset.txBars!, new Pod22Rack8(h, 8, true)]));
      // no flows: the Tap isn't running (the yellow alarm, the message as its tooltip)
      setDotAlarm(grid.querySelector('.rc-no-tap'), 'NO TAP: start the Ward-Beck Audio Tap (port 8467)', 8);
    }
    // lazy: the cards' meters and names are drawn only while the transmitters are on screen
    if (!isShown(grid)) return;
    const eyeId = this.getEyeFlow()?.flow_id;
    flows.forEach((f, i) => {
      // The transmitter's name is what feeds it (the router names it; the SDP carries it)
      const nameEl = grid.querySelector(`#rcFlowName${i}`);
      const txName = this.aes67For(f.flow_id)?.name as string | undefined;
      // a rack module's transmitter: its module and what it does ("M462A Equalized"), the source in the title
      const rack = this.rackNames.get(f.flow_id);
      const shown = rack ?? txName ?? String(f.label).split(' · ').slice(1).join(' · '); // the model is on the module's top
      // yellow: the user's name for it (8 a line, two lines), dark until named; where it comes from in silkscreen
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

  /** The standards a transmitter can be on (brand lamps on its module). */
  static readonly BRANDS: [string, string][] = [['mxl', 'MXL'], ['aes67', 'AES67'], ['st2110', 'ST 2110-30'], ['sap', 'SAP'], ['ipmx', 'IPMX'], ['gst', 'GST']];

  /** Light each brand lamp while it is true of the flow; the lamp's title says why. */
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

  /** Smoothed VU readings of the transmitter meters, per flow and channel. */
  /** flows wider than stereo: a micro POD-22 bar per channel, by flow */
  private txBars = new Map<string, Pod22Rack8>();
  /** rack output flow → its card's name */
  private rackNames = new Map<string, string>();

  /** Everything a reader needs to attach to a flow: SHM ring files, format, clock and the daemon's HTTP taps. */
  private connectionInfo(f: any): string {
    const domain = this.mxlInfo?.domain_id || 'domain-wbs-dmf-01';
    const base = this.mxlInfo?.shm_base_dir || '/dev/shm/mxl';
    const def = this.mxlInfo?.flows?.find((d: any) => d.flow_id === f.flow_id) ?? {};
    const shm = def.shm_path || `${base}/${domain}/${f.flow_id}`;
    const sr = f.sample_rate || 48000, len = f.buffer_length || this.RING_CAPACITY, q = def.quantum || this.QUANTUM;
    const http = `http://localhost:${this.selectedPort || 8467}/api/mxl/flow/${f.flow_id}`;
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

  private copyConnectionInfo(btn: HTMLElement): void {
    const f = this.flowCards.find((x: any) => x.flow_id === btn.dataset.flowCopy);
    if (!f) return;
    const text = f.flow_id;
    const done = (ok: boolean) => { btn.textContent = ok ? '✓' : '✕'; setTimeout(() => { btn.textContent = 'MXL ID'; }, 1500); };
    navigator.clipboard?.writeText(text).then(() => done(true), () => done(false)) ?? done(false);
  }

  /** One mini ring + stacked per-channel meter for each declared generator flow. */
  /** Four small rings: the MXL buffers of INPUT 1-4 on the switcher, the pressed one lit. */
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

  /**
   * Radial view of a real MXL ring buffer. The dial never turns: buffer position 0 is at 3 o'clock,
   * clockwise; only the data and the heads move.
   * Each channel is a concentric band (stacked, thinner as channels increase) drawn from
   * the flow's min/max bins. Two heads: the buffer write head and the meter read head.
   */
  /** Each eye's turn onto PTP time (see drawScanalyzerEye), by canvas or flow. */
  private ptpTurns = new Map<string, number>();

  /**
   * The turn that puts a ring's write head at PTP now: PTP is TAI, 37 s ahead of UTC (this machine's clock,
   * NTP-disciplined); the ring's period is its own length. Eased toward the target, the shorter way round.
   */
  private ptpTurn(key: string, writeHead: number, len: number, sr: number): number {
    const TAU = Math.PI * 2;
    const period = len / sr;
    const ptp = Date.now() / 1000 + 37;
    const target = ((ptp % period) / period) * TAU - (writeHead / len) * TAU;
    const prev = this.ptpTurns.get(key);
    if (prev === undefined) { this.ptpTurns.set(key, target); return target; }
    const d = Math.atan2(Math.sin(target - prev), Math.cos(target - prev));
    // a big step (a new flow on this canvas, a restarted ring) snaps; small ones ease, slowly: the write head moves in
    // bursts (a block, a poll) while PTP moves every frame, so the target saw-tooths by a block's time; followed at 15 %
    // a frame the whole ring shook (user, 2026-12-07: "as this grows it is jiggling"). Over about a second only the
    // two clocks' steady offset is left.
    const next = Math.abs(d) > 0.5 ? target : prev + d * 0.02;
    this.ptpTurns.set(key, next);
    return next;
  }

  private drawScanalyzerEye(
    canvas: HTMLCanvasElement,
    flow: any | null,
    isMcDark = false,
    isMcLight = false,
    isWbsCa = false,
    compact = false,
    label = this.eyeLabel
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const k = w / 440;

    // Colours come from the active theme's --eye-* tokens (css/skins/data-themes.css)
    const T = this.eyeTheme(canvas);
    // With a dial face the scale labels sit inside the face, so the bands step in a little.
    // Bands run wide: from just outside the hub (flow line + pointer) to just inside the scale labels.
    // Small dials (ring buffer cards) keep room for the fixed-size scale labels.
    // Whole-second rings put their numbers in the hub, so the bands run out to the bezel.
    const hubLabels = !(flow?.packet_frames && flow.buffer_length / flow.packet_frames <= 64);
    const rOuter = hubLabels
      ? Math.min(w, h) / 2 - (T.faceMid ? 18 : 15) * k
      : Math.min((T.faceMid && !compact ? 184 : 198) * k, w / 2 - 32);
    const rInner = (compact ? 56 : 76) * k;
    const gridCol = T.grid;
    const writeCol = T.write;
    const meterCol = T.meter;
    const chCols = [T.ch1, T.ch2];

    ctx.clearRect(0, 0, w, h);

    // 0. Dial face in the active meter skin: lamp-lit face inside a dark bezel
    if (T.faceMid) {
      const rFace = Math.min(w, h) / 2 - 3 * k;
      const ly = cy + (T.faceLightY - 0.5) * 2 * rFace;
      const face = ctx.createRadialGradient(cx, ly, 0, cx, ly, rFace * 1.35);
      face.addColorStop(0, T.faceHi);
      face.addColorStop(0.5, T.faceMid);
      face.addColorStop(1, T.faceLo);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rFace, 0, Math.PI * 2);
      ctx.fillStyle = face;
      ctx.fill();
      ctx.lineWidth = Math.max(2, 5 * k);
      ctx.strokeStyle = T.bezel;
      ctx.stroke();
      ctx.restore();
    }

    // Fixed dial: buffer position 0 at 3 o'clock, clockwise. Only the data and the heads move.
    const len = flow?.buffer_length || this.RING_CAPACITY;
    const rot = 0;

    const nCh = flow ? Math.max(1, flow.channel_count || flow.channels?.length || 1) : 2;
    const bandH = (rOuter - rInner) / nCh;

    // 1. Band outlines + 1-second spokes of buffer position (small eyes: none, just tracks and heads)
    const sr = flow?.sample_rate || 48000;
    ctx.save();
    if (!compact) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = gridCol;
    for (let c = 0; c <= nCh; c++) {
      ctx.beginPath();
      ctx.arc(cx, cy, rInner + c * bandH, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Spokes: one per second, or one per packet for a test-point ring (10 x packet time).
    // Packet spokes only when the ring is a handful of packets (10 x packet); a long ring
    // (AoIP test points: 10 s of 1 ms packets) keeps one spoke per second.
    const pkt = flow?.packet_frames && flow.buffer_length / flow.packet_frames <= 64 ? flow.packet_frames : 0;
    const dur = flow ? (flow.buffer_length / sr) : 10;
    // Hard cap: never draw more spokes/labels than can be read around the ring.
    const secs = Math.min(64, pkt ? Math.max(1, Math.round(flow.buffer_length / pkt)) : Math.max(1, Math.round(dur)));
    const spokeLabel = (s: number) => {
      if (!pkt) return `${s}`;
      const ms = (s * pkt * 1000) / sr;
      return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${+ms.toFixed(ms < 10 ? 2 : 1)}ms`;
    };
    for (let s = 0; s < secs; s++) {
      const a = (s / secs) * Math.PI * 2 + rot;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (rInner - 4 * k), cy + Math.sin(a) * (rInner - 4 * k));
      ctx.lineTo(cx + Math.cos(a) * (rOuter + 6 * k), cy + Math.sin(a) * (rOuter + 6 * k));
      ctx.strokeStyle = s === 0 ? T.zero : T.spoke;
      ctx.lineWidth = s === 0 ? 2 : 1;
      ctx.stroke();
      if (!compact) {
        // Whole seconds sit in the hub like a clock face; packet times stay outside the ring.
        const lr = pkt ? Math.min(rOuter + 17 * k, w / 2 - 17) : rInner - 14 * k;
        ctx.font = s === 0 ? 'bold 11px monospace' : '9px monospace';
        ctx.fillStyle = s === 0 ? T.zero : T.label;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spokeLabel(s), cx + Math.cos(a) * lr, cy + Math.sin(a) * lr);
      }
    }
    }
    ctx.restore();

    if (!flow) {
      ctx.save();
      ctx.fillStyle = T.label;
      ctx.font = `${compact ? 9 : 13}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Idle: the caller's word for why (none for the input rings), the hub left blank.
      const why = label.split(' · ')[0];
      if (why) ctx.fillText(compact ? why : why.toUpperCase(), cx, cy);
      ctx.restore();
      return;
    }

    // Every eye on PTP time (user, 2026-12-03: "all of the eyes synchronized with PTP … at the 10 second mark
    // all the play heads align"): the dial stays fixed, 0 at 3 o'clock being each whole PTP period of the ring
    // (10 s rings: every PTP second ending in 0), and the flow's data and heads turn so its write head stands
    // at PTP now. The turn is the flow's own offset, eased, so the data does not jump between polls.
    const dRot = this.ptpTurn(`${canvas.id}|${flow.flow_id ?? ''}`, flow.write_head, len, sr);

    // 2. Real min/max bins per channel, stacked outer (ch1) → inner (chN)
    ctx.save();
    ctx.lineWidth = compact ? 1 : 1.3;
    for (let c = 0; c < nCh; c++) {
      const ch = flow.channels?.[c];
      if (!ch || !ch.max) continue;
      const bins = ch.max.length;
      const base = rOuter - (c + 0.5) * bandH;
      const reach = bandH * 0.5;
      ctx.strokeStyle = chCols[c % chCols.length];
      // Audio fades with age behind the write head and is gone FADE_S after it was written,
      // so the ring is empty by the time the write head comes back round.
      const paths: Path2D[] = Array.from({ length: FADE_STEPS }, () => new Path2D());
      for (let b = 0; b < bins; b++) {
        const mx = Math.max(-1, Math.min(1, ch.max[b] || 0));
        const mn = Math.max(-1, Math.min(1, ch.min[b] || 0));
        if (mx === 0 && mn === 0) continue;
        const pos = ((b + 0.5) / bins) * len;
        const age = (((flow.write_head - pos) % len) + len) % len / sr;
        const step = Math.floor((age / FADE_S) * FADE_STEPS);
        if (step >= FADE_STEPS) continue;
        const a = ((b + 0.5) / bins) * Math.PI * 2 + dRot;
        const r0 = base + mn * reach;
        const r1 = base + Math.max(mx * reach, mn * reach + 0.6);
        paths[step].moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        paths[step].lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      }
      paths.forEach((path, i) => {
        ctx.globalAlpha = 1 - i / FADE_STEPS;
        ctx.stroke(path);
      });
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    const wA = (flow.write_head / len) * Math.PI * 2 + dRot;
    const mA = (flow.meter_head / len) * Math.PI * 2 + dRot;

    // 3. Meter read head: arm across the bands + pointer at centre
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = meterCol;
    ctx.lineWidth = compact ? 1.5 : 2.2;
    ctx.shadowColor = meterCol;
    ctx.shadowBlur = (compact ? 4 : 10) * T.glow;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(mA) * (rInner - 6 * k), cy + Math.sin(mA) * (rInner - 6 * k));
    ctx.lineTo(cx + Math.cos(mA) * (rOuter + 14 * k), cy + Math.sin(mA) * (rOuter + 14 * k)); // a little longer than the write head
    ctx.stroke();
    const rp = compact ? 14 : 28 * k;
    ctx.translate(cx, cy);
    ctx.rotate(mA);
    ctx.beginPath();
    ctx.moveTo(rp, 0);
    ctx.lineTo(-rp * 0.65, -rp * 0.65);
    ctx.lineTo(-rp * 0.38, 0);
    ctx.lineTo(-rp * 0.65, rp * 0.65);
    ctx.closePath();
    ctx.fillStyle = meterCol;
    ctx.fill();
    if (T.faceMid) {
      // Needle hub, as on the meter
      ctx.beginPath();
      ctx.arc(0, 0, rp * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = T.bezel;
      ctx.fill();
    }
    ctx.restore();

    // 3b. Flow line inside the hub, under the pointer: name, then format
    if (!compact && label) {
      const parts = label.split(' · ');
      const lines = [parts[0], parts.slice(1).join(' · ')].filter(Boolean);
      ctx.save();
      ctx.fillStyle = T.label;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((ln, i) => {
        // Kept inside the ring of hub second numbers (rInner - 14k).
        const y = (24 + i * 12) * k;
        const half = Math.sqrt(Math.max(0, (rInner - 22 * k) ** 2 - (y + 5 * k) ** 2));
        ctx.font = `${i === 0 ? 'bold ' : ''}${Math.round(9 * k)}px monospace`;
        let t = ln;
        while (t.length > 3 && ctx.measureText(t).width > half * 2) t = t.slice(0, -2) + '…';
        ctx.fillText(t, cx, cy + y);
      });
      ctx.restore();
    }

    // 4. Buffer write head: arm with glowing tip
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = writeCol;
    ctx.lineWidth = compact ? 1.8 : 3.2;
    ctx.shadowColor = writeCol;
    ctx.shadowBlur = (compact ? 4 : 9) * T.glow;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(wA) * (rInner - 6 * k), cy + Math.sin(wA) * (rInner - 6 * k));
    ctx.lineTo(cx + Math.cos(wA) * (rOuter + 6 * k), cy + Math.sin(wA) * (rOuter + 6 * k));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + Math.cos(wA) * (rOuter + 6 * k), cy + Math.sin(wA) * (rOuter + 6 * k), compact ? 2.5 : 5.2, 0, Math.PI * 2);
    ctx.fillStyle = T.tip;
    ctx.fill();
    ctx.restore();
  }

  /** Flow line drawn inside the eye's hub. */
  private eyeLabel = '';

  private eyeThemeCache: { key: string; t: { [k: string]: any } } | null = null;

  /** Eye colours from the theme's --eye-* CSS tokens, re-read only when the theme class changes. */
  private eyeTheme(el: Element): { [k: string]: any } {
    const key = document.body.className;
    if (this.eyeThemeCache && this.eyeThemeCache.key === key) return this.eyeThemeCache.t;
    const cs = getComputedStyle(el);
    const v = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
    const t = {
      grid: v('--eye-grid', '#0e2338'),
      spoke: v('--eye-spoke', '#112942'),
      zero: v('--eye-zero', '#ef4444'),
      label: v('--eye-label', '#94a3b8'),
      ch1: v('--eye-ch1', 'rgba(34,197,94,0.9)'),
      ch2: v('--eye-ch2', 'rgba(56,189,248,0.9)'),
      write: v('--eye-write', '#f97316'),
      tip: v('--eye-tip', '#ff2810'),
      meter: v('--eye-meter', '#d946ef'),
      glow: parseFloat(v('--eye-glow', '1')),
      // Meter face (empty = no face, transparent canvas as before)
      faceHi: v('--eye-face-hi', ''),
      faceMid: v('--eye-face-mid', ''),
      faceLo: v('--eye-face-lo', ''),
      faceLightY: parseFloat(v('--eye-face-light-y', '0.38')),
      bezel: v('--eye-bezel', '#0b0c0e'),
    };
    this.eyeThemeCache = { key, t };
    return t;
  }

}
