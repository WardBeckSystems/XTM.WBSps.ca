/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The GRAPHICS bucket (MXL (Media eXchange Layer) VIDEO, XTM.WBSps.ca#202): graphics on air, driven as keys. Control only: no picture, no
 * preview. The Tap (apps/x-gfx) drives three mxl-browser-sources over their HTTP (HyperText Transfer Protocol) API (Application Programming Interface); this face sends keys.
 *
 *   X770 `CG` (2 wide)             TEMPLATE ring (the browser source's OGraf library), LAYER ring 1-8, FIELD ring (the
 *                                graphic's own fields) and its TEXT on yellow dots (click: the dot keyboard), TAKE /
 *                                NEXT / CLEAR, the ON AIR lamp, the layer's STATE
 *   X771 CLOCK / TIMER `GFX`       the time it shows, FACE / ZONE / STYLE rings, TIMER A / B RUN (the UP/DOWN TIMERs'
 *                                RUN), PAGE (puts the Tap's clock page in its browser source) and its lamp
 *   X772 PROMPTER (2 wide)       SCRIPT ring with its name on yellow dots (click: rename) and NEW, SIZE ring, SPEED
 *                                (orange knob: a time), PLAY, MIRROR, UPPER, HOME, the LINE read, PAGE and its lamp
 *
 * Each module's bottom screw opens its settings: the address of its browser source and, for the pages, the address
 * the browser source reaches this Tap at. Control elements after SPOG (Like.audio SPOG)'s graphics-engine, clock, timer, chronos and
 * prompter editors (LikeDotAudio/APK.softapp.SPOG); none of their drawing.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefinitions } from '../../../src/modules/insert-panel';
import { graphics, type GraphicsState } from './gfx';
import { openScriptBox } from './script-box';
import './graphics.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (the address, #graphics), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'gfx', title: 'GRAPHICS', order: 100 };

/** The poll period while shown (milliseconds). */
const POLL_MILLISECONDS = 250;
/** The width of the module screens, in characters. */
const COLUMNS = 8;

/** The words of the FACE ring (pages/clock.html draws the same). */
const FACE_WORDS: Record<string, [string, string]> = {
  clock: ['CLOCK', ''], 'timer-a': ['TIMER A', ''], 'timer-b': ['TIMER B', ''], 'clock-a': ['CLOCK', '+ TIMER A'], 'a-b': ['TIMER A', '+ B'],
};
/** The words of the STYLE ring. */
const STYLE_WORDS: Record<string, [string, string]> = {
  'bug-tr': ['BUG', 'TOP RT'], 'bug-tl': ['BUG', 'TOP LT'], lower: ['LOWER', 'THIRD'], full: ['FULL', 'SCREEN'],
};

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (label: string, attributes: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
/** A dot-matrix screen; `click`: it opens something (the keyboard). */
const screen = (attributes: string, title: string, click = false) =>
  `<span class="dm-name gfx-scr${click ? ' gfx-click' : ''}" ${attributes}${click ? ' role="button" tabindex="0"' : ''} title="${escapeMarkup(title)}"></span>`;
/** A lamp: an IS-07 tally (lights with `lit`). */
const lamp = (attributes: string, label: string, colour: 'red' | 'green') => `<span class="ir-lamp ir-lamp-${colour}" ${attributes}><i></i>${label}</span>`;
/** The settings under the bottom screw: the address of the module's browser source (and the Tap's, for a page). */
const settingKey = (id: string, page: boolean) => `<div class="gfx-cfg" hidden>
    <div class="wbs-mod-grp" data-title="BROWSER SOURCE">${screen(`data-gfx-addr="${id}"`, 'the mxl-browser-source this module drives: click to type its address (host:port)', true)}</div>
    ${page ? `<div class="wbs-mod-grp" data-title="TAP AT">${screen('data-gfx-addr="tap"', 'the address the browser source loads this Tap\'s pages from: click to type it', true)}</div>` : ''}
  </div>
  <button type="button" class="gfx-screw" data-gfx-screw aria-pressed="false" title="the settings: the browser source's address"><i class="wbs-screw"></i></button>`;

/** The HTML (HyperText Markup Language) of the bucket. Why: drawn once; `paint` sets the lamps, screens, rings and knobs from each answer. */
function html(): string {
  const panelX770 = `<section class="wbs-mod gfx-mod" data-gfx-mod="cg" data-rack-units="2" style="--rack-units:2" aria-label="X770 CG">
    ${top('X770')}
    <div class="gfx-main">
      <div class="gfx-cols">
        <div class="gfx-col">${stepHtml('TEMPLATE', 'cg-template', 'X770 TEMPLATE')}${stepHtml('LAYER', 'cg-layer', 'X770 LAYER', true)}
          <div class="wbs-mod-grp" data-title="STATE">${screen('data-gfx-cgstate', 'what the layer holds')}</div></div>
        <div class="gfx-col">${stepHtml('FIELD', 'cg-field', 'X770 FIELD')}
          <div class="wbs-mod-grp" data-title="TEXT">${screen('data-gfx-text', 'the text of the field: click to type it', true)}</div></div>
      </div>
      <div class="wbs-mod-grp gfx-row" data-title="ON AIR">
        <div class="wbs-keys" style="--wbs-keys:3">${key('TAKE', 'data-gfx-act="take"', 'TAKE: the template with its text goes on air (on air: the new text goes in)')}${key('NEXT', 'data-gfx-act="next"', 'NEXT: the next step of the graphic')}${key('CLEAR', 'data-gfx-act="clear"', 'CLEAR: off air; again: the layer is freed')}</div>
        ${lamp('data-gfx-lamp="onair"', 'ON AIR', 'red')}
      </div>
    </div>
    ${settingKey('cg', false)}
    <div class="wbs-mod-does">CG · OGRAF</div>
  </section>`;
  const panelX771 = `<section class="wbs-mod gfx-mod" data-gfx-mod="clock" aria-label="X771 CLOCK TIMER GFX">
    ${top('X771')}
    <div class="gfx-main">
      <div class="wbs-mod-grp" data-title="SHOWS">${screen('data-gfx-clocknow', 'the time the graphic shows now')}</div>
      ${stepHtml('FACE', 'clock-face', 'X771 FACE')}${stepHtml('ZONE', 'clock-zone', 'X771 ZONE')}${stepHtml('STYLE', 'clock-style', 'X771 STYLE')}
      <div class="wbs-mod-grp" data-title="UDT RUN"><div class="wbs-keys" style="--wbs-keys:2">${key('TIMER A', 'data-gfx-timer="A"', 'RUN / STOP the UP/DOWN TIMER A')}${key('TIMER B', 'data-gfx-timer="B"', 'RUN / STOP the UP/DOWN TIMER B')}</div></div>
      <div class="wbs-mod-grp gfx-row" data-title="OUTPUT">
        <div class="wbs-keys" style="--wbs-keys:1">${key('PAGE', 'data-gfx-page="clock"', 'PAGE: the browser source shows this Tap\'s clock page')}</div>
        ${lamp('data-gfx-lamp="clock"', 'PAGE', 'green')}
      </div>
    </div>
    ${settingKey('clock', true)}
    <div class="wbs-mod-does">CLOCK / TIMER GFX</div>
  </section>`;
  const panelX772 = `<section class="wbs-mod gfx-mod" data-gfx-mod="prompter" data-rack-units="2" style="--rack-units:2" aria-label="X772 PROMPTER">
    ${top('X772')}
    <div class="gfx-main">
      <div class="gfx-cols">
        <div class="gfx-col">
          <div class="wbs-mod-grp" data-title="NAME">${screen('data-gfx-name', 'the script\'s name: click to type it', true)}</div>
          ${stepHtml('SCRIPT', 'pr-script', 'X772 SCRIPT')}
          <div class="wbs-keys" style="--wbs-keys:2">${key('NEW', 'data-gfx-new', 'NEW: a new script (type its name); LOAD brings its text')}${key('LOAD', 'data-gfx-load', 'LOAD: paste the text of this script, or read it from a text file')}</div>
          ${stepHtml('SIZE', 'pr-size', 'X772 SIZE', true)}
        </div>
        <div class="gfx-col">
          <div class="wbs-mod-grp gfx-knob-grp" data-title="SPEED">
            <span class="ir-knob gfx-knob" data-gfx-knob="speed" tabindex="0" role="slider" aria-label="X772 SPEED" title="SPEED: px a second at 1080 lines"></span>
            ${screen('data-gfx-speed', 'the speed, px a second')}
          </div>
          <div class="wbs-mod-grp" data-title="LINE">${screen('data-gfx-line', 'the line being read, of the lines of the script')}</div>
        </div>
      </div>
      <div class="wbs-mod-grp" data-title="READ"><div class="wbs-keys" style="--wbs-keys:4">${key('PLAY', 'data-gfx-pr="play"', 'PLAY: the script runs up at SPEED')}${key('MIRROR', 'data-gfx-pr="mirror"', 'MIRROR: left to right, for the glass')}${key('UPPER', 'data-gfx-pr="uppercase"', 'UPPER: all capitals')}${key('HOME', 'data-gfx-pr="home"', 'HOME: back to the top')}</div></div>
      <div class="wbs-mod-grp gfx-row" data-title="OUTPUT">
        <div class="wbs-keys" style="--wbs-keys:1">${key('PAGE', 'data-gfx-page="prompter"', 'PAGE: the browser source shows this Tap\'s prompter page (to the talent\'s monitor flow)')}</div>
        ${lamp('data-gfx-lamp="prompter"', 'PAGE', 'green')}
      </div>
    </div>
    ${settingKey('prompter', true)}
    <div class="wbs-mod-does">PROMPTER</div>
  </section>`;
  return `<div class="wbs-bay gfx-bay">${panelX770}${panelX771}${panelX772}</div>`;
}

/** The SPEED knob's range. */
const SPEED: KnobRange = { minimum: 0, maximum: 300, step: 5 };

/** The time in `IANA` `zone` ("local": this computer's), `HH`:`MM`:SS. Why: the SHOWS readout of the X771. */
function timeIn(zone: string): string {
  const format: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' };
  if (zone !== 'local') format.timeZone = zone;
  try { return new Intl.DateTimeFormat('en-GB', format).format(new Date()); } catch { return new Date().toISOString().slice(11, 19); }
}

/** The face of the GRAPHICS bucket: draws once, paints each answer, sends the keys. */
class Graphics {
  private root!: HTMLElement;
  /** the knob being turned (its paint waits) */
  private turning = false;
  /** until when a module's refusal stays on its status screen (milliseconds, Date.now()) */
  private refused: Record<string, number> = {};

  constructor(private stage: HTMLElement) {}

  mount(): void {
    installKnobDefinitions();
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.gfx-bay')!;
    this.root.addEventListener('click', (domEvent) => this.click(domEvent));
    this.root.addEventListener('keydown', (domEvent) => { if ((domEvent.key === 'Enter' || domEvent.key === ' ') && (domEvent.target as HTMLElement).matches('[role="button"]')) this.click(domEvent); });
    this.root.addEventListener('pointerdown', (domEvent) => this.drag(domEvent));
    this.root.addEventListener('wheel', (domEvent) => this.wheel(domEvent), { passive: false });
    graphics.onChange(() => this.paint());
    new ShownTimer(POLL_MILLISECONDS, () => graphics.poll()).watch(this.root);
    new ShownTimer(1000, () => this.clockNow()).watch(this.root);
    this.paint();
  }

  private query<ElementType extends Element = HTMLElement>(state: string): ElementType | null { return this.root.querySelector<ElementType>(state); }
  private qa<ElementType extends Element = HTMLElement>(state: string): ElementType[] { return [...this.root.querySelectorAll<ElementType>(state)]; }

  /** Sends a body; a refusal shows on the module's status screen as an alarm. */
  private send(moduleName: 'cg' | 'clock' | 'prompter', body: Record<string, unknown>): void {
    void graphics.set(body).then((failure) => {
      if (!failure) return;
      this.refused[moduleName] = Date.now() + 4000; // long enough to read; the next polls leave it
      setDotAlarm(this.statusOf(moduleName), `REFUSED: ${failure}`, COLUMNS);
    });
  }

  /** The screen a module's faults show on. */
  private statusOf(moduleName: 'cg' | 'clock' | 'prompter'): HTMLElement | null {
    return this.query(moduleName === 'cg' ? '[data-gfx-cgstate]' : moduleName === 'clock' ? '[data-gfx-clocknow]' : '[data-gfx-line]');
  }

  /** The states of ring `id` from state `s`. */
  private options(id: string, state: GraphicsState): StepOption[] {
    const generator = state.cg, clock = state.clock, prompter = state.prompter;
    switch (id) {
      case 'cg-template': return generator.graphics.length ? generator.graphics.map((graphic) => [graphic.id, graphic.name, `${graphic.id}: ${graphic.steps} step(s)`, [fitDots(graphic.name.toUpperCase(), COLUMNS), graphic.steps > 1 ? `${graphic.steps} STEPS` : 'OGRAF']] as const) : [['', 'NO GRAPHICS', 'upload OGraf graphics to the browser source', ['NO', 'GRAPHICS']]];
      case 'cg-layer': return Array.from({ length: generator.layers }, (_, index) => [String(index + 1), `LAYER ${index + 1}`, index === generator.layers - 1 ? 'on top' : undefined, [`LAYER ${index + 1}`]] as const);
      case 'cg-field': return generator.fields.length ? generator.fields.map((field) => [field.key, field.label, field.key, [fitDots(field.label.toUpperCase(), COLUMNS), 'FIELD']] as const) : [['', 'NO FIELDS', 'the graphic has no text fields', ['NO', 'FIELDS']]];
      case 'clock-face': return clock.faces.map((field) => [field, (FACE_WORDS[field] ?? [field, ''])!.join(' ').trim(), undefined, FACE_WORDS[field] ?? [field.toUpperCase()]] as const);
      case 'clock-zone': return clock.zones.map((zone) => {
        const city = zone === 'local' ? 'LOCAL' : zone === 'UTC' ? 'UTC' : zone.split('/').pop()!.replace(/_/g, ' ').toUpperCase();
        return [zone, city, zone, [fitDots(city, COLUMNS), zone === 'local' || zone === 'UTC' ? 'TIME' : 'ZONE']] as const;
      });
      case 'clock-style': return clock.styles.map((st) => [st, (STYLE_WORDS[st] ?? [st, ''])!.join(' ').trim(), undefined, STYLE_WORDS[st] ?? [st.toUpperCase()]] as const);
      case 'pr-script': return prompter.scripts.map((name, index) => [name, name, undefined, [fitDots(name.toUpperCase(), COLUMNS), `${index + 1} OF ${prompter.scripts.length}`]] as const);
      case 'pr-size': return prompter.sizes.map((zone) => [String(zone), `SIZE ${zone}`, `${zone} px at 1080 lines`, [`SIZE ${zone}`]] as const);
      default: return [];
    }
  }

  /** The body a ring sends for state `v`. */
  private ringBody(id: string, value: string): ['cg' | 'clock' | 'prompter', Record<string, unknown>] {
    switch (id) {
      case 'cg-template': return ['cg', { cg: { template: value } }];
      case 'cg-layer': return ['cg', { cg: { layer: +value } }];
      case 'cg-field': return ['cg', { cg: { field: value } }];
      case 'clock-face': return ['clock', { clock: { face: value } }];
      case 'clock-zone': return ['clock', { clock: { zone: value } }];
      case 'clock-style': return ['clock', { clock: { style: value } }];
      case 'pr-script': return ['prompter', { prompter: { script: value } }];
      default: return ['prompter', { prompter: { size: +value } }];
    }
  }

  /** Handles a click (or Enter / Space) anywhere in the bucket. */
  private click(domEvent: Event): void {
    const state = graphics.s;
    if (stepScreenClick(domEvent, (group) => (state ? this.options(group.dataset.step!, state) : undefined), (group, value) => ({ 'gfx-ring': group.dataset.step!, 'gfx-val': value }))) return;
    const target = (domEvent.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
    if (!target) return;
    const data = target.dataset;
    if (data.gfxScrew !== undefined) {
      const menu = target.closest<HTMLElement>('.gfx-mod')!;
      const open = !menu.classList.contains('gfx-cfg-open');
      menu.classList.toggle('gfx-cfg-open', open);
      menu.querySelector<HTMLElement>('.gfx-cfg')!.hidden = !open;
      menu.querySelector<HTMLElement>('.gfx-main')!.hidden = open;
      target.setAttribute('aria-pressed', String(open));
      return;
    }
    if (!state) return;
    if (data.gfxRing && data.gfxVal !== undefined) {
      if (!data.gfxVal && (data.gfxRing === 'cg-template' || data.gfxRing === 'cg-field')) return;
      const [ring, body] = this.ringBody(data.gfxRing, data.gfxVal);
      this.send(ring, body);
      return;
    }
    if (data.gfxAct) { this.send('cg', { cg: { [data.gfxAct]: true } }); return; }
    if (data.gfxText !== undefined) {
      const field = state.cg.fields.find((field) => field.key === state.cg.field);
      if (!field) return;
      openDotKeyboard({ title: `X770 ${field.label.toUpperCase()}`, value: field.value, maximum: 64, words: state.cg.fields.map((field) => field.value).filter(Boolean), anyCase: true,
        done: (value) => this.send('cg', { cg: { value: value } }) });
      return;
    }
    if (data.gfxTimer) {
      const tm = state.clock.timers.find((timer) => timer.id === data.gfxTimer);
      this.send('clock', { clock: { timer: { chan: data.gfxTimer, run: !tm?.running } } });
      return;
    }
    if (data.gfxPage === 'clock') { this.send('clock', { clock: { page: true } }); return; }
    if (data.gfxPage === 'prompter') { this.send('prompter', { prompter: { page: true } }); return; }
    if (data.gfxPr) {
      const prompter = state.prompter;
      const now = data.gfxPr === 'play' ? prompter.playing : data.gfxPr === 'mirror' ? prompter.mirror : data.gfxPr === 'uppercase' ? prompter.uppercase : false;
      this.send('prompter', { prompter: { [data.gfxPr]: data.gfxPr === 'home' ? true : !now } });
      return;
    }
    if (data.gfxName !== undefined) {
      openDotKeyboard({ title: 'X772 SCRIPT NAME', value: state.prompter.script, maximum: 16, words: state.prompter.scripts, done: (value) => { if (value) this.send('prompter', { prompter: { name: value } }); } });
      return;
    }
    if (data.gfxNew !== undefined) {
      openDotKeyboard({ title: 'X772 NEW SCRIPT', value: '', maximum: 16, words: state.prompter.scripts, done: (value) => { if (value) this.send('prompter', { prompter: { new: value } }); } });
      return;
    }
    if (data.gfxLoad !== undefined) {
      const script = state.prompter.script;
      void graphics.script().then((text) => {
        openScriptBox({ title: `X772 SCRIPT · ${script}`, value: text, done: (typed) => this.send('prompter', { prompter: { script, text: typed } }) });
      }).catch((error: unknown) => setDotAlarm(this.statusOf('prompter'), `NO SCRIPT: ${error}`, COLUMNS));
      return;
    }
    if (data.gfxAddr) {
      const id = data.gfxAddr as 'cg' | 'clock' | 'prompter' | 'tap';
      const now = (id === 'tap' ? state.tap_url : state[id].base).replace(/^https?:\/\//, '');
      openDotKeyboard({ title: id === 'tap' ? 'THIS TAP AT (HOST:PORT)' : `${state[id].model} BROWSER SOURCE (HOST:PORT)`, value: now, maximum: 40, done: (value) => {
        if (!value) return;
        const url = `http://${value.replace(/^https?:\/\//i, '').toLowerCase()}`;
        this.send(id === 'tap' ? 'clock' : id, id === 'tap' ? { tap_url: url } : { [id]: { base: url } });
      } });
    }
  }

  /** Turns the SPEED knob by the drag law (knob-drag.ts). */
  private drag(domEvent: PointerEvent): void {
    const element = (domEvent.target as HTMLElement).closest<HTMLElement>('[data-gfx-knob]');
    const state = graphics.s;
    if (!element || !state) return;
    this.turning = true;
    let last = state.prompter.speed;
    knobDragTravel(domEvent, element, SPEED, state.prompter.speed / SPEED.maximum, (speed) => {
      const value = Math.round((Math.max(0, Math.min(1, speed)) * SPEED.maximum) / SPEED.step!) * SPEED.step!;
      this.drawKnob(element, value);
      if (value !== last) { last = value; this.send('prompter', { prompter: { speed: value } }); }
    }, () => { this.turning = false; });
  }

  /** Turns the SPEED knob by the wheel. */
  private wheel(domEvent: WheelEvent): void {
    const element = (domEvent.target as HTMLElement).closest<HTMLElement>('[data-gfx-knob]');
    const state = graphics.s;
    if (!element || !state) return;
    domEvent.preventDefault();
    const fraction = Math.max(0, Math.min(1, state.prompter.speed / SPEED.maximum + wheelTravel(domEvent, SPEED)));
    this.send('prompter', { prompter: { speed: Math.round((fraction * SPEED.maximum) / SPEED.step!) * SPEED.step! } });
  }

  /** Draws the SPEED knob (orange: a time) at `v`, and its readout. */
  private drawKnob(element: HTMLElement, value: number): void {
    const shownValue = value.toFixed(0);
    if (element.dataset.drawn !== shownValue) { element.dataset.drawn = shownValue; element.innerHTML = knobSvg(value / SPEED.maximum, { cap: 'orange' }); }
    setDotName(this.query('[data-gfx-speed]'), `${shownValue} PX/S`, COLUMNS, 'red');
  }

  /** Lights a key (latched = lit), as an IS-07 tally. */
  private lit(selector: string, on: boolean): void {
    this.qa(selector).forEach((button) => {
      if (button.classList.contains('active') !== on) button.classList.toggle('active', on);
      if (button.getAttribute('aria-pressed') !== String(on)) button.setAttribute('aria-pressed', String(on));
    });
  }

  /** The X771's SHOWS readout: the time in its zone, each second. */
  private clockNow(): void {
    const state = graphics.s, element = this.query('[data-gfx-clocknow]');
    if (!state || !element || element.dataset.dmAlarm) return;
    const target = state.clock.timers;
    const run = (id: string) => (target.find((field) => field.id === id)?.running ? 'RUN' : 'STOP');
    const field = state.clock.face;
    setDotName(element, field === 'timer-a' ? `A ${run('A')}` : field === 'timer-b' ? `B ${run('B')}` : field === 'a-b' ? `A+B ${run('A')}` : timeIn(state.clock.zone), COLUMNS, 'red');
  }

  /** Paints everything from the last answer. */
  private paint(): void {
    const state = graphics.s;
    this.root.classList.toggle('gfx-off', !state);
    this.qa<HTMLButtonElement>('button:not([data-gfx-screw])').forEach((button) => { button.disabled = !state; });
    if (!state) {
      for (const moduleName of ['cg', 'clock', 'prompter'] as const) {
        clearDotAlarm(this.statusOf(moduleName));
        setDotName(this.statusOf(moduleName), graphics.tap === false ? 'NO TAP' : '', COLUMNS, 'red');
      }
      return;
    }
    // the rings
    this.qa('.dm-step').forEach((group) => {
      const id = group.dataset.step!;
      const current = id === 'cg-template' ? state.cg.template : id === 'cg-layer' ? String(state.cg.layer) : id === 'cg-field' ? state.cg.field
        : id === 'clock-face' ? state.clock.face : id === 'clock-zone' ? state.clock.zone : id === 'clock-style' ? state.clock.style
        : id === 'pr-script' ? state.prompter.script : String(state.prompter.size);
      const live = id.startsWith('cg') ? state.cg.on_air : id.startsWith('clock') ? state.clock.shows_page : state.prompter.shows_page;
      paintStep(group, this.options(id, state), current, (value) => ({ 'gfx-ring': id, 'gfx-val': value }), live);
    });
    // X770 `CG`
    const generator = state.cg;
    const field = generator.fields.find((field) => field.key === generator.field);
    setDotName(this.query('[data-gfx-text]'), field?.value || ' ', COLUMNS, 'yellow', 2);
    this.lit('[data-gfx-act="take"]', generator.on_air);
    this.query('[data-gfx-lamp="onair"]')?.classList.toggle('lit', generator.on_air);
    const held = (menu: string) => (this.refused[menu] ?? 0) > Date.now();
    const st = this.query('[data-gfx-cgstate]');
    if (held('cg')) { /* the refusal stays */ } else if (!generator.online) setDotAlarm(st, `NO SOURCE: ${generator.error || 'the browser source does not answer'} (${generator.base})`, COLUMNS);
    else if (generator.mode && generator.mode !== 'ograf' && !generator.on_air) { clearDotAlarm(st); setDotName(st, 'PAGE MODE', COLUMNS, 'red'); }
    else { clearDotAlarm(st); const steps = generator.graphics.find((graphic) => graphic.id === generator.loaded)?.steps ?? 1;
      setDotName(st, generator.state === 'on' ? (steps > 1 && generator.step != null ? `STEP ${generator.step + 1}` : 'ON AIR') : (generator.state || 'EMPTY').toUpperCase(), COLUMNS, generator.on_air ? 'green' : 'red'); }
    // X771 CLOCK / TIMER `GFX`
    const clock = state.clock;
    for (const tm of clock.timers) this.lit(`[data-gfx-timer="${tm.id}"]`, !!tm.running);
    this.qa<HTMLButtonElement>('[data-gfx-timer]').forEach((button) => { button.disabled = clock.timers.find((field) => field.id === button.dataset.gfxTimer)?.running == null; });
    this.lit('[data-gfx-page="clock"]', clock.shows_page);
    this.query('[data-gfx-lamp="clock"]')?.classList.toggle('lit', clock.shows_page);
    const now = this.query('[data-gfx-clocknow]');
    if (held('clock')) { /* the refusal stays */ } else if (!clock.online) setDotAlarm(now, `NO SOURCE: ${clock.error || 'the browser source does not answer'} (${clock.base})`, COLUMNS);
    else { clearDotAlarm(now); this.clockNow(); }
    // X772 PROMPTER
    const prompter = state.prompter;
    setDotName(this.query('[data-gfx-name]'), prompter.script || ' ', COLUMNS, 'yellow', 2);
    this.lit('[data-gfx-pr="play"]', prompter.playing);
    this.lit('[data-gfx-pr="mirror"]', prompter.mirror);
    this.lit('[data-gfx-pr="uppercase"]', prompter.uppercase);
    this.lit('[data-gfx-page="prompter"]', prompter.shows_page);
    this.query('[data-gfx-lamp="prompter"]')?.classList.toggle('lit', prompter.shows_page);
    const knob = this.query('[data-gfx-knob]');
    if (knob && !this.turning) this.drawKnob(knob, prompter.speed);
    const line = this.query('[data-gfx-line]');
    if (held('prompter')) { /* the refusal stays */ } else if (!prompter.online) setDotAlarm(line, `NO SOURCE: ${prompter.error || 'the browser source does not answer'} (${prompter.base})`, COLUMNS);
    else { clearDotAlarm(line); setDotName(line, `${prompter.line}/${prompter.lines}`, COLUMNS, prompter.playing ? 'green' : 'red'); }
    // the settings under the screws
    for (const id of ['cg', 'clock', 'prompter'] as const) setDotName(this.query(`[data-gfx-addr="${id}"]`), state[id].base.replace(/^https?:\/\//, '').toUpperCase(), COLUMNS, 'red', 2, 'left', 'chars');
    this.qa('[data-gfx-addr="tap"]').forEach((element) => setDotName(element, state.tap_url.replace(/^https?:\/\//, '').toUpperCase(), COLUMNS, 'red', 2, 'left', 'chars'));
  }
}

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  new Graphics(stage).mount();
}
