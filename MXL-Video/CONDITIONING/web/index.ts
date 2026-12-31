/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CONDITIONING BUCKET of MXL (Media eXchange Layer) VIDEO (XTM.WBSps.ca#200): make remote video house-ready. Eighteen units:
 *
 * - X725 FRAME SYNC 1, 2 (2 units each; the signal-conditioner of SPOG (Like.audio SPOG)): BYPASS, REFERENCE ring, DELAY (orange, a time), GAIN
 *   and SAT (Elma double wing), BLACK, HUE. Each is a channel of the mxl-color-corrector.
 * - X726 COLOUR CORRECT 1, 2 (2 units each; the corrector's own controls): BYPASS, GAMUT CLIP, CLIP ring, GAIN,
 *   PEDESTAL, SATURATION; the first carries the corrector's SIMD (Single Instruction Multiple Data) ring (its CPU (Central
 *   Processing Unit) code, at its next start).
 * - X727 FRAME RATE (2 units; the mxl-frame-rate-converter): TARGET RATE ring, MOTION / BLEND / NEAREST, DELAY
 *   (orange), and the lamps DEINTERLACE (lit while it deinterlaces), `GPU` (lit: motion on the GPU (Graphics Processing Unit)) and RESTART (a setting
 *   that takes the converter's restart is waiting).
 * - X728 SCALER 1, 2 (2 units each; scaler.ts): aspect ratio, crop and scaling, the Tap's own function.
 * - X729 DYNAMIC RANGE 1, 2 (2 units each; dynamic.ts): conversion between SDR (Standard Dynamic Range) and HDR
 *   (High Dynamic Range), the Tap's own function.
 *
 * What a function reads only at its start (DELAY and SIMD of the corrector, TARGET RATE and DELAY of the converter)
 * says WAITS beside the control until it is restarted; X727's APPLY, pushed twice, has the installer restart what
 * waits (apps/x-conditioning/src/apply.rs).
 *
 * Control only: no picture on the face. The Tap (Ward-Beck-Audio-Tap apps/x-conditioning, GET / POST /api/conditioning) drives
 * the two functions over HTTP (HyperText Transfer Protocol) and reads what they say. A control the corrector 1.x lacks (REFERENCE, HUE) is held in
 * the Tap, dimmed, and takes no hand. A function that does not answer, a channel with no signal, or a send's error is the dot alarm on
 * the unit's label. The bottom screw of each unit brings out its corrector channel (the FRAME RATE's: the two
 * functions' addresses). Polled only while shown.
 */
import './conditioning.css';
import type { ConditioningPost, ConditioningState, ChannelLive } from './api-types';
import { DynamicRangePanel } from './dynamic';
import { ScalerPanel } from './scaler';
import { knobHtml, signed, turnArt, type KnobSpecification } from './knob';
import { tapBase } from '../../../src/core/tap-base';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { installKnobDefinitions } from '../../../src/modules/insert-rack';
import { installKnobLaw } from '../../../src/modules/knob-drag';
import { dotName, setDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id, its key's title and its place in the VIDEO drop-up. */
export const bucket = { id: 'conditioning', title: 'CONDITIONING', order: 70 };

/** The poll period while shown (milliseconds). Why: the Tap reads the functions every 2 seconds; this follows it. */
const POLL_MILLISECONDS = 1000;
/** A second APPLY push within this restarts the functions. */
const CONFIRM_MILLISECONDS = 4000;
/** The fewest milliseconds between two sends of one knob while it turns. */
const SEND_MILLISECONDS = 66;

/** A knob of a unit: key, label, range, default, cap, readout. */
interface KnobControl { key: string; label: string; minimum: number; maximum: number; step: number; defaultValue: number; cap: KnobSpecification['cap']; wings?: boolean; format: (value: number) => string; what: string; held?: string }
const percent = (value: number) => `${Math.round(value)}%`;
const FRAME_SYNC_KNOBS: KnobControl[] = [
  { key: 'gain', label: 'GAIN', minimum: 50, maximum: 150, step: 0.5, defaultValue: 100, cap: 'white', wings: true, format: percent, what: 'GAIN: video gain 50 … 150 % (the corrector\'s gain)' },
  { key: 'black', label: 'BLACK', minimum: -50, maximum: 50, step: 0.5, defaultValue: 0, cap: 'black', format: signed, what: 'BLACK: ±50 % (the corrector\'s pedestal)' },
  { key: 'sat', label: 'SAT', minimum: 0, maximum: 200, step: 1, defaultValue: 100, cap: 'white', wings: true, format: percent, what: 'SAT: chroma 0 … 200 % (the corrector\'s saturation)' },
  { key: 'hue', label: 'HUE', minimum: -180, maximum: 180, step: 1, defaultValue: 0, cap: 'black', format: (value) => `${signed(value)}D`, what: 'HUE: ±180°', held: 'HELD in the Tap: the colour corrector 1.x has no hue' },
];
const FRAME_SYNC_DELAY: KnobControl = { key: 'delay_ms', label: 'DELAY', minimum: 0, maximum: 1000, step: 1, defaultValue: 0, cap: 'orange', format: (value) => `${Math.round(value)}MS`, what: 'DELAY: 0 … 1000 ms, as the corrector\'s whole-grain read offset' };
const CORRECTOR_KNOBS: KnobControl[] = [
  { key: 'gain', label: 'GAIN', minimum: 0, maximum: 200, step: 0.5, defaultValue: 100, cap: 'white', wings: true, format: percent, what: 'GAIN: 0 … 200 %' },
  { key: 'pedestal', label: 'PEDESTAL', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'black', format: signed, what: 'PEDESTAL: ±100 %' },
  { key: 'saturation', label: 'SATURATION', minimum: 0, maximum: 200, step: 1, defaultValue: 100, cap: 'white', wings: true, format: percent, what: 'SATURATION: 0 … 200 %' },
];
const FRAME_RATE_DELAY: KnobControl = { key: 'delay_ms', label: 'DELAY', minimum: 40, maximum: 200, step: 1, defaultValue: 50, cap: 'orange', format: (value) => `${Math.round(value)}MS`, what: 'DELAY D: 40 … 200 ms, rounded up to whole output pictures (at the converter\'s restart)' };

/** The rings' states. */
const REFERENCES: StepOption[] = [['house', 'HOUSE', 'locked to house reference', ['HOUSE']], ['input', 'INPUT', 'locked to its input', ['INPUT']], ['freerun', 'FREE RUN', 'free running', ['FREE RUN']]];
const CLIPS: StepOption[] = [['legal', 'LEGAL', 'Y 64-940, C 64-960', ['LEGAL']], ['extended', 'EXTENDED', '4-1019', ['EXTENDED']], ['off', 'OFF', '0-1023: no clip', ['OFF']]];
const SIMD_MODES: StepOption[] = [['auto', 'AUTO', 'the corrector picks', ['AUTO']], ['avx512', 'AVX-512', '512-bit registers', ['AVX512']], ['avx512vl', 'AVX-512 VL', 'on 256-bit registers', ['AVX512VL']], ['avx2', 'AVX2', '', ['AVX2']], ['scalar', 'SCALAR', 'the reference code', ['SCALAR']]];
const RATES: StepOption[] = ['23.98', '24', '25', '29.97', '30', '50', '59.94', '60'].map((rate): StepOption => [rate, `${rate} P`, `1080p${rate} out`, [`${rate}P`]]);
const CHANNELS: StepOption[] = Array.from({ length: 16 }, (_, channelIndex): StepOption => [String(channelIndex + 1), `CH ${channelIndex + 1}`, `the colour corrector's channel ${channelIndex + 1}`, [`CH ${channelIndex + 1}`]]);

/** The corrector's channel states, as a screen says them. */
const STATE: Record<string, string> = { running: 'RUNNING', whole_grain: 'WHOLE GRAIN', holding: 'HOLDING', no_signal: 'NO SIGNAL', unsupported: 'UNSUPPORTED', waiting: 'WAITING' };

/** The CONDITIONING BUCKET's view. */
class ConditioningView {
  private state: ConditioningState | null = null;
  private online: boolean | null = null;
  private last = '';
  private held = false;
  /** the units whose bottom screw is out */
  private screwsOut = new Set<string>();
  private sentAt = new Map<string, number>();
  /** When APPLY was first pushed (0: not waiting for the second push). */
  private applyAsked = 0;

  private scaler: ScalerPanel;
  private range: DynamicRangePanel;

  constructor(private stage: HTMLElement) {
    this.scaler = new ScalerPanel(stage, (force) => this.render(force), this.screwsOut);
    this.range = new DynamicRangePanel(stage, (force) => this.render(force), this.screwsOut);
  }

  /** Draws the bucket, connects the hands and starts the poll. */
  build(): this {
    installKnobDefinitions();
    installKnobLaw();
    this.stage.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.stage.addEventListener('keydown', (keyEvent) => { if ((keyEvent.key === 'Enter' || keyEvent.key === ' ') && (keyEvent.target as HTMLElement).matches('[role="button"]')) this.click(keyEvent); });
    this.stage.addEventListener('input', (inputEvent) => this.slide(inputEvent.target as HTMLElement, false));
    this.stage.addEventListener('change', (changeEvent) => this.slide(changeEvent.target as HTMLElement, true));
    this.stage.addEventListener('pointerdown', (pointerEvent) => { if ((pointerEvent.target as HTMLElement).closest('input[type=range]')) this.held = true; });
    this.stage.addEventListener('dblclick', (doubleClickEvent) => {
      const range = (doubleClickEvent.target as HTMLElement).closest<HTMLInputElement>('input[data-cd-k], input[data-sc-k], input[data-dr-k]');
      if (range && !range.disabled) { range.value = range.dataset.def ?? '0'; turnArt(range); this.slide(range, true); }
    });
    for (const eventName of ['pointerup', 'pointercancel'] as const) window.addEventListener(eventName, () => { if (this.held) { this.held = false; this.render(true); } });
    this.render(true);
    new ShownTimer(POLL_MILLISECONDS, () => { this.poll(); this.scaler.poll(); this.range.poll(); }).watch(this.stage);
    return this;
  }

  private poll(): void {
    fetch(`${tapBase()}/api/conditioning`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: ConditioningState) => { this.online = true; this.state = state; this.render(); })
      .catch(() => { this.online = false; this.render(); });
  }

  /** Posts a change; the reply is the new state. */
  private post(body: ConditioningPost, draw = true): void {
    fetch(`${tapBase()}/api/conditioning`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (response) => { const reply = await response.json().catch(() => null); return response.ok ? reply : Promise.reject(reply?.error ?? `HTTP ${response.status}`); })
      .then((state: ConditioningState) => { this.state = state; if (draw) this.render(); })
      .catch((error) => setDotAlarm(this.stage.querySelector(`[data-cd-name="${body.unit ?? 'frc'}"]`), String(error)));
  }

  /** Draws again unless a knob is held, a list or keyboard is open, or nothing changed (`force`: always). */
  private render(force = false): void {
    if (this.held || document.querySelector('.dm-menu, .dm-kbd, .dm-kbd-back')) return;
    const key = JSON.stringify([this.state, this.online, [...this.screwsOut], this.applyAsked, this.scaler.drawKey(), this.range.drawKey()]);
    if (!force && key === this.last) return;
    this.last = key;
    const state = this.state;
    this.stage.innerHTML = `<div class="wbs-bay xv-bay xv-cond${this.online === false ? ' ir-idle' : ''}">`
      + [0, 1].map((unitIndex) => this.frameSyncHtml(unitIndex)).join('') + [0, 1].map((unitIndex) => this.correctorHtml(unitIndex)).join('') + this.frameRateHtml() + this.scaler.html() + this.range.html() + '</div>';
    this.scaler.paint();
    this.range.paint();
    const ring = (id: string, options: StepOption[], current: string, stepAttributes: (pick: string) => Record<string, string>, lit: boolean) => {
      const step = this.stage.querySelector(`.dm-step[data-step="${id}"]`);
      if (step) paintStep(step, options, current, stepAttributes, lit);
    };
    for (const unitIndex of [0, 1]) {
      const frameSync = state?.fs[unitIndex], corrector = state?.cc[unitIndex];
      ring(`fs${unitIndex + 1}-ref`, REFERENCES, frameSync?.unit.reference ?? 'house', (pick) => ({ 'cd-unit': `fs${unitIndex + 1}`, 'cd-ref': pick }), false);
      // REFERENCE is held in the Tap (the corrector has no reference input): greyed out as HUE is
      const reference = this.stage.querySelector<HTMLElement>(`.dm-step[data-step="fs${unitIndex + 1}-ref"]`);
      if (reference) {
        reference.classList.add('xv-held');
        reference.title = 'HELD in the Tap: the colour corrector 1.x has no reference input';
        reference.querySelectorAll<HTMLButtonElement>('button').forEach((button) => { button.disabled = true; });
        reference.querySelector('.dm-step-scr')?.setAttribute('aria-disabled', 'true');
        reference.querySelector('.dm-step-scr')?.setAttribute('tabindex', '-1');
      }
      ring(`fs${unitIndex + 1}-ch`, CHANNELS, String(frameSync?.unit.cc_channel ?? unitIndex + 1), (pick) => ({ 'cd-unit': `fs${unitIndex + 1}`, 'cd-ch': pick }), !!frameSync?.live);
      ring(`cc${unitIndex + 1}-clip`, CLIPS, corrector?.unit.clip ?? 'legal', (pick) => ({ 'cd-unit': `cc${unitIndex + 1}`, 'cd-clip': pick }), false);
      ring(`cc${unitIndex + 1}-ch`, CHANNELS, String(corrector?.unit.cc_channel ?? unitIndex + 3), (pick) => ({ 'cd-unit': `cc${unitIndex + 1}`, 'cd-ch': pick }), !!corrector?.live);
    }
    ring('simd', SIMD_MODES, state?.links.simd ?? 'auto', (pick) => ({ 'cd-simd': pick }), !!state?.simd_running && (state.links.simd === 'auto' || state.simd_running === state.links.simd));
    ring('frc-rate', RATES, state?.frc.unit.rate ?? '50', (pick) => ({ 'cd-rate': pick }), !!state?.frc.live && !state.frc.restart);
    // what waits for a restart says so beside the control itself
    if (state?.cc_restart) {
      for (const unitIndex of [0, 1]) this.waits(this.stage.querySelector(`[data-cd-unit="fs${unitIndex + 1}"][data-cd-k="delay_ms"]`)?.closest('.wbs-mod-grp'), 'DELAY');
      this.waits(this.stage.querySelector('.dm-step[data-step="simd"]'), 'SIMD');
    }
    if (state?.frc.restart) {
      this.waits(this.stage.querySelector('.dm-step[data-step="frc-rate"]'), 'RATE');
      this.waits(this.stage.querySelector('[data-cd-unit="frc"][data-cd-k="delay_ms"]')?.closest('.wbs-mod-grp'), 'DELAY');
    }
    if (state && this.online) {
      // the faults: two lines of yellow on each unit's label
      state.fs.forEach((frameSync, unitIndex) => this.alarm(`fs${unitIndex + 1}`, frameSync.fault, state.cc_up, frameSync.live));
      state.cc.forEach((corrector, unitIndex) => this.alarm(`cc${unitIndex + 1}`, corrector.fault, state.cc_up, corrector.live));
      const converterLive = state.frc.live;
      const converterFault = state.apply_fault || state.frc.fault || (!state.frc_up ? 'NO CONVERTER: the mxl-frame-rate-converter does not answer' : converterLive && /format_mismatch|no_signal|not_routed/.test(converterLive.input_state) ? `${converterLive.input_state.toUpperCase().replace(/_/g, ' ')}: the converter's input` : '');
      if (converterFault) setDotAlarm(this.stage.querySelector('[data-cd-name="frc"]'), converterFault);
    }
  }

  /** Marks a control's group: its setting waits for the function's restart. */
  private waits(group: Element | null | undefined, title: string): void {
    group?.setAttribute('data-title', `${title} WAITS`);
    group?.classList.add('xv-waits');
  }

  /** APPLY: the first push asks, a second restarts what waits. */
  private apply(): void {
    if (performance.now() - this.applyAsked < CONFIRM_MILLISECONDS && this.applyAsked) {
      this.applyAsked = 0;
      this.post({ apply: true });
    } else {
      this.applyAsked = performance.now();
      window.setTimeout(() => { this.applyAsked = 0; this.render(); }, CONFIRM_MILLISECONDS);
    }
    this.render(true);
  }

  /** X727's APPLY key: live while something waits and the installer gave a restart program. */
  private applyKey(): string {
    const state = this.state, waiting = !!state && (state.cc_restart || state.frc.restart);
    const label = state?.applying ? 'APPLYING' : this.applyAsked ? 'CONFIRM' : 'APPLY';
    const title = state && !state.apply_available ? 'APPLY: no restart program on this computer (the installer sets WBS_CONDITIONING_APPLY); restart the functions by hand'
      : state?.apply_fault ? state.apply_fault : waiting ? 'APPLY: restart what waits (its picture stops while it starts). Push twice.' : 'APPLY: nothing waits for a restart';
    const live = !!this.online && waiting && !!state?.apply_available && !state.applying;
    return `<button type="button" class="wbs-key${this.applyAsked ? ' active' : ''}" data-cd-apply="1" aria-pressed="${!!this.applyAsked}" title="${escapeMarkup(title)}"${live ? '' : ' disabled'}>${label}</button>`;
  }

  /** Puts a unit's fault on its label: its send's error, no corrector, or no signal on its channel. */
  private alarm(unit: string, fault: string, up: boolean, live: ChannelLive | null | undefined): void {
    const message = fault || (!up ? 'NO CORRECTOR: the mxl-color-corrector does not answer' : !live ? 'NO CHANNEL: the corrector has no such channel (CC_CHANNELS)' : live.state === 'no_signal' ? 'NO SIGNAL: the channel\'s source is gone' : '');
    if (message) setDotAlarm(this.stage.querySelector(`[data-cd-name="${unit}"]`), message);
  }

  /** A knob of a unit. */
  private knob(unit: string, control: KnobControl, value: number, extra = ''): string {
    return knobHtml({
      attributes: `data-cd-k="${control.key}" data-cd-unit="${unit}"`, label: control.label, value: value, minimum: control.minimum, maximum: control.maximum, step: control.step, defaultValue: control.defaultValue, cap: control.cap, wings: control.wings,
      readout: control.format(value), title: `${control.held ?? control.what}${extra} (drag up / down; double tap: ${control.format(control.defaultValue)})`, held: !!control.held, off: !this.online || !this.state,
    });
  }

  /** A latching key. */
  private key(attributes: string, label: string, on: boolean, title: string): string {
    return `<button type="button" class="wbs-key${on ? ' active' : ''}" ${attributes} aria-pressed="${on}" title="${escapeMarkup(title)}"${this.online ? '' : ' disabled'}>${label}</button>`;
  }

  /** A lamp (an IS-07 tally: data-…-lamp, lit). */
  private lamp(id: string, label: string, on: boolean, title: string): string {
    return `<span class="xv-lamp${on ? ' lit' : ''}" data-cd-lamp="${id}" title="${escapeMarkup(title)}">${label}</span>`;
  }

  /** The head, the label (yellow, click to name) and the state screen of a unit. */
  private head(model: string, unit: string, name: string, fallback: string, state: string, live: boolean): string {
    const label = this.online === false ? 'NO TAP' : name || fallback;
    return `<div class="wbs-mod-top"><span>MXL</span><i class="wbs-screw"></i><span>${model}</span></div>
      <span class="xv-name" data-cd-name="${unit}" role="button" tabindex="0" title="the unit's label: click to name it">${dotName(label, 8, '', 'yellow')}</span>
      ${dotName(this.online === false ? '' : state, 12, 'xv-state', live ? 'green' : 'red')}`;
  }

  /** The bottom screw and what it brings out. */
  private screw(unit: string, inner: string): string {
    const on = this.screwsOut.has(unit);
    return `<div class="xv-cfg">${inner}</div><button type="button" class="xv-screw-btn${on ? ' lit' : ''}" data-cd-cfg="${unit}" aria-pressed="${on}" title="settings: the corrector channel / the functions' addresses"><i class="wbs-screw"></i></button>`;
  }

  /** X725 FRAME SYNC `unitIndex + 1`. */
  private frameSyncHtml(unitIndex: number): string {
    const unit = `fs${unitIndex + 1}`, frameSync = this.state?.fs[unitIndex], settings = frameSync?.unit;
    const state = frameSync?.live ? STATE[frameSync.live.state] ?? frameSync.live.state.toUpperCase() : 'NO CHANNEL';
    const knobs = FRAME_SYNC_KNOBS.map((control) => this.knob(unit, control, (settings?.[control.key as 'gain'] as number | undefined) ?? control.defaultValue)).join('');
    return `<section class="wbs-mod xv-mod xv-unit${this.screwsOut.has(unit) ? ' xv-cfg-open' : ''}" data-rack-units="2" style="--rack-units:2" aria-label="X725 FRAME SYNC ${unitIndex + 1}">
      ${this.head('X725', unit, settings?.name ?? '', `FS ${unitIndex + 1}`, state, frameSync?.live?.state === 'running')}
      <div class="xv-face">
        <div class="wbs-mod-grp" data-title="SYNC"><div class="xv-keys">${this.key(`data-cd-bypass="${unit}"`, 'BYPASS', !!settings?.bypass, 'BYPASS: a clean pass, no proc amp')}</div></div>
        ${stepHtml('REFERENCE', `${unit}-ref`, `FRAME SYNC ${unitIndex + 1} reference`, true)}
        <div class="wbs-mod-grp" data-title="DELAY"><div class="xv-knobs xv-k1">${this.knob(unit, FRAME_SYNC_DELAY, settings?.delay_ms ?? 0, ` = ${frameSync?.grains ?? 1} grains (CC_READ_OFFSET_GRAINS at the corrector's next start)`)}</div></div>
        <div class="wbs-mod-grp" data-title="PROC AMP"><div class="xv-knobs xv-k2">${knobs}</div></div>
      </div>
      ${this.screw(unit, stepHtml('CC CHANNEL', `${unit}-ch`, `FRAME SYNC ${unitIndex + 1} corrector channel`, true))}
      <div class="wbs-mod-does">FRAME SYNC ${unitIndex + 1}</div></section>`;
  }

  /** X726 COLOUR CORRECT `unitIndex + 1`. */
  private correctorHtml(unitIndex: number): string {
    const unit = `cc${unitIndex + 1}`, corrector = this.state?.cc[unitIndex], settings = corrector?.unit;
    const state = corrector?.live ? STATE[corrector.live.state] ?? corrector.live.state.toUpperCase() : 'NO CHANNEL';
    const knobs = CORRECTOR_KNOBS.map((control) => this.knob(unit, control, (settings?.[control.key as 'gain'] as number | undefined) ?? control.defaultValue)).join('');
    const clipped = corrector?.live ? ` · ${(corrector.live.clipped_ratio * 100).toFixed(2)} % clipped` : '';
    const simd = unitIndex === 0 ? stepHtml('SIMD', 'simd', 'the colour corrector\'s CPU code (at its next start)', true) : '';
    return `<section class="wbs-mod xv-mod xv-unit${this.screwsOut.has(unit) ? ' xv-cfg-open' : ''}" data-rack-units="2" style="--rack-units:2" aria-label="X726 COLOUR CORRECT ${unitIndex + 1}">
      ${this.head('X726', unit, settings?.name ?? '', `CC ${unitIndex + 1}`, state, corrector?.live?.state === 'running')}
      <div class="xv-face">
        <div class="wbs-mod-grp" data-title="CORRECT"><div class="xv-keys">${this.key(`data-cd-bypass="${unit}"`, 'BYPASS', !!settings?.bypass, 'BYPASS: the input passes untouched')}${this.key(`data-cd-gamut="${unit}"`, 'GAMUT CLIP', !!settings?.gamut_clip, `GAMUT CLIP: RGB gamut clip${clipped}`)}</div></div>
        ${stepHtml('CLIP', `${unit}-clip`, `COLOUR CORRECT ${unitIndex + 1} clip`, true)}
        <div class="wbs-mod-grp" data-title="LEVELS"><div class="xv-knobs xv-k3">${knobs}</div></div>
        ${simd}
      </div>
      ${this.screw(unit, stepHtml('CC CHANNEL', `${unit}-ch`, `COLOUR CORRECT ${unitIndex + 1} corrector channel`, true))}
      <div class="wbs-mod-does">COLOUR / CORRECT ${unitIndex + 1}</div></section>`;
  }

  /** X727 FRAME RATE. */
  private frameRateHtml(): string {
    const converter = this.state?.frc, settings = converter?.unit, live = converter?.live;
    const conversion = live?.conversion ? live.conversion.replace(/\s*→\s*/, '>').toUpperCase() : live ? live.input_state.replace(/_/g, ' ').toUpperCase() || 'NO INPUT' : 'NO CONVERTER';
    const modes = (['motion', 'blend', 'nearest'] as const).map((mode) => this.key(`data-cd-mode="${mode}"`, mode.toUpperCase(), settings?.mode === mode,
      mode === 'motion' ? 'MOTION: motion-compensated in-between pictures (GPU)' : mode === 'blend' ? 'BLEND: a mix of the two pictures' : 'NEAREST: the nearest picture, none made')).join('');
    const links = this.state?.links;
    return `<section class="wbs-mod xv-mod xv-unit${this.screwsOut.has('frc') ? ' xv-cfg-open' : ''}" data-rack-units="2" style="--rack-units:2" aria-label="X727 FRAME RATE">
      ${this.head('X727', 'frc', settings?.name ?? '', 'FRC', conversion, !!live && live.input_state === 'running')}
      <div class="xv-face">
        ${stepHtml('TARGET RATE', 'frc-rate', 'FRAME RATE target rate (at the converter\'s restart)', true)}
        <div class="wbs-mod-grp" data-title="MODE"><div class="xv-keys">${modes}</div></div>
        <div class="wbs-mod-grp" data-title="STATUS"><div class="xv-lamps">
          ${this.lamp('deinterlace', 'DEINT', !!live?.deinterlace, live?.deinterlace ? `DEINTERLACE: ${live.deinterlace.replace(/_/g, ' ')}` : 'DEINTERLACE: progressive input, none needed')}
          ${this.lamp('gpu', 'GPU', !!live?.gpu, live?.gpu ? `GPU: ${live.gpu}` : 'GPU: none, blends instead of motion')}
          ${this.lamp('restart', 'RESTART', !!converter?.restart, 'RESTART: a TARGET RATE or DELAY waits for the converter\'s restart')}</div><div class="xv-keys">${this.applyKey()}</div></div>
        <div class="wbs-mod-grp" data-title="DELAY"><div class="xv-knobs xv-k1">${this.knob('frc', FRAME_RATE_DELAY, settings?.delay_ms ?? 50, live ? ` · ${Math.round(live.delay_ms)} ms runs now` : '')}</div></div>
      </div>
      ${this.screw('frc', `
        <div class="wbs-mod-grp" data-title="COLOUR CORRECTOR"><span class="xv-scr" data-cd-link="cc" role="button" tabindex="0" title="the mxl-color-corrector's address: click to type">${dotName((links?.cc ?? '').replace(/^https?:\/\//, '') || 'NONE', 12, '', this.state?.cc_up ? 'green' : 'red')}</span></div>
        <div class="wbs-mod-grp" data-title="FRAME RATE CONVERTER"><span class="xv-scr" data-cd-link="frc" role="button" tabindex="0" title="the mxl-frame-rate-converter's address: click to type">${dotName((links?.frc ?? '').replace(/^https?:\/\//, '') || 'NONE', 12, '', this.state?.frc_up ? 'green' : 'red')}</span></div>
        <div class="wbs-mod-grp" data-title="READ OFFSET">${dotName(`${this.state?.read_offset_grains ?? 1} GRAINS`, 12)}</div>
        <div class="xv-keys">${this.key('data-cd-resend="1"', 'RESEND', false, 'send every unit again (after a function restarted)')}</div>`)}
      <div class="wbs-mod-does">FRAME RATE</div></section>`;
  }

  /** A knob turned: its art at once, its value to the Tap about 15 times a second (always on release). */
  private slide(target: HTMLElement, done: boolean): void {
    const scaled = target.closest<HTMLInputElement>('input[data-sc-k]');
    if (scaled) return this.scaler.slide(scaled, done);
    const ranged = target.closest<HTMLInputElement>('input[data-dr-k]');
    if (ranged) return this.range.slide(ranged, done);
    const range = target.closest<HTMLInputElement>('input[data-cd-k]');
    if (!range) return;
    turnArt(range);
    const unit = range.dataset.cdUnit!, controlKey = range.dataset.cdK!, value = +range.value;
    const control = unit === 'frc' ? FRAME_RATE_DELAY : controlKey === 'delay_ms' ? FRAME_SYNC_DELAY : [...(unit.startsWith('fs') ? FRAME_SYNC_KNOBS : CORRECTOR_KNOBS)].find((candidate) => candidate.key === controlKey);
    const read = range.closest('.xv-knob')?.querySelector('.xv-read');
    if (read && control) read.outerHTML = dotName(control.format(value), 6, 'xv-read');
    const id = `${unit}/${controlKey}`, now = performance.now();
    if (!done && now - (this.sentAt.get(id) ?? 0) < SEND_MILLISECONDS) return;
    this.sentAt.set(id, now);
    this.post({ unit, set: { [controlKey]: value } }, done);
  }

  /** A click (or Enter / Space). */
  private click(clickEvent: Event): void {
    const stepOptions = (step: HTMLElement): StepOption[] => {
      const id = step.dataset.step ?? '';
      const own = this.scaler.stepOptions(id) ?? this.range.stepOptions(id);
      if (own) return own;
      return id.endsWith('-ref') ? REFERENCES : id.endsWith('-clip') ? CLIPS : id.endsWith('-ch') ? CHANNELS : id === 'simd' ? SIMD_MODES : RATES;
    };
    const stepAttributes = (step: HTMLElement, pick: string): Record<string, string> => {
      const id = step.dataset.step ?? '', unit = id.split('-')[0]!;
      if (this.scaler.stepOptions(id)) return this.scaler.stepAttributes(id, pick);
      if (this.range.stepOptions(id)) return this.range.stepAttributes(id, pick);
      return id.endsWith('-ref') ? { 'cd-unit': unit, 'cd-ref': pick } : id.endsWith('-clip') ? { 'cd-unit': unit, 'cd-clip': pick }
        : id.endsWith('-ch') ? { 'cd-unit': unit, 'cd-ch': pick } : id === 'simd' ? { 'cd-simd': pick } : { 'cd-rate': pick };
    };
    if ((clickEvent.target as HTMLElement).closest('.xv-held')) return;
    if (stepScreenClick(clickEvent, stepOptions, stepAttributes)) return;
    const target = clickEvent.target as HTMLElement;
    const at = (selector: string) => target.closest<HTMLElement>(selector);
    const screw = at('[data-cd-cfg]');
    if (screw) { const unit = screw.dataset.cdCfg!; if (!this.screwsOut.delete(unit)) this.screwsOut.add(unit); this.render(true); return; }
    if (this.scaler.click(target) || this.range.click(target)) return;
    if (!this.online || !this.state) return;
    const state = this.state;
    const unitOf = (unit: string) => (unit.startsWith('fs') ? state.fs[+unit[2]! - 1]?.unit : state.cc[+unit[2]! - 1]?.unit);
    let element: HTMLElement | null;
    if ((element = at('[data-cd-ref]'))) return this.post({ unit: element.dataset.cdUnit!, set: { reference: element.dataset.cdRef! } });
    if ((element = at('[data-cd-clip]'))) return this.post({ unit: element.dataset.cdUnit!, set: { clip: element.dataset.cdClip! } });
    if ((element = at('[data-cd-ch]'))) return this.post({ unit: element.dataset.cdUnit!, set: { cc_channel: +element.dataset.cdCh! } });
    if ((element = at('[data-cd-simd]'))) return this.post({ links: { simd: element.dataset.cdSimd! } });
    if ((element = at('[data-cd-rate]'))) return this.post({ unit: 'frc', set: { rate: element.dataset.cdRate! } });
    if ((element = at('[data-cd-mode]'))) return this.post({ unit: 'frc', set: { mode: element.dataset.cdMode! } });
    if ((element = at('[data-cd-bypass]'))) { const unit = element.dataset.cdBypass!; return this.post({ unit: unit, set: { bypass: !unitOf(unit)?.bypass } }); }
    if ((element = at('[data-cd-gamut]'))) { const unit = element.dataset.cdGamut!; return this.post({ unit: unit, set: { gamut_clip: !state.cc[+unit[2]! - 1]?.unit.gamut_clip } }); }
    if (at('[data-cd-resend]')) return this.post({ resend: true });
    if (at('[data-cd-apply]')) return this.apply();
    if ((element = at('[data-cd-name]'))) {
      const unit = element.dataset.cdName!;
      const now = unit === 'frc' ? state.frc.unit.name : unitOf(unit)?.name ?? '';
      openDotKeyboard({ title: `${unit.toUpperCase()} NAME`, value: now, maximum: 8, done: (name) => this.post({ unit: unit, name: name }) });
      return;
    }
    if ((element = at('[data-cd-link]'))) {
      const which = element.dataset.cdLink as 'cc' | 'frc';
      openDotKeyboard({
        title: which === 'cc' ? 'COLOUR CORRECTOR HOST:PORT' : 'FRAME RATE CONVERTER HOST:PORT', value: state.links[which].replace(/^https?:\/\//, ''), maximum: 32,
        done: (typed) => { const address = typed.trim().toLowerCase(); this.post({ links: { [which]: address && !/^https?:\/\//.test(address) ? `http://${address}` : address } }); },
      });
    }
  }
}

/** Mounts the CONDITIONING BUCKET in `stage`. Why: the VIDEO drop-up calls it when the CONDITIONING key is pressed. */
export function mount(stage: HTMLElement): void {
  new ConditioningView(stage).build();
}
