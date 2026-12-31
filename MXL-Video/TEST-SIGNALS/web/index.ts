/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TEST SIGNALS bucket (MXL (Media eXchange Layer) VIDEO, XTM.WBSps.ca#201): known video for lining up, as control. No picture, no
 * preview: the MXL functions keep their pictures, these modules drive them. The Tap (apps/x-tsig, /api/tsig) talks to
 * mxl-test-player and mxl-avsync (MIT, their own containers) over HTTP (HyperText Transfer Protocol) and NMOS (Networked Media Open Specifications) IS-05.
 *
 *   X765 TSG (Test Signal Generator)                `IDENT` (yellow, the dot keyboard: burnt into the picture), ON AIR (the lamp key),
 *                           PATTERN (the catalogue names of SPOG (Like.audio SPOG), a red ring), OUTPUT 1 / 2
 *   X766 TEST PLAYER        OUTPUT 1 / 2, CLIP (the player's library), FORMAT, AUDIO `CH`, PLAY, LOOP; the time left
 *   X767 AV SYNC GENERATOR  GENERATE, OFFSET (orange: a time), MUTE; FORMAT read out (set where its container starts)
 *   X768 AV SYNC ANALYZER   ANALYZE (an MXL video flow: the POOL MANAGER), the PASS lamp and its grade, OFFSET and
 *                           LATENCY in milliseconds (red dot matrix)
 *
 * Their video is the functions' own MXL flows: the POOL MANAGER's V finds them (media type video/*); the Tap names
 * the outputs it drives WBS (Ward-Beck Systems) TSG 1 / WBS PLAYER 2.
 */

import { dotName, setDotName } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefinitions } from '../../../src/modules/insert-panel';
import { tsig, type TsigState } from './tsig';
import './tsig.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (the address, #tsig), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'tsig', title: 'TEST SIGNALS', order: 90 };

/** OFFSET of the generator, in milliseconds (mxl-avsync takes −500 … +500). */
const OFFSET: KnobRange = { minimum: -500, maximum: 500, step: 1 };

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A square LED push button (DESIGN.md §10): the legend above, the LED the state. */
const led = (legend: string, attributes: string, title: string, className = '') =>
  `<div class="ts-led"><span class="ts-legend">${escapeMarkup(legend)}</span><button type="button" class="wr-ams-btn ts-btn${className}" aria-pressed="false" aria-label="${escapeMarkup(legend)}" ${attributes} title="${escapeMarkup(title)}"><span></span></button></div>`;
/** A red readout of one row. */
const readout = (name: string, columns = 8) => `<div class="ts-read" data-ts-read="${name}">${dotName('', columns)}</div>`;

/** The HTML (HyperText Markup Language) of the four modules. Why: drawn once; `paint` sets the lamps, screens and knobs from each answer. */
function html(): string {
  const outputs = (kind: string) => `<div class="ts-row">${[1, 2].map((number) => led(`OUT ${number}`, `data-ts-out="${kind}" data-ts-n="${number}"`, `drive player output ${number}`)).join('')}</div>`;
  return `<div class="wbs-bay ts-bay">
  <section class="wbs-mod ts-mod" data-ts-mod="tsg" aria-label="X765 TSG">
    ${top('X765')}
    <div class="ts-label" data-ts-ident role="button" tabindex="0" aria-label="X765 IDENT: click to type it" title="IDENT: burnt into the picture (click to type it)"><span class="dm-name"></span></div>
    <div class="ts-row">${led('ON AIR', 'data-ts-key="tsg.on_air"', 'plays the pattern on its output')}</div>
    ${stepHtml('PATTERN', 'pattern', 'X765 PATTERN')}
    ${outputs('tsg')}
    ${readout('tsg-format')}
    <div class="ts-sdr" title="lit: the player draws BT.709 only, so this HDR (High Dynamic Range) name goes out as its nearest SDR (Standard Dynamic Range) picture"><i class="ts-lamp ts-lamp-small" data-ts-sdr aria-hidden="true"></i><span class="ts-legend">SDR ONLY</span></div>
    <div class="wbs-mod-does">TSG</div>
  </section>
  <section class="wbs-mod ts-mod" data-ts-mod="player" aria-label="X766 TEST PLAYER">
    ${top('X766')}
    ${outputs('player')}
    ${stepHtml('CLIP', 'clip', 'X766 CLIP')}
    ${stepHtml('FORMAT', 'format', 'X766 FORMAT')}
    ${stepHtml('AUDIO CH', 'audio_channels', 'X766 AUDIO CHANNELS', true)}
    <div class="ts-row">${led('PLAY', 'data-ts-key="player.play"', 'plays the clip (again: stops it)')}${led('LOOP', 'data-ts-key="player.loop"', 'plays the clip again and again')}</div>
    ${readout('player-left')}
    <div class="wbs-mod-does">TEST PLAYER</div>
  </section>
  <section class="wbs-mod ts-mod" data-ts-mod="avgen" aria-label="X767 AV SYNC GENERATOR">
    ${top('X767')}
    <div class="ts-row">${led('GENERATE', 'data-ts-key="avgen.generate"', 'flashes and beeps, a known A/V sync test signal (off: black and silence)')}</div>
    <div class="ts-knob-wrap"><span class="ir-knob ts-knob" data-ts-knob="offset" tabindex="0" role="slider" aria-label="X767 OFFSET" title="OFFSET: the audio moved against the video, ms (a time: orange)"></span><span class="ts-legend">OFFSET</span>${readout('avgen-offset')}</div>
    <div class="ts-row">${led('MUTE', 'data-ts-key="avgen.muted"', 'the beeps silent')}</div>
    <div class="ts-legend">FORMAT</div>${readout('avgen-format')}
    <div class="wbs-mod-does">AV SYNC GEN</div>
  </section>
  <section class="wbs-mod ts-mod" data-ts-mod="avana" aria-label="X768 AV SYNC ANALYZER">
    ${top('X768')}
    ${stepHtml('ANALYZE', 'source', 'X768 ANALYZE')}
    <div class="ts-grade"><i class="ts-lamp" data-ts-lamp aria-hidden="true"></i>${readout('avana-grade', 6)}</div>
    <div class="ts-legend">OFFSET</div>${readout('avana-offset')}
    <div class="ts-legend">LATENCY</div>${readout('avana-latency')}
    <div class="wbs-mod-does">AV SYNC</div>
  </section>
</div>`;
}

/** Gives a number of milliseconds as the screen writes it ("+3.2 `MS`", "--" for none). */
const milliseconds = (value: number | null | undefined) => (value == null ? '-- MS' : `${value > 0 ? '+' : ''}${Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(1)} MS`);

/** Gives the ring of setting `k` from the state. */
/** Gives a ring's states; never empty (a ring of none cannot step): "-" while the Tap or its list is not there. */
function optionsOf(kind: string, state: TsigState | null): StepOption[] {
  const options = ringOf(kind, state);
  return options.length ? options : [['', '-', 'nothing to pick yet', [state ? '-' : 'NO TAP', '']]];
}
/** Gives the ring's states from the state (empty while there is none). */
function ringOf(kind: string, state: TsigState | null): StepOption[] {
  if (!state) return [];
  if (kind === 'pattern') return state.patterns.map((pattern): StepOption => [pattern.id, pattern.label, `${pattern.group}${pattern.exact ? '' : ' · the nearest SDR picture of the player'}`, pattern.screen]);
  if (kind === 'format') return state.formats.map((format): StepOption => [format, format.toUpperCase(), '', [format.replace(/[ip].*/, (match) => match[0]!).toUpperCase(), format.replace(/^\d+[ip]/, '')]]);
  if (kind === 'audio_channels') return state.audio_channels.map((number): StepOption => [number, `${number} CHANNELS`, '', [`${number} CH`]]);
  if (kind === 'clip') return [['', 'PATTERN', 'no clip: the output shows a pattern', ['PATTERN', '']], ...state.player.clips.map((clip): StepOption => [clip.id, clip.name.toUpperCase(), `${clip.kind} · ${clip.id}`, [clip.name.toUpperCase().slice(0, 8), (clip.kind === 'still' ? 'STILL' : 'CLIP')]])];
  // ANALYZE: the MXL video flows (POOL MANAGER), the one analyzed first when the list has lost it
  const options = tsig.video.map((source): StepOption => [source.value, source.label, source.title, [source.label.slice(0, 8), source.label.slice(8, 16)]]);
  const current = state.avana.source ? `mxl:${state.avana.source}` : '';
  if (current && !options.some(([value]) => value === current)) options.unshift([current, state.avana.source_label || state.avana.source, state.avana.source, [(state.avana.source_label || 'SOURCE').toUpperCase().slice(0, 8), '']]);
  return [['', 'NONE', 'analyzes nothing', ['NONE', '']], ...options];
}
/** The current value of ring `k`. */
function current(kind: string, state: TsigState | null): string {
  if (!state) return '';
  return kind === 'pattern' ? state.tsg.pattern : kind === 'format' ? state.player.format : kind === 'audio_channels' ? String(state.player.audio_channels)
    : kind === 'clip' ? state.player.clip : state.avana.source ? `mxl:${state.avana.source}` : '';
}
/** The POST body of value `v` of ring `k`. */
function bodyOf(kind: string, value: string): Record<string, unknown> {
  if (kind === 'pattern') return { tsg: { pattern: value } };
  if (kind === 'format') return { player: { format: value } };
  if (kind === 'audio_channels') return { player: { audio_channels: +value } };
  if (kind === 'clip') return { player: { clip: value } };
  return { avana: { source: value } };
}

/** The face of the bucket. */
class TsigView {
  /** The offset knob while a hand turns it (the poll does not move it then). */
  private turning: number | null = null;
  constructor(private root: HTMLElement) {}

  build(): void {
    installKnobDefinitions();
    this.root.dataset.rackAlign = 'centre';
    this.root.innerHTML = html();
    tsig.onChange(() => this.paint());
    tsig.watch(this.root);
    this.root.addEventListener('click', (domEvent) => this.click(domEvent));
    this.root.addEventListener('pointerdown', (domEvent) => this.drag(domEvent));
    this.root.addEventListener('wheel', (domEvent) => this.wheel(domEvent), { passive: false });
    void tsig.videoFlows();
    this.paint();
  }

  private query<ElementType extends Element = HTMLElement>(selector: string): ElementType | null { return this.root.querySelector<ElementType>(selector); }

  /** A click: the `IDENT` keyboard, a ring's list or step, a key. */
  private click(domEvent: Event): void {
    const target = domEvent.target as HTMLElement;
    const state = tsig.state;
    if (target.closest('[data-ts-ident]')) {
      if (!state) return;
      openDotKeyboard({ title: 'X765 IDENT', value: state.tsg.ident, maximum: 16, done: (name) => tsig.set({ tsg: { ident: name } }) });
      return;
    }
    // ANALYZE's list is read fresh from the MXL domains when its screen opens
    if (target.closest('[data-step="source"] .dm-step-scr')) void tsig.videoFlows().then(() => this.paint());
    if (stepScreenClick(domEvent, (group) => optionsOf(group.dataset.step!, tsig.state), (_group, value) => ({ 'ts-v': value }))) return;
    const step = target.closest<HTMLButtonElement>('button[data-step-dir]');
    if (step) {
      const kind = step.closest<HTMLElement>('.dm-step')!.dataset.step!;
      const value = step.dataset.tsV;
      if (value === undefined || !state) return;
      if (kind === 'clip' && !value) return; // PATTERN is the TSG's: the player keeps its clip until one is picked
      tsig.set(bodyOf(kind, value));
      return;
    }
    const out = target.closest<HTMLElement>('[data-ts-out]');
    if (out && state) { tsig.set({ [out.dataset.tsOut!]: { output: +out.dataset.tsN! } }); return; }
    const key = target.closest<HTMLElement>('[data-ts-key]');
    if (key && state) {
      const [mode, field] = key.dataset.tsKey!.split('.') as [keyof TsigState, string];
      const now = mode === 'tsg' ? state.tsg.on_air : mode === 'player' ? (field === 'play' ? state.player.playing : state.player.loop) : field === 'generate' ? state.avgen.generate : state.avgen.muted;
      tsig.set({ [mode]: { [field]: !now } });
    }
  }

  /** Turns OFFSET by the drag law; sends once, when the hand lets go. */
  private drag(domEvent: PointerEvent): void {
    const element = (domEvent.target as HTMLElement).closest<HTMLElement>('[data-ts-knob]');
    if (!element || !tsig.state) return;
    const startFraction = (tsig.state.avgen.offset_ms - OFFSET.minimum) / (OFFSET.maximum - OFFSET.minimum);
    this.turning = tsig.state.avgen.offset_ms;
    knobDragTravel(domEvent, element, OFFSET, startFraction, (value) => {
      this.turning = Math.round(OFFSET.minimum + Math.max(0, Math.min(1, value)) * (OFFSET.maximum - OFFSET.minimum));
      this.paintKnob(this.turning);
    }, (moved) => {
      const value = this.turning;
      this.turning = null;
      if (moved && value != null) tsig.set({ avgen: { offset_ms: value } });
    });
  }

  /** Turns OFFSET by the wheel. */
  private wheel(domEvent: WheelEvent): void {
    const element = (domEvent.target as HTMLElement).closest<HTMLElement>('[data-ts-knob]');
    if (!element || !tsig.state) return;
    domEvent.preventDefault();
    const fraction = Math.max(0, Math.min(1, (tsig.state.avgen.offset_ms - OFFSET.minimum) / (OFFSET.maximum - OFFSET.minimum) + wheelTravel(domEvent, OFFSET)));
    tsig.set({ avgen: { offset_ms: Math.round(OFFSET.minimum + fraction * (OFFSET.maximum - OFFSET.minimum)) } });
  }

  /** Draws the orange OFFSET knob at `v` milliseconds and its readout. */
  private paintKnob(value: number): void {
    const element = this.query('[data-ts-knob]');
    const target = (value - OFFSET.minimum) / (OFFSET.maximum - OFFSET.minimum);
    if (element && element.dataset.drawn !== String(value)) { element.dataset.drawn = String(value); element.innerHTML = knobSvg(target, { cap: 'orange' }); }
    setDotName(this.query('[data-ts-read="avgen-offset"] .dm-name'), milliseconds(value), 8);
  }

  /** Lights a key: its LED is the state. */
  private lit(selector: string, on: boolean, enabled: boolean): void {
    this.root.querySelectorAll<HTMLButtonElement>(selector).forEach((button) => { button.classList.toggle('active', on); button.setAttribute('aria-pressed', String(on)); button.disabled = !enabled; });
  }

  /** Paints every module from the last answer; a module whose function does not answer greys out. */
  private paint(): void {
    const state = tsig.state;
    const on = { tsg: !!state?.links.player.online, player: !!state?.links.player.online, avgen: !!state?.links.avgen.online, avana: !!state?.links.avana.online };
    this.root.querySelectorAll<HTMLElement>('[data-ts-mod]').forEach((moduleElement) => {
      const kind = moduleElement.dataset.tsMod as keyof typeof on;
      moduleElement.classList.toggle('ts-off', !on[kind]);
      const link = state ? state.links[kind === 'tsg' ? 'player' : kind] : null;
      moduleElement.title = !state ? 'Start the Ward-Beck Audio Tap: it drives the MXL functions' : !link?.online ? `the MXL function at ${link?.url} does not answer${link?.error ? `: ${link.error}` : ''}` : tsig.error;
      moduleElement.querySelectorAll<HTMLElement>('.dm-step').forEach((group) => {
        const stepKey = group.dataset.step!;
        paintStep(group, optionsOf(stepKey, state), current(stepKey, state), (value) => ({ 'ts-v': value }), stepKey === 'source' ? !!state?.avana.source && state.avana.input_state === 'running' : stepKey === 'pattern' && !!state?.tsg.on_air);
        group.querySelectorAll<HTMLButtonElement>('button').forEach((button) => { button.disabled = !on[kind]; });
      });
    });
    setDotName(this.query('[data-ts-ident] .dm-name'), state ? (state.tsg.ident || `TSG ${state.tsg.output}`) : 'NO TAP', 8, 'yellow', 2);
    this.lit('[data-ts-key="tsg.on_air"]', !!state?.tsg.on_air, on.tsg);
    this.lit('[data-ts-key="player.play"]', !!state?.player.playing, on.player);
    this.lit('[data-ts-key="player.loop"]', !!state?.player.loop, on.player);
    this.lit('[data-ts-key="avgen.generate"]', !!state?.avgen.generate, on.avgen);
    this.lit('[data-ts-key="avgen.muted"]', !!state?.avgen.muted, on.avgen);
    for (const kind of ['tsg', 'player'] as const) for (const number of [1, 2]) this.lit(`[data-ts-out="${kind}"][data-ts-n="${number}"]`, state?.[kind].output === number, on[kind]);
    setDotName(this.query('[data-ts-read="tsg-format"] .dm-name'), state?.tsg.format.toUpperCase() || '-', 8);
    const left = state?.player.remaining_s ?? 0;
    setDotName(this.query('[data-ts-read="player-left"] .dm-name'), state?.player.playing ? `-${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : (state?.player.transport || '-').toUpperCase(), 8);
    if (this.turning == null) this.paintKnob(state?.avgen.offset_ms ?? 0);
    setDotName(this.query('[data-ts-read="avgen-format"] .dm-name'), state?.avgen.format.toUpperCase() || '-', 8);
    const standard = this.query('[data-ts-sdr]');
    if (standard) standard.dataset.grade = state && !state.tsg.exact ? 'warn' : 'off';
    const grade = state?.avana.grade ?? 'off';
    const lamp = this.query('[data-ts-lamp]');
    if (lamp) { lamp.dataset.grade = grade; lamp.title = state?.avana.sentence || grade.toUpperCase(); }
    setDotName(this.query('[data-ts-read="avana-grade"] .dm-name'), grade === 'off' ? '-' : grade.toUpperCase(), 6, grade === 'pass' ? 'green' : 'red');
    setDotName(this.query('[data-ts-read="avana-offset"] .dm-name'), milliseconds(state?.avana.offset_ms), 8);
    setDotName(this.query('[data-ts-read="avana-latency"] .dm-name'), milliseconds(state?.avana.latency_ms), 8);
  }
}

/** Mounts the bucket on `stage`. Why: the VIDEO drop-up (MXL look only) calls it once, when its key is first pushed. */
export function mount(stage: HTMLElement): void {
  new TsigView(stage).build();
}
