/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VISION MIXER bucket (MXL VIDEO, XTM.WBSps.ca#195): the production switcher as keys and levers. Control only: no
 * picture, no preview. The Tap (apps/x-vmix) drives the FlowXer vision mixer over its HTTP API; this face sends keys.
 *
 * Ten modules wide:
 *   X730 PGM / PST BUSES (3 wide)  PGM row (red), the yellow source names, PST row (green), SHIFT: 1-12 › 13-24 › MEDIA
 *   X731 M/E TRANSITION (2 wide)   the T-bar, CUT, AUTO, RATE (orange), MIX / WIPE / STING, PATTERN ring, REV, FLIP,
 *                                  NEXT: BKGD KEY 1-4; under its bottom screw the FlowXer LINK (address, LINK key)
 *   X732 KEYERS                    ON 1-4, TIE 1-4, EDIT 1-4, MODE, FILL ring, CLIP knob, GAIN (Elma double-wing)
 *   X733 DSK                       DSK 1-2: CUT, AUTO, TIE, RATE (orange), FILL ring
 *   X734 AUX BUSES                 AUX 1-6: a source ring each (green while the IS-05 route is made)
 *   X735 ME PRESETS / MACROS       PRESET 1-8 + STORE, MACRO 1-8 + REC, SCENE ring + RECALL / STORE
 *   X736 STILLS / CLIPS            the player ring, PLAY, STOP, LOOP, CUE
 *   X737 AUDIO FOLLOW (3 wide)     8 GPI lamps (one per announcer turret) with the turrets' yellow labels, EDIT 1-8:
 *                                  SOURCE / CAMERA A / CAMERA B / PTZ PRESET rings, THRESHOLD, ATTACK, RELEASE, HOLD-OFF;
 *                                  SET A / SET B, AUTO-FOLLOW, CUT / AUTO, WIDE ring, WIDE AFTER (audio-follow.ts, #225, #226)
 *
 * Control elements after SPOG's vision-mixer (LikeDotAudio/APK.softapp.SPOG: inputs 24, keyersPerMe 4, dsks, auxes 6,
 * mePresets, macros, scenes, stills / clips); none of its drawing.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragT, wheelT, type KnobRange } from '../../../src/modules/knob-drag';
import { elmaKnobSvg, installKnobDefs } from '../../../src/modules/insert-panel';
import { installPgDefs, PG_CAP } from '../../../src/modules/pg-fader';
import { esc } from '../../../src/modules/wbs-module';
import { vm, type VmState } from './vmix';
import { audioFollowHtml, attachAudioFollow } from './audio-follow';
import './vmix.css';

/** The bucket: its id (the address, #vmix), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'vmix', title: 'VISION MIXER', order: 30 };

/** The source keys in a row (SPOG `shift12`). */
const ROW = 12;
/** The pages of SHIFT: 1-12, 13-24, the media 25-28. */
const PAGES = 3;
/** The poll period while shown (ms). */
const POLL_MS = 300;
/** The RATE knobs' range, in frames (the Tap takes 1 … 999; the knob sweeps 1 … 250). */
const RATE: KnobRange = { min: 1, max: 250, step: 1 };
/** CLIP and GAIN, 0 … 1. */
const UNIT: KnobRange = { min: 0, max: 1, step: 0.01 };

/** The local state of the face (not the mixer's): the SHIFT page, the keyer being edited, REC armed. */
const ui = { page: 0, edit: 1, rec: false };

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (label: string, attrs: string, title: string, cls = '') =>
  `<button type="button" class="wbs-key${cls ? ` ${cls}` : ''}" aria-pressed="false" ${attrs} title="${esc(title)}">${esc(label)}</button>`;
/** A knob: `kind` names it for the drag (data-vm-knob), `orange` for a time. */
const knob = (kind: string, label: string, title: string) =>
  `<div class="vm-knob-wrap"><span class="ir-knob ir-pknob vm-knob" data-vm-knob="${kind}" tabindex="0" role="slider" aria-label="${esc(label)}" title="${esc(title)}"></span><span class="vm-legend">${esc(label)}</span></div>`;

/** The sources as a ring's states (0 = none when `none`). */
function sourceOpts(s: VmState, none: boolean): StepOpt[] {
  const o: StepOpt[] = s.sources.map((x) => [String(x.n), `${x.n} ${x.name}`, x.id, [fitDots(x.name, 8), `SRC ${x.n}`]] as const);
  return none ? [['0', 'NONE', 'nothing', ['NONE']], ...o] : o;
}

/** The HTML of the bucket. Why: drawn once; `paint` sets the lamps, screens and knobs from each answer. */
function html(): string {
  const srcRow = (bus: 'pgm' | 'pvw') => Array.from({ length: ROW }, (_, i) =>
    `<button type="button" class="wbs-key vm-src vm-${bus}" data-vm-bus="${bus}" data-vm-col="${i}" aria-pressed="false"></button>`).join('');
  const names = Array.from({ length: ROW }, (_, i) => `<span class="dm-name vm-name" data-vm-name="${i}"></span>`).join('');
  const x730 = `<section class="wbs-mod vm-mod vm-buses" data-rack-units="3" style="--rack-units:3" aria-label="X730 PGM PST BUSES">
    ${top('X730')}
    <div class="vm-bus-grid">
      <span class="vm-row-legend">PGM</span>${srcRow('pgm')}
      <button type="button" class="wbs-key vm-shift" data-vm-shift aria-pressed="false" title="SHIFT: 1-12, 13-24, then STILL / CLIP"><b>SHIFT</b><small data-vm-page></small></button>
      <span class="vm-row-legend"></span>${names}
      <span class="vm-row-legend">PST</span>${srcRow('pvw')}
    </div>
    <div class="wbs-mod-does">PGM / PST BUSES</div>
  </section>`;
  const ties = ['BKGD', 'KEY 1', 'KEY 2', 'KEY 3', 'KEY 4'].map((l, i) => key(l, i ? `data-vm-tie="${i}"` : 'data-vm-bkgd', i ? `KEY ${i} goes with the next transition` : 'the background goes with the next transition')).join('');
  const x731 = `<section class="wbs-mod vm-mod vm-me" data-rack-units="2" style="--rack-units:2" aria-label="X731 M/E TRANSITION">
    ${top('X731')}
    <div class="vm-me-body">
      <div class="vm-tbar-col">
        <div class="pgf vm-tbar" data-cap="white" style="--pos:1"><i class="pgf-slot"></i>${PG_CAP}
          <input type="range" class="pgf-range" min="0" max="1" step="0.001" value="1" data-vm-tbar aria-label="T-BAR"></div>
        <span class="vm-legend">T-BAR</span>
      </div>
      <div class="vm-me-ctl">
        <span class="dm-name vm-link-scr" data-vm-link></span>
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
  const four = (attr: string, title: string) => [1, 2, 3, 4].map((k) => key(String(k), `${attr}="${k}"`, `${title} ${k}`)).join('');
  const x732 = `<section class="wbs-mod vm-mod vm-keyers" aria-label="X732 KEYERS">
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
  const dsk = (d: number) => `<div class="vm-dsk" data-vm-dsk="${d}">
    <div class="wbs-mod-grp" data-title="DSK ${d}"><div class="wbs-keys" style="--wbs-keys:3">
      ${key('CUT', `data-vm-dskcut="${d}"`, `DSK ${d} CUT: on / off now (lit: on air)`)}${key('AUTO', `data-vm-dskauto="${d}"`, `DSK ${d} AUTO: on / off at its RATE`)}${key('TIE', `data-vm-dsktie="${d}"`, `DSK ${d} goes with the next transition`)}
    </div></div>
    ${stepHtml(`FILL ${d}`, `dskfill${d}`, `DSK ${d} FILL`, true)}
    <div class="vm-knobs">${knob(`dskrate${d}`, 'RATE', `DSK ${d} RATE in frames`)}<span class="dm-name vm-rate" data-vm-dskrate="${d}"></span></div>
  </div>`;
  const x733 = `<section class="wbs-mod vm-mod vm-dsks" aria-label="X733 DSK">${top('X733')}${dsk(1)}${dsk(2)}<div class="wbs-mod-does">DSK</div></section>`;
  const x734 = `<section class="wbs-mod vm-mod vm-auxes" aria-label="X734 AUX BUSES">${top('X734')}
    ${Array.from({ length: 6 }, (_, i) => stepHtml(`AUX ${i + 1}`, `aux${i + 1}`, `AUX ${i + 1} SOURCE`, true)).join('')}
    <div class="wbs-mod-does">AUX BUSES</div></section>`;
  const eight = (attr: string, title: string) => Array.from({ length: 8 }, (_, i) => key(String(i + 1), `${attr}="${i + 1}"`, `${title} ${i + 1}`)).join('');
  const x735 = `<section class="wbs-mod vm-mod vm-presets" aria-label="X735 ME PRESETS AND MACROS">${top('X735')}
    <div class="wbs-mod-grp" data-title="ME PRESET"><div class="wbs-keys" style="--wbs-keys:4">${eight('data-vm-preset', 'ME PRESET')}</div></div>
    <div class="wbs-keys" style="--wbs-keys:1">${key('STORE', 'data-vm-store', 'STORE, then a PRESET key: keep the look there')}</div>
    <div class="wbs-mod-grp" data-title="MACRO"><div class="wbs-keys" style="--wbs-keys:4">${eight('data-vm-macro', 'MACRO')}</div></div>
    <div class="wbs-keys" style="--wbs-keys:1">${key('REC', 'data-vm-rec', 'REC, then a MACRO key: record the keys into it; REC again stops')}</div>
    ${stepHtml('SCENE', 'scene', 'SCENE')}
    <div class="wbs-keys" style="--wbs-keys:2">${key('RECALL', 'data-vm-scene="recall"', 'RECALL the scene: the whole switcher')}${key('STORE', 'data-vm-scene="store"', 'STORE the whole switcher in this scene')}</div>
    <div class="wbs-mod-does">ME PRESETS / MACROS</div></section>`;
  const x736 = `<section class="wbs-mod vm-mod vm-players" aria-label="X736 STILLS AND CLIPS">${top('X736')}
    ${stepHtml('PLAYER', 'player', 'STILL OR CLIP')}
    <div class="wbs-mod-grp" data-title="TRANSPORT"><div class="wbs-keys vm-big" style="--wbs-keys:2">
      ${key('PLAY', 'data-vm-do="play"', 'PLAY')}${key('STOP', 'data-vm-do="stop"', 'STOP')}${key('LOOP', 'data-vm-loop', 'LOOP')}${key('CUE', 'data-vm-do="cue"', 'CUE: to the first frame')}
    </div></div>
    <div class="wbs-mod-does">STILLS / CLIPS</div></section>`;
  return `<div class="wbs-bay vm-bay" data-rack-group="VISION MIXER">${x730}${x731}${x732}${x733}${x734}${x735}${x736}${audioFollowHtml()}</div>`;
}

/** Sets a key lit or not, writing only on a change. Why: the tallies of the page read aria-pressed. */
function lit(el: Element | null, on: boolean): void {
  if (!el) return;
  if (el.classList.contains('active') !== on) el.classList.toggle('active', on);
  const a = String(on);
  if (el.getAttribute('aria-pressed') !== a) el.setAttribute('aria-pressed', a);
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
    installKnobDefs();
    installPgDefs();
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.vm-bay')!;
    this.root.addEventListener('click', (e) => this.click(e));
    this.root.addEventListener('pointerdown', (e) => this.drag(e));
    this.root.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    const bar = this.root.querySelector<HTMLInputElement>('[data-vm-tbar]')!;
    bar.addEventListener('input', () => { this.bar = true; this.lever(1 - +bar.value); });
    bar.addEventListener('change', () => { this.bar = false; });
    this.paintFollow = attachAudioFollow(this.root, (body) => this.send(body), (name, body) => this.coalesce(name, body));
    vm.onChange(() => this.paint());
    new ShownTimer(POLL_MS, () => vm.poll()).watch(this.root);
    this.paint();
  }

  private q<T extends Element = HTMLElement>(s: string): T | null { return this.root.querySelector<T>(s); }
  private qa<T extends Element = HTMLElement>(s: string): T[] { return [...this.root.querySelectorAll<T>(s)]; }

  /** Sends a body; a refusal shows on the link screen as an alarm. */
  private send(body: Record<string, unknown>): void {
    vm.set(body).then((err) => { if (err) setDotAlarm(this.q('[data-vm-link]'), `REFUSED: ${err}`, 10); });
  }

  /** The T-bar: the newest lever goes, one request at a time. */
  private lever(v: number): void {
    this.barNext = Math.max(0, Math.min(1, v));
    if (this.barBusy) return;
    const go = (): void => {
      if (this.barNext === null) { this.barBusy = false; return; }
      const l = this.barNext;
      this.barNext = null;
      this.barBusy = true;
      vm.set({ lever: l }).finally(go);
    };
    go();
  }

  /** Sends the newest body of a knob being turned, one request at a time (a drag makes many). */
  private pend = new Map<string, Record<string, unknown>>();
  private pendBusy = false;
  private coalesce(kind: string, body: Record<string, unknown>): void {
    this.pend.set(kind, body);
    if (this.pendBusy) return;
    const go = (): void => {
      const first = this.pend.entries().next();
      if (first.done) { this.pendBusy = false; return; }
      this.pend.delete(first.value[0]);
      this.pendBusy = true;
      vm.set(first.value[1]).finally(go);
    };
    go();
  }

  /** The source number of a bus key, from the SHIFT page and its column (0: a key with nothing on this page). */
  private srcOf(col: number): number {
    const n = ui.page * ROW + col + 1;
    return n <= (vm.s?.sources.length ?? 0) ? n : 0;
  }

  private click(e: Event): void {
    // X737 handles its own keys and rings (audio-follow.ts)
    if ((e.target as Element).closest('.vm-follow')) return;
    const s = vm.s;
    if (stepScreenClick(e, (g) => (s ? this.optsOf(g.dataset.step!, s) : undefined), (_group, value) => ({ 'vm-step': value }))) return;
    const t = (e.target as HTMLElement).closest<HTMLElement>('button, [data-vm-host]');
    if (!t) return;
    const d = t.dataset;
    if (d.vmScrew !== undefined) {
      const g = this.q<HTMLElement>('[data-vm-linkgrp]')!;
      g.hidden = !g.hidden;
      lit(t, !g.hidden);
      return;
    }
    if (d.vmShift !== undefined) { ui.page = (ui.page + 1) % PAGES; this.paint(); return; }
    if (d.vmEdit) { ui.edit = +d.vmEdit; this.paint(); return; }
    if (d.vmHost !== undefined && s) {
      openDotKeyboard({ title: 'FLOWXER API', value: s.base.replace(/^http:\/\//, ''), max: 40, done: (v) => { if (v) this.send({ link: { base: `http://${v.replace(/^http:\/\//i, '')}` } }); } });
      return;
    }
    if (!s) return;
    if (d.stepDir) {
      const grp = t.closest<HTMLElement>('.dm-step')!;
      this.ring(grp.dataset.step!, d.vmStep ?? '');
      return;
    }
    if (d.vmBus) { const n = this.srcOf(+d.vmCol!); if (n) this.send({ [d.vmBus]: n }); }
    else if (d.vmTrans) this.send({ trans: d.vmTrans });
    else if (d.vmFlag) this.send({ [d.vmFlag]: !(s.trans as unknown as Record<string, boolean>)[d.vmFlag] });
    else if (d.vmBkgd !== undefined) this.send({ bkgd: !s.trans.bkgd });
    else if (d.vmTie) this.send({ key: +d.vmTie, tie: !s.keyers[+d.vmTie - 1]!.tie });
    else if (d.vmCut !== undefined) this.send({ cut: true });
    else if (d.vmAuto !== undefined) this.send({ auto: true });
    else if (d.vmLinkon !== undefined) this.send({ link: { enabled: !s.enabled } });
    else if (d.vmKeyon) this.send({ key: +d.vmKeyon, on: !s.keyers[+d.vmKeyon - 1]!.on });
    else if (d.vmKeytie) this.send({ key: +d.vmKeytie, tie: !s.keyers[+d.vmKeytie - 1]!.tie });
    else if (d.vmMode) this.send({ key: ui.edit, mode: d.vmMode });
    else if (d.vmDskcut) this.send({ dsk: +d.vmDskcut, cut: true });
    else if (d.vmDskauto) this.send({ dsk: +d.vmDskauto, auto: true });
    else if (d.vmDsktie) this.send({ dsk: +d.vmDsktie, tie: !s.dsks[+d.vmDsktie - 1]!.tie });
    else if (d.vmPreset) this.send({ preset: +d.vmPreset });
    else if (d.vmStore !== undefined) this.send({ store: !s.store });
    else if (d.vmRec !== undefined) {
      if (s.recording) this.send({ macro: s.recording, record: false });
      else { ui.rec = !ui.rec; this.paint(); }
    } else if (d.vmMacro) {
      const m = +d.vmMacro;
      if (ui.rec) { ui.rec = false; this.send({ macro: m, record: true }); }
      else if (s.recording === m) this.send({ macro: m, record: false });
      else this.send({ macro: m, play: true });
    } else if (d.vmScene) this.send({ [d.vmScene === 'recall' ? 'scene_recall' : 'scene_store']: true });
    else if (d.vmDo) this.send({ player: s.player, do: d.vmDo });
    else if (d.vmLoop !== undefined) this.send({ player: s.player, loop: !s.players[s.player - 1]!.looped });
  }

  /** A ring's states. */
  private optsOf(id: string, s: VmState): StepOpt[] {
    if (id === 'pattern') return s.patterns.map(([c, n]) => [String(c), n, `SMPTE ${c}`, [n.slice(0, 8), n.slice(8) || `SMPTE ${c}`]] as const);
    if (id === 'scene') return Array.from({ length: s.scenes }, (_, i) => [String(i + 1), `SCENE ${i + 1}`, `snapshot ${21 + i}`, ['SCENE', String(i + 1)]] as const);
    if (id === 'player') return s.players.map((p) => [String(p.n), p.name, `source ${p.source}`, [fitDots(p.name, 8), p.playing ? 'PLAYING' : '']] as const);
    return sourceOpts(s, true);
  }

  /** A ring's pick (BACK / NEXT or the list). */
  private ring(id: string, v: string): void {
    const n = +v;
    if (id === 'pattern') this.send({ pattern: n });
    else if (id === 'scene') this.send({ scene: n });
    else if (id === 'player') this.send({ player: n });
    else if (id === 'fill') this.send({ key: ui.edit, fill: n });
    else if (id.startsWith('dskfill')) this.send({ dsk: +id.slice(7), fill: n });
    else if (id.startsWith('aux')) this.send({ aux: +id.slice(3), source: n });
  }

  /** A knob's range, value and body maker. */
  private knobOf(kind: string): { c: KnobRange; v: number; body: (v: number) => Record<string, unknown> } | null {
    const s = vm.s;
    if (!s) return null;
    const k = s.keyers[ui.edit - 1]!;
    if (kind === 'rate') return { c: RATE, v: s.trans.rate, body: (v) => ({ rate: Math.round(v) }) };
    if (kind === 'clip') return { c: UNIT, v: k.clip, body: (v) => ({ key: ui.edit, clip: v }) };
    if (kind === 'gain') return { c: UNIT, v: k.gain, body: (v) => ({ key: ui.edit, gain: v }) };
    const d = /^dskrate(\d)$/.exec(kind);
    if (d) return { c: RATE, v: s.dsks[+d[1]! - 1]!.rate, body: (v) => ({ dsk: +d[1]!, rate: Math.round(v) }) };
    return null;
  }

  /** Turns a knob by the drag law (knob-drag.ts). */
  private drag(e: PointerEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-vm-knob]');
    if (!el) return;
    const k = this.knobOf(el.dataset.vmKnob!);
    if (!k) return;
    const t0 = (k.v - k.c.min) / (k.c.max - k.c.min);
    this.turning = el.dataset.vmKnob!;
    knobDragT(e, el, k.c, t0, (t) => {
      const v = k.c.min + Math.max(0, Math.min(1, t)) * (k.c.max - k.c.min);
      const r = k.c.step ? Math.round(v / k.c.step) * k.c.step : v;
      this.drawKnob(el, (r - k.c.min) / (k.c.max - k.c.min));
      this.coalesce(this.turning!, k.body(r));
    }, () => { this.turning = null; });
  }

  /** Turns a knob by the wheel. */
  private wheel(e: WheelEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-vm-knob]');
    if (!el) return;
    const k = this.knobOf(el.dataset.vmKnob!);
    if (!k) return;
    e.preventDefault();
    const t = Math.max(0, Math.min(1, (k.v - k.c.min) / (k.c.max - k.c.min) + wheelT(e, k.c)));
    const v = k.c.min + t * (k.c.max - k.c.min);
    this.send(k.body(k.c.step ? Math.round(v / k.c.step) * k.c.step : v));
  }

  /** Draws a knob at place `t`: the barrel Elma of every face; RATE orange (a time), GAIN the double-wing, CLIP black. */
  private drawKnob(el: HTMLElement, t: number): void {
    const kind = el.dataset.vmKnob!;
    if (!el.firstElementChild) el.innerHTML = elmaKnobSvg(kind === 'clip' || kind === 'gain' ? 'black' : 'orange', kind === 'gain');
    el.style.setProperty('--rot', `${(-150 + 300 * t).toFixed(1)}deg`);
  }

  /** Paints everything from the last answer. */
  private paint(): void {
    const s = vm.s;
    this.root.classList.toggle('vm-off', !s);
    this.paintFollow();
    const link = this.q('[data-vm-link]');
    if (!s) {
      clearDotAlarm(link);
      setDotName(link, vm.tap === false ? 'NO TAP' : '', 10, 'red');
      return;
    }
    // the link: green while FlowXer answers, a yellow alarm while it is away and the link is on
    if (s.enabled && !s.online) setDotAlarm(link, `NO MIXER: ${s.error || 'FlowXer does not answer'} (${s.base})`, 10);
    else { clearDotAlarm(link); setDotName(link, s.enabled ? 'FLOWXER' : 'LINK OFF', 10, s.enabled ? 'green' : 'red'); }
    setDotName(this.q('[data-vm-host]'), s.base.replace(/^http:\/\//, ''), 16, 'red');
    lit(this.q('[data-vm-linkon]'), s.enabled);
    this.q('[data-vm-online]')?.classList.toggle('lit', s.online);
    // X730
    const pg = this.q('[data-vm-page]');
    if (pg) pg.textContent = ['1-12', '13-24', 'MEDIA'][ui.page]!;
    lit(this.q('[data-vm-shift]'), ui.page > 0);
    for (let c = 0; c < ROW; c++) {
      const n = this.srcOf(c);
      const src = n ? s.sources[n - 1]! : null;
      for (const bus of ['pgm', 'pvw'] as const) {
        const k = this.q<HTMLButtonElement>(`[data-vm-bus="${bus}"][data-vm-col="${c}"]`)!;
        const label = n > LIVE_COUNT ? (n <= LIVE_COUNT + 2 ? `S${n - LIVE_COUNT}` : `C${n - LIVE_COUNT - 2}`) : n ? String(n) : '';
        if (k.textContent !== label) k.textContent = label;
        k.disabled = !n;
        k.title = src ? `${bus === 'pgm' ? 'PGM' : 'PST'} ${n}: ${src.name}` : '';
        lit(k, !!n && (bus === 'pgm' ? s.pgm === n : s.pvw === n));
      }
      const nm = this.q(`[data-vm-name="${c}"]`);
      if (nm) { setDotName(nm, src?.name ?? '', 4, 'yellow', 2, 'left', 'chars'); nm.title = src?.name ?? ''; }
    }
    // X731
    for (const k of this.qa('[data-vm-trans]')) lit(k, k.dataset.vmTrans === s.trans.kind);
    lit(this.q('[data-vm-flag="reverse"]'), s.trans.reverse);
    lit(this.q('[data-vm-flag="flip_flop"]'), s.trans.flip_flop);
    lit(this.q('[data-vm-bkgd]'), s.trans.bkgd);
    for (const k of this.qa('[data-vm-tie]')) lit(k, s.keyers[+k.dataset.vmTie! - 1]!.tie);
    this.q('.vm-me')?.querySelector('[data-step="pattern"]')?.classList.toggle('wbs-dim', s.trans.kind !== 'wipe');
    const pat = this.q('[data-step="pattern"]');
    if (pat) paintStep(pat, this.optsOf('pattern', s), String(s.trans.pattern), (v) => ({ 'vm-step': v }), s.trans.kind === 'wipe');
    lit(this.q('[data-vm-auto]'), s.trans.progress > 0 && s.trans.progress < 1);
    setDotName(this.q('[data-vm-rate]'), `${s.trans.rate}F`, 4, 'red');
    if (!this.bar) {
      const bar = this.q<HTMLInputElement>('[data-vm-tbar]')!;
      const pos = 1 - s.trans.lever;
      if (+bar.value !== pos) bar.value = String(pos);
      this.q<HTMLElement>('.vm-tbar')!.style.setProperty('--pos', pos.toFixed(3));
    }
    // X732
    const k = s.keyers[ui.edit - 1]!;
    for (const b of this.qa('[data-vm-keyon]')) lit(b, s.keyers[+b.dataset.vmKeyon! - 1]!.on);
    for (const b of this.qa('[data-vm-keytie]')) lit(b, s.keyers[+b.dataset.vmKeytie! - 1]!.tie);
    for (const b of this.qa('[data-vm-edit]')) lit(b, +b.dataset.vmEdit! === ui.edit);
    for (const b of this.qa('[data-vm-mode]')) lit(b, b.dataset.vmMode === k.mode);
    const fill = this.q('[data-step="fill"]');
    if (fill) paintStep(fill, sourceOpts(s, true), String(k.fill), (v) => ({ 'vm-step': v }), k.on);
    // X733
    s.dsks.forEach((dk, i) => {
      const d = i + 1;
      lit(this.q(`[data-vm-dskcut="${d}"]`), dk.on);
      lit(this.q(`[data-vm-dsktie="${d}"]`), dk.tie);
      const g = this.q(`[data-step="dskfill${d}"]`);
      if (g) paintStep(g, sourceOpts(s, true), String(dk.fill), (v) => ({ 'vm-step': v }), dk.on);
      setDotName(this.q(`[data-vm-dskrate="${d}"]`), `${dk.rate}F`, 4, 'red');
    });
    // X734
    s.auxes.forEach((a) => {
      const g = this.q(`[data-step="aux${a.n}"]`);
      if (g) { g.setAttribute('data-title', a.name); paintStep(g, sourceOpts(s, true), String(a.source), (v) => ({ 'vm-step': v }), a.routed); }
    });
    // X735
    for (const b of this.qa('[data-vm-preset]')) {
      const p = +b.dataset.vmPreset!;
      lit(b, s.last_preset === p);
      b.classList.toggle('vm-stored', s.presets[p - 1]!.stored);
    }
    lit(this.q('[data-vm-store]'), s.store);
    lit(this.q('[data-vm-rec]'), ui.rec || s.recording > 0);
    for (const b of this.qa('[data-vm-macro]')) {
      const m = +b.dataset.vmMacro!;
      lit(b, s.playing === m || s.recording === m);
      b.classList.toggle('vm-rec', s.recording === m);
      b.classList.toggle('vm-stored', s.macros[m - 1]!.steps > 0);
    }
    const sc = this.q('[data-step="scene"]');
    if (sc) paintStep(sc, this.optsOf('scene', s), String(s.scene), (v) => ({ 'vm-step': v }));
    // X736
    const pl = s.players[s.player - 1]!;
    const pr = this.q('[data-step="player"]');
    if (pr) paintStep(pr, this.optsOf('player', s), String(s.player), (v) => ({ 'vm-step': v }), pl.playing);
    lit(this.q('[data-vm-do="play"]'), pl.playing);
    lit(this.q('[data-vm-loop]'), pl.looped);
    // the knobs (not the one in the hand)
    for (const el of this.qa<HTMLElement>('[data-vm-knob]')) {
      if (el.dataset.vmKnob === this.turning) continue;
      const kk = this.knobOf(el.dataset.vmKnob!);
      if (kk) this.drawKnob(el, Math.max(0, Math.min(1, (kk.v - kk.c.min) / (kk.c.max - kk.c.min))));
    }
  }
}

/** The live sources (the rest are STILL 1-2, CLIP 1-2). */
const LIVE_COUNT = 24;

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  new VisionMixer(stage).mount();
}
