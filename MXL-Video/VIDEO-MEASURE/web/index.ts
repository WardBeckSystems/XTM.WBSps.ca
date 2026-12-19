/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VIDEO MEASURE bucket (MXL VIDEO, XTM.WBSps.ca#205): numbers, not pictures. No scope trace and no picture here:
 * the mxl-scopes keep their own (to the MULTIVIEWER). The Tap (apps/x-vmeasure) reads their Prometheus metrics,
 * counts the edits and routes them over NMOS IS-05; this face shows dot-matrix readouts and sends keys.
 *
 *   X775 VIDEO INPUT METER (2 wide)   SOURCE ring, the input's FORMAT, SENS ring, RESET; AVG LUMA (%), LOW / HIGH,
 *                                     EDITS, EDIT TEMPO (cuts a minute), LEGAL (below 0 % / above 100 %)
 *   X776 SCOPE SETUP                  SOURCE ring, MODE ring (luma, parades, overlays, vectorscope), SPLIT, STATE
 *
 * Each module's bottom screw opens its settings: the address of its mxl-scopes. Control elements after SPOG's
 * meter-input (LikeDotAudio/APK.softapp.SPOG: avg_luma, edits, edit_tempo, SENS) and the mxl-scopes' own settings.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { esc } from '../../../src/modules/wbs-module';
import { vmeasure, type VmeasureState } from './vmeasure';
import './video-measure.css';

/** The bucket: its id (the address, #vmeasure), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'vmeasure', title: 'VIDEO MEASURE', order: 130 };

/** The poll period while shown (ms): the Tap reads the metrics each 200 ms. */
const POLL_MS = 250;
/** The width of the module screens, in characters. */
const COLS = 8;
/** The SENS steps, % of luma. */
const SENS = [2, 4, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50];
/** The words of the MODE ring. */
const MODE_WORDS: Record<string, [string, string]> = {
  luma: ['LUMA', 'WAVEFORM'], 'ycbcr-parade': ['YCBCR', 'PARADE'], 'rgb-parade': ['RGB', 'PARADE'], 'yrgb-parade': ['YRGB', 'PARADE'],
  'rgb-overlay': ['RGB', 'OVERLAY'], 'ycbcr-overlay': ['YCBCR', 'OVERLAY'], vectorscope: ['VECTOR', 'SCOPE'],
};
/** The words of the input states. */
const STATE_WORDS: Record<string, string> = {
  not_routed: 'NO ROUTE', waiting: 'WAITING', running: 'RUNNING', holding: 'HOLDING', no_signal: 'NO SIGNAL', format_mismatch: 'FORMAT?',
};

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (label: string, attrs: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" ${attrs} title="${esc(title)}">${esc(label)}</button>`;
/** A dot-matrix screen; `click`: it opens the keyboard. */
const screen = (attrs: string, title: string, click = false) =>
  `<span class="dm-name vms-scr${click ? ' vms-click' : ''}" ${attrs}${click ? ' role="button" tabindex="0"' : ''} title="${esc(title)}"></span>`;
/** A readout group: its engraved title and its screen. */
const readout = (title: string, attr: string, tip: string) => `<div class="wbs-mod-grp" data-title="${title}">${screen(attr, tip)}</div>`;
/** The settings under the bottom screw: the address of the module's mxl-scopes. */
const cfg = (id: string) => `<div class="vms-cfg" hidden>
    <div class="wbs-mod-grp" data-title="SCOPES AT">${screen(`data-vms-addr="${id}"`, 'the mxl-scopes this module reads: click to type its address (host:port)', true)}</div>
  </div>
  <button type="button" class="vms-screw" data-vms-screw aria-pressed="false" title="the settings: the scope's address"><i class="wbs-screw"></i></button>`;

/** The HTML of the bucket. Why: drawn once; `paint` fills the screens and rings from each answer. */
function html(): string {
  const x775 = `<section class="wbs-mod vms-mod" data-vms-mod="meter" data-rack-units="2" style="--rack-units:2" aria-label="X775 VIDEO INPUT METER">
    ${top('X775')}
    <div class="vms-main">
      <div class="vms-cols">
        <div class="vms-col">
          ${stepHtml('SOURCE', 'm-source', 'X775 SOURCE')}
          ${readout('INPUT', 'data-vms-mstate', 'the input: its state, then its format')}
          ${stepHtml('SENS', 'm-sens', 'X775 SENS: the jump of the average luma that counts as an edit', true)}
          <div class="wbs-keys" style="--wbs-keys:1">${key('RESET', 'data-vms-reset', 'RESET: EDITS, TEMPO, LOW and HIGH start again')}</div>
        </div>
        <div class="vms-col">
          ${readout('AVG LUMA', 'data-vms-avg', 'the average luma of the picture, % (0 = black, 100 = white)')}
          ${readout('LOW · HIGH', 'data-vms-lohi', 'the lowest and highest average luma since RESET, %')}
          ${readout('EDITS', 'data-vms-edits', 'the cuts counted since RESET')}
          ${readout('EDIT TEMPO', 'data-vms-tempo', 'cuts a minute, over the last 40')}
          ${readout('LEGAL', 'data-vms-legal', 'the share of samples below black (64) and above white (940), %')}
        </div>
      </div>
    </div>
    ${cfg('meter')}
    <div class="wbs-mod-does">VIDEO INPUT METER</div>
  </section>`;
  const x776 = `<section class="wbs-mod vms-mod" data-vms-mod="scope" aria-label="X776 SCOPE SETUP">
    ${top('X776')}
    <div class="vms-main">
      ${stepHtml('SOURCE', 's-source', 'X776 SOURCE')}
      ${stepHtml('MODE', 's-mode', 'X776 MODE')}
      <div class="wbs-keys" style="--wbs-keys:1">${key('SPLIT', 'data-vms-split', 'SPLIT: the vectorscope beside the mode')}</div>
      ${readout('STATE', 'data-vms-sstate', 'the scope\'s input: its state, then its format')}
    </div>
    ${cfg('scope')}
    <div class="wbs-mod-does">SCOPE SETUP</div>
  </section>`;
  return `<div class="wbs-bay vms-bay">${x775}${x776}</div>`;
}

/** A number on a screen: one decimal, or dashes for none. */
const num = (v: number | null | undefined, unit = '') => (v == null ? '--' : `${v.toFixed(1)}${unit}`);

/** The face of the VIDEO MEASURE bucket. */
class VideoMeasure {
  private root!: HTMLElement;
  /** until when a module's refusal stays on its state screen (ms) */
  private refused: Record<string, number> = {};

  constructor(private stage: HTMLElement) {}

  mount(): void {
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.vms-bay')!;
    this.root.addEventListener('click', (e) => this.click(e));
    this.root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).matches('[role="button"]')) this.click(e); });
    vmeasure.onChange(() => this.paint());
    new ShownTimer(POLL_MS, () => vmeasure.poll()).watch(this.root);
    this.paint();
  }

  private q<T extends Element = HTMLElement>(s: string): T | null { return this.root.querySelector<T>(s); }
  private qa<T extends Element = HTMLElement>(s: string): T[] { return [...this.root.querySelectorAll<T>(s)]; }

  /** The screen a module's faults show on. */
  private statusOf(mod: 'meter' | 'scope'): HTMLElement | null {
    return this.q(mod === 'meter' ? '[data-vms-mstate]' : '[data-vms-sstate]');
  }

  /** Sends a body; a refusal stays on the module's state screen for a few seconds. */
  private send(mod: 'meter' | 'scope', body: Record<string, unknown>): void {
    void vmeasure.set(body).then((err) => {
      if (!err) return;
      this.refused[mod] = Date.now() + 4000;
      setDotAlarm(this.statusOf(mod), `REFUSED: ${err}`, COLS);
    });
  }

  /** The states of ring `id`. */
  private opts(id: string, s: VmeasureState): StepOpt[] {
    if (id === 'm-sens') return SENS.map((x) => [String(x), `SENS ${x} %`, `a jump of ${x} % of luma is an edit`, [`SENS ${x}`]] as const);
    if (id === 's-mode') return s.scope.modes.map((m) => [m, (MODE_WORDS[m] ?? [m, ''])!.join(' ').trim(), m, MODE_WORDS[m] ?? [m.toUpperCase()]] as const);
    const cur = id === 'm-source' ? s.meter : s.scope;
    const o: StepOpt[] = [['', 'NONE', 'unrouted', ['NONE', '']], ...s.sources.map((f) => [f.flow_id, f.label, `${f.flow_id} (domain ${f.domain_id})`, [fitDots(f.label.toUpperCase(), COLS), 'VIDEO']] as const)];
    // routed by someone else to a flow not in the list: still shown
    if (cur.source && !s.sources.some((f) => f.flow_id === cur.source)) o.push([cur.source, cur.source_label || cur.source, cur.source, [fitDots((cur.source_label || cur.source).toUpperCase(), COLS), 'ROUTED']]);
    return o;
  }

  /** Handles a click (or Enter / Space) anywhere in the bucket. */
  private click(e: Event): void {
    const s = vmeasure.s;
    if (stepScreenClick(e, (grp) => (s ? this.opts(grp.dataset.step!, s) : undefined), (grp, v) => ({ 'vms-ring': grp.dataset.step!, 'vms-val': v }))) return;
    const t = (e.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
    if (!t) return;
    const d = t.dataset;
    if (d.vmsScrew !== undefined) {
      const m = t.closest<HTMLElement>('.vms-mod')!;
      const open = !m.classList.contains('vms-cfg-open');
      m.classList.toggle('vms-cfg-open', open);
      m.querySelector<HTMLElement>('.vms-cfg')!.hidden = !open;
      m.querySelector<HTMLElement>('.vms-main')!.hidden = open;
      t.setAttribute('aria-pressed', String(open));
      return;
    }
    if (!s) return;
    if (d.vmsRing && d.vmsVal !== undefined) {
      const v = d.vmsVal;
      if (d.vmsRing === 'm-source') this.send('meter', { meter: { source: v } });
      else if (d.vmsRing === 'm-sens') this.send('meter', { meter: { sens: +v } });
      else if (d.vmsRing === 's-source') this.send('scope', { scope: { source: v } });
      else if (d.vmsRing === 's-mode') this.send('scope', { scope: { mode: v } });
      return;
    }
    if (d.vmsReset !== undefined) { this.send('meter', { meter: { reset: true } }); return; }
    if (d.vmsSplit !== undefined) { this.send('scope', { scope: { layout: s.scope.layout === 'split' ? 'single' : 'split' } }); return; }
    if (d.vmsAddr) {
      const id = d.vmsAddr as 'meter' | 'scope';
      openDotKeyboard({ title: `${s[id].model} SCOPES AT (HOST:PORT)`, value: s[id].base.replace(/^https?:\/\//, ''), max: 40, done: (v) => {
        if (v) this.send(id, { [id]: { base: `http://${v.replace(/^https?:\/\//i, '').toLowerCase()}` } });
      } });
    }
  }

  /** Puts the state of an input on its screen: a dot alarm when the scope does not answer or has no picture. */
  private state(mod: 'meter' | 'scope', online: boolean, error: string, base: string, state: string, format: string): void {
    const el = this.statusOf(mod);
    if ((this.refused[mod] ?? 0) > Date.now()) return;
    if (!online) { setDotAlarm(el, `NO SCOPE: ${error || 'the mxl-scopes does not answer'} (${base})`, COLS); return; }
    if (state === 'no_signal' || state === 'format_mismatch') { setDotAlarm(el, `${STATE_WORDS[state]}: the scope's input`, COLS); return; }
    clearDotAlarm(el);
    // the format on two rows: the raster, then the rate ("1080P" / "59.94")
    const f = format.toUpperCase().replace(/^(\d+[PI])/, '$1 ');
    setDotName(el, state === 'running' && format ? f : STATE_WORDS[state] ?? (state.toUpperCase() || '--'), COLS, state === 'running' ? 'green' : 'red', 2);
  }

  /** Paints everything from the last answer. */
  private paint(): void {
    const s = vmeasure.s;
    this.root.classList.toggle('vms-off', !s);
    this.qa<HTMLButtonElement>('button:not([data-vms-screw])').forEach((b) => { b.disabled = !s; });
    if (!s) {
      for (const m of ['meter', 'scope'] as const) { clearDotAlarm(this.statusOf(m)); setDotName(this.statusOf(m), vmeasure.tap === false ? 'NO TAP' : '', COLS, 'red'); }
      return;
    }
    const m = s.meter, c = s.scope;
    this.qa('.dm-step').forEach((grp) => {
      const id = grp.dataset.step!;
      const cur = id === 'm-source' ? m.source : id === 'm-sens' ? String(SENS.reduce((a, b) => (Math.abs(b - m.sens) < Math.abs(a - m.sens) ? b : a))) : id === 's-source' ? c.source : c.mode;
      const live = id.startsWith('m') ? m.state === 'running' : c.state === 'running';
      paintStep(grp, this.opts(id, s), cur, (v) => ({ 'vms-ring': id, 'vms-val': v }), live);
    });
    // X775: the readouts, green while the picture runs
    this.state('meter', m.online, m.error, m.base, m.state, m.format);
    const run = m.online && m.state === 'running';
    const ink = run ? 'green' : 'red';
    setDotName(this.q('[data-vms-avg]'), m.avg_luma == null ? (m.online && run ? 'NO LUMA' : '--') : `${num(m.avg_luma)}%`, COLS, ink);
    setDotName(this.q('[data-vms-lohi]'), `${num(m.low)} ${num(m.high)}`, COLS, 'red', 2);
    setDotName(this.q('[data-vms-edits]'), String(m.edits), COLS, ink);
    setDotName(this.q('[data-vms-tempo]'), `${m.edit_tempo.toFixed(1)}/MIN`, COLS, ink);
    setDotName(this.q('[data-vms-legal]'), `${num(m.below_pct)} ${num(m.above_pct)}`, COLS, 'red', 2);
    // X776
    this.state('scope', c.online, c.error, c.base, c.state, c.format);
    const split = c.layout === 'split';
    this.qa('[data-vms-split]').forEach((b) => { b.classList.toggle('active', split); b.setAttribute('aria-pressed', String(split)); });
    for (const id of ['meter', 'scope'] as const) setDotName(this.q(`[data-vms-addr="${id}"]`), s[id].base.replace(/^https?:\/\//, '').toUpperCase(), COLS, 'red', 2, 'left', 'chars');
  }
}

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  new VideoMeasure(stage).mount();
}
