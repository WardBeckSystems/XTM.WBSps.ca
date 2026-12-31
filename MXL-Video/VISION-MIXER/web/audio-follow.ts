/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X737 AUDIO FOLLOW (XTM.WBSps.ca#225, #226): the announcers cut their own cameras. Control only: no picture.
 *
 * Each of the eight M7886 Announcer Turrets of COMS has an audio detector; each detector drives a GPI (General Purpose
 * Interface) input of the VISION MIXER, and each GPI names the camera in front of its announcer in SET A and a second
 * one in SET B. The Tap (apps/x-vmix follow.rs) does the work; this module shows the lamps and sends the picks.
 *
 *   GPI row        8 amber lamps (lit: that announcer talks), the turret's yellow label under each, an EDIT key each
 *   EDIT GPI n     SOURCE ring (OFF, TURRET 1-8, M458S 1-8, A566 1-8), CAMERA A ring, CAMERA B ring, PTZ (Pan-Tilt-Zoom)
 *                  PRESET ring;
 *                  THRESHOLD knob (black), ATTACK / RELEASE / HOLD-OFF knobs (orange: times), the level screen
 *   FOLLOW         SET A / SET B (latching, one lit), AUTO-FOLLOW, CUT / AUTO, WIDE ring, WIDE AFTER knob (orange)
 *
 * House rules (#185): the scale rule (big keys), setting rings for the long lists, orange knobs for time, the touch
 * drag law (knob-drag.ts).
 */

import { setDotName, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { elmaKnobSvg } from '../../../src/modules/insert-panel';
import { visionMixer, type VisionMixerState, type VisionMixerAudioFollow, type VisionMixerFollow } from './vmix';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The mixer's state with its AUDIO FOLLOW (a Tap from before the AUDIO FOLLOW has none). */
type FollowState = VisionMixerState & { follow: VisionMixerFollow };
/** The last answer when it has the AUDIO FOLLOW, else null: the module stays dark. */
const current = (): FollowState | null => (visionMixer.s?.follow ? (visionMixer.s as FollowState) : null);

/** The GPI inputs (one per announcer turret). */
const GPI_COUNT = 8;

/** The knobs of the module: what each turns, its range and whether it is a time (orange). */
const KNOBS: Record<string, { range: KnobRange; label: string; title: string; time: boolean }> = {
  threshold: { range: { minimum: -70, maximum: 0, step: 1 }, label: 'THRESH', title: 'THRESHOLD: the speech level (dBFS) of the turret\'s microphone that counts as talking', time: false },
  attack: { range: { minimum: 0, maximum: 2000, step: 10 }, label: 'ATTACK', title: 'ATTACK: how long the announcer must talk before the GPI lights (ms)', time: true },
  release: { range: { minimum: 0, maximum: 5000, step: 10 }, label: 'RELEASE', title: 'RELEASE: how long the announcer must be quiet before the GPI goes out (ms)', time: true },
  hold_off: { range: { minimum: 0, maximum: 10, step: 0.1 }, label: 'HOLD-OFF', title: 'HOLD-OFF: the GPI must be lit this long before its camera is taken, and no take comes sooner after the last (s): a cough does not cut', time: true },
  wide_after: { range: { minimum: 0.5, maximum: 60, step: 0.5 }, label: 'WIDE AFT', title: 'WIDE AFTER: all quiet this long, the WIDE camera is taken (s)', time: true },
};

/** The local state of the module: the GPI being edited. */
const editing = { gpi: 1 };

/** A latching key. */
const key = (label: string, attributes: string, title: string, className = '') =>
  `<button type="button" class="wbs-key${className ? ` ${className}` : ''}" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
/** A knob of the module. */
const knob = (name: string) =>
  `<div class="vm-knob-wrap"><span class="ir-knob ir-pknob vm-knob" data-af-knob="${name}" tabindex="0" role="slider" aria-label="${escapeMarkup(KNOBS[name]!.label)}" title="${escapeMarkup(KNOBS[name]!.title)}"></span><span class="vm-legend">${escapeMarkup(KNOBS[name]!.label)}</span></div>`;

/**
 * The yellow label of turret `number`: the name the COMS faces gave it (kept in this browser under xtm.coms.names,
 * COMS.WBSps.ca names.ts), else `STN` n (the COMS faces' own name of a turret). Why: #225 "the turret's yellow label under each".
 */
function turretName(number: number): string {
  try {
    const names = JSON.parse(localStorage.getItem('xtm.coms.names') ?? '{}') as Record<string, string>;
    return names[`STN${number}`] ?? `STN ${number}`;
  } catch {
    return `STN ${number}`;
  }
}

/** The label of a detector pick ("turret-3" → the turret's name; the Tap's label for the rest). */
function detectorLabel(word: string, tapLabel: string): string {
  const turret = /^turret-(\d)$/.exec(word);
  return turret ? turretName(+turret[1]!) : tapLabel;
}

/** The HTML (HyperText Markup Language) of X737. Why: drawn once with the bay; `paintAudioFollow` lights it from each answer. */
export function audioFollowHtml(): string {
  const columns = Array.from({ length: GPI_COUNT }, (_, index) => index + 1);
  const lamps = columns.map((number) => `<span class="ir-lamp ir-lamp-amber vm-af-lamp" data-af-lamp="${number}" title="GPI ${number}: lit while its announcer talks"><i></i>${number}</span>`).join('');
  const names = columns.map((number) => `<span class="dm-name vm-name" data-af-name="${number}"></span>`).join('');
  const edits = columns.map((number) => key(String(number), `data-af-edit="${number}"`, `EDIT GPI ${number}: its source, cameras and times below`, 'vm-af-edit')).join('');
  return `<section class="wbs-mod vm-mod vm-follow" data-rack-units="3" data-rack-break="page" style="--rack-units:3" aria-label="X737 AUDIO FOLLOW">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>X737</span></div>
    <div class="vm-af-gpis">
      <span class="vm-row-legend">GPI</span>${lamps}
      <span class="vm-row-legend"></span>${names}
      <span class="vm-row-legend">EDIT</span>${edits}
    </div>
    <div class="vm-af-body">
      <div class="vm-af-rings">
        ${stepHtml('SOURCE', 'af-source', 'GPI SOURCE: the detector it follows', true)}
        ${stepHtml('CAMERA A', 'af-camera-a', 'GPI CAMERA in SET A', true)}
        ${stepHtml('CAMERA B', 'af-camera-b', 'GPI CAMERA in SET B', true)}
        ${stepHtml('PTZ PRESET', 'af-preset', 'GPI PTZ PRESET recalled before the cut', true)}
      </div>
      <div class="vm-af-knobs">
        <span class="dm-name vm-af-level" data-af-level title="the level of the turret's microphone now"></span>
        <div class="vm-knobs">${knob('threshold')}${knob('attack')}</div>
        <div class="vm-knobs">${knob('release')}${knob('hold_off')}</div>
      </div>
      <div class="vm-af-follow">
        <div class="wbs-mod-grp" data-title="CAMERA SET"><div class="wbs-keys vm-big" style="--wbs-keys:2">
          ${key('SET A', 'data-af-set="A"', 'SET A: the GPIs cut to their A cameras (B stands in for an OFF or moving A)')}${key('SET B', 'data-af-set="B"', 'SET B: the GPIs cut to their B cameras')}
        </div></div>
        <div class="wbs-keys vm-big" style="--wbs-keys:1">${key('AUTO-FOLLOW', 'data-af-auto', 'AUTO-FOLLOW: a talking announcer\'s camera goes to PST, then to PGM after the HOLD-OFF; off: the lamps only, the director cuts')}</div>
        <div class="wbs-mod-grp" data-title="TAKE"><div class="wbs-keys" style="--wbs-keys:2">
          ${key('CUT', 'data-af-take="cut"', 'the follow takes by CUT')}${key('AUTO', 'data-af-take="auto"', 'the follow takes by AUTO at the M/E RATE')}
        </div></div>
        <div class="vm-af-wide">${stepHtml('WIDE', 'af-wide', 'WIDE: the camera taken when all are quiet (STAY: the last)', true)}${knob('wide_after')}</div>
      </div>
    </div>
    <div class="wbs-mod-does">AUDIO FOLLOW</div>
  </section>`;
}

/** Sets a key lit or not, writing only on a change. */
function lit(element: Element | null, on: boolean): void {
  if (!element) return;
  if (element.classList.contains('active') !== on) element.classList.toggle('active', on);
  const pressed = String(on);
  if (element.getAttribute('aria-pressed') !== pressed) element.setAttribute('aria-pressed', pressed);
}

/** The mixer's sources as a camera ring's states (0 = `none`). */
function cameraOptions(state: VisionMixerState, none: string): StepOption[] {
  const sources: StepOption[] = state.sources.map((source) => [String(source.n), `${source.n} ${source.name}`, source.id, [fitDots(source.name, 8), `SRC ${source.n}`]] as const);
  return [['0', none, none === 'OFF' ? 'no camera' : 'stay on the last camera', [none]], ...sources];
}

/** The states of a ring of the module. */
function ringOptions(ring: string, state: FollowState): StepOption[] {
  if (ring === 'af-source') return state.follow.detectors.map(([word, label]) => { const name = detectorLabel(word, label); return [word, name, word, [fitDots(name, 8), word === 'off' ? '' : label]] as const; });
  if (ring === 'af-preset') return [['0', 'OFF', 'no preset', ['OFF']], ...Array.from({ length: 6 }, (_, index) => [String(index + 1), `PRESET ${index + 1}`, 'PTZ PRESETS', [`PRESET ${index + 1}`]] as const)];
  return cameraOptions(state, ring === 'af-wide' ? 'STAY' : 'OFF');
}

/** The GPI being edited. */
const editedGpi = (state: FollowState): VisionMixerAudioFollow => state.follow.gpis[editing.gpi - 1]!;

/** A knob's value now and the body that sets it. */
function knobOf(name: string, state: FollowState): { value: number; body: (value: number) => Record<string, unknown> } {
  if (name === 'wide_after') return { value: state.follow.wide_after_s, body: (value) => ({ wide_after_s: value }) };
  const gpi = editedGpi(state);
  const field = ({ threshold: 'threshold_db', attack: 'attack_ms', release: 'release_ms', hold_off: 'hold_off_s' } as const)[name as 'threshold' | 'attack' | 'release' | 'hold_off'];
  return { value: gpi[field], body: (value) => ({ gpi: editing.gpi, [field]: value }) };
}

/**
 * The module's behaviour inside the bay `root`: its clicks, knobs and wheel. `send` posts a body (the face's own,
 * which shows a refusal), `coalesce` the newest body of a knob being turned. Gives the painter.
 */
export function attachAudioFollow(root: HTMLElement, send: (body: Record<string, unknown>) => void, coalesce: (name: string, body: Record<string, unknown>) => void): () => void {
  const module = root.querySelector<HTMLElement>('.vm-follow')!;
  let turning: string | null = null;
  const place = (name: string, value: number) => { const range = KNOBS[name]!.range; return Math.max(0, Math.min(1, (value - range.minimum) / (range.maximum - range.minimum))); };
  const drawKnob = (element: HTMLElement, travel: number) => {
    const name = element.dataset.afKnob!;
    if (!element.firstElementChild) element.innerHTML = elmaKnobSvg(KNOBS[name]!.time ? 'orange' : 'black');
    element.style.setProperty('--rot', `${(-150 + 300 * travel).toFixed(1)}deg`);
  };
  const snap = (name: string, travel: number) => {
    const range = KNOBS[name]!.range;
    const value = range.minimum + Math.max(0, Math.min(1, travel)) * (range.maximum - range.minimum);
    return range.step ? Math.round(Math.round(value / range.step) * range.step * 1000) / 1000 : value;
  };
  const ring = (ring: string, value: string) => {
    const number = +value;
    if (ring === 'af-source') send({ gpi: editing.gpi, source: value });
    else if (ring === 'af-camera-a') send({ gpi: editing.gpi, camera_a: number });
    else if (ring === 'af-camera-b') send({ gpi: editing.gpi, camera_b: number });
    else if (ring === 'af-preset') send({ gpi: editing.gpi, preset: number });
    else if (ring === 'af-wide') send({ wide: number });
  };

  module.addEventListener('click', (clickEvent) => {
    const state = current();
    if (stepScreenClick(clickEvent, (group) => (state ? ringOptions(group.dataset.step!, state) : undefined), (_group, value) => ({ 'af-step': value }))) return;
    const target = (clickEvent.target as HTMLElement).closest<HTMLElement>('button');
    if (!target || !state) return;
    const data = target.dataset;
    if (data.stepDir) ring(target.closest<HTMLElement>('.dm-step')!.dataset.step!, data.afStep ?? '');
    else if (data.afEdit) { editing.gpi = +data.afEdit; paint(); }
    else if (data.afSet) send({ follow_set: data.afSet });
    else if (data.afAuto !== undefined) send({ auto_follow: !state.follow.auto_follow });
    else if (data.afTake) send({ follow_take: data.afTake });
  });
  module.addEventListener('pointerdown', (pointerEvent) => {
    const element = (pointerEvent.target as HTMLElement).closest<HTMLElement>('[data-af-knob]');
    const state = current();
    if (!element || !state) return;
    const name = element.dataset.afKnob!;
    const now = knobOf(name, state);
    turning = name;
    knobDragTravel(pointerEvent, element, KNOBS[name]!.range, place(name, now.value), (travel) => {
      const value = snap(name, travel);
      drawKnob(element, place(name, value));
      coalesce(`af-${name}`, now.body(value));
    }, () => { turning = null; });
  });
  module.addEventListener('wheel', (wheelEvent) => {
    const element = (wheelEvent.target as HTMLElement).closest<HTMLElement>('[data-af-knob]');
    const state = current();
    if (!element || !state) return;
    wheelEvent.preventDefault();
    const name = element.dataset.afKnob!;
    const now = knobOf(name, state);
    send(now.body(snap(name, place(name, now.value) + wheelTravel(wheelEvent, KNOBS[name]!.range))));
  }, { passive: false });

  /** Paints the module from the last answer. */
  function paint(): void {
    const state = current();
    module.classList.toggle('vm-off', !state);
    for (let number = 1; number <= GPI_COUNT; number++) {
      const gpi = state?.follow.gpis[number - 1];
      const lamp = module.querySelector(`[data-af-lamp="${number}"]`);
      lamp?.classList.toggle('lit', !!gpi?.on);
      const name = gpi ? detectorLabel(gpi.source, gpi.label) : turretName(number);
      const label = module.querySelector(`[data-af-name="${number}"]`);
      if (label) { setDotName(label, gpi?.source === 'off' ? '' : name, 4, 'yellow', 2, 'left', name.includes(' ') ? 'words' : 'chars'); (label as HTMLElement).title = name; }
      lit(module.querySelector(`[data-af-edit="${number}"]`), editing.gpi === number);
    }
    if (!state) return;
    const gpi = editedGpi(state);
    const group = (ring: string) => module.querySelector(`[data-step="${ring}"]`);
    const attributes = (value: string) => ({ 'af-step': value });
    for (const [ring, value, lamp] of [
      ['af-source', gpi.source, gpi.on], ['af-camera-a', String(gpi.camera_a), state.follow.set === 'A' && gpi.camera_a > 0],
      ['af-camera-b', String(gpi.camera_b), state.follow.set === 'B' && gpi.camera_b > 0], ['af-preset', String(gpi.preset), gpi.preset > 0],
      ['af-wide', String(state.follow.wide), state.follow.wide > 0 && state.pgm === state.follow.wide],
    ] as const) {
      const element = group(ring);
      if (element) { if (ring !== 'af-wide') element.setAttribute('data-title', `${ring === 'af-source' ? 'SOURCE' : ring === 'af-preset' ? 'PTZ PRESET' : `CAMERA ${ring.slice(-1).toUpperCase()}`} · GPI ${editing.gpi}`); paintStep(element, ringOptions(ring, state), value, attributes, lamp); }
    }
    setDotName(module.querySelector('[data-af-level]'), gpi.level_db === null ? (gpi.source.startsWith('turret') ? 'QUIET' : '') : `${Math.round(gpi.level_db)} DB`, 8, gpi.on ? 'green' : 'red');
    for (const setKey of module.querySelectorAll<HTMLElement>('[data-af-set]')) lit(setKey, setKey.dataset.afSet === state.follow.set);
    for (const takeKey of module.querySelectorAll<HTMLElement>('[data-af-take]')) lit(takeKey, takeKey.dataset.afTake === state.follow.take);
    lit(module.querySelector('[data-af-auto]'), state.follow.auto_follow);
    for (const element of module.querySelectorAll<HTMLElement>('[data-af-knob]')) {
      const name = element.dataset.afKnob!;
      if (name !== turning) drawKnob(element, place(name, knobOf(name, state).value));
    }
  }
  return paint;
}
