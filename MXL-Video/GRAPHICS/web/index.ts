/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The GRAPHICS bucket (MXL VIDEO, XTM.WBSps.ca#202): graphics on air, driven as keys. Control only: no picture, no
 * preview. The Tap (apps/x-gfx) drives three mxl-browser-sources over their HTTP API; this face sends keys.
 *
 *   X770 CG (2 wide)             TEMPLATE ring (the browser source's OGraf library), LAYER ring 1-8, FIELD ring (the
 *                                graphic's own fields) and its TEXT on yellow dots (click: the dot keyboard), TAKE /
 *                                NEXT / CLEAR, the ON AIR lamp, the layer's STATE
 *   X771 CLOCK / TIMER GFX       the time it shows, FACE / ZONE / STYLE rings, TIMER A / B RUN (the UP/DOWN TIMERs'
 *                                RUN), PAGE (puts the Tap's clock page in its browser source) and its lamp
 *   X772 PROMPTER (2 wide)       SCRIPT ring with its name on yellow dots (click: rename) and NEW, SIZE ring, SPEED
 *                                (orange knob: a time), PLAY, MIRROR, UPPER, HOME, the LINE read, PAGE and its lamp
 *
 * Each module's bottom screw opens its settings: the address of its browser source and, for the pages, the address
 * the browser source reaches this Tap at. Control elements after SPOG's graphics-engine, clock, timer, chronos and
 * prompter editors (LikeDotAudio/APK.softapp.SPOG); none of their drawing.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragT, wheelT, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefs } from '../../../src/modules/insert-panel';
import { esc } from '../../../src/modules/wbs-module';
import { gfx, type GfxState } from './gfx';
import { openScriptBox } from './script-box';
import './graphics.css';

/** The bucket: its id (the address, #gfx), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'gfx', title: 'GRAPHICS', order: 100 };

/** The poll period while shown (ms). */
const POLL_MS = 250;
/** The width of the module screens, in characters. */
const COLS = 8;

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
const key = (label: string, attrs: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" ${attrs} title="${esc(title)}">${esc(label)}</button>`;
/** A dot-matrix screen; `click`: it opens something (the keyboard). */
const screen = (attrs: string, title: string, click = false) =>
  `<span class="dm-name gfx-scr${click ? ' gfx-click' : ''}" ${attrs}${click ? ' role="button" tabindex="0"' : ''} title="${esc(title)}"></span>`;
/** A lamp: an IS-07 tally (lights with `lit`). */
const lamp = (attrs: string, label: string, colour: 'red' | 'green') => `<span class="ir-lamp ir-lamp-${colour}" ${attrs}><i></i>${label}</span>`;
/** The settings under the bottom screw: the address of the module's browser source (and the Tap's, for a page). */
const cfg = (id: string, page: boolean) => `<div class="gfx-cfg" hidden>
    <div class="wbs-mod-grp" data-title="BROWSER SOURCE">${screen(`data-gfx-addr="${id}"`, 'the mxl-browser-source this module drives: click to type its address (host:port)', true)}</div>
    ${page ? `<div class="wbs-mod-grp" data-title="TAP AT">${screen('data-gfx-addr="tap"', 'the address the browser source loads this Tap\'s pages from: click to type it', true)}</div>` : ''}
  </div>
  <button type="button" class="gfx-screw" data-gfx-screw aria-pressed="false" title="the settings: the browser source's address"><i class="wbs-screw"></i></button>`;

/** The HTML of the bucket. Why: drawn once; `paint` sets the lamps, screens, rings and knobs from each answer. */
function html(): string {
  const x770 = `<section class="wbs-mod gfx-mod" data-gfx-mod="cg" data-rack-units="2" style="--rack-units:2" aria-label="X770 CG">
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
    ${cfg('cg', false)}
    <div class="wbs-mod-does">CG · OGRAF</div>
  </section>`;
  const x771 = `<section class="wbs-mod gfx-mod" data-gfx-mod="clock" aria-label="X771 CLOCK TIMER GFX">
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
    ${cfg('clock', true)}
    <div class="wbs-mod-does">CLOCK / TIMER GFX</div>
  </section>`;
  const x772 = `<section class="wbs-mod gfx-mod" data-gfx-mod="prompter" data-rack-units="2" style="--rack-units:2" aria-label="X772 PROMPTER">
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
    ${cfg('prompter', true)}
    <div class="wbs-mod-does">PROMPTER</div>
  </section>`;
  return `<div class="wbs-bay gfx-bay">${x770}${x771}${x772}</div>`;
}

/** The SPEED knob's range. */
const SPEED: KnobRange = { min: 0, max: 300, step: 5 };

/** The time in IANA `zone` ("local": this computer's), HH:MM:SS. Why: the SHOWS readout of the X771. */
function timeIn(zone: string): string {
  const o: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' };
  if (zone !== 'local') o.timeZone = zone;
  try { return new Intl.DateTimeFormat('en-GB', o).format(new Date()); } catch { return new Date().toISOString().slice(11, 19); }
}

/** The face of the GRAPHICS bucket: draws once, paints each answer, sends the keys. */
class Graphics {
  private root!: HTMLElement;
  /** the knob being turned (its paint waits) */
  private turning = false;
  /** until when a module's refusal stays on its status screen (ms, Date.now()) */
  private refused: Record<string, number> = {};

  constructor(private stage: HTMLElement) {}

  mount(): void {
    installKnobDefs();
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.gfx-bay')!;
    this.root.addEventListener('click', (e) => this.click(e));
    this.root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).matches('[role="button"]')) this.click(e); });
    this.root.addEventListener('pointerdown', (e) => this.drag(e));
    this.root.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    gfx.onChange(() => this.paint());
    new ShownTimer(POLL_MS, () => gfx.poll()).watch(this.root);
    new ShownTimer(1000, () => this.clockNow()).watch(this.root);
    this.paint();
  }

  private q<T extends Element = HTMLElement>(s: string): T | null { return this.root.querySelector<T>(s); }
  private qa<T extends Element = HTMLElement>(s: string): T[] { return [...this.root.querySelectorAll<T>(s)]; }

  /** Sends a body; a refusal shows on the module's status screen as an alarm. */
  private send(mod: 'cg' | 'clock' | 'prompter', body: Record<string, unknown>): void {
    void gfx.set(body).then((err) => {
      if (!err) return;
      this.refused[mod] = Date.now() + 4000; // long enough to read; the next polls leave it
      setDotAlarm(this.statusOf(mod), `REFUSED: ${err}`, COLS);
    });
  }

  /** The screen a module's faults show on. */
  private statusOf(mod: 'cg' | 'clock' | 'prompter'): HTMLElement | null {
    return this.q(mod === 'cg' ? '[data-gfx-cgstate]' : mod === 'clock' ? '[data-gfx-clocknow]' : '[data-gfx-line]');
  }

  /** The states of ring `id` from state `s`. */
  private opts(id: string, s: GfxState): StepOpt[] {
    const c = s.cg, k = s.clock, p = s.prompter;
    switch (id) {
      case 'cg-template': return c.graphics.length ? c.graphics.map((g) => [g.id, g.name, `${g.id}: ${g.steps} step(s)`, [fitDots(g.name.toUpperCase(), COLS), g.steps > 1 ? `${g.steps} STEPS` : 'OGRAF']] as const) : [['', 'NO GRAPHICS', 'upload OGraf graphics to the browser source', ['NO', 'GRAPHICS']]];
      case 'cg-layer': return Array.from({ length: c.layers }, (_, i) => [String(i + 1), `LAYER ${i + 1}`, i === c.layers - 1 ? 'on top' : undefined, [`LAYER ${i + 1}`]] as const);
      case 'cg-field': return c.fields.length ? c.fields.map((f) => [f.key, f.label, f.key, [fitDots(f.label.toUpperCase(), COLS), 'FIELD']] as const) : [['', 'NO FIELDS', 'the graphic has no text fields', ['NO', 'FIELDS']]];
      case 'clock-face': return k.faces.map((f) => [f, (FACE_WORDS[f] ?? [f, ''])!.join(' ').trim(), undefined, FACE_WORDS[f] ?? [f.toUpperCase()]] as const);
      case 'clock-zone': return k.zones.map((z) => {
        const city = z === 'local' ? 'LOCAL' : z === 'UTC' ? 'UTC' : z.split('/').pop()!.replace(/_/g, ' ').toUpperCase();
        return [z, city, z, [fitDots(city, COLS), z === 'local' || z === 'UTC' ? 'TIME' : 'ZONE']] as const;
      });
      case 'clock-style': return k.styles.map((st) => [st, (STYLE_WORDS[st] ?? [st, ''])!.join(' ').trim(), undefined, STYLE_WORDS[st] ?? [st.toUpperCase()]] as const);
      case 'pr-script': return p.scripts.map((n, i) => [n, n, undefined, [fitDots(n.toUpperCase(), COLS), `${i + 1} OF ${p.scripts.length}`]] as const);
      case 'pr-size': return p.sizes.map((z) => [String(z), `SIZE ${z}`, `${z} px at 1080 lines`, [`SIZE ${z}`]] as const);
      default: return [];
    }
  }

  /** The body a ring sends for state `v`. */
  private ringBody(id: string, v: string): ['cg' | 'clock' | 'prompter', Record<string, unknown>] {
    switch (id) {
      case 'cg-template': return ['cg', { cg: { template: v } }];
      case 'cg-layer': return ['cg', { cg: { layer: +v } }];
      case 'cg-field': return ['cg', { cg: { field: v } }];
      case 'clock-face': return ['clock', { clock: { face: v } }];
      case 'clock-zone': return ['clock', { clock: { zone: v } }];
      case 'clock-style': return ['clock', { clock: { style: v } }];
      case 'pr-script': return ['prompter', { prompter: { script: v } }];
      default: return ['prompter', { prompter: { size: +v } }];
    }
  }

  /** Handles a click (or Enter / Space) anywhere in the bucket. */
  private click(e: Event): void {
    const s = gfx.s;
    if (stepScreenClick(e, (grp) => (s ? this.opts(grp.dataset.step!, s) : undefined), (grp, v) => ({ 'gfx-ring': grp.dataset.step!, 'gfx-val': v }))) return;
    const t = (e.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
    if (!t) return;
    const d = t.dataset;
    if (d.gfxScrew !== undefined) {
      const m = t.closest<HTMLElement>('.gfx-mod')!;
      const open = !m.classList.contains('gfx-cfg-open');
      m.classList.toggle('gfx-cfg-open', open);
      m.querySelector<HTMLElement>('.gfx-cfg')!.hidden = !open;
      m.querySelector<HTMLElement>('.gfx-main')!.hidden = open;
      t.setAttribute('aria-pressed', String(open));
      return;
    }
    if (!s) return;
    if (d.gfxRing && d.gfxVal !== undefined) {
      if (!d.gfxVal && (d.gfxRing === 'cg-template' || d.gfxRing === 'cg-field')) return;
      const [m, body] = this.ringBody(d.gfxRing, d.gfxVal);
      this.send(m, body);
      return;
    }
    if (d.gfxAct) { this.send('cg', { cg: { [d.gfxAct]: true } }); return; }
    if (d.gfxText !== undefined) {
      const f = s.cg.fields.find((x) => x.key === s.cg.field);
      if (!f) return;
      openDotKeyboard({ title: `X770 ${f.label.toUpperCase()}`, value: f.value, max: 64, words: s.cg.fields.map((x) => x.value).filter(Boolean), anyCase: true,
        done: (v) => this.send('cg', { cg: { value: v } }) });
      return;
    }
    if (d.gfxTimer) {
      const tm = s.clock.timers.find((x) => x.id === d.gfxTimer);
      this.send('clock', { clock: { timer: { chan: d.gfxTimer, run: !tm?.running } } });
      return;
    }
    if (d.gfxPage === 'clock') { this.send('clock', { clock: { page: true } }); return; }
    if (d.gfxPage === 'prompter') { this.send('prompter', { prompter: { page: true } }); return; }
    if (d.gfxPr) {
      const p = s.prompter;
      const now = d.gfxPr === 'play' ? p.playing : d.gfxPr === 'mirror' ? p.mirror : d.gfxPr === 'uppercase' ? p.uppercase : false;
      this.send('prompter', { prompter: { [d.gfxPr]: d.gfxPr === 'home' ? true : !now } });
      return;
    }
    if (d.gfxName !== undefined) {
      openDotKeyboard({ title: 'X772 SCRIPT NAME', value: s.prompter.script, max: 16, words: s.prompter.scripts, done: (v) => { if (v) this.send('prompter', { prompter: { name: v } }); } });
      return;
    }
    if (d.gfxNew !== undefined) {
      openDotKeyboard({ title: 'X772 NEW SCRIPT', value: '', max: 16, words: s.prompter.scripts, done: (v) => { if (v) this.send('prompter', { prompter: { new: v } }); } });
      return;
    }
    if (d.gfxLoad !== undefined) {
      const script = s.prompter.script;
      void gfx.script().then((text) => {
        openScriptBox({ title: `X772 SCRIPT · ${script}`, value: text, done: (typed) => this.send('prompter', { prompter: { script, text: typed } }) });
      }).catch((error: unknown) => setDotAlarm(this.statusOf('prompter'), `NO SCRIPT: ${error}`, COLS));
      return;
    }
    if (d.gfxAddr) {
      const id = d.gfxAddr as 'cg' | 'clock' | 'prompter' | 'tap';
      const now = (id === 'tap' ? s.tap_url : s[id].base).replace(/^https?:\/\//, '');
      openDotKeyboard({ title: id === 'tap' ? 'THIS TAP AT (HOST:PORT)' : `${s[id].model} BROWSER SOURCE (HOST:PORT)`, value: now, max: 40, done: (v) => {
        if (!v) return;
        const url = `http://${v.replace(/^https?:\/\//i, '').toLowerCase()}`;
        this.send(id === 'tap' ? 'clock' : id, id === 'tap' ? { tap_url: url } : { [id]: { base: url } });
      } });
    }
  }

  /** Turns the SPEED knob by the drag law (knob-drag.ts). */
  private drag(e: PointerEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-gfx-knob]');
    const s = gfx.s;
    if (!el || !s) return;
    this.turning = true;
    let last = s.prompter.speed;
    knobDragT(e, el, SPEED, s.prompter.speed / SPEED.max, (t) => {
      const v = Math.round((Math.max(0, Math.min(1, t)) * SPEED.max) / SPEED.step!) * SPEED.step!;
      this.drawKnob(el, v);
      if (v !== last) { last = v; this.send('prompter', { prompter: { speed: v } }); }
    }, () => { this.turning = false; });
  }

  /** Turns the SPEED knob by the wheel. */
  private wheel(e: WheelEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-gfx-knob]');
    const s = gfx.s;
    if (!el || !s) return;
    e.preventDefault();
    const t = Math.max(0, Math.min(1, s.prompter.speed / SPEED.max + wheelT(e, SPEED)));
    this.send('prompter', { prompter: { speed: Math.round((t * SPEED.max) / SPEED.step!) * SPEED.step! } });
  }

  /** Draws the SPEED knob (orange: a time) at `v`, and its readout. */
  private drawKnob(el: HTMLElement, v: number): void {
    const k = v.toFixed(0);
    if (el.dataset.drawn !== k) { el.dataset.drawn = k; el.innerHTML = knobSvg(v / SPEED.max, { cap: 'orange' }); }
    setDotName(this.q('[data-gfx-speed]'), `${k} PX/S`, COLS, 'red');
  }

  /** Lights a key (latched = lit), as an IS-07 tally. */
  private lit(sel: string, on: boolean): void {
    this.qa(sel).forEach((b) => {
      if (b.classList.contains('active') !== on) b.classList.toggle('active', on);
      if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
    });
  }

  /** The X771's SHOWS readout: the time in its zone, each second. */
  private clockNow(): void {
    const s = gfx.s, el = this.q('[data-gfx-clocknow]');
    if (!s || !el || el.dataset.dmAlarm) return;
    const t = s.clock.timers;
    const run = (id: string) => (t.find((x) => x.id === id)?.running ? 'RUN' : 'STOP');
    const f = s.clock.face;
    setDotName(el, f === 'timer-a' ? `A ${run('A')}` : f === 'timer-b' ? `B ${run('B')}` : f === 'a-b' ? `A+B ${run('A')}` : timeIn(s.clock.zone), COLS, 'red');
  }

  /** Paints everything from the last answer. */
  private paint(): void {
    const s = gfx.s;
    this.root.classList.toggle('gfx-off', !s);
    this.qa<HTMLButtonElement>('button:not([data-gfx-screw])').forEach((b) => { b.disabled = !s; });
    if (!s) {
      for (const m of ['cg', 'clock', 'prompter'] as const) {
        clearDotAlarm(this.statusOf(m));
        setDotName(this.statusOf(m), gfx.tap === false ? 'NO TAP' : '', COLS, 'red');
      }
      return;
    }
    // the rings
    this.qa('.dm-step').forEach((grp) => {
      const id = grp.dataset.step!;
      const cur = id === 'cg-template' ? s.cg.template : id === 'cg-layer' ? String(s.cg.layer) : id === 'cg-field' ? s.cg.field
        : id === 'clock-face' ? s.clock.face : id === 'clock-zone' ? s.clock.zone : id === 'clock-style' ? s.clock.style
        : id === 'pr-script' ? s.prompter.script : String(s.prompter.size);
      const live = id.startsWith('cg') ? s.cg.on_air : id.startsWith('clock') ? s.clock.shows_page : s.prompter.shows_page;
      paintStep(grp, this.opts(id, s), cur, (v) => ({ 'gfx-ring': id, 'gfx-val': v }), live);
    });
    // X770 CG
    const c = s.cg;
    const f = c.fields.find((x) => x.key === c.field);
    setDotName(this.q('[data-gfx-text]'), f?.value || ' ', COLS, 'yellow', 2);
    this.lit('[data-gfx-act="take"]', c.on_air);
    this.q('[data-gfx-lamp="onair"]')?.classList.toggle('lit', c.on_air);
    const held = (m: string) => (this.refused[m] ?? 0) > Date.now();
    const st = this.q('[data-gfx-cgstate]');
    if (held('cg')) { /* the refusal stays */ } else if (!c.online) setDotAlarm(st, `NO SOURCE: ${c.error || 'the browser source does not answer'} (${c.base})`, COLS);
    else if (c.mode && c.mode !== 'ograf' && !c.on_air) { clearDotAlarm(st); setDotName(st, 'PAGE MODE', COLS, 'red'); }
    else { clearDotAlarm(st); const steps = c.graphics.find((g) => g.id === c.loaded)?.steps ?? 1;
      setDotName(st, c.state === 'on' ? (steps > 1 && c.step != null ? `STEP ${c.step + 1}` : 'ON AIR') : (c.state || 'EMPTY').toUpperCase(), COLS, c.on_air ? 'green' : 'red'); }
    // X771 CLOCK / TIMER GFX
    const k = s.clock;
    for (const tm of k.timers) this.lit(`[data-gfx-timer="${tm.id}"]`, !!tm.running);
    this.qa<HTMLButtonElement>('[data-gfx-timer]').forEach((b) => { b.disabled = k.timers.find((x) => x.id === b.dataset.gfxTimer)?.running == null; });
    this.lit('[data-gfx-page="clock"]', k.shows_page);
    this.q('[data-gfx-lamp="clock"]')?.classList.toggle('lit', k.shows_page);
    const now = this.q('[data-gfx-clocknow]');
    if (held('clock')) { /* the refusal stays */ } else if (!k.online) setDotAlarm(now, `NO SOURCE: ${k.error || 'the browser source does not answer'} (${k.base})`, COLS);
    else { clearDotAlarm(now); this.clockNow(); }
    // X772 PROMPTER
    const p = s.prompter;
    setDotName(this.q('[data-gfx-name]'), p.script || ' ', COLS, 'yellow', 2);
    this.lit('[data-gfx-pr="play"]', p.playing);
    this.lit('[data-gfx-pr="mirror"]', p.mirror);
    this.lit('[data-gfx-pr="uppercase"]', p.uppercase);
    this.lit('[data-gfx-page="prompter"]', p.shows_page);
    this.q('[data-gfx-lamp="prompter"]')?.classList.toggle('lit', p.shows_page);
    const kn = this.q('[data-gfx-knob]');
    if (kn && !this.turning) this.drawKnob(kn, p.speed);
    const line = this.q('[data-gfx-line]');
    if (held('prompter')) { /* the refusal stays */ } else if (!p.online) setDotAlarm(line, `NO SOURCE: ${p.error || 'the browser source does not answer'} (${p.base})`, COLS);
    else { clearDotAlarm(line); setDotName(line, `${p.line}/${p.lines}`, COLS, p.playing ? 'green' : 'red'); }
    // the settings under the screws
    for (const id of ['cg', 'clock', 'prompter'] as const) setDotName(this.q(`[data-gfx-addr="${id}"]`), s[id].base.replace(/^https?:\/\//, '').toUpperCase(), COLS, 'red', 2, 'left', 'chars');
    this.qa('[data-gfx-addr="tap"]').forEach((el) => setDotName(el, s.tap_url.replace(/^https?:\/\//, '').toUpperCase(), COLS, 'red', 2, 'left', 'chars'));
  }
}

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  new Graphics(stage).mount();
}
