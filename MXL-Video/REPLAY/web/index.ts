/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The REPLAY / `ISO` (isolated camera record) bucket of MXL (Media eXchange Layer) VIDEO (shown in the MXL look only): instant replay and `ISO` record as keys and a lever.
 *
 * Why: WardBeckSystems/XTM.WBSps.ca #198 (umbrella #185). Control only: no picture, no preview; keys, a lever, a knob,
 * lamps and dot-matrix readouts. The Tap's plugins (Ward-Beck-Audio-Tap apps/x-replay) drive mxl-replay, a separate
 * GPL-3.0 process, over its HTTP (HyperText Transfer Protocol) API (Application Programming Interface) only. The controls come from SPOG (Like.audio SPOG) iso-recorder (replay_angle, replay_speed,
 * replay_position, mark_poi, replay_play, to_air; the `ISO` lanes; RECORD ALL; the disk bar), none of its drawing.
 *
 *   X750 REPLAY CONTROL  2 wide. Yellow: the LSM (`EVS` Live Slow Motion replay server) channel's name. Red: its position timecode, its state and speed.
 *                        CHANNEL ring, ANGLE keys (one per camera), SPEED 25 / 50 / 75 / 100, MARK IN / OUT,
 *                        PLAY (latching), LIVE, TO AIR (red). The POSITION lever: top = the live edge, bottom = WINDOW
 *                        seconds back (a move scrubs, paused). WINDOW: an orange time knob, 5 … 600 s.
 *   X751 `ISO RECORD`      a `REC` key per camera (red when latched), its yellow name and red lamp (frames arriving);
 *                        `REC` ALL, STOP ALL; DISK LEFT; the amber RESTART lamp when the replay needs a restart.
 *   X752 CLIPS/PLAYLIST  CLIP ring (name / length), MAKE CLIP, SHOT, ADD TO LIST; PLAYLIST ring, CUE, PLAY, NEXT;
 *                        the time left of the list.
 *
 * It reads /api/x-replay, /api/x-iso and /api/x-clips each 500 milliseconds while the bucket shows; it POSTs on a press only.
 */
import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { elmaKnobSvg, installKnobDefinitions } from '../../../src/modules/insert-panel';
import { installPgDefinitions, PG_CAP } from '../../../src/modules/pg-fader';
import { read, send, type ReplayState, type IsoState, type ClipsState, type Route, type ReplayPost, type IsoPost, type ClipsPost } from './api';
import './replay.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket, for the MXL VIDEO drop-up. */
export const bucket = { id: 'replay', title: 'REPLAY / ISO', order: 60 };

/** How often the bucket reads the Tap while it shows. */
const POLL_MILLISECONDS = 500;
/** A hand on the lever or the knob: the poll does not move it back for this long after. */
const SETTLE_MILLISECONDS = 1500;
/** The LSM channels (the Tap's CHANNELS). */
const CHANNELS = ['A', 'B', 'C', 'D'];
/** The SPEED keys. */
const SPEEDS = ['25', '50', '75', '100'];
/** The WINDOW knob: the lever's travel in seconds. */
const WINDOW: KnobRange = { minimum: 5, maximum: 600, step: 5 };

/** What the bucket last read; null: no answer (no Tap, or a Tap without the REPLAY bucket). */
const st: { replay: ReplayState | null; iso: IsoState | null; clips: ClipsState | null } = { replay: null, iso: null, clips: null };
/** Until when the lever and the knob are the hand's. */
let handUntil = 0;

/** The module's top: brand (the theme sets it), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A key. */
const key = (attributes: string, label: string, title: string, className = '') =>
  `<button type="button" class="wbs-key${className ? ` ${className}` : ''}" ${attributes} aria-pressed="false" title="${escapeMarkup(title)}">${label}</button>`;
/** An empty dot screen that paint fills. */
const screen = (attributes: string, columns: number, className = '') => `<span class="dm-name xr-scr${className ? ` ${className}` : ''}" ${attributes} style="--dm-cols:${columns}"></span>`;

/** X750 REPLAY CONTROL. */
const controlHtml = () => `<section class="wbs-mod xr-mod xr-ctl" data-xr-mod="replay" data-rack-units="2" style="--rack-units:2" aria-label="X750 REPLAY CONTROL">
  ${top('X750')}
  ${screen('data-xr-alarm', 10, 'xr-alarm')}
  <div class="xr-cols">
    <div class="xr-col">
      ${screen('data-xr-chname', 8, 'xr-label')}
      ${screen('data-xr-tc', 11)}
      ${screen('data-xr-state', 11)}
      ${stepHtml('CHANNEL', 'channel', 'LSM CHANNEL', true)}
      <div class="wbs-mod-grp" data-title="ANGLE"><div class="wbs-keys" style="--wbs-keys:4" data-xr-angles></div></div>
      <div class="wbs-mod-grp" data-title="SPEED %"><div class="wbs-keys" style="--wbs-keys:4">${SPEEDS.map((speed) => key(`data-xr-speed="${speed}"`, speed, `Play at ${speed} %`)).join('')}</div></div>
      <div class="wbs-mod-grp" data-title="MARK"><div class="wbs-keys" style="--wbs-keys:2">${key('data-xr-key="mark_in"', 'IN', 'MARK IN at the position')}${key('data-xr-key="mark_out"', 'OUT', 'MARK OUT at the position')}</div></div>
      <div class="wbs-mod-grp" data-title="TRANSPORT"><div class="wbs-keys" style="--wbs-keys:3">${key('data-xr-play', 'PLAY', 'PLAY / PAUSE at the SPEED lit')}${key('data-xr-key="live"', 'LIVE', 'Back to live: the channel follows its camera')}${key('data-xr-key="to_air"', 'TO AIR', 'From IN at the SPEED lit: the replay rolls; the VISION MIXER bucket takes it to air', 'xr-red')}</div></div>
    </div>
    <div class="xr-col xr-lever-col">
      <div class="wbs-mod-grp xr-lever-grp" data-title="POSITION">
        <div class="pgf xr-lever" data-cap="red" style="--pos:1">
          <div class="pgf-slot"></div>
          <div class="pgf-scale"><b style="--at:1">LIVE</b><b style="--at:0.5" data-xr-mid>-30</b><b style="--at:0" data-xr-end>-60</b></div>
          ${PG_CAP}
          <input class="pgf-range" type="range" min="0" max="100" step="0.1" value="100" data-xr-lever aria-label="REPLAY POSITION: top the live edge, bottom WINDOW seconds back">
        </div>
      </div>
      <div class="wbs-mod-grp" data-title="WINDOW"><div class="xr-knob-grp">
        <span class="xr-knob ir-knob" data-xr-knob role="slider" tabindex="0" aria-label="WINDOW: the lever's travel in seconds" aria-valuemin="${WINDOW.minimum}" aria-valuemax="${WINDOW.maximum}">${elmaKnobSvg('orange')}</span>
        ${screen('data-xr-window', 5)}
      </div></div>
    </div>
  </div>
  <div class="wbs-mod-does">REPLAY CONTROL</div>
</section>`;

/** X751 `ISO RECORD`. */
const isoHtml = () => `<section class="wbs-mod xr-mod xr-iso" data-xr-mod="iso" data-rack-units="1" style="--rack-units:1" aria-label="X751 ISO RECORD">
  ${top('X751')}
  ${screen('data-xr-alarm', 10, 'xr-alarm')}
  <div class="wbs-mod-grp" data-title="REC"><div class="xr-cams" data-xr-cams></div></div>
  <div class="wbs-mod-grp" data-title="ALL"><div class="wbs-keys" style="--wbs-keys:2">${key('data-xr-isoall="all"', 'REC ALL', 'REC on every camera', 'xr-rec')}${key('data-xr-isoall="stop"', 'STOP ALL', 'REC off on every camera')}</div></div>
  <div class="wbs-mod-grp" data-title="DISK LEFT"><div class="xr-disk">${screen('data-xr-disk', 8)}<i class="ir-led ir-led-amber xr-restart" data-xr-restart title="RESTART: the replay takes the last change at its next start"></i></div></div>
  <div class="wbs-mod-does">ISO RECORD</div>
</section>`;

/** X752 CLIPS / PLAYLIST. */
const clipsHtml = () => `<section class="wbs-mod xr-mod xr-clips" data-xr-mod="clips" data-rack-units="1" style="--rack-units:1" aria-label="X752 CLIPS / PLAYLIST">
  ${top('X752')}
  ${screen('data-xr-alarm', 10, 'xr-alarm')}
  ${stepHtml('CLIP', 'clip', 'CLIP')}
  <div class="wbs-mod-grp" data-title="CLIP"><div class="wbs-keys" style="--wbs-keys:3">${key('data-xr-ckey="make"', 'MAKE', 'MAKE CLIP: a clip from the channel\u2019s IN and OUT')}${key('data-xr-ckey="shot"', 'SHOT', 'The clip to the channel: the first press cues it, the next plays it')}${key('data-xr-ckey="add"', 'ADD', 'ADD TO LIST: the clip to the end of the playlist')}</div></div>
  ${stepHtml('PLAYLIST', 'playlist', 'PLAYLIST')}
  <div class="wbs-mod-grp" data-title="PLAYLIST"><div class="wbs-keys" style="--wbs-keys:3">${key('data-xr-ckey="cue"', 'CUE', 'CUE the playlist on the channel')}${key('data-xr-ckey="play"', 'PLAY', 'PLAY the playlist on the channel')}${key('data-xr-ckey="next"', 'NEXT', 'Play the entry that waits cued')}</div></div>
  <div class="wbs-mod-grp" data-title="LEFT">${screen('data-xr-left', 8)}</div>
  <div class="wbs-mod-does">CLIPS / PLAYLIST</div>
</section>`;

/** Puts a lamp or a key's state. */
const lit = (element: Element | null, on: boolean) => {
  if (!element) return;
  element.classList.toggle(element.matches('.ir-led') ? 'lit' : 'active', on);
  if (element.matches('button')) element.setAttribute('aria-pressed', String(on));
};
/** Seconds as M:SS (or H:`MM`:SS). */
const clock = (seconds: number) => {
  const whole = Math.max(0, Math.round(seconds)), hours = Math.floor(whole / 3600), minutes = Math.floor((whole % 3600) / 60), rest = whole % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}` : `${minutes}:${String(rest).padStart(2, '0')}`;
};
/** Minutes as "2H 13M". */
const hoursMinutes = (minutes: number) => (minutes < 0 ? '--' : minutes >= 60 ? `${Math.floor(minutes / 60)}H ${Math.round(minutes % 60)}M` : `${Math.round(minutes)}M`);

/** The alarm of one module: the fault on blinking yellow dots, else nothing. */
function alarm(moduleElement: Element | null, fault: string, title = ''): void {
  const element = moduleElement?.querySelector('[data-xr-alarm]');
  if (!element) return;
  (element as HTMLElement).title = title;
  if (fault) setDotAlarm(element, fault, 10); else clearDotAlarm(element);
}
/** A fault the far end gave to a press, shown for a while. */
const flash = new Map<string, { text: string; until: number }>();
/** The fault of a module now: the press's, else no Tap, else no far end. */
function faultOf(moduleElement: string, state: { link: { online: boolean; error: string } } | null): [string, string] {
  const fault = flash.get(moduleElement);
  if (fault && fault.until > Date.now()) return [fault.text, fault.text];
  if (!state) return ['NO TAP', 'Start the Ward-Beck Audio Tap: it runs the REPLAY / ISO bucket'];
  if (!state.link.online) return ['NO REPLAY', state.link.error];
  return ['', ''];
}

/** Paints the X750. */
function paintControl(root: HTMLElement): void {
  const moduleElement = root.querySelector('[data-xr-mod="replay"]')!;
  const speed = st.replay, on = !!speed?.link.online;
  const [fault, why] = faultOf('replay', speed);
  alarm(moduleElement, fault, why);
  moduleElement.classList.toggle('xr-off', !on);
  moduleElement.querySelectorAll<HTMLButtonElement>('button').forEach((button) => { if (!button.closest('.dm-step')) button.disabled = !on; });
  const channel = speed?.channels.find((channel) => channel.id === speed.channel);
  setDotName(moduleElement.querySelector('[data-xr-chname]'), channel?.label ?? `LSM ${speed?.channel ?? 'A'}`, 8, 'yellow');
  setDotName(moduleElement.querySelector('[data-xr-tc]'), channel?.position_tc || '--:--:--:--', 11, 'red');
  setDotName(moduleElement.querySelector('[data-xr-state]'), channel ? `${(channel.state || '?').toUpperCase().slice(0, 6)} ${Math.round(channel.speed * 100)}%` : '', 11, on && speed?.playing ? 'green' : 'red');
  const channelOptions: StepOption[] = CHANNELS.slice(0, Math.max(2, speed?.channels.length ?? 2)).map((camera) => [camera, `LSM ${camera}`, speed?.channels.find((found) => found.id === camera)?.label]);
  paintStep(moduleElement.querySelector('[data-step="channel"]')!, channelOptions, speed?.channel ?? 'A', (value) => ({ 'xr-ch': value }), on);
  // ANGLE: one key per camera, drawn again when the count changes
  const angles = moduleElement.querySelector<HTMLElement>('[data-xr-angles]')!;
  const cams = speed?.cameras ?? ['CAM 1', 'CAM 2', 'CAM 3', 'CAM 4'];
  if (angles.dataset.n !== String(cams.length)) {
    angles.dataset.n = String(cams.length);
    angles.innerHTML = cams.map((camera, index) => key(`data-xr-angle="${index + 1}"`, String(index + 1), `ANGLE ${index + 1}: ${camera}`)).join('');
  }
  angles.querySelectorAll<HTMLButtonElement>('[data-xr-angle]').forEach((button) => { lit(button, +button.dataset.xrAngle! === speed?.angle); button.disabled = !on; button.title = `ANGLE ${button.dataset.xrAngle}: ${cams[+button.dataset.xrAngle! - 1] ?? ''}`; });
  moduleElement.querySelectorAll<HTMLButtonElement>('[data-xr-speed]').forEach((button) => lit(button, button.dataset.xrSpeed === speed?.speed));
  lit(moduleElement.querySelector('[data-xr-play]'), !!speed?.playing);
  lit(moduleElement.querySelector('[data-xr-key="live"]'), !!speed?.live);
  lit(moduleElement.querySelector('[data-xr-key="to_air"]'), !!speed?.playing);
  if (performance.now() > handUntil && speed) {
    paintLever(moduleElement, speed.position);
    paintKnob(moduleElement, speed.window_s);
  }
  const seconds = speed?.window_s ?? 60;
  setDotName(moduleElement.querySelector('[data-xr-window]'), `${Math.round(seconds)}S`, 5, 'red');
  const mid = moduleElement.querySelector('[data-xr-mid]'), end = moduleElement.querySelector('[data-xr-end]');
  if (mid) mid.textContent = `-${Math.round(seconds / 2)}`;
  if (end) end.textContent = `-${Math.round(seconds)}`;
}
/** Puts the lever at `p` %. */
function paintLever(moduleElement: Element, position: number): void {
  const range = moduleElement.querySelector<HTMLInputElement>('[data-xr-lever]');
  if (!range) return;
  range.value = String(position);
  (range.parentElement as HTMLElement).style.setProperty('--pos', String(position / 100));
}
/** Turns the WINDOW knob to `v` seconds. */
function paintKnob(moduleElement: Element, value: number): void {
  const knob = moduleElement.querySelector<HTMLElement>('[data-xr-knob]');
  if (!knob) return;
  const fraction = (value - WINDOW.minimum) / (WINDOW.maximum - WINDOW.minimum);
  knob.style.setProperty('--rot', `${(-135 + 270 * Math.min(1, Math.max(0, fraction))).toFixed(1)}deg`);
  knob.dataset.v = String(value);
  knob.setAttribute('aria-valuenow', String(value));
}

/** Paints the X751. */
function paintIso(root: HTMLElement): void {
  const moduleElement = root.querySelector('[data-xr-mod="iso"]')!;
  const speed = st.iso, on = !!speed?.link.online;
  const [fault, why] = faultOf('iso', speed);
  alarm(moduleElement, fault, why);
  moduleElement.classList.toggle('xr-off', !on);
  const box = moduleElement.querySelector<HTMLElement>('[data-xr-cams]')!;
  const cams = speed?.cameras ?? [];
  if (box.dataset.n !== String(cams.length)) {
    box.dataset.n = String(cams.length);
    box.innerHTML = cams.map((channel) => `<div class="xr-cam">${key(`data-xr-rec="${channel.n}"`, 'REC', `REC: record camera ${channel.n}`, 'xr-rec')}${screen(`data-xr-camname="${channel.n}"`, 8, 'xr-label')}<i class="ir-led ir-led-red" data-xr-reclamp="${channel.n}" title="Frames arriving"></i></div>`).join('');
  }
  for (const channel of cams) {
    const button = box.querySelector<HTMLButtonElement>(`[data-xr-rec="${channel.n}"]`);
    lit(button, channel.record);
    if (button) button.disabled = !on;
    setDotName(box.querySelector(`[data-xr-camname="${channel.n}"]`), channel.label, 8, 'yellow');
    const list = box.querySelector<HTMLElement>(`[data-xr-reclamp="${channel.n}"]`);
    lit(list, channel.recording);
    if (list) list.title = channel.write_error ? `WRITE ERROR: ${channel.write_error}` : channel.recording ? 'Frames arriving' : 'No frames';
  }
  moduleElement.querySelectorAll<HTMLButtonElement>('[data-xr-isoall]').forEach((button) => { button.disabled = !on; });
  setDotName(moduleElement.querySelector('[data-xr-disk]'), on ? hoursMinutes(speed!.disk_left_min) : '--', 8, 'red');
  lit(moduleElement.querySelector('[data-xr-restart]'), !!speed?.restart_required);
}

/** The options of the CLIP ring. */
const clipOptions = (): StepOption[] => {
  const channel = st.clips?.clips ?? [];
  return channel.length ? channel.map((clip, index) => [String(index), clip.name, clip.duration_s >= 0 ? `${clip.duration_s.toFixed(1)} s` : undefined, [clip.name.slice(0, 8), clip.duration_s >= 0 ? `${clip.duration_s.toFixed(1)}S` : '']]) : [['0', 'NO CLIPS', undefined, ['NO', 'CLIPS']]];
};
/** The options of the PLAYLIST ring. */
const listOptions = (): StepOption[] => {
  const lists = st.clips?.playlists ?? [];
  return lists.length ? lists.map((list, index) => [String(index), list.name, `${list.entries} entries${list.looped ? ', loop' : ''}`, [list.name.slice(0, 8), `${list.entries}${list.looped ? ' LOOP' : ''}`]]) : [['0', 'NO LISTS', undefined, ['NO', 'LISTS']]];
};

/** Paints the X752. */
function paintClips(root: HTMLElement): void {
  const moduleElement = root.querySelector('[data-xr-mod="clips"]')!;
  const speed = st.clips, on = !!speed?.link.online;
  const [fault, why] = faultOf('clips', speed);
  alarm(moduleElement, fault, why);
  moduleElement.classList.toggle('xr-off', !on);
  paintStep(moduleElement.querySelector('[data-step="clip"]')!, clipOptions(), String(speed?.clip ?? 0), (value) => ({ 'xr-clip': value }), on && !!speed?.clips.length);
  paintStep(moduleElement.querySelector('[data-step="playlist"]')!, listOptions(), String(speed?.playlist ?? 0), (value) => ({ 'xr-list': value }), on && !!speed?.playlists.length);
  moduleElement.querySelectorAll<HTMLButtonElement>('[data-xr-ckey]').forEach((button) => { button.disabled = !on; });
  lit(moduleElement.querySelector('[data-xr-ckey="play"]'), !!speed?.playing);
  setDotName(moduleElement.querySelector('[data-xr-left]'), on && speed!.list_left_s >= 0 ? clock(speed!.list_left_s) : '--', 8, on && speed!.playing ? 'green' : 'red');
}

/** Paints the whole bucket. */
function paint(root: HTMLElement): void {
  paintControl(root);
  paintIso(root);
  paintClips(root);
}

/** Sends a press to `route`; the answer repaints, a refusal shows on the module's alarm for 4 s. */
async function press(root: HTMLElement, route: Route, body: ReplayPost | IsoPost | ClipsPost): Promise<void> {
  const moduleElement = route === 'x-replay' ? 'replay' : route === 'x-iso' ? 'iso' : 'clips';
  try {
    const speed = await send<ReplayState & IsoState & ClipsState>(route, body);
    if (moduleElement === 'replay') st.replay = speed; else if (moduleElement === 'iso') st.iso = speed; else st.clips = speed;
    flash.delete(moduleElement);
  } catch (domEvent) {
    flash.set(moduleElement, { text: String((domEvent as Error).message || domEvent).toUpperCase(), until: Date.now() + 4000 });
  }
  paint(root);
}

/** A sender that sends at most each 80 milliseconds, and the last value always. Why: the lever and the knob move fast. */
function throttled<ElementType>(call: (value: ElementType) => void): (value: ElementType) => void {
  let last = 0, timer = 0, pending: { value: ElementType } | null = null;
  return (value: ElementType) => {
    const now = performance.now();
    if (now - last >= 80) { last = now; call(value); return; }
    pending = { value };
    if (!timer) timer = window.setTimeout(() => { timer = 0; last = performance.now(); if (pending) call(pending.value); pending = null; }, 80);
  };
}

/** Mounts the bucket into its stage. Why: the MXL VIDEO drop-up calls it the first time the bucket shows. */
export function mount(stage: HTMLElement): void {
  installKnobDefinitions();
  installPgDefinitions();
  stage.innerHTML = `<div class="wbs-bay xr-bay" data-xr-bucket aria-label="REPLAY / ISO BUCKET">${controlHtml()}${isoHtml()}${clipsHtml()}</div>`;
  const root = stage.querySelector<HTMLElement>('[data-xr-bucket]')!;
  paint(root);
  const sendPosition = throttled<number>((position) => { void press(root, 'x-replay', { position: position }); });
  const sendWindow = throttled<number>((seconds) => { void press(root, 'x-replay', { window_s: seconds }); });

  root.addEventListener('click', (domEvent) => {
    if (stepScreenClick(domEvent, (group) => (group.dataset.step === 'clip' ? clipOptions() : group.dataset.step === 'playlist' ? listOptions() : CHANNELS.map((channel) => [channel, `LSM ${channel}`] as StepOption)),
      (group, value): Record<string, string> => ({ [group.dataset.step === 'clip' ? 'xr-clip' : group.dataset.step === 'playlist' ? 'xr-list' : 'xr-ch']: value }))) return;
    const target = (domEvent.target as Element).closest<HTMLButtonElement>('button');
    if (!target || target.disabled) return;
    const data = target.dataset;
    if (data.xrCh) void press(root, 'x-replay', { channel: data.xrCh });
    else if (data.xrAngle) void press(root, 'x-replay', { angle: +data.xrAngle });
    else if (data.xrSpeed) void press(root, 'x-replay', { speed: data.xrSpeed });
    else if (data.xrKey) void press(root, 'x-replay', { key: data.xrKey as ReplayPost['key'] });
    else if (target.hasAttribute('data-xr-play')) void press(root, 'x-replay', { play: !st.replay?.playing });
    else if (data.xrRec) void press(root, 'x-iso', { cam: +data.xrRec, record: !st.iso?.cameras.find((channel) => channel.n === +data.xrRec!)?.record });
    else if (data.xrIsoall) void press(root, 'x-iso', data.xrIsoall === 'all' ? { all: true } : { stop: true });
    else if (data.xrClip) void press(root, 'x-clips', { clip: +data.xrClip });
    else if (data.xrList) void press(root, 'x-clips', { playlist: +data.xrList });
    else if (data.xrCkey) void press(root, 'x-clips', { key: data.xrCkey as ClipsPost['key'] });
  });
  // the POSITION lever
  root.addEventListener('input', (domEvent) => {
    const target = (domEvent.target as Element).closest<HTMLInputElement>('[data-xr-lever]');
    if (!target || !st.replay?.link.online) return;
    handUntil = performance.now() + SETTLE_MILLISECONDS;
    (target.parentElement as HTMLElement).style.setProperty('--pos', String(+target.value / 100));
    sendPosition(+target.value);
  });
  // the WINDOW knob: the drag law, the wheel, the arrows
  const knob = root.querySelector<HTMLElement>('[data-xr-knob]')!;
  const turnTo = (value: number) => {
    const position = Math.min(WINDOW.maximum, Math.max(WINDOW.minimum, Math.round(value / WINDOW.step!) * WINDOW.step!));
    if (+(knob.dataset.v ?? NaN) === position) return;
    handUntil = performance.now() + SETTLE_MILLISECONDS;
    paintKnob(knob.closest('.xr-mod')!, position);
    setDotName(root.querySelector('[data-xr-window]'), `${position}S`, 5, 'red');
    sendWindow(position);
  };
  const fractionOf = () => ((+(knob.dataset.v ?? 60)) - WINDOW.minimum) / (WINDOW.maximum - WINDOW.minimum);
  knob.addEventListener('pointerdown', (domEvent) => {
    if (domEvent.button > 0 || !st.replay?.link.online) return;
    handUntil = Infinity;
    knobDragTravel(domEvent, knob, WINDOW, fractionOf(), (whole) => turnTo(WINDOW.minimum + whole * (WINDOW.maximum - WINDOW.minimum)), () => { handUntil = performance.now() + SETTLE_MILLISECONDS; });
  });
  knob.addEventListener('wheel', (domEvent) => {
    if (!st.replay?.link.online) return;
    domEvent.preventDefault();
    const delta = wheelTravel(domEvent, WINDOW);
    if (delta) turnTo(WINDOW.minimum + (fractionOf() + delta) * (WINDOW.maximum - WINDOW.minimum));
  }, { passive: false });
  knob.addEventListener('keydown', (domEvent) => {
    const direction = domEvent.key === 'ArrowUp' || domEvent.key === 'ArrowRight' ? 1 : domEvent.key === 'ArrowDown' || domEvent.key === 'ArrowLeft' ? -1 : 0;
    if (!direction || !st.replay?.link.online) return;
    domEvent.preventDefault();
    turnTo(+(knob.dataset.v ?? 60) + direction * WINDOW.step! * (domEvent.shiftKey ? 1 : 4));
  });

  // read the Tap while the bucket shows (lazy off screen)
  let busy = false;
  new ShownTimer(POLL_MILLISECONDS, () => {
    if (busy) return;
    busy = true;
    void Promise.all([read<ReplayState>('x-replay'), read<IsoState>('x-iso'), read<ClipsState>('x-clips')]).then(([replies, index, channel]) => {
      st.replay = replies; st.iso = index; st.clips = channel;
      paint(root);
    }).finally(() => { busy = false; });
  }).watch(root);
}
