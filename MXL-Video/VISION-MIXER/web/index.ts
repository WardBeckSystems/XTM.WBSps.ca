/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VISION MIXER bucket (MXL (Media eXchange Layer) VIDEO, XTM.WBSps.ca#195): the production switcher as keys and levers. Control only: no
 * picture, no preview. The Tap (apps/x-vmix) drives the FlowXer vision mixer over its HTTP (HyperText Transfer Protocol) API (Application Programming Interface); this face sends keys.
 *
 * Ten modules wide:
 *   X730 `PGM` / PST BUSES (3 wide)  `PGM` row (red), the yellow source names, PST row (green), SHIFT: 1-12 › 13-24 ›
 *                                  MEDIA › 29-40 › 41-52 › 53-64 › M/E 2-4
 *   X731 M/E TRANSITION (2 wide)   the T-bar, CUT, AUTO, RATE (orange), MIX / WIPE / STING, PATTERN ring, REV, FLIP,
 *                                  NEXT: `BKGD` KEY 1-4; M/E 1-4 (the M/E the panel is on); under its bottom screw the FlowXer LINK (address, LINK key)
 *   X732 KEYERS                    ON 1-4, TIE 1-4, EDIT 1-4, MODE, FILL ring, CLIP knob, GAIN (Elma double-wing)
 *   X743 CHROMA KEYER (2 wide)     KEY 1-4, ON, PICK, MASK, hue / range / softness / spill, garbage matte (chroma-keyer.ts, #271)
 *   X733 DSK (Downstream Keyer)                       DSK 1-2: CUT, AUTO, TIE, RATE (orange), FILL ring
 *   X734 `AUX` BUSES                 the 64 buses, six at a time (BANK key): a source ring each (green while the IS-05
 *                                  route is made)
 *   X759 DVE                       the box of the keyer being edited: BOX, FLY, the presets, ACROSS, DOWN, SIZE
 *   X744 VIDEO FOLLOW (2 wide)     the sound follows the picture: the programme M/Es and keys, a row for each source
 *                                  (video-effects.ts, #270)
 *   X735 ME PRESETS / MACROS       PRESET 1-8 + STORE, MACRO 1-8 + `REC`, SCENE ring + RECALL / STORE
 *   X736 STILLS / CLIPS            the player ring, PLAY, STOP, LOOP, CUE
 *   X737 AUDIO FOLLOW (3 wide)     8 GPI (General Purpose Interface) lamps (one per announcer turret) with the turrets' yellow labels, EDIT 1-8:
 *                                  SOURCE / CAMERA A / CAMERA B / PTZ (Pan-Tilt-Zoom) PRESET rings, THRESHOLD, ATTACK, RELEASE, HOLD-OFF;
 *                                  SET A / SET B, AUTO-FOLLOW, CUT / AUTO, WIDE ring, WIDE AFTER (audio-follow.ts, #225, #226)
 *
 * Control elements after SPOG (Like.audio SPOG)'s vision-mixer (LikeDotAudio/APK.softapp.SPOG: inputs 24, keyersPerMe 4, dsks, auxes 6,
 * mePresets, macros, scenes, stills / clips); none of its drawing.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { elmaKnobSvg, installKnobDefinitions } from '../../../src/modules/insert-panel';
import { installPgDefinitions, PG_CAP } from '../../../src/modules/pg-fader';
import { visionMixer, type VisionMixerState } from './vmix';
import { audioFollowHtml, attachAudioFollow } from './audio-follow';
import { chromaKeyerHtml, chromaKnob, chromaClick, paintChromaKeyer } from './chroma-keyer';
import { boxHtml, videoFollowHtml, videoEffectsClick, videoEffectsKnob, videoFollowOptions, videoFollowRing, paintVideoEffects } from './video-effects';
import './vmix.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (the address, #vmix), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'vmix', title: 'VISION MIXER', order: 30 };

/** The source keys in a row (SPOG `shift12`). */
const ROW = 12;
/** The live sources of the first block (then STILL 1-2, CLIP 1-2 as 25-28). */
const LIVE_COUNT = 24;
/** The inputs of the surface; the sources after them are the programmes of M/E 2, 3 and 4. */
const INPUT_COUNT = 64;
/** The pages of SHIFT: the first source, the last one and the legend. */
const PAGES: readonly [number, number, string][] = [[1, 12, '1-12'], [13, 24, '13-24'], [25, 28, 'MEDIA'], [29, 40, '29-40'], [41, 52, '41-52'], [53, 64, '53-64'], [65, 67, 'M/E']];
/** The auxiliary buses X734 shows at a time. */
const AUXILIARY_ROWS = 6;
/** The poll period while shown (milliseconds). */
const POLL_MILLISECONDS = 300;
/** The RATE knobs' range, in frames (the Tap takes 1 … 999; the knob sweeps 1 … 250). */
const RATE: KnobRange = { minimum: 1, maximum: 250, step: 1 };
/** CLIP and GAIN, 0 … 1. */
const UNIT: KnobRange = { minimum: 0, maximum: 1, step: 0.01 };

/** The local state of the face (not the mixer's): the SHIFT page, the keyer being edited, `REC` armed. */
const ui = { page: 0, edit: 1, rec: false, auxBank: 0 };

/** The short legend of a source on a bus key. */
function sourceLegend(number: number): string {
  if (number <= LIVE_COUNT) return String(number);
  if (number <= LIVE_COUNT + 2) return `S${number - LIVE_COUNT}`;
  if (number <= LIVE_COUNT + 4) return `C${number - LIVE_COUNT - 2}`;
  return number <= INPUT_COUNT ? String(number) : `M${number - INPUT_COUNT + 1}`;
}

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (label: string, attributes: string, title: string, className = '') =>
  `<button type="button" class="wbs-key${className ? ` ${className}` : ''}" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
/** A knob: `kind` names it for the drag (data-vm-knob), `orange` for a time. */
const knob = (kind: string, label: string, title: string) =>
  `<div class="vm-knob-wrap"><span class="ir-knob ir-pknob vm-knob" data-vm-knob="${kind}" tabindex="0" role="slider" aria-label="${escapeMarkup(label)}" title="${escapeMarkup(title)}"></span><span class="vm-legend">${escapeMarkup(label)}</span></div>`;

/** The sources as a ring's states (0 = none when `none`). */
function sourceOptions(state: VisionMixerState, none: boolean): StepOption[] {
  const options: StepOption[] = state.sources.map((source) => [String(source.n), `${source.n} ${source.name}`, source.id, [fitDots(source.name, 8), `SRC ${source.n}`]] as const);
  return none ? [['0', 'NONE', 'nothing', ['NONE']], ...options] : options;
}

/** The HTML (HyperText Markup Language) of the bucket. Why: drawn once; `paint` sets the lamps, screens and knobs from each answer. */
function html(): string {
  const sourceRow = (bus: 'pgm' | 'pvw') => Array.from({ length: ROW }, (_, index) =>
    `<button type="button" class="wbs-key vm-src vm-${bus}" data-vm-bus="${bus}" data-vm-col="${index}" aria-pressed="false"></button>`).join('');
  const names = Array.from({ length: ROW }, (_, index) => `<span class="dm-name vm-name" data-vm-name="${index}"></span>`).join('');
  const panelX730 = `<section class="wbs-mod vm-mod vm-buses" data-rack-units="3" style="--rack-units:3" aria-label="X730 PGM PST BUSES">
    ${top('X730')}
    <div class="vm-bus-grid">
      <span class="vm-row-legend">PGM</span>${sourceRow('pgm')}
      <button type="button" class="wbs-key vm-shift" data-vm-shift aria-pressed="false" title="SHIFT: 1-12, 13-24, STILL / CLIP, 29-64, then the other M/Es"><b>SHIFT</b><small data-vm-page></small></button>
      <span class="vm-row-legend"></span>${names}
      <span class="vm-row-legend">PST</span>${sourceRow('pvw')}
    </div>
    <div class="wbs-mod-does">PGM / PST BUSES</div>
  </section>`;
  const ties = ['BKGD', 'KEY 1', 'KEY 2', 'KEY 3', 'KEY 4'].map((label, index) => key(label, index ? `data-vm-tie="${index}"` : 'data-vm-bkgd', index ? `KEY ${index} goes with the next transition` : 'the background goes with the next transition')).join('');
  const panelX731 = `<section class="wbs-mod vm-mod vm-me" data-rack-units="2" style="--rack-units:2" aria-label="X731 M/E TRANSITION">
    ${top('X731')}
    <div class="vm-me-body">
      <div class="vm-tbar-col">
        <div class="pgf vm-tbar" data-cap="white" style="--pos:1"><i class="pgf-slot"></i>${PG_CAP}
          <input type="range" class="pgf-range" min="0" max="1" step="0.001" value="1" data-vm-tbar aria-label="T-BAR"></div>
        <span class="vm-legend">T-BAR</span>
      </div>
      <div class="vm-me-ctl">
        <span class="dm-name vm-link-scr" data-vm-link></span>
        <div class="wbs-mod-grp" data-title="M/E"><div class="wbs-keys" style="--wbs-keys:4">${[1, 2, 3, 4].map((number) => key(String(number), `data-vm-me="${number}"`, `the panel to M/E ${number} (its lamp: M/E ${number} is in the programme)`, 'vm-me-key')).join('')}</div></div>
        <div class="wbs-mod-grp" data-title="TRANSITION"><div class="wbs-keys" style="--wbs-keys:3">
          ${key('MIX', 'data-vm-trans="mix"', 'MIX: a dissolve')}${key('WIPE', 'data-vm-trans="wipe"', 'WIPE: the PATTERN below')}${key('STING', 'data-vm-trans="sting"', 'STINGER: FlowXer\'s stinger slot')}
        </div></div>
        ${stepHtml('PATTERN', 'pattern', 'WIPE PATTERN')}
        <div class="wbs-mod-grp" data-title="WIPE"><div class="wbs-keys" style="--wbs-keys:2">
          ${key('REV', 'data-vm-flag="reverse"', 'REVERSE the wipe')}${key('FLIP', 'data-vm-flag="flip_flop"', 'FLIP FLOP: reverse on each other transition')}
        </div></div>
        <div class="wbs-mod-grp" data-title="NEXT"><div class="wbs-keys" style="--wbs-keys:5">${ties}</div></div>
        <div class="vm-me-run">
          ${knob('rate', 'RATE', 'RATE: the transition time in frames')}
          <span class="dm-name vm-rate" data-vm-rate></span>
          <div class="wbs-keys vm-big" style="--wbs-keys:2">${key('CUT', 'data-vm-cut', 'CUT: PST to PGM now', 'vm-cut')}${key('AUTO', 'data-vm-auto', 'AUTO: PST to PGM at the RATE')}</div>
        </div>
      </div>
    </div>
    <div class="vm-link" hidden data-vm-linkgrp>
      <div class="wbs-mod-grp" data-title="FLOWXER"><span class="dm-name vm-host" data-vm-host role="button" tabindex="0" title="FlowXer's API: click to type it"></span></div>
      <div class="wbs-keys" style="--wbs-keys:2">${key('LINK', 'data-vm-linkon', 'LINK: send the keys to FlowXer (off: the Tap keeps them only)')}<span class="ir-lamp ir-lamp-green" data-vm-online><i></i>ONLINE</span></div>
    </div>
    <button type="button" class="vm-screw" data-vm-screw aria-pressed="false" aria-label="the FlowXer link" title="the FlowXer link: its address and the LINK key"></button>
    <div class="wbs-mod-does">M/E TRANSITION</div>
  </section>`;
  const four = (attribute: string, title: string) => [1, 2, 3, 4].map((keyNumber) => key(String(keyNumber), `${attribute}="${keyNumber}"`, `${title} ${keyNumber}`)).join('');
  const panelX732 = `<section class="wbs-mod vm-mod vm-keyers" aria-label="X732 KEYERS">
    ${top('X732')}
    <div class="wbs-mod-grp" data-title="ON AIR"><div class="wbs-keys" style="--wbs-keys:4">${four('data-vm-keyon', 'KEY ON')}</div></div>
    <div class="wbs-mod-grp" data-title="TIE"><div class="wbs-keys" style="--wbs-keys:4">${four('data-vm-keytie', 'KEY TIE')}</div></div>
    <div class="wbs-mod-grp" data-title="EDIT"><div class="wbs-keys" style="--wbs-keys:4">${four('data-vm-edit', 'EDIT KEY')}</div></div>
    <div class="wbs-mod-grp" data-title="MODE"><div class="wbs-keys" style="--wbs-keys:3">
      ${key('LIN', 'data-vm-mode="linear"', 'LINEAR: fill + key')}${key('LUMA', 'data-vm-mode="luma"', 'LUMA key')}${key('PIP', 'data-vm-mode="pip"', 'PICTURE IN PICTURE')}
    </div></div>
    ${stepHtml('FILL', 'fill', 'KEY FILL', true)}
    <div class="vm-knobs">${knob('clip', 'CLIP', 'CLIP: the key threshold')}${knob('gain', 'GAIN', 'GAIN: the key gain')}</div>
    <div class="wbs-mod-does">KEYERS</div>
  </section>`;
  const dsk = (keyerNumber: number) => `<div class="vm-dsk" data-vm-dsk="${keyerNumber}">
    <div class="wbs-mod-grp" data-title="DSK ${keyerNumber}"><div class="wbs-keys" style="--wbs-keys:3">
      ${key('CUT', `data-vm-dskcut="${keyerNumber}"`, `DSK ${keyerNumber} CUT: on / off now (lit: on air)`)}${key('AUTO', `data-vm-dskauto="${keyerNumber}"`, `DSK ${keyerNumber} AUTO: on / off at its RATE`)}${key('TIE', `data-vm-dsktie="${keyerNumber}"`, `DSK ${keyerNumber} goes with the next transition`)}
    </div></div>
    ${stepHtml(`FILL ${keyerNumber}`, `dskfill${keyerNumber}`, `DSK ${keyerNumber} FILL`, true)}
    <div class="vm-knobs">${knob(`dskrate${keyerNumber}`, 'RATE', `DSK ${keyerNumber} RATE in frames`)}<span class="dm-name vm-rate" data-vm-dskrate="${keyerNumber}"></span></div>
  </div>`;
  const panelX733 = `<section class="wbs-mod vm-mod vm-dsks" aria-label="X733 DSK">${top('X733')}${dsk(1)}${dsk(2)}<div class="wbs-mod-does">DSK</div></section>`;
  const panelX734 = `<section class="wbs-mod vm-mod vm-auxes" aria-label="X734 AUX BUSES">${top('X734')}
    <div class="wbs-keys vm-bank" style="--wbs-keys:2">${key('BANK ▸', 'data-vm-bank', 'BANK: the next six of the 64 AUX buses')}<span class="vm-legend" data-vm-banklegend></span></div>
    ${Array.from({ length: AUXILIARY_ROWS }, (_, index) => stepHtml(`AUX ${index + 1}`, `aux${index + 1}`, `AUX SOURCE`, true)).join('')}
    <div class="wbs-mod-does">AUX BUSES</div></section>`;
  const eight = (attribute: string, title: string) => Array.from({ length: 8 }, (_, index) => key(String(index + 1), `${attribute}="${index + 1}"`, `${title} ${index + 1}`)).join('');
  const panelX735 = `<section class="wbs-mod vm-mod vm-presets" aria-label="X735 ME PRESETS AND MACROS">${top('X735')}
    <div class="wbs-mod-grp" data-title="ME PRESET"><div class="wbs-keys" style="--wbs-keys:4">${eight('data-vm-preset', 'ME PRESET')}</div></div>
    <div class="wbs-keys" style="--wbs-keys:1">${key('STORE', 'data-vm-store', 'STORE, then a PRESET key: keep the look there')}</div>
    <div class="wbs-mod-grp" data-title="MACRO"><div class="wbs-keys" style="--wbs-keys:4">${eight('data-vm-macro', 'MACRO')}</div></div>
    <div class="wbs-keys" style="--wbs-keys:1">${key('REC', 'data-vm-rec', 'REC, then a MACRO key: record the keys into it; REC again stops')}</div>
    ${stepHtml('SCENE', 'scene', 'SCENE')}
    <div class="wbs-keys" style="--wbs-keys:2">${key('RECALL', 'data-vm-scene="recall"', 'RECALL the scene: the whole switcher')}${key('STORE', 'data-vm-scene="store"', 'STORE the whole switcher in this scene')}</div>
    <div class="wbs-mod-does">ME PRESETS / MACROS</div></section>`;
  const panelX736 = `<section class="wbs-mod vm-mod vm-players" aria-label="X736 STILLS AND CLIPS">${top('X736')}
    ${stepHtml('PLAYER', 'player', 'STILL OR CLIP')}
    <div class="wbs-mod-grp" data-title="TRANSPORT"><div class="wbs-keys vm-big" style="--wbs-keys:2">
      ${key('PLAY', 'data-vm-do="play"', 'PLAY')}${key('STOP', 'data-vm-do="stop"', 'STOP')}${key('LOOP', 'data-vm-loop', 'LOOP')}${key('CUE', 'data-vm-do="cue"', 'CUE: to the first frame')}
    </div></div>
    <div class="wbs-mod-does">STILLS / CLIPS</div></section>`;
  return `<div class="wbs-bay vm-bay" data-rack-group="VISION MIXER">${panelX730}${panelX731}${panelX732}${chromaKeyerHtml()}${panelX733}${panelX734}${panelX735}${panelX736}${boxHtml()}${audioFollowHtml()}${videoFollowHtml()}</div>`;
}

/** Sets a key lit or not, writing only on a change. Why: the tallies of the page read aria-pressed. */
function lit(element: Element | null, on: boolean): void {
  if (!element) return;
  if (element.classList.contains('active') !== on) element.classList.toggle('active', on);
  const text = String(on);
  if (element.getAttribute('aria-pressed') !== text) element.setAttribute('aria-pressed', text);
}

/** The face. */
class VisionMixer {
  private root!: HTMLElement;
  /** a knob being turned: its value as the hand has it (the poll does not move it meanwhile) */
  private turning: string | null = null;
  /** the T-bar being moved */
  private bar = false;
  /** a lever value waiting to go (one request at a time) */
  private barNext: number | null = null;
  private barBusy = false;
  /** paints X737 AUDIO FOLLOW (audio-follow.ts) */
  private paintFollow: () => void = () => {};

  constructor(private stage: HTMLElement) {}

  mount(): void {
    installKnobDefinitions();
    installPgDefinitions();
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.vm-bay')!;
    this.root.addEventListener('click', (domEvent) => this.click(domEvent));
    this.root.addEventListener('pointerdown', (domEvent) => this.drag(domEvent));
    this.root.addEventListener('wheel', (domEvent) => this.wheel(domEvent), { passive: false });
    const bar = this.root.querySelector<HTMLInputElement>('[data-vm-tbar]')!;
    bar.addEventListener('input', () => { this.bar = true; this.lever(1 - +bar.value); });
    bar.addEventListener('change', () => { this.bar = false; });
    this.paintFollow = attachAudioFollow(this.root, (body) => this.send(body), (name, body) => this.coalesce(name, body));
    visionMixer.onChange(() => this.paint());
    new ShownTimer(POLL_MILLISECONDS, () => visionMixer.poll()).watch(this.root);
    this.paint();
  }

  private query<ElementType extends Element = HTMLElement>(selector: string): ElementType | null { return this.root.querySelector<ElementType>(selector); }
  private qa<ElementType extends Element = HTMLElement>(selector: string): ElementType[] { return [...this.root.querySelectorAll<ElementType>(selector)]; }

  /** Sends a body; a refusal shows on the link screen as an alarm. */
  private send(body: Record<string, unknown>): void {
    visionMixer.set(body).then((failure) => { if (failure) setDotAlarm(this.query('[data-vm-link]'), `REFUSED: ${failure}`, 10); });
  }

  /** The T-bar: the newest lever goes, one request at a time. */
  private lever(value: number): void {
    this.barNext = Math.max(0, Math.min(1, value));
    if (this.barBusy) return;
    const go = (): void => {
      if (this.barNext === null) { this.barBusy = false; return; }
      const next = this.barNext;
      this.barNext = null;
      this.barBusy = true;
      visionMixer.set({ lever: next }).finally(go);
    };
    go();
  }

  /** Sends the newest body of a knob being turned, one request at a time (a drag makes many). */
  private pending = new Map<string, Record<string, unknown>>();
  private pendingBusy = false;
  private coalesce(kind: string, body: Record<string, unknown>): void {
    this.pending.set(kind, body);
    if (this.pendingBusy) return;
    const go = (): void => {
      const first = this.pending.entries().next();
      if (first.done) { this.pendingBusy = false; return; }
      this.pending.delete(first.value[0]);
      this.pendingBusy = true;
      visionMixer.set(first.value[1]).finally(go);
    };
    go();
  }

  /** The source number of a bus key, from the SHIFT page and its column (0: a key with nothing on this page). */
  private sourceOf(column: number): number {
    const [first, last] = PAGES[ui.page]!;
    const number = first + column;
    return number <= Math.min(last, visionMixer.s?.sources.length ?? 0) ? number : 0;
  }

  private click(domEvent: Event): void {
    // X737 handles its own keys and rings (audio-follow.ts)
    if ((domEvent.target as Element).closest('.vm-follow')) return;
    const state = visionMixer.s;
    if (stepScreenClick(domEvent, (group) => (state ? this.optionsOf(group.dataset.step!, state) : undefined), (_group, value) => ({ 'vm-step': value }))) return;
    const target = (domEvent.target as HTMLElement).closest<HTMLElement>('button, [data-vm-host], [data-ck-host]');
    if (!target) return;
    const data = target.dataset;
    if (target.closest('.vm-chroma')) {
      if (state) chromaClick(target, this.root, state, (body) => this.send(body), () => this.paint());
      return;
    }
    if (data.vmScrew !== undefined) {
      const ringElement = this.query<HTMLElement>('[data-vm-linkgrp]')!;
      ringElement.hidden = !ringElement.hidden;
      lit(target, !ringElement.hidden);
      return;
    }
    if (data.vmShift !== undefined) {
      // only the pages the Tap has sources for (an older Tap has 28)
      const count = state?.sources.length ?? 0;
      ui.page = PAGES[ui.page + 1] && PAGES[ui.page + 1]![0] <= count ? ui.page + 1 : 0;
      this.paint();
      return;
    }
    if (data.vmBank !== undefined) { ui.auxBank = (ui.auxBank + 1) % Math.max(1, Math.ceil((state?.auxes.length ?? 0) / AUXILIARY_ROWS)); this.paint(); return; }
    if (data.vmEdit) { ui.edit = +data.vmEdit; this.paint(); return; }
    if (data.vmHost !== undefined && state) {
      openDotKeyboard({ title: 'FLOWXER API', value: state.base.replace(/^http:\/\//, ''), maximum: 40, done: (value) => { if (value) this.send({ link: { base: `http://${value.replace(/^http:\/\//i, '')}` } }); } });
      return;
    }
    if (!state) return;
    if (data.stepDir) {
      const group = target.closest<HTMLElement>('.dm-step')!;
      this.ring(group.dataset.step!, data.vmStep ?? '');
      return;
    }
    if (videoEffectsClick(target, state, ui.edit, (body) => this.send(body))) return;
    if (data.vmMe) this.send({ delegate: +data.vmMe });
    else if (data.vmBus) { const number = this.sourceOf(+data.vmCol!); if (number) this.send({ [data.vmBus]: number }); }
    else if (data.vmTrans) this.send({ trans: data.vmTrans });
    else if (data.vmFlag) this.send({ [data.vmFlag]: !(state.trans as unknown as Record<string, boolean>)[data.vmFlag] });
    else if (data.vmBkgd !== undefined) this.send({ bkgd: !state.trans.bkgd });
    else if (data.vmTie) this.send({ key: +data.vmTie, tie: !state.keyers[+data.vmTie - 1]!.tie });
    else if (data.vmCut !== undefined) this.send({ cut: true });
    else if (data.vmAuto !== undefined) this.send({ auto: true });
    else if (data.vmLinkon !== undefined) this.send({ link: { enabled: !state.enabled } });
    else if (data.vmKeyon) this.send({ key: +data.vmKeyon, on: !state.keyers[+data.vmKeyon - 1]!.on });
    else if (data.vmKeytie) this.send({ key: +data.vmKeytie, tie: !state.keyers[+data.vmKeytie - 1]!.tie });
    else if (data.vmMode) this.send({ key: ui.edit, mode: data.vmMode });
    else if (data.vmDskcut) this.send({ dsk: +data.vmDskcut, cut: true });
    else if (data.vmDskauto) this.send({ dsk: +data.vmDskauto, auto: true });
    else if (data.vmDsktie) this.send({ dsk: +data.vmDsktie, tie: !state.dsks[+data.vmDsktie - 1]!.tie });
    else if (data.vmPreset) this.send({ preset: +data.vmPreset });
    else if (data.vmStore !== undefined) this.send({ store: !state.store });
    else if (data.vmRec !== undefined) {
      if (state.recording) this.send({ macro: state.recording, record: false });
      else { ui.rec = !ui.rec; this.paint(); }
    } else if (data.vmMacro) {
      const macro = +data.vmMacro;
      if (ui.rec) { ui.rec = false; this.send({ macro: macro, record: true }); }
      else if (state.recording === macro) this.send({ macro: macro, record: false });
      else this.send({ macro: macro, play: true });
    } else if (data.vmScene) this.send({ [data.vmScene === 'recall' ? 'scene_recall' : 'scene_store']: true });
    else if (data.vmDo) this.send({ player: state.player, do: data.vmDo });
    else if (data.vmLoop !== undefined) this.send({ player: state.player, loop: !state.players[state.player - 1]!.looped });
  }

  /** A ring's states. */
  private optionsOf(id: string, state: VisionMixerState): StepOption[] {
    if (id === 'pattern') return state.patterns.map(([pattern, number]) => [String(pattern), number, `SMPTE ${pattern}`, [number.slice(0, 8), number.slice(8) || `SMPTE ${pattern}`]] as const);
    if (id === 'scene') return Array.from({ length: state.scenes }, (_, index) => [String(index + 1), `SCENE ${index + 1}`, `snapshot ${21 + index}`, ['SCENE', String(index + 1)]] as const);
    if (id === 'player') return state.players.map((layer) => [String(layer.n), layer.name, `source ${layer.source}`, [fitDots(layer.name, 8), layer.playing ? 'PLAYING' : '']] as const);
    return videoFollowOptions(id, state) ?? sourceOptions(state, true);
  }

  /** A ring's pick (BACK / NEXT or the list). */
  private ring(id: string, value: string): void {
    const number = +value;
    if (videoFollowRing(id, number, (body) => this.send(body), () => this.paint())) return;
    if (id === 'pattern') this.send({ pattern: number });
    else if (id === 'scene') this.send({ scene: number });
    else if (id === 'player') this.send({ player: number });
    else if (id === 'fill') this.send({ key: ui.edit, fill: number });
    else if (id.startsWith('dskfill')) this.send({ dsk: +id.slice(7), fill: number });
    else if (id.startsWith('aux')) this.send({ aux: ui.auxBank * AUXILIARY_ROWS + +id.slice(3), source: number });
  }

  /** A knob's range, value and body maker. */
  private knobOf(kind: string): { range: KnobRange; value: number; body: (value: number) => Record<string, unknown> } | null {
    const state = visionMixer.s;
    if (!state) return null;
    if (kind.startsWith('chroma-')) return chromaKnob(kind.slice(7), state);
    const effects = videoEffectsKnob(kind, state, ui.edit);
    if (effects) return effects;
    const keyer = state.keyers[ui.edit - 1]!;
    if (kind === 'rate') return { range: RATE, value: state.trans.rate, body: (value) => ({ rate: Math.round(value) }) };
    if (kind === 'clip') return { range: UNIT, value: keyer.clip, body: (value) => ({ key: ui.edit, clip: value }) };
    if (kind === 'gain') return { range: UNIT, value: keyer.gain, body: (value) => ({ key: ui.edit, gain: value }) };
    const match = /^dskrate(\d)$/.exec(kind);
    if (match) return { range: RATE, value: state.dsks[+match[1]! - 1]!.rate, body: (value) => ({ dsk: +match[1]!, rate: Math.round(value) }) };
    return null;
  }

  /** Turns a knob by the drag law (knob-drag.ts). */
  private drag(domEvent: PointerEvent): void {
    const element = (domEvent.target as HTMLElement).closest<HTMLElement>('[data-vm-knob]');
    if (!element) return;
    const knob = this.knobOf(element.dataset.vmKnob!);
    if (!knob) return;
    const startFraction = (knob.value - knob.range.minimum) / (knob.range.maximum - knob.range.minimum);
    this.turning = element.dataset.vmKnob!;
    knobDragTravel(domEvent, element, knob.range, startFraction, (moved) => {
      const value = knob.range.minimum + Math.max(0, Math.min(1, moved)) * (knob.range.maximum - knob.range.minimum);
      const rounded = knob.range.step ? Math.round(value / knob.range.step) * knob.range.step : value;
      this.drawKnob(element, (rounded - knob.range.minimum) / (knob.range.maximum - knob.range.minimum));
      this.coalesce(this.turning!, knob.body(rounded));
    }, () => { this.turning = null; });
  }

  /** Turns a knob by the wheel. */
  private wheel(domEvent: WheelEvent): void {
    const element = (domEvent.target as HTMLElement).closest<HTMLElement>('[data-vm-knob]');
    if (!element) return;
    const keyNumber = this.knobOf(element.dataset.vmKnob!);
    if (!keyNumber) return;
    domEvent.preventDefault();
    const fraction = Math.max(0, Math.min(1, (keyNumber.value - keyNumber.range.minimum) / (keyNumber.range.maximum - keyNumber.range.minimum) + wheelTravel(domEvent, keyNumber.range)));
    const value = keyNumber.range.minimum + fraction * (keyNumber.range.maximum - keyNumber.range.minimum);
    this.send(keyNumber.body(keyNumber.range.step ? Math.round(value / keyNumber.range.step) * keyNumber.range.step : value));
  }

  /** Draws a knob at place `t`: the barrel Elma of every face; RATE orange (a time), GAIN the double-wing, CLIP black. */
  private drawKnob(element: HTMLElement, target: number): void {
    const kind = element.dataset.vmKnob!;
    if (!element.firstElementChild) element.innerHTML = elmaKnobSvg(kind === 'clip' || kind === 'gain' || kind.startsWith('box-') || kind === 'rule-on_db' || kind === 'rule-off_db' || (kind.startsWith('chroma-') && kind !== 'chroma-latency') ? 'black' : 'orange', kind === 'gain');
    element.style.setProperty('--rot', `${(-150 + 300 * target).toFixed(1)}deg`);
  }

  /** Paints everything from the last answer. */
  private paint(): void {
    const state = visionMixer.s;
    this.root.classList.toggle('vm-off', !state);
    this.paintFollow();
    const link = this.query('[data-vm-link]');
    if (!state) {
      clearDotAlarm(link);
      setDotName(link, visionMixer.tap === false ? 'NO TAP' : '', 10, 'red');
      return;
    }
    // the link: green while FlowXer answers, a yellow alarm while it is away and the link is on
    if (state.enabled && !state.online) setDotAlarm(link, `NO MIXER: ${state.error || 'FlowXer does not answer'} (${state.base})`, 10);
    else { clearDotAlarm(link); setDotName(link, state.enabled ? 'FLOWXER' : 'LINK OFF', 10, state.enabled ? 'green' : 'red'); }
    setDotName(this.query('[data-vm-host]'), state.base.replace(/^http:\/\//, ''), 16, 'red');
    lit(this.query('[data-vm-linkon]'), state.enabled);
    this.query('[data-vm-online]')?.classList.toggle('lit', state.online);
    // X730
    const pageLabel = this.query('[data-vm-page]');
    if (pageLabel) pageLabel.textContent = PAGES[ui.page]![2];
    const me = state.me ?? 1;
    for (const button of this.qa<HTMLButtonElement>('[data-vm-me]')) {
      const effect = state.mix_effects?.[+button.dataset.vmMe! - 1];
      lit(button, +button.dataset.vmMe! === me);
      button.disabled = !effect;
      button.classList.toggle('vm-onair', !!effect?.on_air);
    }
    lit(this.query('[data-vm-shift]'), ui.page > 0);
    for (let column = 0; column < ROW; column++) {
      const number = this.sourceOf(column);
      const source = number ? state.sources[number - 1]! : null;
      for (const bus of ['pgm', 'pvw'] as const) {
        const keyNumber = this.query<HTMLButtonElement>(`[data-vm-bus="${bus}"][data-vm-col="${column}"]`)!;
        const label = number ? sourceLegend(number) : '';
        if (keyNumber.textContent !== label) keyNumber.textContent = label;
        // the programme of an M/E can be taken only by a lower one
        keyNumber.disabled = !number || (number > INPUT_COUNT && number - INPUT_COUNT + 1 <= me);
        keyNumber.title = source ? `${bus === 'pgm' ? 'PGM' : 'PST'} ${number}: ${source.name}` : '';
        // the buses of the M/E the panel is on (`pgm` / `pvw` of the reply are M/E 1's)
        const effect = state.mix_effects?.[me - 1];
        lit(keyNumber, !!number && (bus === 'pgm' ? effect?.pgm ?? state.pgm : effect?.pvw ?? state.pvw) === number);
      }
      const nameElement = this.query(`[data-vm-name="${column}"]`);
      if (nameElement) { setDotName(nameElement, source?.name ?? '', 4, 'yellow', 2, 'left', 'chars'); nameElement.title = source?.name ?? ''; }
    }
    // X731
    for (const keyNumber of this.qa('[data-vm-trans]')) lit(keyNumber, keyNumber.dataset.vmTrans === state.trans.kind);
    lit(this.query('[data-vm-flag="reverse"]'), state.trans.reverse);
    lit(this.query('[data-vm-flag="flip_flop"]'), state.trans.flip_flop);
    lit(this.query('[data-vm-bkgd]'), state.trans.bkgd);
    for (const keyNumber of this.qa('[data-vm-tie]')) lit(keyNumber, state.keyers[+keyNumber.dataset.vmTie! - 1]!.tie);
    this.query('.vm-me')?.querySelector('[data-step="pattern"]')?.classList.toggle('wbs-dim', state.trans.kind !== 'wipe');
    const pat = this.query('[data-step="pattern"]');
    if (pat) paintStep(pat, this.optionsOf('pattern', state), String(state.trans.pattern), (value) => ({ 'vm-step': value }), state.trans.kind === 'wipe');
    lit(this.query('[data-vm-auto]'), state.trans.progress > 0 && state.trans.progress < 1);
    setDotName(this.query('[data-vm-rate]'), `${state.trans.rate}F`, 4, 'red');
    if (!this.bar) {
      const bar = this.query<HTMLInputElement>('[data-vm-tbar]')!;
      const position = 1 - state.trans.lever;
      if (+bar.value !== position) bar.value = String(position);
      this.query<HTMLElement>('.vm-tbar')!.style.setProperty('--pos', position.toFixed(3));
    }
    // X732
    const keyNumber = state.keyers[ui.edit - 1]!;
    for (const key of this.qa('[data-vm-keyon]')) lit(key, state.keyers[+key.dataset.vmKeyon! - 1]!.on);
    for (const key of this.qa('[data-vm-keytie]')) lit(key, state.keyers[+key.dataset.vmKeytie! - 1]!.tie);
    for (const key of this.qa('[data-vm-edit]')) lit(key, +key.dataset.vmEdit! === ui.edit);
    for (const button of this.qa('[data-vm-mode]')) lit(button, button.dataset.vmMode === keyNumber.mode);
    const fill = this.query('[data-step="fill"]');
    if (fill) paintStep(fill, sourceOptions(state, true), String(keyNumber.fill), (value) => ({ 'vm-step': value }), keyNumber.on);
    // X743
    paintChromaKeyer(this.root, state, lit);
    // X733
    state.dsks.forEach((downstreamKey, index) => {
      const keyerNumber = index + 1;
      lit(this.query(`[data-vm-dskcut="${keyerNumber}"]`), downstreamKey.on);
      lit(this.query(`[data-vm-dsktie="${keyerNumber}"]`), downstreamKey.tie);
      const ringElement = this.query(`[data-step="dskfill${keyerNumber}"]`);
      if (ringElement) paintStep(ringElement, sourceOptions(state, true), String(downstreamKey.fill), (value) => ({ 'vm-step': value }), downstreamKey.on);
      setDotName(this.query(`[data-vm-dskrate="${keyerNumber}"]`), `${downstreamKey.rate}F`, 4, 'red');
    });
    // X734: the bank of six
    const bankLegend = this.query('[data-vm-banklegend]');
    if (bankLegend) bankLegend.textContent = `${ui.auxBank * AUXILIARY_ROWS + 1}-${Math.min(state.auxes.length, (ui.auxBank + 1) * AUXILIARY_ROWS)}`;
    for (let row = 1; row <= AUXILIARY_ROWS; row++) {
      const automatic = state.auxes[ui.auxBank * AUXILIARY_ROWS + row - 1];
      const group = this.query(`[data-step="aux${row}"]`);
      if (!group) continue;
      group.classList.toggle('wbs-dim', !automatic);
      if (automatic) { group.setAttribute('data-title', automatic.name); paintStep(group, sourceOptions(state, true), String(automatic.source), (value) => ({ 'vm-step': value }), automatic.routed); }
    }
    // X759 and X744
    paintVideoEffects(this.root, state, ui.edit, lit);
    // X735
    for (const button of this.qa('[data-vm-preset]')) {
      const preset = +button.dataset.vmPreset!;
      lit(button, state.last_preset === preset);
      button.classList.toggle('vm-stored', state.presets[preset - 1]!.stored);
    }
    lit(this.query('[data-vm-store]'), state.store);
    lit(this.query('[data-vm-rec]'), ui.rec || state.recording > 0);
    for (const button of this.qa('[data-vm-macro]')) {
      const macro = +button.dataset.vmMacro!;
      lit(button, state.playing === macro || state.recording === macro);
      button.classList.toggle('vm-rec', state.recording === macro);
      button.classList.toggle('vm-stored', state.macros[macro - 1]!.steps > 0);
    }
    const sc = this.query('[data-step="scene"]');
    if (sc) paintStep(sc, this.optionsOf('scene', state), String(state.scene), (value) => ({ 'vm-step': value }));
    // X736
    const currentPlayer = state.players[state.player - 1]!;
    const pr = this.query('[data-step="player"]');
    if (pr) paintStep(pr, this.optionsOf('player', state), String(state.player), (value) => ({ 'vm-step': value }), currentPlayer.playing);
    lit(this.query('[data-vm-do="play"]'), currentPlayer.playing);
    lit(this.query('[data-vm-loop]'), currentPlayer.looped);
    // the knobs (not the one in the hand)
    for (const element of this.qa<HTMLElement>('[data-vm-knob]')) {
      if (element.dataset.vmKnob === this.turning) continue;
      const knob = this.knobOf(element.dataset.vmKnob!);
      if (knob) this.drawKnob(element, Math.max(0, Math.min(1, (knob.value - knob.range.minimum) / (knob.range.maximum - knob.range.minimum))));
    }
  }
}

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  new VisionMixer(stage).mount();
}
