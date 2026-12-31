/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X754 CAMERA FOLLOW: an automatic camera director (WardBeckSystems/WBSps.ca-Site-building-tools#197). With AUTO on, a
 * switcher of X750 BLACKMAGIC, or the MXL (Media eXchange Layer) VISION MIXER, follows the person who talks. The Tap's plugin (apps/x-camera-follow,
 * /api/camera-follow) does the work and holds the rules; this face shows and sets it.
 *
 * AUTO: the key, and below it who has the shot or why AUTO went off. MICROPHONES: each A566 input with its lamp (it
 * talks), its level, its camera and its fader. SHOTS: the switcher, the wide shot, the slate. TIMES: minimum shot, hold
 * after speech, wide every so often, two talkers to wide.
 *
 * The page that switches AUTO on holds it: it tells the Tap that it is still there, and tells it when it closes. A page
 * that is lost ends AUTO and the shot stays. A Tap without the plugin: the module is not shown.
 */

import { tapBase } from '../../../src/core/tap-base';
import { escapeMarkup } from '../../../src/core/escape-markup';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { openDotMenu, type DotChoice } from '../../../src/views/xtm/lib/dot-select';

/** One microphone. `null`: the Tap does not know it now. */
export interface CameraFollowMicrophone {
  microphone: number; name: string | null; signal_connected: boolean | null; signal_on: boolean | null; level_decibels: number | null;
  talking: boolean | null; open: boolean | null; input: number; fader: number;
}
export interface CameraFollowState {
  /** A Tap before the VISION MIXER choice does not send it: then it is the ATEM. */
  mixer?: 'atem' | 'vision-mixer';
  auto: boolean; phase: string; stopped: string | null; error: string; device: number; mix_effect: number; connected: boolean; switcher: string | null;
  program: number | null; preview: number | null; target: number | null; shot_seconds: number | null; inputs: { source: number; name: string; short: string }[];
  wide: number; slate: number; minimum_shot_seconds: number; hold_seconds: number; wide_every_seconds: number; two_talkers_wide: boolean;
  microphones: CameraFollowMicrophone[];
}

const ROUTE = '/api/camera-follow';
/** The switchers and mix effects that the pick offers (the Tap's `DEVICES` and `MIX_EFFECTS`). */
const DEVICES = 8, MIX_EFFECTS = 4;
/** How often the page that holds AUTO says that it is still there. The Tap waits 75 seconds. */
const STILL_THERE_MILLISECONDS = 10_000;

/** The times: the Tap's key, its words, its unit is seconds. */
const TIMES = [['minimum_shot_seconds', 'MIN SHOT'], ['hold_seconds', 'HOLD'], ['wide_every_seconds', 'WIDE EVERY']] as const;

const key = (label: string, attributes: string, title: string, on = false) =>
  `<button type="button" class="wbs-key${on ? ' active lit' : ''}" aria-pressed="${on}" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;

/** The name of a switcher input: its short name, else its number; 0 is none. */
export function inputName(state: CameraFollowState, source: number | null): string {
  if (source === null) return '-';
  if (source === 0) return 'NONE';
  return state.inputs.find((input) => input.source === source)?.short || String(source);
}

/** The words on the switcher key. */
export function switcherWords(state: CameraFollowState): string {
  if (state.mixer === 'vision-mixer') return `VISION MIXER ME ${state.mix_effect}`;
  return state.device ? `ATEM ${state.device} ME ${state.mix_effect}` : 'NO SWITCHER';
}

/** The line below the AUTO key. */
export function stateWords(state: CameraFollowState): string {
  if (state.auto) {
    const next = state.target !== null && state.target !== state.program ? ` › ${inputName(state, state.target)}` : '';
    return `ON AIR ${inputName(state, state.program)}${next}`;
  }
  return state.error || (state.stopped ? `AUTO OFF: ${state.stopped}` : `AUTO OFF · ON AIR ${inputName(state, state.program)}`);
}

/** The level of a microphone; nothing is shown for what the Tap does not know. */
export function levelWords(microphone: CameraFollowMicrophone): string {
  if (microphone.signal_connected === null) return '-';
  if (!microphone.signal_connected) return 'NO SOURCE';
  return microphone.signal_on && microphone.level_decibels !== null ? `${Math.round(microphone.level_decibels)} dB` : 'NO SIGNAL';
}

/** Gives the inside of the module without what moves (`paintMoving`). Why: a key that is drawn again under the finger loses its press. */
export function cameraFollowHtml(state: CameraFollowState): string {
  const microphones = state.microphones.map((microphone) => `<li data-cf-row="${Number(microphone.microphone)}"><i class="tl-lamp" data-cf-talks></i>
      <span class="tsl-name">${escapeMarkup(microphone.name || `MIC ${microphone.microphone}`)}</span><span class="tsl-note cf-level" data-cf-level></span>
      ${key(inputName(state, microphone.input), `data-cf-input="${Number(microphone.microphone)}"`, `the camera of microphone ${microphone.microphone}`, microphone.input !== 0)}
      ${key(microphone.fader ? `F${microphone.fader}` : 'F-', `data-cf-fader="${Number(microphone.microphone)}"`, `the fader of microphone ${microphone.microphone} (0: none)`, microphone.fader !== 0)}</li>`).join('');
  const times = TIMES.map(([field, words]) => key(`${words} ${state[field] ? `${state[field]} S` : 'OFF'}`, `data-cf-time="${escapeMarkup(field)}"`, `${words.toLowerCase()}, seconds: click to type`)).join('');
  return `<div class="wbs-mod-grp" data-title="DIRECTOR"><div class="wbs-keys cf-auto">${key('AUTO', 'data-cf-auto', 'AUTO: the switcher follows the person who talks; a manual cut ends it', state.auto)}</div>
      <span class="tsl-note" data-cf-state></span></div>
    <div class="wbs-mod-grp tsl-list" data-title="MICROPHONES"><ul class="tsl-inputs">${microphones}</ul></div>
    <div class="wbs-mod-grp" data-title="SHOTS"><div class="wbs-keys cf-keys">
      ${key(switcherWords(state), 'data-cf-device', 'the switcher and its mix effect: an ATEM of X750 BLACKMAGIC, or the VISION MIXER', state.connected)}
      ${key(`WIDE ${inputName(state, state.wide)}`, 'data-cf-shot="wide"', 'the wide shot', state.wide !== 0)}
      ${key(`SLATE ${inputName(state, state.slate)}`, 'data-cf-shot="slate"', 'the slate: no microphone is open', state.slate !== 0)}
      ${key('TWO WIDE', 'data-cf-two', 'two people who talk together: the wide shot', state.two_talkers_wide)}</div></div>
    <div class="wbs-mod-grp" data-title="TIMES"><div class="wbs-keys cf-keys">${times}</div></div>`;
}

/** Puts what moves in place: who talks, the levels, what is on air. */
function paintMoving(section: HTMLElement, state: CameraFollowState): void {
  const write = (element: Element | null | undefined, text: string) => { if (element && element.textContent !== text) element.textContent = text; };
  for (const microphone of state.microphones) {
    const row = section.querySelector<HTMLElement>(`[data-cf-row="${microphone.microphone}"]`);
    if (!row) continue;
    row.classList.toggle('tsl-stale', microphone.open === false);
    const talks = microphone.talking === true && microphone.open === true;
    row.querySelector('[data-cf-talks]')!.className = `tl-lamp${talks ? ` ${state.program !== null && state.program === microphone.input ? 'tl-red' : 'tl-green'} lit` : ''}`;
    write(row.querySelector('[data-cf-level]'), levelWords(microphone));
  }
  const words = section.querySelector('[data-cf-state]');
  write(words, stateWords(state));
  words?.classList.toggle('tsl-fault', !state.auto && (state.error !== '' || state.stopped !== null));
}

/** Reads and shows the module inside `section`. */
export class CameraFollow {
  private state: CameraFollowState | null = null;
  private shown = '';
  /** A list is open: its key must stay. */
  private picking = false;
  /** This page switched AUTO on. */
  private holds = false;
  /** The name of this page for the Tap. */
  private readonly page = `page-${Math.random().toString(36).slice(2, 12)}`;
  private timer = 0;

  constructor(private section: HTMLElement) {
    section.hidden = true;
    section.addEventListener('click', (clickEvent) => this.click(clickEvent));
    section.addEventListener('focusin', (focusEvent) => { if (focusEvent.target === section) this.picking = true; });
    section.addEventListener('focusout', (focusEvent) => { if (focusEvent.target === section) this.picking = false; });
    window.addEventListener('pagehide', () => {
      if (this.holds) void this.post({ controller: this.page, gone: true }).catch(() => undefined);
    });
  }

  poll(): void {
    fetch(`${tapBase()}${ROUTE}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: CameraFollowState) => this.paint(state))
      .catch(() => this.paint(null));
  }

  /** `keepalive`: the request goes out also when the page closes. */
  private async post(body: Record<string, unknown>): Promise<CameraFollowState> {
    const response = await fetch(`${tapBase()}${ROUTE}`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(String(response.status));
    return await response.json() as CameraFollowState;
  }

  private send(body: Record<string, unknown>): void {
    this.post(body).then((state) => this.paint(state)).catch(() => this.poll());
  }

  /** AUTO on: this page holds it, also while another bucket shows. */
  private switchAuto(on: boolean): void {
    this.post(on ? { auto: true, controller: this.page } : { auto: false }).then((state) => {
      this.hold(on && state.auto);
      this.paint(state);
    }).catch(() => this.poll());
  }

  private hold(holds: boolean): void {
    this.holds = holds;
    window.clearInterval(this.timer);
    if (!holds) return;
    this.timer = window.setInterval(() => {
      this.post({ controller: this.page }).then((state) => { if (!state.auto) this.hold(false); }).catch(() => undefined);
    }, STILL_THERE_MILLISECONDS);
  }

  private paint(state: CameraFollowState | null): void {
    this.state = state?.microphones ? state : null;
    this.section.hidden = !this.state;
    if (!this.state) return;
    if (!this.state.auto && this.holds) this.hold(false);
    const markup = cameraFollowHtml(this.state);
    if (markup !== this.shown && !this.picking) {
      this.section.querySelector<HTMLElement>('.tsl-body')!.innerHTML = markup;
      this.shown = markup;
    }
    paintMoving(this.section, this.state);
  }

  /** The list of the switcher's inputs below a key. Without a switcher: the number is typed. */
  private pickInput(anchor: HTMLElement, state: CameraFollowState, current: number, title: string, done: (source: number) => void): void {
    if (!state.inputs.length) {
      this.typeNumber(title, current, done);
      return;
    }
    const choices: DotChoice[] = [{ value: '0', label: 'NONE' }, ...state.inputs.filter((input) => input.source > 0).map((input) => ({ value: String(input.source), label: `${input.source} ${input.name}` }))];
    openDotMenu(anchor, choices, String(current), (value) => done(+value), this.section, title);
  }

  private typeNumber(title: string, value: number, done: (typed: number) => void): void {
    openDotKeyboard({ title, value: String(value), maximum: 6, done: (typed) => { if (typed !== '' && Number.isFinite(+typed)) done(+typed); } });
  }

  private pickDevice(anchor: HTMLElement, state: CameraFollowState): void {
    const choices: DotChoice[] = [{ value: '0 1', label: 'NONE' }];
    for (let device = 1; device <= DEVICES; device++) {
      for (let mixEffect = 1; mixEffect <= MIX_EFFECTS; mixEffect++) choices.push({ value: `${device} ${mixEffect}`, label: `ATEM ${device} ME ${mixEffect}`, group: `X750 DEVICE ${device}` });
    }
    for (let mixEffect = 1; mixEffect <= MIX_EFFECTS; mixEffect++) choices.push({ value: `vision ${mixEffect}`, label: `VISION MIXER ME ${mixEffect}`, group: 'MXL VISION MIXER' });
    const current = state.mixer === 'vision-mixer' ? `vision ${state.mix_effect}` : `${state.device} ${state.mix_effect}`;
    openDotMenu(anchor, choices, current, (value) => {
      const [device, mixEffect] = value.split(' ');
      // a Tap before the VISION MIXER choice refuses `mixer`, so the ATEM is sent without it
      if (device === 'vision') this.send({ mixer: 'vision-mixer', mix_effect: +mixEffect });
      else this.send(state.mixer ? { mixer: 'atem', device: +device, mix_effect: +mixEffect } : { device: +device, mix_effect: +mixEffect });
    }, this.section, 'SWITCHER');
  }

  private click(clickEvent: Event): void {
    const target = (clickEvent.target as HTMLElement).closest<HTMLElement>('button');
    const state = this.state;
    if (!target || !state) return;
    const data = target.dataset;
    if (data.cfAuto !== undefined) this.switchAuto(!state.auto);
    else if (data.cfTwo !== undefined) this.send({ two_talkers_wide: !state.two_talkers_wide });
    else if (data.cfDevice !== undefined) this.pickDevice(target, state);
    else if (data.cfShot === 'wide' || data.cfShot === 'slate') {
      const shot = data.cfShot;
      this.pickInput(target, state, state[shot], shot.toUpperCase(), (source) => this.send({ [shot]: source }));
    } else if (data.cfTime) {
      const time = TIMES.find(([field]) => field === data.cfTime)!;
      this.typeNumber(`${time[1]} SECONDS`, state[time[0]], (seconds) => this.send({ [time[0]]: seconds }));
    } else this.clickMicrophone(target, state);
  }

  private clickMicrophone(target: HTMLElement, state: CameraFollowState): void {
    const number = +(target.dataset.cfInput ?? target.dataset.cfFader ?? 0);
    const microphone = state.microphones.find((one) => one.microphone === number);
    if (!microphone) return;
    if (target.dataset.cfInput) this.pickInput(target, state, microphone.input, `MIC ${number} INPUT`, (input) => this.send({ microphone: number, input }));
    else this.typeNumber(`MIC ${number} FADER`, microphone.fader, (fader) => this.send({ microphone: number, fader }));
  }
}
