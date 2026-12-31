/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VIDEO MEASURE bucket (MXL (Media eXchange Layer) VIDEO, XTM.WBSps.ca#205): numbers, not pictures. No scope trace and no picture here:
 * the mxl-scopes keep their own (to the MULTIVIEWER). The Tap (apps/x-vmeasure) reads their Prometheus metrics,
 * counts the edits and routes them over NMOS (Networked Media Open Specifications) IS-05; this face shows dot-matrix readouts and sends keys.
 *
 *   X775 VIDEO INPUT METER (2 wide)   SOURCE ring, the input's FORMAT, SENS ring, RESET; `AVG` LUMA (%), LOW / HIGH,
 *                                     EDITS, EDIT TEMPO (cuts a minute), LEGAL (below 0 % / above 100 %)
 *   X776 SCOPE SETUP                  SOURCE ring, MODE ring (luma, parades, overlays, vectorscope), SPLIT, STATE
 *   X777 VIDEO SIGNAL PROBE (2 wide)  a lamp and a HOLD ring for BLACK, FREEZE and LOSS of the X775's picture, BLACK
 *                                     LEVEL and RETURN rings, and one list of the video and audio alarms
 *
 * The bottom screw of the X775 and X776 opens its settings: the address of its mxl-scopes. Control elements after SPOG (Like.audio SPOG)'s
 * meter-input (LikeDotAudio/APK.softapp.SPOG: avg_luma, edits, edit_tempo, SENS) and the mxl-scopes' own settings.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { vmeasure, type VmeasureState } from './vmeasure';
import './video-measure.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (the address, #vmeasure), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'vmeasure', title: 'VIDEO MEASURE', order: 130 };

/** The poll period while shown (milliseconds): the Tap reads the metrics each 200 milliseconds. */
const POLL_MILLISECONDS = 250;
/** The width of the module screens, in characters. */
const COLUMNS = 8;
/** The SENS steps, % of luma. */
const SENS = [2, 4, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50];
/** The HOLD and RETURN steps of the X777, seconds. */
const SECONDS = [0, 1, 2, 3, 4, 5, 10, 20, 30, 60];
/** The BLACK LEVEL steps of the X777, % of luma. */
const BLACK_LEVELS = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20];
/** The conditions of the X777, and what each means. */
const CONDITIONS = [
  ['black', 'BLACK', 'the average luma is below BLACK LEVEL'],
  ['freeze', 'FREEZE', 'the multiviewer says the picture does not change'],
  ['loss', 'LOSS', 'the video flow does not advance'],
] as const;
/** The alarms of the list that have a screen of their own. */
const LISTED = 3;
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
const key = (label: string, attributes: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
/** A dot-matrix screen; `click`: it opens the keyboard. */
const screen = (attributes: string, title: string, click = false) =>
  `<span class="dm-name vms-scr${click ? ' vms-click' : ''}" ${attributes}${click ? ' role="button" tabindex="0"' : ''} title="${escapeMarkup(title)}"></span>`;
/** A readout group: its engraved title and its screen. */
const readout = (title: string, attribute: string, tip: string) => `<div class="wbs-mod-grp" data-title="${title}">${screen(attribute, tip)}</div>`;
/** The settings under the bottom screw: the address of the module's mxl-scopes. */
const settingKey = (id: string) => `<div class="vms-cfg" hidden>
    <div class="wbs-mod-grp" data-title="SCOPES AT">${screen(`data-vms-addr="${id}"`, 'the mxl-scopes this module reads: click to type its address (host:port)', true)}</div>
  </div>
  <button type="button" class="vms-screw" data-vms-screw aria-pressed="false" title="the settings: the scope's address"><i class="wbs-screw"></i></button>`;

/** The HTML (HyperText Markup Language) of the bucket. Why: drawn once; `paint` fills the screens and rings from each answer. */
function html(): string {
  const panelX775 = `<section class="wbs-mod vms-mod" data-vms-mod="meter" data-rack-units="2" style="--rack-units:2" aria-label="X775 VIDEO INPUT METER">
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
          ${readout('EDITS · EST', 'data-vms-edits', 'ESTIMATE: cuts counted since RESET from jumps of the average luma; dissolves, and cuts between pictures of equal brightness, are missed')}
          ${readout('TEMPO · EST', 'data-vms-tempo', 'ESTIMATE: cuts a minute over the last 40, from the estimated EDITS')}
          ${readout('LEGAL', 'data-vms-legal', 'the share of samples below black (64) and above white (940), %')}
        </div>
      </div>
    </div>
    ${settingKey('meter')}
    <div class="wbs-mod-does">VIDEO INPUT METER</div>
  </section>`;
  const panelX776 = `<section class="wbs-mod vms-mod" data-vms-mod="scope" aria-label="X776 SCOPE SETUP">
    ${top('X776')}
    <div class="vms-main">
      ${stepHtml('SOURCE', 's-source', 'X776 SOURCE')}
      ${stepHtml('MODE', 's-mode', 'X776 MODE')}
      <div class="wbs-keys" style="--wbs-keys:1">${key('SPLIT', 'data-vms-split', 'SPLIT: the vectorscope beside the mode')}</div>
      ${readout('STATE', 'data-vms-sstate', 'the scope\'s input: its state, then its format')}
    </div>
    ${settingKey('scope')}
    <div class="wbs-mod-does">SCOPE SETUP</div>
  </section>`;
  const condition = ([name, label, means]: (typeof CONDITIONS)[number]) => `<div class="vms-condition">
    <span class="ir-lamp ir-lamp-red" data-vms-lamp="${name}" title="${label}: ${means}"><i></i>${label}</span>
    ${stepHtml('HOLD', `p-${name}`, `X777 ${label} HOLD: the time before the alarm`, true)}
  </div>`;
  const panelX777 = `<section class="wbs-mod vms-mod" data-vms-mod="probe" data-rack-units="2" style="--rack-units:2" aria-label="X777 VIDEO SIGNAL PROBE">
    ${top('X777')}
    <div class="vms-main">
      <div class="vms-cols">
        <div class="vms-col">${CONDITIONS.map(condition).join('')}</div>
        <div class="vms-col">
          ${stepHtml('BLACK LEVEL', 'p-level', 'X777 BLACK LEVEL: a darker average luma is black', true)}
          ${stepHtml('RETURN', 'p-return', 'X777 RETURN: the clear time before an alarm ends', true)}
          ${readout('ALARMS', 'data-vms-count', 'the video and audio alarms now')}
          ${Array.from({ length: LISTED }, (_, number) => screen(`data-vms-alarm="${number}"`, 'an alarm: its source, then its condition')).join('')}
        </div>
      </div>
    </div>
    <div class="wbs-mod-does">VIDEO SIGNAL PROBE</div>
  </section>`;
  return `<div class="wbs-bay vms-bay">${panelX775}${panelX776}${panelX777}</div>`;
}

/** A number on a screen: one decimal, or dashes for none. */
const numberText = (value: number | null | undefined, unit = '') => (value == null ? '--' : `${value.toFixed(1)}${unit}`);

/** A module of the bay. */
type ModuleName = 'meter' | 'scope' | 'probe';

/** The face of the VIDEO MEASURE bucket. */
class VideoMeasure {
  private root!: HTMLElement;
  /** until when a module's refusal stays on its state screen (milliseconds) */
  private refused: Record<string, number> = {};

  constructor(private stage: HTMLElement) {}

  mount(): void {
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.vms-bay')!;
    this.root.addEventListener('click', (domEvent) => this.click(domEvent));
    this.root.addEventListener('keydown', (domEvent) => { if ((domEvent.key === 'Enter' || domEvent.key === ' ') && (domEvent.target as HTMLElement).matches('[role="button"]')) this.click(domEvent); });
    vmeasure.onChange(() => this.paint());
    new ShownTimer(POLL_MILLISECONDS, () => vmeasure.poll()).watch(this.root);
    this.paint();
  }

  private query<ElementType extends Element = HTMLElement>(state: string): ElementType | null { return this.root.querySelector<ElementType>(state); }
  private qa<ElementType extends Element = HTMLElement>(state: string): ElementType[] { return [...this.root.querySelectorAll<ElementType>(state)]; }

  /** The screen a module's faults show on. */
  private statusOf(moduleName: ModuleName): HTMLElement | null {
    return this.query({ meter: '[data-vms-mstate]', scope: '[data-vms-sstate]', probe: '[data-vms-count]' }[moduleName]);
  }

  /** Sends a body; a refusal stays on the module's state screen for a few seconds. */
  private send(moduleName: ModuleName, body: Record<string, unknown>): void {
    void vmeasure.set(body).then((failure) => {
      if (!failure) return;
      this.refused[moduleName] = Date.now() + 4000;
      setDotAlarm(this.statusOf(moduleName), `REFUSED: ${failure}`, COLUMNS);
    });
  }

  /** The states of ring `id`. */
  private options(id: string, state: VmeasureState): StepOption[] {
    if (id === 'm-sens') return SENS.map((level) => [String(level), `SENS ${level} %`, `a jump of ${level} % of luma is an edit`, [`SENS ${level}`]] as const);
    if (id === 'p-level') return BLACK_LEVELS.map((level) => [String(level), `BLACK LEVEL ${level} %`, `an average luma below ${level} % is black`, [`< ${level} %`]] as const);
    if (id.startsWith('p-')) return SECONDS.map((seconds) => [String(seconds), `${seconds} S`, `${seconds} seconds`, [`${seconds} S`]] as const);
    if (id === 's-mode') return state.scope.modes.map((mode) => [mode, (MODE_WORDS[mode] ?? [mode, ''])!.join(' ').trim(), mode, MODE_WORDS[mode] ?? [mode.toUpperCase()]] as const);
    const current = id === 'm-source' ? state.meter : state.scope;
    const options: StepOption[] = [['', 'NONE', 'unrouted', ['NONE', '']], ...state.sources.map((source) => [source.flow_id, source.label, `${source.flow_id} (domain ${source.domain_id})`, [fitDots(source.label.toUpperCase(), COLUMNS), 'VIDEO']] as const)];
    // routed by someone else to a flow not in the list: still shown
    if (current.source && !state.sources.some((source) => source.flow_id === current.source)) options.push([current.source, current.source_label || current.source, current.source, [fitDots((current.source_label || current.source).toUpperCase(), COLUMNS), 'ROUTED']]);
    return options;
  }

  /** Handles a click (or Enter / Space) anywhere in the bucket. */
  private click(domEvent: Event): void {
    const state = vmeasure.s;
    if (stepScreenClick(domEvent, (group) => (state ? this.options(group.dataset.step!, state) : undefined), (group, value) => ({ 'vms-ring': group.dataset.step!, 'vms-val': value }))) return;
    const target = (domEvent.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
    if (!target) return;
    const data = target.dataset;
    if (data.vmsScrew !== undefined) {
      const menu = target.closest<HTMLElement>('.vms-mod')!;
      const open = !menu.classList.contains('vms-cfg-open');
      menu.classList.toggle('vms-cfg-open', open);
      menu.querySelector<HTMLElement>('.vms-cfg')!.hidden = !open;
      menu.querySelector<HTMLElement>('.vms-main')!.hidden = open;
      target.setAttribute('aria-pressed', String(open));
      return;
    }
    if (!state) return;
    if (data.vmsRing && data.vmsVal !== undefined) {
      const value = data.vmsVal;
      if (data.vmsRing === 'm-source') this.send('meter', { meter: { source: value } });
      else if (data.vmsRing === 'm-sens') this.send('meter', { meter: { sens: +value } });
      else if (data.vmsRing === 's-source') this.send('scope', { scope: { source: value } });
      else if (data.vmsRing === 's-mode') this.send('scope', { scope: { mode: value } });
      else if (data.vmsRing === 'p-level') this.send('probe', { probe: { 'black_percent': +value } });
      else if (data.vmsRing === 'p-return') this.send('probe', { probe: { 'return_seconds': +value } });
      else if (data.vmsRing.startsWith('p-')) this.send('probe', { probe: { [`${data.vmsRing.slice(2)}_hold_seconds`]: +value } });
      return;
    }
    if (data.vmsReset !== undefined) { this.send('meter', { meter: { reset: true } }); return; }
    if (data.vmsSplit !== undefined) { this.send('scope', { scope: { layout: state.scope.layout === 'split' ? 'single' : 'split' } }); return; }
    if (data.vmsAddr) {
      const id = data.vmsAddr as 'meter' | 'scope';
      openDotKeyboard({ title: `${state[id].model} SCOPES AT (HOST:PORT)`, value: state[id].base.replace(/^https?:\/\//, ''), maximum: 40, done: (value) => {
        if (value) this.send(id, { [id]: { base: `http://${value.replace(/^https?:\/\//i, '').toLowerCase()}` } });
      } });
    }
  }

  /** Puts the state of an input on its screen: a dot alarm when the scope does not answer or has no picture. */
  private state(moduleName: 'meter' | 'scope', online: boolean, error: string, base: string, state: string, format: string): void {
    const element = this.statusOf(moduleName);
    if ((this.refused[moduleName] ?? 0) > Date.now()) return;
    if (!online) { setDotAlarm(element, `NO SCOPE: ${error || 'the mxl-scopes does not answer'} (${base})`, COLUMNS); return; }
    if (state === 'no_signal' || state === 'format_mismatch') { setDotAlarm(element, `${STATE_WORDS[state]}: the scope's input`, COLUMNS); return; }
    clearDotAlarm(element);
    // the format on two rows: the raster, then the rate ("1080P" / "59.94")
    const upper = format.toUpperCase().replace(/^(\d+[PI])/, '$1 ');
    setDotName(element, state === 'running' && format ? upper : STATE_WORDS[state] ?? (state.toUpperCase() || '--'), COLUMNS, state === 'running' ? 'green' : 'red', 2);
  }

  /** Paints the X777: its lamps, rings and the alarm list. */
  private paintProbe(state: VmeasureState): void {
    const probe = state.probe;
    if (!probe) {
      // a Tap older than the X777
      setDotName(this.statusOf('probe'), 'OLD TAP', COLUMNS, 'red');
      return;
    }
    const nearest = (steps: number[], value: number) => String(steps.reduce((first, second) => (Math.abs(second - value) < Math.abs(first - value) ? second : first)));
    this.qa('.dm-step').forEach((group) => {
      const id = group.dataset.step!;
      if (!id.startsWith('p-')) return;
      const current = id === 'p-level' ? nearest(BLACK_LEVELS, probe['black_percent']) : id === 'p-return' ? nearest(SECONDS, probe['return_seconds'])
        : nearest(SECONDS, probe[id.slice(2) as 'black']['hold_seconds']);
      paintStep(group, this.options(id, state), current, (value) => ({ 'vms-ring': id, 'vms-val': value }), !!probe.source);
    });
    for (const [name, label, means] of CONDITIONS) {
      const lamp = this.query(`[data-vms-lamp="${name}"]`)!;
      const { alarm, input } = probe[name];
      lamp.classList.toggle('lit', alarm);
      lamp.classList.toggle('vms-blind', input === null);
      const blind = !probe.source ? 'no source on the X775' : name === 'freeze' && !probe.multiviewer ? 'no multiviewer input carries this source' : 'nothing can tell now';
      lamp.title = `${label}: ${means}${input === null ? ` (${blind})` : ''}`;
    }
    if ((this.refused.probe ?? 0) <= Date.now()) {
      clearDotAlarm(this.statusOf('probe'));
      setDotName(this.statusOf('probe'), probe['alarm_count'] ? `${probe['alarm_count']} NOW` : 'NONE', COLUMNS, probe['alarm_count'] ? 'red' : 'green');
    }
    this.qa('[data-vms-alarm]').forEach((line, number) => {
      const alarm = probe.alarms[number];
      const words = alarm ? alarm.condition.replace(/_/g, ' ').toUpperCase() : '';
      setDotName(line, alarm ? `${alarm.source.toUpperCase()} ${words}` : '', COLUMNS, 'red', 2);
      line.title = alarm ? `${alarm.medium.toUpperCase()} alarm: ${alarm.source} ${words}` : 'an alarm: its source, then its condition';
    });
  }

  /** Paints everything from the last answer. */
  private paint(): void {
    const state = vmeasure.s;
    this.root.classList.toggle('vms-off', !state);
    this.qa<HTMLButtonElement>('button:not([data-vms-screw])').forEach((button) => { button.disabled = !state; });
    if (!state) {
      this.qa('[data-vms-lamp]').forEach((lamp) => lamp.classList.remove('lit'));
      this.qa('[data-vms-alarm]').forEach((line) => setDotName(line, '', COLUMNS, 'red', 2));
      for (const moduleName of ['meter', 'scope', 'probe'] as const) { clearDotAlarm(this.statusOf(moduleName)); setDotName(this.statusOf(moduleName), vmeasure.tap === false ? 'NO TAP' : '', COLUMNS, 'red'); }
      return;
    }
    const mode = state.meter, scope = state.scope;
    this.qa('.dm-step').forEach((group) => {
      const id = group.dataset.step!;
      if (id.startsWith('p-')) return;
      const current = id === 'm-source' ? mode.source : id === 'm-sens' ? String(SENS.reduce((first, second) => (Math.abs(second - mode.sens) < Math.abs(first - mode.sens) ? second : first))) : id === 's-source' ? scope.source : scope.mode;
      const live = id.startsWith('m') ? mode.state === 'running' : scope.state === 'running';
      paintStep(group, this.options(id, state), current, (value) => ({ 'vms-ring': id, 'vms-val': value }), live);
    });
    // X775: the readouts, green while the picture runs
    this.state('meter', mode.online, mode.error, mode.base, mode.state, mode.format);
    const run = mode.online && mode.state === 'running';
    const ink = run ? 'green' : 'red';
    setDotName(this.query('[data-vms-avg]'), mode.avg_luma == null ? (mode.online && run ? 'NO LUMA' : '--') : `${numberText(mode.avg_luma)}%`, COLUMNS, ink);
    setDotName(this.query('[data-vms-lohi]'), `${numberText(mode.low)} ${numberText(mode.high)}`, COLUMNS, 'red', 2);
    setDotName(this.query('[data-vms-edits]'), String(mode.edits), COLUMNS, ink);
    setDotName(this.query('[data-vms-tempo]'), `${mode.edit_tempo.toFixed(1)}/MIN`, COLUMNS, ink);
    setDotName(this.query('[data-vms-legal]'), `${numberText(mode.below_pct)} ${numberText(mode.above_pct)}`, COLUMNS, 'red', 2);
    this.paintProbe(state);
    // X776
    this.state('scope', scope.online, scope.error, scope.base, scope.state, scope.format);
    const split = scope.layout === 'split';
    this.qa('[data-vms-split]').forEach((button) => { button.classList.toggle('active', split); button.setAttribute('aria-pressed', String(split)); });
    for (const id of ['meter', 'scope'] as const) setDotName(this.query(`[data-vms-addr="${id}"]`), state[id].base.replace(/^https?:\/\//, '').toUpperCase(), COLUMNS, 'red', 2, 'left', 'chars');
  }
}

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  new VideoMeasure(stage).mount();
}
