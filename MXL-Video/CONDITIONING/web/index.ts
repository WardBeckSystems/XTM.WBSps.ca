/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CONDITIONING BUCKET of MXL VIDEO (XTM.WBSps.ca#200): make remote video house-ready. Ten units:
 *
 * - X725 FRAME SYNC 1, 2 (2 units each; SPOG signal-conditioner): BYPASS, REFERENCE ring, DELAY (orange, a time), GAIN
 *   and SAT (Elma double wing), BLACK, HUE. Each is a channel of the mxl-color-corrector.
 * - X726 COLOUR CORRECT 1, 2 (2 units each; the corrector's own controls): BYPASS, GAMUT CLIP, CLIP ring, GAIN,
 *   PEDESTAL, SATURATION; the first carries the corrector's SIMD ring (its CPU code, at its next start).
 * - X727 FRAME RATE (2 units; the mxl-frame-rate-converter): TARGET RATE ring, MOTION / BLEND / NEAREST, DELAY
 *   (orange), and the lamps DEINTERLACE (lit while it deinterlaces), GPU (lit: motion on the GPU) and RESTART (a setting
 *   that takes the converter's restart is waiting).
 *
 * Control only: no picture. The Tap (Ward-Beck-Audio-Tap apps/x-conditioning, GET / POST /api/conditioning) drives
 * the two functions over HTTP and reads what they say. A control the corrector 1.x lacks (REFERENCE, HUE) is held in
 * the Tap and dimmed. A function that does not answer, a channel with no signal, or a send's error is the dot alarm on
 * the unit's label. The bottom screw of each unit brings out its corrector channel (the FRAME RATE's: the two
 * functions' addresses). Polled only while shown.
 */
import './conditioning.css';
import type { CondPost, CondState, ChanLive } from './api-types';
import { esc, knobHtml, signed, turnArt, type KnobSpec } from './knob';
import { tapBase } from '../../../src/core/tap-base';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { installKnobDefs } from '../../../src/modules/insert-rack';
import { installKnobLaw } from '../../../src/modules/knob-drag';
import { dotName, setDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';

/** The bucket: its id, its key's title and its place in the VIDEO drop-up. */
export const bucket = { id: 'conditioning', title: 'CONDITIONING', order: 70 };

/** The poll period while shown (ms). Why: the Tap reads the functions every 2 s; this follows it. */
const POLL_MS = 1000;
/** The fewest ms between two sends of one knob while it turns. */
const SEND_MS = 66;

/** A knob of a unit: key, label, range, default, cap, readout. */
interface Spec { key: string; label: string; min: number; max: number; step: number; def: number; cap: KnobSpec['cap']; wings?: boolean; fmt: (v: number) => string; what: string; held?: string }
const pct = (v: number) => `${Math.round(v)}%`;
const FS: Spec[] = [
  { key: 'gain', label: 'GAIN', min: 50, max: 150, step: 0.5, def: 100, cap: 'white', wings: true, fmt: pct, what: 'GAIN: video gain 50 … 150 % (the corrector\'s gain)' },
  { key: 'black', label: 'BLACK', min: -50, max: 50, step: 0.5, def: 0, cap: 'black', fmt: signed, what: 'BLACK: ±50 % (the corrector\'s pedestal)' },
  { key: 'sat', label: 'SAT', min: 0, max: 200, step: 1, def: 100, cap: 'white', wings: true, fmt: pct, what: 'SAT: chroma 0 … 200 % (the corrector\'s saturation)' },
  { key: 'hue', label: 'HUE', min: -180, max: 180, step: 1, def: 0, cap: 'black', fmt: (v) => `${signed(v)}D`, what: 'HUE: ±180°', held: 'HELD in the Tap: the colour corrector 1.x has no hue' },
];
const FS_DELAY: Spec = { key: 'delay_ms', label: 'DELAY', min: 0, max: 1000, step: 1, def: 0, cap: 'orange', fmt: (v) => `${Math.round(v)}MS`, what: 'DELAY: 0 … 1000 ms, as the corrector\'s whole-grain read offset' };
const CC: Spec[] = [
  { key: 'gain', label: 'GAIN', min: 0, max: 200, step: 0.5, def: 100, cap: 'white', wings: true, fmt: pct, what: 'GAIN: 0 … 200 %' },
  { key: 'pedestal', label: 'PEDESTAL', min: -100, max: 100, step: 0.5, def: 0, cap: 'black', fmt: signed, what: 'PEDESTAL: ±100 %' },
  { key: 'saturation', label: 'SATURATION', min: 0, max: 200, step: 1, def: 100, cap: 'white', wings: true, fmt: pct, what: 'SATURATION: 0 … 200 %' },
];
const FRC_DELAY: Spec = { key: 'delay_ms', label: 'DELAY', min: 40, max: 200, step: 1, def: 50, cap: 'orange', fmt: (v) => `${Math.round(v)}MS`, what: 'DELAY D: 40 … 200 ms, rounded up to whole output pictures (at the converter\'s restart)' };

/** The rings' states. */
const REFS: StepOpt[] = [['house', 'HOUSE', 'locked to house reference', ['HOUSE']], ['input', 'INPUT', 'locked to its input', ['INPUT']], ['freerun', 'FREE RUN', 'free running', ['FREE RUN']]];
const CLIPS: StepOpt[] = [['legal', 'LEGAL', 'Y 64-940, C 64-960', ['LEGAL']], ['extended', 'EXTENDED', '4-1019', ['EXTENDED']], ['off', 'OFF', '0-1023: no clip', ['OFF']]];
const SIMDS: StepOpt[] = [['auto', 'AUTO', 'the corrector picks', ['AUTO']], ['avx512', 'AVX-512', '512-bit registers', ['AVX512']], ['avx512vl', 'AVX-512 VL', 'on 256-bit registers', ['AVX512VL']], ['avx2', 'AVX2', '', ['AVX2']], ['scalar', 'SCALAR', 'the reference code', ['SCALAR']]];
const RATES: StepOpt[] = ['23.98', '24', '25', '29.97', '30', '50', '59.94', '60'].map((r): StepOpt => [r, `${r} P`, `1080p${r} out`, [`${r}P`]]);
const CHS: StepOpt[] = Array.from({ length: 16 }, (_, i): StepOpt => [String(i + 1), `CH ${i + 1}`, `the colour corrector's channel ${i + 1}`, [`CH ${i + 1}`]]);

/** The corrector's channel states, as a screen says them. */
const STATE: Record<string, string> = { running: 'RUNNING', whole_grain: 'WHOLE GRAIN', holding: 'HOLDING', no_signal: 'NO SIGNAL', unsupported: 'UNSUPPORTED', waiting: 'WAITING' };

/** The CONDITIONING BUCKET's view. */
class CondView {
  private d: CondState | null = null;
  private online: boolean | null = null;
  private last = '';
  private held = false;
  /** the units whose bottom screw is out */
  private cfg = new Set<string>();
  private sentAt = new Map<string, number>();

  constructor(private el: HTMLElement) {}

  /** Draws the bucket, connects the hands and starts the poll. */
  build(): this {
    installKnobDefs();
    installKnobLaw();
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).matches('[role="button"]')) this.click(e); });
    this.el.addEventListener('input', (e) => this.slide(e.target as HTMLElement, false));
    this.el.addEventListener('change', (e) => this.slide(e.target as HTMLElement, true));
    this.el.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('input[type=range]')) this.held = true; });
    this.el.addEventListener('dblclick', (e) => {
      const r = (e.target as HTMLElement).closest<HTMLInputElement>('input[data-cd-k]');
      if (r && !r.disabled) { r.value = r.dataset.def ?? '0'; turnArt(r); this.slide(r, true); }
    });
    for (const ev of ['pointerup', 'pointercancel'] as const) window.addEventListener(ev, () => { if (this.held) { this.held = false; this.render(true); } });
    this.render(true);
    new ShownTimer(POLL_MS, () => this.poll()).watch(this.el);
    return this;
  }

  private poll(): void {
    fetch(`${tapBase()}/api/conditioning`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: CondState) => { this.online = true; this.d = d; this.render(); })
      .catch(() => { this.online = false; this.render(); });
  }

  /** Posts a change; the reply is the new state. */
  private post(body: CondPost, draw = true): void {
    fetch(`${tapBase()}/api/conditioning`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => { const j = await r.json().catch(() => null); return r.ok ? j : Promise.reject(j?.error ?? `HTTP ${r.status}`); })
      .then((d: CondState) => { this.d = d; if (draw) this.render(); })
      .catch((err) => setDotAlarm(this.el.querySelector(`[data-cd-name="${body.unit ?? 'frc'}"]`), String(err)));
  }

  /** Draws again unless a knob is held, a list or keyboard is open, or nothing changed (`force`: always). */
  private render(force = false): void {
    if (this.held || document.querySelector('.dm-menu, .dm-kbd, .dm-kbd-back')) return;
    const key = JSON.stringify([this.d, this.online, [...this.cfg]]);
    if (!force && key === this.last) return;
    this.last = key;
    const d = this.d;
    this.el.innerHTML = `<div class="wbs-bay xv-bay xv-cond${this.online === false ? ' ir-idle' : ''}">`
      + [0, 1].map((i) => this.fsHtml(i)).join('') + [0, 1].map((i) => this.ccHtml(i)).join('') + this.frcHtml() + '</div>';
    const ring = (id: string, opts: StepOpt[], cur: string, attrs: (v: string) => Record<string, string>, lit: boolean) => {
      const g = this.el.querySelector(`.dm-step[data-step="${id}"]`);
      if (g) paintStep(g, opts, cur, attrs, lit);
    };
    for (const i of [0, 1]) {
      const f = d?.fs[i], c = d?.cc[i];
      ring(`fs${i + 1}-ref`, REFS, f?.unit.reference ?? 'house', (v) => ({ 'cd-unit': `fs${i + 1}`, 'cd-ref': v }), false);
      ring(`fs${i + 1}-ch`, CHS, String(f?.unit.cc_channel ?? i + 1), (v) => ({ 'cd-unit': `fs${i + 1}`, 'cd-ch': v }), !!f?.live);
      ring(`cc${i + 1}-clip`, CLIPS, c?.unit.clip ?? 'legal', (v) => ({ 'cd-unit': `cc${i + 1}`, 'cd-clip': v }), false);
      ring(`cc${i + 1}-ch`, CHS, String(c?.unit.cc_channel ?? i + 3), (v) => ({ 'cd-unit': `cc${i + 1}`, 'cd-ch': v }), !!c?.live);
    }
    ring('simd', SIMDS, d?.links.simd ?? 'auto', (v) => ({ 'cd-simd': v }), !!d?.simd_running && (d.links.simd === 'auto' || d.simd_running === d.links.simd));
    ring('frc-rate', RATES, d?.frc.unit.rate ?? '50', (v) => ({ 'cd-rate': v }), !!d?.frc.live && !d.frc.restart);
    if (d && this.online) {
      // the faults: two lines of yellow on each unit's label
      d.fs.forEach((f, i) => this.alarm(`fs${i + 1}`, f.fault, d.cc_up, f.live));
      d.cc.forEach((c, i) => this.alarm(`cc${i + 1}`, c.fault, d.cc_up, c.live));
      const fl = d.frc.live;
      const frcFault = d.frc.fault || (!d.frc_up ? 'NO CONVERTER: the mxl-frame-rate-converter does not answer' : fl && /format_mismatch|no_signal|not_routed/.test(fl.input_state) ? `${fl.input_state.toUpperCase().replace(/_/g, ' ')}: the converter's input` : '');
      if (frcFault) setDotAlarm(this.el.querySelector('[data-cd-name="frc"]'), frcFault);
    }
  }

  /** Puts a unit's fault on its label: its send's error, no corrector, or no signal on its channel. */
  private alarm(unit: string, fault: string, up: boolean, live: ChanLive | null | undefined): void {
    const msg = fault || (!up ? 'NO CORRECTOR: the mxl-color-corrector does not answer' : !live ? 'NO CHANNEL: the corrector has no such channel (CC_CHANNELS)' : live.state === 'no_signal' ? 'NO SIGNAL: the channel\'s source is gone' : '');
    if (msg) setDotAlarm(this.el.querySelector(`[data-cd-name="${unit}"]`), msg);
  }

  /** A knob of a unit. */
  private knob(unit: string, s: Spec, v: number, extra = ''): string {
    return knobHtml({
      attrs: `data-cd-k="${s.key}" data-cd-unit="${unit}"`, label: s.label, v, min: s.min, max: s.max, step: s.step, def: s.def, cap: s.cap, wings: s.wings,
      readout: s.fmt(v), title: `${s.held ?? s.what}${extra} (drag up / down; double tap: ${s.fmt(s.def)})`, held: !!s.held, off: !this.online || !this.d,
    });
  }

  /** A latching key. */
  private key(attrs: string, label: string, on: boolean, title: string): string {
    return `<button type="button" class="wbs-key${on ? ' active' : ''}" ${attrs} aria-pressed="${on}" title="${esc(title)}"${this.online ? '' : ' disabled'}>${label}</button>`;
  }

  /** A lamp (an IS-07 tally: data-…-lamp, lit). */
  private lamp(id: string, label: string, on: boolean, title: string): string {
    return `<span class="xv-lamp${on ? ' lit' : ''}" data-cd-lamp="${id}" title="${esc(title)}">${label}</span>`;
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
    const on = this.cfg.has(unit);
    return `<div class="xv-cfg">${inner}</div><button type="button" class="xv-screw-btn${on ? ' lit' : ''}" data-cd-cfg="${unit}" aria-pressed="${on}" title="settings: the corrector channel / the functions' addresses"><i class="wbs-screw"></i></button>`;
  }

  /** X725 FRAME SYNC i. */
  private fsHtml(i: number): string {
    const u = `fs${i + 1}`, f = this.d?.fs[i], s = f?.unit;
    const state = f?.live ? STATE[f.live.state] ?? f.live.state.toUpperCase() : 'NO CHANNEL';
    const knobs = FS.map((k) => this.knob(u, k, (s?.[k.key as 'gain'] as number | undefined) ?? k.def)).join('');
    return `<section class="wbs-mod xv-mod xv-unit${this.cfg.has(u) ? ' xv-cfg-open' : ''}" data-rack-units="2" style="--rack-units:2" aria-label="X725 FRAME SYNC ${i + 1}">
      ${this.head('X725', u, s?.name ?? '', `FS ${i + 1}`, state, f?.live?.state === 'running')}
      <div class="xv-face">
        <div class="wbs-mod-grp" data-title="SYNC"><div class="xv-keys">${this.key(`data-cd-bypass="${u}"`, 'BYPASS', !!s?.bypass, 'BYPASS: a clean pass, no proc amp')}</div></div>
        ${stepHtml('REFERENCE', `${u}-ref`, `FRAME SYNC ${i + 1} reference`, true)}
        <div class="wbs-mod-grp" data-title="DELAY"><div class="xv-knobs xv-k1">${this.knob(u, FS_DELAY, s?.delay_ms ?? 0, ` = ${f?.grains ?? 1} grains (CC_READ_OFFSET_GRAINS at the corrector's next start)`)}</div></div>
        <div class="wbs-mod-grp" data-title="PROC AMP"><div class="xv-knobs xv-k2">${knobs}</div></div>
      </div>
      ${this.screw(u, stepHtml('CC CHANNEL', `${u}-ch`, `FRAME SYNC ${i + 1} corrector channel`, true))}
      <div class="wbs-mod-does">FRAME SYNC ${i + 1}</div></section>`;
  }

  /** X726 COLOUR CORRECT i. */
  private ccHtml(i: number): string {
    const u = `cc${i + 1}`, c = this.d?.cc[i], s = c?.unit;
    const state = c?.live ? STATE[c.live.state] ?? c.live.state.toUpperCase() : 'NO CHANNEL';
    const knobs = CC.map((k) => this.knob(u, k, (s?.[k.key as 'gain'] as number | undefined) ?? k.def)).join('');
    const clipped = c?.live ? ` · ${(c.live.clipped_ratio * 100).toFixed(2)} % clipped` : '';
    const simd = i === 0 ? stepHtml('SIMD', 'simd', 'the colour corrector\'s CPU code (at its next start)', true) : '';
    return `<section class="wbs-mod xv-mod xv-unit${this.cfg.has(u) ? ' xv-cfg-open' : ''}" data-rack-units="2" style="--rack-units:2" aria-label="X726 COLOUR CORRECT ${i + 1}">
      ${this.head('X726', u, s?.name ?? '', `CC ${i + 1}`, state, c?.live?.state === 'running')}
      <div class="xv-face">
        <div class="wbs-mod-grp" data-title="CORRECT"><div class="xv-keys">${this.key(`data-cd-bypass="${u}"`, 'BYPASS', !!s?.bypass, 'BYPASS: the input passes untouched')}${this.key(`data-cd-gamut="${u}"`, 'GAMUT CLIP', !!s?.gamut_clip, `GAMUT CLIP: RGB gamut clip${clipped}`)}</div></div>
        ${stepHtml('CLIP', `${u}-clip`, `COLOUR CORRECT ${i + 1} clip`, true)}
        <div class="wbs-mod-grp" data-title="LEVELS"><div class="xv-knobs xv-k3">${knobs}</div></div>
        ${simd}
      </div>
      ${this.screw(u, stepHtml('CC CHANNEL', `${u}-ch`, `COLOUR CORRECT ${i + 1} corrector channel`, true))}
      <div class="wbs-mod-does">COLOUR / CORRECT ${i + 1}</div></section>`;
  }

  /** X727 FRAME RATE. */
  private frcHtml(): string {
    const f = this.d?.frc, s = f?.unit, l = f?.live;
    const conv = l?.conversion ? l.conversion.replace(/\s*→\s*/, '>').toUpperCase() : l ? l.input_state.replace(/_/g, ' ').toUpperCase() || 'NO INPUT' : 'NO CONVERTER';
    const modes = (['motion', 'blend', 'nearest'] as const).map((m) => this.key(`data-cd-mode="${m}"`, m.toUpperCase(), s?.mode === m,
      m === 'motion' ? 'MOTION: motion-compensated in-between pictures (GPU)' : m === 'blend' ? 'BLEND: a mix of the two pictures' : 'NEAREST: the nearest picture, none made')).join('');
    const links = this.d?.links;
    return `<section class="wbs-mod xv-mod xv-unit${this.cfg.has('frc') ? ' xv-cfg-open' : ''}" data-rack-units="2" style="--rack-units:2" aria-label="X727 FRAME RATE">
      ${this.head('X727', 'frc', s?.name ?? '', 'FRC', conv, !!l && l.input_state === 'running')}
      <div class="xv-face">
        ${stepHtml('TARGET RATE', 'frc-rate', 'FRAME RATE target rate (at the converter\'s restart)', true)}
        <div class="wbs-mod-grp" data-title="MODE"><div class="xv-keys">${modes}</div></div>
        <div class="wbs-mod-grp" data-title="STATUS"><div class="xv-lamps">
          ${this.lamp('deinterlace', 'DEINT', !!l?.deinterlace, l?.deinterlace ? `DEINTERLACE: ${l.deinterlace.replace(/_/g, ' ')}` : 'DEINTERLACE: progressive input, none needed')}
          ${this.lamp('gpu', 'GPU', !!l?.gpu, l?.gpu ? `GPU: ${l.gpu}` : 'GPU: none, blends instead of motion')}
          ${this.lamp('restart', 'RESTART', !!f?.restart, 'RESTART: a TARGET RATE or DELAY waits for the converter\'s restart')}</div></div>
        <div class="wbs-mod-grp" data-title="DELAY"><div class="xv-knobs xv-k1">${this.knob('frc', FRC_DELAY, s?.delay_ms ?? 50, l ? ` · ${Math.round(l.delay_ms)} ms runs now` : '')}</div></div>
      </div>
      ${this.screw('frc', `
        <div class="wbs-mod-grp" data-title="COLOUR CORRECTOR"><span class="xv-scr" data-cd-link="cc" role="button" tabindex="0" title="the mxl-color-corrector's address: click to type">${dotName((links?.cc ?? '').replace(/^https?:\/\//, '') || 'NONE', 12, '', this.d?.cc_up ? 'green' : 'red')}</span></div>
        <div class="wbs-mod-grp" data-title="FRAME RATE CONVERTER"><span class="xv-scr" data-cd-link="frc" role="button" tabindex="0" title="the mxl-frame-rate-converter's address: click to type">${dotName((links?.frc ?? '').replace(/^https?:\/\//, '') || 'NONE', 12, '', this.d?.frc_up ? 'green' : 'red')}</span></div>
        <div class="wbs-mod-grp" data-title="READ OFFSET">${dotName(`${this.d?.read_offset_grains ?? 1} GRAINS`, 12)}</div>
        <div class="xv-keys">${this.key('data-cd-resend="1"', 'RESEND', false, 'send every unit again (after a function restarted)')}</div>`)}
      <div class="wbs-mod-does">FRAME RATE</div></section>`;
  }

  /** A knob turned: its art at once, its value to the Tap about 15 times a second (always on release). */
  private slide(t: HTMLElement, done: boolean): void {
    const r = t.closest<HTMLInputElement>('input[data-cd-k]');
    if (!r) return;
    turnArt(r);
    const unit = r.dataset.cdUnit!, k = r.dataset.cdK!, v = +r.value;
    const spec = unit === 'frc' ? FRC_DELAY : k === 'delay_ms' ? FS_DELAY : [...(unit.startsWith('fs') ? FS : CC)].find((s) => s.key === k);
    const read = r.closest('.xv-knob')?.querySelector('.xv-read');
    if (read && spec) read.outerHTML = dotName(spec.fmt(v), 6, 'xv-read');
    const id = `${unit}/${k}`, now = performance.now();
    if (!done && now - (this.sentAt.get(id) ?? 0) < SEND_MS) return;
    this.sentAt.set(id, now);
    this.post({ unit, set: { [k]: v } }, done);
  }

  /** A click (or Enter / Space). */
  private click(e: Event): void {
    const opts = (g: HTMLElement): StepOpt[] => {
      const id = g.dataset.step ?? '';
      return id.endsWith('-ref') ? REFS : id.endsWith('-clip') ? CLIPS : id.endsWith('-ch') ? CHS : id === 'simd' ? SIMDS : RATES;
    };
    const attrs = (g: HTMLElement, v: string): Record<string, string> => {
      const id = g.dataset.step ?? '', unit = id.split('-')[0]!;
      return id.endsWith('-ref') ? { 'cd-unit': unit, 'cd-ref': v } : id.endsWith('-clip') ? { 'cd-unit': unit, 'cd-clip': v }
        : id.endsWith('-ch') ? { 'cd-unit': unit, 'cd-ch': v } : id === 'simd' ? { 'cd-simd': v } : { 'cd-rate': v };
    };
    if (stepScreenClick(e, opts, attrs)) return;
    const t = e.target as HTMLElement;
    const at = (s: string) => t.closest<HTMLElement>(s);
    const screw = at('[data-cd-cfg]');
    if (screw) { const u = screw.dataset.cdCfg!; if (!this.cfg.delete(u)) this.cfg.add(u); this.render(true); return; }
    if (!this.online || !this.d) return;
    const d = this.d;
    const unitOf = (u: string) => (u.startsWith('fs') ? d.fs[+u[2]! - 1]?.unit : d.cc[+u[2]! - 1]?.unit);
    let el: HTMLElement | null;
    if ((el = at('[data-cd-ref]'))) return this.post({ unit: el.dataset.cdUnit!, set: { reference: el.dataset.cdRef! } });
    if ((el = at('[data-cd-clip]'))) return this.post({ unit: el.dataset.cdUnit!, set: { clip: el.dataset.cdClip! } });
    if ((el = at('[data-cd-ch]'))) return this.post({ unit: el.dataset.cdUnit!, set: { cc_channel: +el.dataset.cdCh! } });
    if ((el = at('[data-cd-simd]'))) return this.post({ links: { simd: el.dataset.cdSimd! } });
    if ((el = at('[data-cd-rate]'))) return this.post({ unit: 'frc', set: { rate: el.dataset.cdRate! } });
    if ((el = at('[data-cd-mode]'))) return this.post({ unit: 'frc', set: { mode: el.dataset.cdMode! } });
    if ((el = at('[data-cd-bypass]'))) { const u = el.dataset.cdBypass!; return this.post({ unit: u, set: { bypass: !unitOf(u)?.bypass } }); }
    if ((el = at('[data-cd-gamut]'))) { const u = el.dataset.cdGamut!; return this.post({ unit: u, set: { gamut_clip: !d.cc[+u[2]! - 1]?.unit.gamut_clip } }); }
    if (at('[data-cd-resend]')) return this.post({ resend: true });
    if ((el = at('[data-cd-name]'))) {
      const u = el.dataset.cdName!;
      const now = u === 'frc' ? d.frc.unit.name : unitOf(u)?.name ?? '';
      openDotKeyboard({ title: `${u.toUpperCase()} NAME`, value: now, max: 8, done: (v) => this.post({ unit: u, name: v }) });
      return;
    }
    if ((el = at('[data-cd-link]'))) {
      const which = el.dataset.cdLink as 'cc' | 'frc';
      openDotKeyboard({
        title: which === 'cc' ? 'COLOUR CORRECTOR HOST:PORT' : 'FRAME RATE CONVERTER HOST:PORT', value: d.links[which].replace(/^https?:\/\//, ''), max: 32,
        done: (v) => { const s = v.trim().toLowerCase(); this.post({ links: { [which]: s && !/^https?:\/\//.test(s) ? `http://${s}` : s } }); },
      });
    }
  }
}

/** Mounts the CONDITIONING BUCKET in `stage`. Why: the VIDEO drop-up calls it when the CONDITIONING key is pressed. */
export function mount(stage: HTMLElement): void {
  new CondView(stage).build();
}
