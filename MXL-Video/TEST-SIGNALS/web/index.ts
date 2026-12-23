/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TEST SIGNALS bucket (MXL VIDEO, XTM.WBSps.ca#201): known video for lining up, as control. No picture, no
 * preview: the MXL functions keep their pictures, these modules drive them. The Tap (apps/x-tsig, /api/tsig) talks to
 * mxl-test-player and mxl-avsync (MIT, their own containers) over HTTP and NMOS IS-05.
 *
 *   X765 TSG                IDENT (yellow, the dot keyboard: burnt into the picture), ON AIR (the lamp key),
 *                           PATTERN (SPOG's catalogue names, a red ring), OUTPUT 1 / 2
 *   X766 TEST PLAYER        OUTPUT 1 / 2, CLIP (the player's library), FORMAT, AUDIO CH, PLAY, LOOP; the time left
 *   X767 AV SYNC GENERATOR  GENERATE, OFFSET (orange: a time), MUTE; FORMAT read out (set where its container starts)
 *   X768 AV SYNC ANALYZER   ANALYZE (an MXL video flow: the POOL MANAGER), the PASS lamp and its grade, OFFSET and
 *                           LATENCY in ms (red dot matrix)
 *
 * Their video is the functions' own MXL flows: the POOL MANAGER's V finds them (media type video/*); the Tap names
 * the outputs it drives WBS TSG 1 / WBS PLAYER 2.
 */

import { dotName, setDotName } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragT, wheelT, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefs } from '../../../src/modules/insert-panel';
import { esc } from '../../../src/modules/wbs-module';
import { tsig, type TsigState } from './tsig';
import './tsig.css';

/** The bucket: its id (the address, #tsig), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'tsig', title: 'TEST SIGNALS', order: 90 };

/** OFFSET of the generator, in ms (mxl-avsync takes −500 … +500). */
const OFFSET: KnobRange = { min: -500, max: 500, step: 1 };

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A square LED push button (DESIGN.md §10): the legend above, the LED the state. */
const led = (legend: string, attrs: string, title: string, cls = '') =>
  `<div class="ts-led"><span class="ts-legend">${esc(legend)}</span><button type="button" class="wr-ams-btn ts-btn${cls}" aria-pressed="false" aria-label="${esc(legend)}" ${attrs} title="${esc(title)}"><span></span></button></div>`;
/** A red readout of one row. */
const readout = (name: string, cols = 8) => `<div class="ts-read" data-ts-read="${name}">${dotName('', cols)}</div>`;

/** The HTML of the four modules. Why: drawn once; `paint` sets the lamps, screens and knobs from each answer. */
function html(): string {
  const outs = (k: string) => `<div class="ts-row">${[1, 2].map((n) => led(`OUT ${n}`, `data-ts-out="${k}" data-ts-n="${n}"`, `drive player output ${n}`)).join('')}</div>`;
  return `<div class="wbs-bay ts-bay">
  <section class="wbs-mod ts-mod" data-ts-mod="tsg" aria-label="X765 TSG">
    ${top('X765')}
    <div class="ts-label" data-ts-ident role="button" tabindex="0" aria-label="X765 IDENT: click to type it" title="IDENT: burnt into the picture (click to type it)"><span class="dm-name"></span></div>
    <div class="ts-row">${led('ON AIR', 'data-ts-key="tsg.on_air"', 'plays the pattern on its output')}</div>
    ${stepHtml('PATTERN', 'pattern', 'X765 PATTERN')}
    ${outs('tsg')}
    ${readout('tsg-format')}
    <div class="ts-sdr" title="lit: the player draws BT.709 only, so this HDR (High Dynamic Range) name goes out as its nearest SDR (Standard Dynamic Range) picture"><i class="ts-lamp ts-lamp-small" data-ts-sdr aria-hidden="true"></i><span class="ts-legend">SDR ONLY</span></div>
    <div class="wbs-mod-does">TSG</div>
  </section>
  <section class="wbs-mod ts-mod" data-ts-mod="player" aria-label="X766 TEST PLAYER">
    ${top('X766')}
    ${outs('player')}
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

/** Gives a number of ms as the screen writes it ("+3.2 MS", "--" for none). */
const ms = (v: number | null | undefined) => (v == null ? '-- MS' : `${v > 0 ? '+' : ''}${Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1)} MS`);

/** Gives the ring of setting `k` from the state. */
/** Gives a ring's states; never empty (a ring of none cannot step): "-" while the Tap or its list is not there. */
function optsOf(k: string, s: TsigState | null): StepOpt[] {
  const o = ringOf(k, s);
  return o.length ? o : [['', '-', 'nothing to pick yet', [s ? '-' : 'NO TAP', '']]];
}
/** Gives the ring's states from the state (empty while there is none). */
function ringOf(k: string, s: TsigState | null): StepOpt[] {
  if (!s) return [];
  if (k === 'pattern') return s.patterns.map((p): StepOpt => [p.id, p.label, `${p.group}${p.exact ? '' : ' · the nearest SDR picture of the player'}`, p.screen]);
  if (k === 'format') return s.formats.map((f): StepOpt => [f, f.toUpperCase(), '', [f.replace(/[ip].*/, (m) => m[0]!).toUpperCase(), f.replace(/^\d+[ip]/, '')]]);
  if (k === 'audio_channels') return s.audio_channels.map((n): StepOpt => [n, `${n} CHANNELS`, '', [`${n} CH`]]);
  if (k === 'clip') return [['', 'PATTERN', 'no clip: the output shows a pattern', ['PATTERN', '']], ...s.player.clips.map((c): StepOpt => [c.id, c.name.toUpperCase(), `${c.kind} · ${c.id}`, [c.name.toUpperCase().slice(0, 8), (c.kind === 'still' ? 'STILL' : 'CLIP')]])];
  // ANALYZE: the MXL video flows (POOL MANAGER), the one analyzed first when the list has lost it
  const o = tsig.video.map((c): StepOpt => [c.value, c.label, c.title, [c.label.slice(0, 8), c.label.slice(8, 16)]]);
  const cur = s.avana.source ? `mxl:${s.avana.source}` : '';
  if (cur && !o.some(([v]) => v === cur)) o.unshift([cur, s.avana.source_label || s.avana.source, s.avana.source, [(s.avana.source_label || 'SOURCE').toUpperCase().slice(0, 8), '']]);
  return [['', 'NONE', 'analyzes nothing', ['NONE', '']], ...o];
}
/** The current value of ring `k`. */
function cur(k: string, s: TsigState | null): string {
  if (!s) return '';
  return k === 'pattern' ? s.tsg.pattern : k === 'format' ? s.player.format : k === 'audio_channels' ? String(s.player.audio_channels)
    : k === 'clip' ? s.player.clip : s.avana.source ? `mxl:${s.avana.source}` : '';
}
/** The POST body of value `v` of ring `k`. */
function bodyOf(k: string, v: string): Record<string, unknown> {
  if (k === 'pattern') return { tsg: { pattern: v } };
  if (k === 'format') return { player: { format: v } };
  if (k === 'audio_channels') return { player: { audio_channels: +v } };
  if (k === 'clip') return { player: { clip: v } };
  return { avana: { source: v } };
}

/** The face of the bucket. */
class TsigView {
  /** The offset knob while a hand turns it (the poll does not move it then). */
  private turning: number | null = null;
  constructor(private root: HTMLElement) {}

  build(): void {
    installKnobDefs();
    this.root.dataset.rackAlign = 'centre';
    this.root.innerHTML = html();
    tsig.onChange(() => this.paint());
    tsig.watch(this.root);
    this.root.addEventListener('click', (e) => this.click(e));
    this.root.addEventListener('pointerdown', (e) => this.drag(e));
    this.root.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    void tsig.videoFlows();
    this.paint();
  }

  private q<T extends Element = HTMLElement>(sel: string): T | null { return this.root.querySelector<T>(sel); }

  /** A click: the IDENT keyboard, a ring's list or step, a key. */
  private click(e: Event): void {
    const t = e.target as HTMLElement;
    const s = tsig.s;
    if (t.closest('[data-ts-ident]')) {
      if (!s) return;
      openDotKeyboard({ title: 'X765 IDENT', value: s.tsg.ident, max: 16, done: (name) => tsig.set({ tsg: { ident: name } }) });
      return;
    }
    // ANALYZE's list is read fresh from the MXL domains when its screen opens
    if (t.closest('[data-step="source"] .dm-step-scr')) void tsig.videoFlows().then(() => this.paint());
    if (stepScreenClick(e, (g) => optsOf(g.dataset.step!, tsig.s), (_g, v) => ({ 'ts-v': v }))) return;
    const step = t.closest<HTMLButtonElement>('button[data-step-dir]');
    if (step) {
      const k = step.closest<HTMLElement>('.dm-step')!.dataset.step!;
      const v = step.dataset.tsV;
      if (v === undefined || !s) return;
      if (k === 'clip' && !v) return; // PATTERN is the TSG's: the player keeps its clip until one is picked
      tsig.set(bodyOf(k, v));
      return;
    }
    const out = t.closest<HTMLElement>('[data-ts-out]');
    if (out && s) { tsig.set({ [out.dataset.tsOut!]: { output: +out.dataset.tsN! } }); return; }
    const key = t.closest<HTMLElement>('[data-ts-key]');
    if (key && s) {
      const [m, f] = key.dataset.tsKey!.split('.') as [keyof TsigState, string];
      const now = m === 'tsg' ? s.tsg.on_air : m === 'player' ? (f === 'play' ? s.player.playing : s.player.loop) : f === 'generate' ? s.avgen.generate : s.avgen.muted;
      tsig.set({ [m]: { [f]: !now } });
    }
  }

  /** Turns OFFSET by the drag law; sends once, when the hand lets go. */
  private drag(e: PointerEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-ts-knob]');
    if (!el || !tsig.s) return;
    const t0 = (tsig.s.avgen.offset_ms - OFFSET.min) / (OFFSET.max - OFFSET.min);
    this.turning = tsig.s.avgen.offset_ms;
    knobDragT(e, el, OFFSET, t0, (t) => {
      this.turning = Math.round(OFFSET.min + Math.max(0, Math.min(1, t)) * (OFFSET.max - OFFSET.min));
      this.paintKnob(this.turning);
    }, (moved) => {
      const v = this.turning;
      this.turning = null;
      if (moved && v != null) tsig.set({ avgen: { offset_ms: v } });
    });
  }

  /** Turns OFFSET by the wheel. */
  private wheel(e: WheelEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-ts-knob]');
    if (!el || !tsig.s) return;
    e.preventDefault();
    const t = Math.max(0, Math.min(1, (tsig.s.avgen.offset_ms - OFFSET.min) / (OFFSET.max - OFFSET.min) + wheelT(e, OFFSET)));
    tsig.set({ avgen: { offset_ms: Math.round(OFFSET.min + t * (OFFSET.max - OFFSET.min)) } });
  }

  /** Draws the orange OFFSET knob at `v` ms and its readout. */
  private paintKnob(v: number): void {
    const el = this.q('[data-ts-knob]');
    const t = (v - OFFSET.min) / (OFFSET.max - OFFSET.min);
    if (el && el.dataset.drawn !== String(v)) { el.dataset.drawn = String(v); el.innerHTML = knobSvg(t, { cap: 'orange' }); }
    setDotName(this.q('[data-ts-read="avgen-offset"] .dm-name'), ms(v), 8);
  }

  /** Lights a key: its LED is the state. */
  private lit(sel: string, on: boolean, enabled: boolean): void {
    this.root.querySelectorAll<HTMLButtonElement>(sel).forEach((b) => { b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); b.disabled = !enabled; });
  }

  /** Paints every module from the last answer; a module whose function does not answer greys out. */
  private paint(): void {
    const s = tsig.s;
    const on = { tsg: !!s?.links.player.online, player: !!s?.links.player.online, avgen: !!s?.links.avgen.online, avana: !!s?.links.avana.online };
    this.root.querySelectorAll<HTMLElement>('[data-ts-mod]').forEach((m) => {
      const k = m.dataset.tsMod as keyof typeof on;
      m.classList.toggle('ts-off', !on[k]);
      const link = s ? s.links[k === 'tsg' ? 'player' : k] : null;
      m.title = !s ? 'Start the Ward-Beck Audio Tap: it drives the MXL functions' : !link?.online ? `the MXL function at ${link?.url} does not answer${link?.error ? `: ${link.error}` : ''}` : tsig.error;
      m.querySelectorAll<HTMLElement>('.dm-step').forEach((g) => {
        const sk = g.dataset.step!;
        paintStep(g, optsOf(sk, s), cur(sk, s), (v) => ({ 'ts-v': v }), sk === 'source' ? !!s?.avana.source && s.avana.input_state === 'running' : sk === 'pattern' && !!s?.tsg.on_air);
        g.querySelectorAll<HTMLButtonElement>('button').forEach((b) => { b.disabled = !on[k]; });
      });
    });
    setDotName(this.q('[data-ts-ident] .dm-name'), s ? (s.tsg.ident || `TSG ${s.tsg.output}`) : 'NO TAP', 8, 'yellow', 2);
    this.lit('[data-ts-key="tsg.on_air"]', !!s?.tsg.on_air, on.tsg);
    this.lit('[data-ts-key="player.play"]', !!s?.player.playing, on.player);
    this.lit('[data-ts-key="player.loop"]', !!s?.player.loop, on.player);
    this.lit('[data-ts-key="avgen.generate"]', !!s?.avgen.generate, on.avgen);
    this.lit('[data-ts-key="avgen.muted"]', !!s?.avgen.muted, on.avgen);
    for (const k of ['tsg', 'player'] as const) for (const n of [1, 2]) this.lit(`[data-ts-out="${k}"][data-ts-n="${n}"]`, s?.[k].output === n, on[k]);
    setDotName(this.q('[data-ts-read="tsg-format"] .dm-name'), s?.tsg.format.toUpperCase() || '-', 8);
    const left = s?.player.remaining_s ?? 0;
    setDotName(this.q('[data-ts-read="player-left"] .dm-name'), s?.player.playing ? `-${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : (s?.player.transport || '-').toUpperCase(), 8);
    if (this.turning == null) this.paintKnob(s?.avgen.offset_ms ?? 0);
    setDotName(this.q('[data-ts-read="avgen-format"] .dm-name'), s?.avgen.format.toUpperCase() || '-', 8);
    const standard = this.q('[data-ts-sdr]');
    if (standard) standard.dataset.grade = s && !s.tsg.exact ? 'warn' : 'off';
    const g = s?.avana.grade ?? 'off';
    const lamp = this.q('[data-ts-lamp]');
    if (lamp) { lamp.dataset.grade = g; lamp.title = s?.avana.sentence || g.toUpperCase(); }
    setDotName(this.q('[data-ts-read="avana-grade"] .dm-name'), g === 'off' ? '-' : g.toUpperCase(), 6, g === 'pass' ? 'green' : 'red');
    setDotName(this.q('[data-ts-read="avana-offset"] .dm-name'), ms(s?.avana.offset_ms), 8);
    setDotName(this.q('[data-ts-read="avana-latency"] .dm-name'), ms(s?.avana.latency_ms), 8);
  }
}

/** Mounts the bucket on `stage`. Why: the VIDEO drop-up (MXL look only) calls it once, when its key is first pushed. */
export function mount(stage: HTMLElement): void {
  new TsigView(stage).build();
}
