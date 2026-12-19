/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The REPLAY / ISO bucket of MXL VIDEO (shown in the MXL look only): instant replay and ISO record as keys and a lever.
 *
 * Why: WardBeckSystems/XTM.WBSps.ca #198 (umbrella #185). Control only: no picture, no preview; keys, a lever, a knob,
 * lamps and dot-matrix readouts. The Tap's plugins (Ward-Beck-Audio-Tap apps/x-replay) drive mxl-replay, a separate
 * GPL-3.0 process, over its HTTP API only. The controls come from SPOG iso-recorder (replay_angle, replay_speed,
 * replay_position, mark_poi, replay_play, to_air; the ISO lanes; RECORD ALL; the disk bar), none of its drawing.
 *
 *   X750 REPLAY CONTROL  2 wide. Yellow: the LSM channel's name. Red: its position timecode, its state and speed.
 *                        CHANNEL ring, ANGLE keys (one per camera), SPEED 25 / 50 / 75 / 100, MARK IN / OUT,
 *                        PLAY (latching), LIVE, TO AIR (red). The POSITION lever: top = the live edge, bottom = WINDOW
 *                        seconds back (a move scrubs, paused). WINDOW: an orange time knob, 5 … 600 s.
 *   X751 ISO RECORD      a REC key per camera (red when latched), its yellow name and red lamp (frames arriving);
 *                        REC ALL, STOP ALL; DISK LEFT; the amber RESTART lamp when the replay needs a restart.
 *   X752 CLIPS/PLAYLIST  CLIP ring (name / length), MAKE CLIP, SHOT, ADD TO LIST; PLAYLIST ring, CUE, PLAY, NEXT;
 *                        the time left of the list.
 *
 * It reads /api/x-replay, /api/x-iso and /api/x-clips each 500 ms while the bucket shows; it POSTs on a press only.
 */
import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { knobDragT, wheelT, type KnobRange } from '../../../src/modules/knob-drag';
import { elmaKnobSvg, installKnobDefs } from '../../../src/modules/insert-panel';
import { installPgDefs, PG_CAP } from '../../../src/modules/pg-fader';
import { esc } from '../../../src/modules/wbs-module';
import { read, send, type ReplayState, type IsoState, type ClipsState, type Route, type ReplayPost, type IsoPost, type ClipsPost } from './api';
import './replay.css';

/** The bucket, for the MXL VIDEO drop-up. */
export const bucket = { id: 'replay', title: 'REPLAY / ISO', order: 60 };

/** How often the bucket reads the Tap while it shows. */
const POLL_MS = 500;
/** A hand on the lever or the knob: the poll does not move it back for this long after. */
const SETTLE_MS = 1500;
/** The LSM channels (the Tap's CHANNELS). */
const CHANNELS = ['A', 'B', 'C', 'D'];
/** The SPEED keys. */
const SPEEDS = ['25', '50', '75', '100'];
/** The WINDOW knob: the lever's travel in seconds. */
const WINDOW: KnobRange = { min: 5, max: 600, step: 5 };

/** What the bucket last read; null: no answer (no Tap, or a Tap without the REPLAY bucket). */
const st: { replay: ReplayState | null; iso: IsoState | null; clips: ClipsState | null } = { replay: null, iso: null, clips: null };
/** Until when the lever and the knob are the hand's. */
let handUntil = 0;

/** The module's top: brand (the theme sets it), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A key. */
const key = (attrs: string, label: string, title: string, cls = '') =>
  `<button type="button" class="wbs-key${cls ? ` ${cls}` : ''}" ${attrs} aria-pressed="false" title="${esc(title)}">${label}</button>`;
/** An empty dot screen that paint fills. */
const scr = (attrs: string, cols: number, cls = '') => `<span class="dm-name xr-scr${cls ? ` ${cls}` : ''}" ${attrs} style="--dm-cols:${cols}"></span>`;

/** X750 REPLAY CONTROL. */
const controlHtml = () => `<section class="wbs-mod xr-mod xr-ctl" data-xr-mod="replay" data-rack-units="2" style="--rack-units:2" aria-label="X750 REPLAY CONTROL">
  ${top('X750')}
  ${scr('data-xr-alarm', 10, 'xr-alarm')}
  <div class="xr-cols">
    <div class="xr-col">
      ${scr('data-xr-chname', 8, 'xr-label')}
      ${scr('data-xr-tc', 11)}
      ${scr('data-xr-state', 11)}
      ${stepHtml('CHANNEL', 'channel', 'LSM CHANNEL', true)}
      <div class="wbs-mod-grp" data-title="ANGLE"><div class="wbs-keys" style="--wbs-keys:4" data-xr-angles></div></div>
      <div class="wbs-mod-grp" data-title="SPEED %"><div class="wbs-keys" style="--wbs-keys:4">${SPEEDS.map((s) => key(`data-xr-speed="${s}"`, s, `Play at ${s} %`)).join('')}</div></div>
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
        <span class="xr-knob ir-knob" data-xr-knob role="slider" tabindex="0" aria-label="WINDOW: the lever's travel in seconds" aria-valuemin="${WINDOW.min}" aria-valuemax="${WINDOW.max}">${elmaKnobSvg('orange')}</span>
        ${scr('data-xr-window', 5)}
      </div></div>
    </div>
  </div>
  <div class="wbs-mod-does">REPLAY CONTROL</div>
</section>`;

/** X751 ISO RECORD. */
const isoHtml = () => `<section class="wbs-mod xr-mod xr-iso" data-xr-mod="iso" data-rack-units="1" style="--rack-units:1" aria-label="X751 ISO RECORD">
  ${top('X751')}
  ${scr('data-xr-alarm', 10, 'xr-alarm')}
  <div class="wbs-mod-grp" data-title="REC"><div class="xr-cams" data-xr-cams></div></div>
  <div class="wbs-mod-grp" data-title="ALL"><div class="wbs-keys" style="--wbs-keys:2">${key('data-xr-isoall="all"', 'REC ALL', 'REC on every camera', 'xr-rec')}${key('data-xr-isoall="stop"', 'STOP ALL', 'REC off on every camera')}</div></div>
  <div class="wbs-mod-grp" data-title="DISK LEFT"><div class="xr-disk">${scr('data-xr-disk', 8)}<i class="ir-led ir-led-amber xr-restart" data-xr-restart title="RESTART: the replay takes the last change at its next start"></i></div></div>
  <div class="wbs-mod-does">ISO RECORD</div>
</section>`;

/** X752 CLIPS / PLAYLIST. */
const clipsHtml = () => `<section class="wbs-mod xr-mod xr-clips" data-xr-mod="clips" data-rack-units="1" style="--rack-units:1" aria-label="X752 CLIPS / PLAYLIST">
  ${top('X752')}
  ${scr('data-xr-alarm', 10, 'xr-alarm')}
  ${stepHtml('CLIP', 'clip', 'CLIP')}
  <div class="wbs-mod-grp" data-title="CLIP"><div class="wbs-keys" style="--wbs-keys:3">${key('data-xr-ckey="make"', 'MAKE', 'MAKE CLIP: a clip from the channel\u2019s IN and OUT')}${key('data-xr-ckey="shot"', 'SHOT', 'The clip to the channel: the first press cues it, the next plays it')}${key('data-xr-ckey="add"', 'ADD', 'ADD TO LIST: the clip to the end of the playlist')}</div></div>
  ${stepHtml('PLAYLIST', 'playlist', 'PLAYLIST')}
  <div class="wbs-mod-grp" data-title="PLAYLIST"><div class="wbs-keys" style="--wbs-keys:3">${key('data-xr-ckey="cue"', 'CUE', 'CUE the playlist on the channel')}${key('data-xr-ckey="play"', 'PLAY', 'PLAY the playlist on the channel')}${key('data-xr-ckey="next"', 'NEXT', 'Play the entry that waits cued')}</div></div>
  <div class="wbs-mod-grp" data-title="LEFT">${scr('data-xr-left', 8)}</div>
  <div class="wbs-mod-does">CLIPS / PLAYLIST</div>
</section>`;

/** Puts a lamp or a key's state. */
const lit = (el: Element | null, on: boolean) => {
  if (!el) return;
  el.classList.toggle(el.matches('.ir-led') ? 'lit' : 'active', on);
  if (el.matches('button')) el.setAttribute('aria-pressed', String(on));
};
/** Seconds as M:SS (or H:MM:SS). */
const clock = (s: number) => {
  const t = Math.max(0, Math.round(s)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};
/** Minutes as "2H 13M". */
const hm = (min: number) => (min < 0 ? '--' : min >= 60 ? `${Math.floor(min / 60)}H ${Math.round(min % 60)}M` : `${Math.round(min)}M`);

/** The alarm of one module: the fault on blinking yellow dots, else nothing. */
function alarm(mod: Element | null, fault: string, title = ''): void {
  const el = mod?.querySelector('[data-xr-alarm]');
  if (!el) return;
  (el as HTMLElement).title = title;
  if (fault) setDotAlarm(el, fault, 10); else clearDotAlarm(el);
}
/** A fault the far end gave to a press, shown for a while. */
const flash = new Map<string, { text: string; until: number }>();
/** The fault of a module now: the press's, else no Tap, else no far end. */
function faultOf(mod: string, s: { link: { online: boolean; error: string } } | null): [string, string] {
  const f = flash.get(mod);
  if (f && f.until > Date.now()) return [f.text, f.text];
  if (!s) return ['NO TAP', 'Start the Ward-Beck Audio Tap: it runs the REPLAY / ISO bucket'];
  if (!s.link.online) return ['NO REPLAY', s.link.error];
  return ['', ''];
}

/** Paints the X750. */
function paintControl(root: HTMLElement): void {
  const mod = root.querySelector('[data-xr-mod="replay"]')!;
  const s = st.replay, on = !!s?.link.online;
  const [fault, why] = faultOf('replay', s);
  alarm(mod, fault, why);
  mod.classList.toggle('xr-off', !on);
  mod.querySelectorAll<HTMLButtonElement>('button').forEach((b) => { if (!b.closest('.dm-step')) b.disabled = !on; });
  const ch = s?.channels.find((c) => c.id === s.channel);
  setDotName(mod.querySelector('[data-xr-chname]'), ch?.label ?? `LSM ${s?.channel ?? 'A'}`, 8, 'yellow');
  setDotName(mod.querySelector('[data-xr-tc]'), ch?.position_tc || '--:--:--:--', 11, 'red');
  setDotName(mod.querySelector('[data-xr-state]'), ch ? `${(ch.state || '?').toUpperCase().slice(0, 6)} ${Math.round(ch.speed * 100)}%` : '', 11, on && s?.playing ? 'green' : 'red');
  const chOpts: StepOpt[] = CHANNELS.slice(0, Math.max(2, s?.channels.length ?? 2)).map((c) => [c, `LSM ${c}`, s?.channels.find((x) => x.id === c)?.label]);
  paintStep(mod.querySelector('[data-step="channel"]')!, chOpts, s?.channel ?? 'A', (v) => ({ 'xr-ch': v }), on);
  // ANGLE: one key per camera, drawn again when the count changes
  const angles = mod.querySelector<HTMLElement>('[data-xr-angles]')!;
  const cams = s?.cameras ?? ['CAM 1', 'CAM 2', 'CAM 3', 'CAM 4'];
  if (angles.dataset.n !== String(cams.length)) {
    angles.dataset.n = String(cams.length);
    angles.innerHTML = cams.map((c, i) => key(`data-xr-angle="${i + 1}"`, String(i + 1), `ANGLE ${i + 1}: ${c}`)).join('');
  }
  angles.querySelectorAll<HTMLButtonElement>('[data-xr-angle]').forEach((b) => { lit(b, +b.dataset.xrAngle! === s?.angle); b.disabled = !on; b.title = `ANGLE ${b.dataset.xrAngle}: ${cams[+b.dataset.xrAngle! - 1] ?? ''}`; });
  mod.querySelectorAll<HTMLButtonElement>('[data-xr-speed]').forEach((b) => lit(b, b.dataset.xrSpeed === s?.speed));
  lit(mod.querySelector('[data-xr-play]'), !!s?.playing);
  lit(mod.querySelector('[data-xr-key="live"]'), !!s?.live);
  lit(mod.querySelector('[data-xr-key="to_air"]'), !!s?.playing);
  if (performance.now() > handUntil && s) {
    paintLever(mod, s.position);
    paintKnob(mod, s.window_s);
  }
  const w = s?.window_s ?? 60;
  setDotName(mod.querySelector('[data-xr-window]'), `${Math.round(w)}S`, 5, 'red');
  const mid = mod.querySelector('[data-xr-mid]'), end = mod.querySelector('[data-xr-end]');
  if (mid) mid.textContent = `-${Math.round(w / 2)}`;
  if (end) end.textContent = `-${Math.round(w)}`;
}
/** Puts the lever at `p` %. */
function paintLever(mod: Element, p: number): void {
  const r = mod.querySelector<HTMLInputElement>('[data-xr-lever]');
  if (!r) return;
  r.value = String(p);
  (r.parentElement as HTMLElement).style.setProperty('--pos', String(p / 100));
}
/** Turns the WINDOW knob to `v` seconds. */
function paintKnob(mod: Element, v: number): void {
  const k = mod.querySelector<HTMLElement>('[data-xr-knob]');
  if (!k) return;
  const t = (v - WINDOW.min) / (WINDOW.max - WINDOW.min);
  k.style.setProperty('--rot', `${(-135 + 270 * Math.min(1, Math.max(0, t))).toFixed(1)}deg`);
  k.dataset.v = String(v);
  k.setAttribute('aria-valuenow', String(v));
}

/** Paints the X751. */
function paintIso(root: HTMLElement): void {
  const mod = root.querySelector('[data-xr-mod="iso"]')!;
  const s = st.iso, on = !!s?.link.online;
  const [fault, why] = faultOf('iso', s);
  alarm(mod, fault, why);
  mod.classList.toggle('xr-off', !on);
  const box = mod.querySelector<HTMLElement>('[data-xr-cams]')!;
  const cams = s?.cameras ?? [];
  if (box.dataset.n !== String(cams.length)) {
    box.dataset.n = String(cams.length);
    box.innerHTML = cams.map((c) => `<div class="xr-cam">${key(`data-xr-rec="${c.n}"`, 'REC', `REC: record camera ${c.n}`, 'xr-rec')}${scr(`data-xr-camname="${c.n}"`, 8, 'xr-label')}<i class="ir-led ir-led-red" data-xr-reclamp="${c.n}" title="Frames arriving"></i></div>`).join('');
  }
  for (const c of cams) {
    const b = box.querySelector<HTMLButtonElement>(`[data-xr-rec="${c.n}"]`);
    lit(b, c.record);
    if (b) b.disabled = !on;
    setDotName(box.querySelector(`[data-xr-camname="${c.n}"]`), c.label, 8, 'yellow');
    const l = box.querySelector<HTMLElement>(`[data-xr-reclamp="${c.n}"]`);
    lit(l, c.recording);
    if (l) l.title = c.write_error ? `WRITE ERROR: ${c.write_error}` : c.recording ? 'Frames arriving' : 'No frames';
  }
  mod.querySelectorAll<HTMLButtonElement>('[data-xr-isoall]').forEach((b) => { b.disabled = !on; });
  setDotName(mod.querySelector('[data-xr-disk]'), on ? hm(s!.disk_left_min) : '--', 8, 'red');
  lit(mod.querySelector('[data-xr-restart]'), !!s?.restart_required);
}

/** The options of the CLIP ring. */
const clipOpts = (): StepOpt[] => {
  const c = st.clips?.clips ?? [];
  return c.length ? c.map((x, i) => [String(i), x.name, x.duration_s >= 0 ? `${x.duration_s.toFixed(1)} s` : undefined, [x.name.slice(0, 8), x.duration_s >= 0 ? `${x.duration_s.toFixed(1)}S` : '']]) : [['0', 'NO CLIPS', undefined, ['NO', 'CLIPS']]];
};
/** The options of the PLAYLIST ring. */
const listOpts = (): StepOpt[] => {
  const p = st.clips?.playlists ?? [];
  return p.length ? p.map((x, i) => [String(i), x.name, `${x.entries} entries${x.looped ? ', loop' : ''}`, [x.name.slice(0, 8), `${x.entries}${x.looped ? ' LOOP' : ''}`]]) : [['0', 'NO LISTS', undefined, ['NO', 'LISTS']]];
};

/** Paints the X752. */
function paintClips(root: HTMLElement): void {
  const mod = root.querySelector('[data-xr-mod="clips"]')!;
  const s = st.clips, on = !!s?.link.online;
  const [fault, why] = faultOf('clips', s);
  alarm(mod, fault, why);
  mod.classList.toggle('xr-off', !on);
  paintStep(mod.querySelector('[data-step="clip"]')!, clipOpts(), String(s?.clip ?? 0), (v) => ({ 'xr-clip': v }), on && !!s?.clips.length);
  paintStep(mod.querySelector('[data-step="playlist"]')!, listOpts(), String(s?.playlist ?? 0), (v) => ({ 'xr-list': v }), on && !!s?.playlists.length);
  mod.querySelectorAll<HTMLButtonElement>('[data-xr-ckey]').forEach((b) => { b.disabled = !on; });
  lit(mod.querySelector('[data-xr-ckey="play"]'), !!s?.playing);
  setDotName(mod.querySelector('[data-xr-left]'), on && s!.list_left_s >= 0 ? clock(s!.list_left_s) : '--', 8, on && s!.playing ? 'green' : 'red');
}

/** Paints the whole bucket. */
function paint(root: HTMLElement): void {
  paintControl(root);
  paintIso(root);
  paintClips(root);
}

/** Sends a press to `route`; the answer repaints, a refusal shows on the module's alarm for 4 s. */
async function press(root: HTMLElement, route: Route, body: ReplayPost | IsoPost | ClipsPost): Promise<void> {
  const mod = route === 'x-replay' ? 'replay' : route === 'x-iso' ? 'iso' : 'clips';
  try {
    const s = await send<ReplayState & IsoState & ClipsState>(route, body);
    if (mod === 'replay') st.replay = s; else if (mod === 'iso') st.iso = s; else st.clips = s;
    flash.delete(mod);
  } catch (e) {
    flash.set(mod, { text: String((e as Error).message || e).toUpperCase(), until: Date.now() + 4000 });
  }
  paint(root);
}

/** A sender that sends at most each 80 ms, and the last value always. Why: the lever and the knob move fast. */
function throttled<T>(f: (v: T) => void): (v: T) => void {
  let last = 0, timer = 0, pending: { v: T } | null = null;
  return (v: T) => {
    const now = performance.now();
    if (now - last >= 80) { last = now; f(v); return; }
    pending = { v };
    if (!timer) timer = window.setTimeout(() => { timer = 0; last = performance.now(); if (pending) f(pending.v); pending = null; }, 80);
  };
}

/** Mounts the bucket into its stage. Why: the MXL VIDEO drop-up calls it the first time the bucket shows. */
export function mount(stage: HTMLElement): void {
  installKnobDefs();
  installPgDefs();
  stage.innerHTML = `<div class="wbs-bay xr-bay" data-xr-bucket aria-label="REPLAY / ISO BUCKET">${controlHtml()}${isoHtml()}${clipsHtml()}</div>`;
  const root = stage.querySelector<HTMLElement>('[data-xr-bucket]')!;
  paint(root);
  const sendPos = throttled<number>((p) => { void press(root, 'x-replay', { position: p }); });
  const sendWin = throttled<number>((w) => { void press(root, 'x-replay', { window_s: w }); });

  root.addEventListener('click', (e) => {
    if (stepScreenClick(e, (g) => (g.dataset.step === 'clip' ? clipOpts() : g.dataset.step === 'playlist' ? listOpts() : CHANNELS.map((c) => [c, `LSM ${c}`] as StepOpt)),
      (g, v): Record<string, string> => ({ [g.dataset.step === 'clip' ? 'xr-clip' : g.dataset.step === 'playlist' ? 'xr-list' : 'xr-ch']: v }))) return;
    const t = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.xrCh) void press(root, 'x-replay', { channel: d.xrCh });
    else if (d.xrAngle) void press(root, 'x-replay', { angle: +d.xrAngle });
    else if (d.xrSpeed) void press(root, 'x-replay', { speed: d.xrSpeed });
    else if (d.xrKey) void press(root, 'x-replay', { key: d.xrKey as ReplayPost['key'] });
    else if (t.hasAttribute('data-xr-play')) void press(root, 'x-replay', { play: !st.replay?.playing });
    else if (d.xrRec) void press(root, 'x-iso', { cam: +d.xrRec, record: !st.iso?.cameras.find((c) => c.n === +d.xrRec!)?.record });
    else if (d.xrIsoall) void press(root, 'x-iso', d.xrIsoall === 'all' ? { all: true } : { stop: true });
    else if (d.xrClip) void press(root, 'x-clips', { clip: +d.xrClip });
    else if (d.xrList) void press(root, 'x-clips', { playlist: +d.xrList });
    else if (d.xrCkey) void press(root, 'x-clips', { key: d.xrCkey as ClipsPost['key'] });
  });
  // the POSITION lever
  root.addEventListener('input', (e) => {
    const r = (e.target as Element).closest<HTMLInputElement>('[data-xr-lever]');
    if (!r || !st.replay?.link.online) return;
    handUntil = performance.now() + SETTLE_MS;
    (r.parentElement as HTMLElement).style.setProperty('--pos', String(+r.value / 100));
    sendPos(+r.value);
  });
  // the WINDOW knob: the drag law, the wheel, the arrows
  const knob = root.querySelector<HTMLElement>('[data-xr-knob]')!;
  const turnTo = (v: number) => {
    const q = Math.min(WINDOW.max, Math.max(WINDOW.min, Math.round(v / WINDOW.step!) * WINDOW.step!));
    if (+(knob.dataset.v ?? NaN) === q) return;
    handUntil = performance.now() + SETTLE_MS;
    paintKnob(knob.closest('.xr-mod')!, q);
    setDotName(root.querySelector('[data-xr-window]'), `${q}S`, 5, 'red');
    sendWin(q);
  };
  const tOf = () => ((+(knob.dataset.v ?? 60)) - WINDOW.min) / (WINDOW.max - WINDOW.min);
  knob.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !st.replay?.link.online) return;
    handUntil = Infinity;
    knobDragT(e, knob, WINDOW, tOf(), (t) => turnTo(WINDOW.min + t * (WINDOW.max - WINDOW.min)), () => { handUntil = performance.now() + SETTLE_MS; });
  });
  knob.addEventListener('wheel', (e) => {
    if (!st.replay?.link.online) return;
    e.preventDefault();
    const d = wheelT(e, WINDOW);
    if (d) turnTo(WINDOW.min + (tOf() + d) * (WINDOW.max - WINDOW.min));
  }, { passive: false });
  knob.addEventListener('keydown', (e) => {
    const dir = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir || !st.replay?.link.online) return;
    e.preventDefault();
    turnTo(+(knob.dataset.v ?? 60) + dir * WINDOW.step! * (e.shiftKey ? 1 : 4));
  });

  // read the Tap while the bucket shows (lazy off screen)
  let busy = false;
  new ShownTimer(POLL_MS, () => {
    if (busy) return;
    busy = true;
    void Promise.all([read<ReplayState>('x-replay'), read<IsoState>('x-iso'), read<ClipsState>('x-clips')]).then(([r, i, c]) => {
      st.replay = r; st.iso = i; st.clips = c;
      paint(root);
    }).finally(() => { busy = false; });
  }).watch(root);
}
