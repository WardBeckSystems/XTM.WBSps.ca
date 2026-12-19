/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ENCODE bucket of MXL VIDEO (shown in the MXL look only): out to the world.
 *
 * Why: WardBeckSystems/XTM.WBSps.ca #204 (umbrella #185). Control only: keys, rings, a knob, lamps and dot-matrix
 * readouts; no picture. The Tap's plugins (Ward-Beck-Audio-Tap apps/x-encode) drive mxl-srt-gateway and
 * mxl-webrtc-monitor over HTTP (and its NMOS node by IS-05), and OBS Studio over obs-websocket. The controls come from
 * SPOG encoder (destination, failover, drm, egress_mbps) and obs-recorder (record, stop, pause, scenes), none of its
 * drawing.
 *
 *   X755 ENCODER             yellow: the destination's name. DESTINATION ring (name / link state), PRIMARY and
 *                            SECONDARY (the leg it calls), AUTO with its FAILOVER time (an orange knob), DRM (SRT
 *                            AES-256), ON AIR (red), EGRESS in Mbit/s with the green CONNECTED lamp.
 *   X756 MONITOR OUT         CHANNEL ring 1 … 4 (yellow: its name), SOURCE ring (the MXL flows: name / VIDEO or
 *                            AUDIO), TAKE; VIDEO and AUDIO: what each leg takes, the green lamp while media arrives,
 *                            OFF keys.
 *   X757 RECORD DESTINATION  yellow: OBS. The record time; REC (red), PAUSE, STOP; SCENE ring and TAKE (the
 *                            programme scene: lit green on the screen when the ring shows it).
 *
 * The rings of MONITOR OUT and RECORD only browse; TAKE sends (a monitor route or a programme scene is not changed by
 * a turn of a ring). The bucket reads the Tap each 500 ms while it shows; it POSTs on a press only.
 */
import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { knobDragT, wheelT, type KnobRange } from '../../../src/modules/knob-drag';
import { elmaKnobSvg, installKnobDefs } from '../../../src/modules/insert-panel';
import { esc } from '../../../src/modules/wbs-module';
import { read, send, type EncoderState, type MonitorState, type RecordState, type Route, type EncoderPost, type MonitorPost, type RecordPost } from './api';
import './encode.css';

/** The bucket, for the MXL VIDEO drop-up. */
export const bucket = { id: 'encode', title: 'ENCODE', order: 120 };

const POLL_MS = 500;
const SETTLE_MS = 1500;
/** The FAILOVER knob: seconds PRIMARY may be down before AUTO moves. */
const FAILOVER: KnobRange = { min: 1, max: 30, step: 1 };

const st: { enc: EncoderState | null; mon: MonitorState | null; rec: RecordState | null } = { enc: null, mon: null, rec: null };
/** The rings that only browse: the place shown (null: follow the Tap). */
const browse: { source: number | null; scene: number | null } = { source: null, scene: null };
let handUntil = 0;

const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
const key = (attrs: string, label: string, title: string, cls = '') =>
  `<button type="button" class="wbs-key${cls ? ` ${cls}` : ''}" ${attrs} aria-pressed="false" title="${esc(title)}">${label}</button>`;
const scr = (attrs: string, cols: number, cls = '') => `<span class="dm-name xe-scr${cls ? ` ${cls}` : ''}" ${attrs} style="--dm-cols:${cols}"></span>`;
const lamp = (attrs: string, colour: 'red' | 'green' | 'amber', title: string) => `<i class="ir-led ir-led-${colour} xe-lamp" ${attrs} title="${esc(title)}"></i>`;

/** X755 ENCODER. */
const encoderHtml = () => `<section class="wbs-mod xe-mod" data-xe-mod="enc" data-rack-units="1" style="--rack-units:1" aria-label="X755 ENCODER">
  ${top('X755')}
  ${scr('data-xe-alarm', 10, 'xe-alarm')}
  ${scr('data-xe-name', 8, 'xe-label')}
  ${stepHtml('DESTINATION', 'dest', 'DESTINATION')}
  <div class="wbs-mod-grp" data-title="LEG"><div class="wbs-keys" style="--wbs-keys:2">${key('data-xe-leg="primary"', 'PRIMARY', 'Call the PRIMARY address')}${key('data-xe-leg="secondary"', 'SECOND', 'Call the SECONDARY address')}</div></div>
  <div class="wbs-mod-grp" data-title="FAILOVER"><div class="xe-auto">
    ${key('data-xe-auto', 'AUTO', 'AUTO: to SECONDARY when PRIMARY is down the FAILOVER time')}
    <span class="xe-knob ir-knob" data-xe-knob role="slider" tabindex="0" aria-label="FAILOVER time in seconds" aria-valuemin="${FAILOVER.min}" aria-valuemax="${FAILOVER.max}">${elmaKnobSvg('orange')}</span>
    ${scr('data-xe-fail', 3)}
  </div></div>
  <div class="wbs-mod-grp" data-title="OUT"><div class="wbs-keys" style="--wbs-keys:2">${key('data-xe-drm', 'DRM', 'DRM: SRT AES-256 with the Tap\u2019s passphrase; out: clear')}${key('data-xe-air', 'ON AIR', 'ON AIR: the encoder sends', 'xe-red')}</div></div>
  <div class="wbs-mod-grp" data-title="EGRESS MBIT/S"><div class="xe-row">${scr('data-xe-egress', 6)}${lamp('data-xe-conn', 'green', 'CONNECTED: the SRT link is up')}</div></div>
  <div class="wbs-mod-does">ENCODER</div>
</section>`;

/** X756 MONITOR OUT. */
const monitorHtml = () => `<section class="wbs-mod xe-mod" data-xe-mod="mon" data-rack-units="1" style="--rack-units:1" aria-label="X756 MONITOR OUT">
  ${top('X756')}
  ${scr('data-xe-alarm', 10, 'xe-alarm')}
  ${scr('data-xe-chname', 8, 'xe-label')}
  ${stepHtml('CHANNEL', 'channel', 'MONITOR CHANNEL', true)}
  ${stepHtml('SOURCE', 'source', 'SOURCE')}
  <div class="wbs-mod-grp" data-title="ROUTE"><div class="wbs-keys" style="--wbs-keys:1">${key('data-xe-take="source"', 'TAKE', 'TAKE: the SOURCE to the channel (a video flow to its video, an audio flow to its audio)')}</div></div>
  <div class="wbs-mod-grp" data-title="VIDEO"><div class="xe-leg">${scr('data-xe-vflow', 8)}${lamp('data-xe-vlive', 'green', 'VIDEO arrives')}${key('data-xe-off="video"', 'OFF', 'Take the video off this channel')}</div></div>
  <div class="wbs-mod-grp" data-title="AUDIO"><div class="xe-leg">${scr('data-xe-aflow', 8)}${lamp('data-xe-alive', 'green', 'AUDIO arrives')}${key('data-xe-off="audio"', 'OFF', 'Take the audio off this channel')}</div></div>
  <div class="wbs-mod-does">MONITOR OUT</div>
</section>`;

/** X757 RECORD DESTINATION. */
const recordHtml = () => `<section class="wbs-mod xe-mod" data-xe-mod="rec" data-rack-units="1" style="--rack-units:1" aria-label="X757 RECORD DESTINATION">
  ${top('X757')}
  ${scr('data-xe-alarm', 10, 'xe-alarm')}
  ${scr('data-xe-obs', 8, 'xe-label')}
  <div class="wbs-mod-grp" data-title="TIME"><div class="xe-row">${scr('data-xe-time', 8)}${lamp('data-xe-reclamp', 'red', 'OBS records')}</div></div>
  <div class="wbs-mod-grp" data-title="RECORD"><div class="wbs-keys xe-big" style="--wbs-keys:3">${key('data-xe-rkey="rec"', 'REC', 'REC: OBS starts recording', 'xe-red')}${key('data-xe-rkey="pause"', 'PAUSE', 'PAUSE / go on')}${key('data-xe-rkey="stop"', 'STOP', 'STOP: OBS stops recording')}</div></div>
  ${stepHtml('SCENE', 'scene', 'OBS SCENE')}
  <div class="wbs-mod-grp" data-title="PROGRAMME"><div class="wbs-keys" style="--wbs-keys:1">${key('data-xe-take="scene"', 'TAKE', 'TAKE: the SCENE to OBS\u2019s programme')}</div></div>
  <div class="wbs-mod-does">RECORD DESTINATION</div>
</section>`;

const lit = (el: Element | null, on: boolean) => {
  if (!el) return;
  el.classList.toggle(el.matches('.ir-led') ? 'lit' : 'active', on);
  if (el.matches('button')) el.setAttribute('aria-pressed', String(on));
};

/** A fault a press got, shown for a while. */
const flash = new Map<string, { text: string; until: number }>();
function alarm(mod: Element, name: string, s: { link: { online: boolean; error: string } } | null, far: string): boolean {
  const el = mod.querySelector('[data-xe-alarm]');
  const f = flash.get(name);
  const [fault, why] = f && f.until > Date.now() ? [f.text, f.text] : !s ? ['NO TAP', 'Start the Ward-Beck Audio Tap: it runs the ENCODE bucket'] : !s.link.online ? [`NO ${far}`, s.link.error] : ['', ''];
  if (el) { (el as HTMLElement).title = why; if (fault) setDotAlarm(el, fault, 10); else clearDotAlarm(el); }
  const on = !!s?.link.online;
  mod.classList.toggle('xe-off', !on);
  mod.querySelectorAll<HTMLButtonElement>('button:not([data-step-dir])').forEach((b) => { b.disabled = !on; });
  return on;
}

function paintFailKnob(mod: Element, v: number): void {
  const k = mod.querySelector<HTMLElement>('[data-xe-knob]');
  if (!k) return;
  const t = (v - FAILOVER.min) / (FAILOVER.max - FAILOVER.min);
  k.style.setProperty('--rot', `${(-135 + 270 * Math.min(1, Math.max(0, t))).toFixed(1)}deg`);
  k.dataset.v = String(v);
  k.setAttribute('aria-valuenow', String(v));
  setDotName(mod.querySelector('[data-xe-fail]'), `${Math.round(v)}S`, 3, 'red');
}

const destOpts = (): StepOpt[] => {
  const d = st.enc?.dests ?? [];
  return d.length ? d.map((x, i) => [String(i), x.label, x.peer || 'listener', [x.label.slice(0, 8), i === st.enc!.dest ? (st.enc!.state || '?').slice(0, 8) : '']]) : [['0', 'NO EGRESS', undefined, ['NO', 'EGRESS']]];
};
function paintEncoder(root: HTMLElement): void {
  const mod = root.querySelector('[data-xe-mod="enc"]')!;
  const s = st.enc;
  const on = alarm(mod, 'enc', s, 'GATEWAY');
  setDotName(mod.querySelector('[data-xe-name]'), s?.dests[s.dest]?.label ?? 'ENCODER', 8, 'yellow');
  paintStep(mod.querySelector('[data-step="dest"]')!, destOpts(), String(s?.dest ?? 0), (v) => ({ 'xe-dest': v }), on && !!s?.connected);
  mod.querySelectorAll<HTMLButtonElement>('[data-xe-leg]').forEach((b) => {
    lit(b, b.dataset.xeLeg === s?.leg);
    const a = b.dataset.xeLeg === 'primary' ? s?.primary : s?.secondary;
    b.title = `${b.dataset.xeLeg!.toUpperCase()}: ${a || 'no address (POST /api/x-encoder)'}`;
    if (!a) b.disabled = true;
  });
  lit(mod.querySelector('[data-xe-auto]'), !!s?.auto);
  lit(mod.querySelector('[data-xe-drm]'), !!s?.drm);
  lit(mod.querySelector('[data-xe-air]'), !!s?.on_air);
  lit(mod.querySelector('[data-xe-conn]'), !!s?.connected);
  setDotName(mod.querySelector('[data-xe-egress]'), on && s!.egress_mbps >= 0 ? s!.egress_mbps.toFixed(1) : '--', 6, 'red');
  if (performance.now() > handUntil) paintFailKnob(mod, s?.failover_s ?? 3);
}

const chanOpts = (): StepOpt[] => [1, 2, 3, 4].map((n) => [String(n), `CHANNEL ${n}`, st.mon?.channels[n - 1]?.label, [`CH ${n}`]]);
const sourceOpts = (): StepOpt[] => {
  const s = st.mon?.sources ?? [];
  return s.length ? s.map((x, i) => [String(i), x.label, `${x.kind} · ${x.flow}`, [x.label.slice(0, 8), x.kind.toUpperCase()]]) : [['0', 'NO FLOWS', undefined, ['NO', 'FLOWS']]];
};
function paintMonitor(root: HTMLElement): void {
  const mod = root.querySelector('[data-xe-mod="mon"]')!;
  const s = st.mon;
  const on = alarm(mod, 'mon', s, 'MONITOR');
  const ch = s?.channels[(s?.channel ?? 1) - 1];
  setDotName(mod.querySelector('[data-xe-chname]'), ch?.label ?? `CH ${s?.channel ?? 1}`, 8, 'yellow');
  paintStep(mod.querySelector('[data-step="channel"]')!, chanOpts(), String(s?.channel ?? 1), (v) => ({ 'xe-ch': v }), on);
  const src = s?.sources ?? [];
  const i = browse.source ?? Math.max(0, src.findIndex((x) => x.flow === ch?.video.flow));
  const pick = src[i];
  const routed = !!pick && (pick.flow === ch?.video.flow || pick.flow === ch?.audio.flow);
  paintStep(mod.querySelector('[data-step="source"]')!, sourceOpts(), String(i), (v) => ({ 'xe-src': v }), on && routed);
  const name = (flow: string) => src.find((x) => x.flow === flow)?.label ?? flow;
  setDotName(mod.querySelector('[data-xe-vflow]'), ch?.video.flow ? name(ch.video.flow) : 'OFF', 8, 'red');
  setDotName(mod.querySelector('[data-xe-aflow]'), ch?.audio.flow ? name(ch.audio.flow) : 'OFF', 8, 'red');
  lit(mod.querySelector('[data-xe-vlive]'), !!ch?.video.live);
  lit(mod.querySelector('[data-xe-alive]'), !!ch?.audio.live);
  if (!pick) (mod.querySelector('[data-xe-take="source"]') as HTMLButtonElement).disabled = true;
}

const sceneOpts = (): StepOpt[] => {
  const s = st.rec?.scenes ?? [];
  return s.length ? s.map((x, i) => [String(i), x.name, undefined, [x.name.slice(0, 8), x.name.slice(8, 16)]]) : [['0', 'NO SCENES', undefined, ['NO', 'SCENES']]];
};
function paintRecord(root: HTMLElement): void {
  const mod = root.querySelector('[data-xe-mod="rec"]')!;
  const s = st.rec;
  const on = alarm(mod, 'rec', s, 'OBS');
  setDotName(mod.querySelector('[data-xe-obs]'), 'OBS', 8, 'yellow');
  setDotName(mod.querySelector('[data-xe-time]'), on ? (s!.timecode || '00:00:00') : '--:--:--', 8, s?.recording ? 'green' : 'red');
  lit(mod.querySelector('[data-xe-reclamp]'), !!s?.recording && !s.paused);
  lit(mod.querySelector('[data-xe-rkey="rec"]'), !!s?.recording);
  lit(mod.querySelector('[data-xe-rkey="pause"]'), !!s?.paused);
  const i = browse.scene ?? s?.scene ?? 0;
  paintStep(mod.querySelector('[data-step="scene"]')!, sceneOpts(), String(i), (v) => ({ 'xe-scene': v }), on && i === s?.scene);
  if (!s?.scenes.length) (mod.querySelector('[data-xe-take="scene"]') as HTMLButtonElement).disabled = true;
}

function paint(root: HTMLElement): void {
  paintEncoder(root);
  paintMonitor(root);
  paintRecord(root);
}

async function press(root: HTMLElement, route: Route, body: EncoderPost | MonitorPost | RecordPost): Promise<void> {
  const mod = route === 'x-encoder' ? 'enc' : route === 'x-monitor-out' ? 'mon' : 'rec';
  try {
    const s = await send<EncoderState & MonitorState & RecordState>(route, body);
    if (mod === 'enc') st.enc = s; else if (mod === 'mon') st.mon = s; else st.rec = s;
    flash.delete(mod);
  } catch (e) {
    flash.set(mod, { text: String((e as Error).message || e).toUpperCase(), until: Date.now() + 4000 });
  }
  paint(root);
}

/** Mounts the bucket into its stage. Why: the MXL VIDEO drop-up calls it the first time the bucket shows. */
export function mount(stage: HTMLElement): void {
  installKnobDefs();
  stage.innerHTML = `<div class="wbs-bay xe-bay" data-xe-bucket aria-label="ENCODE BUCKET">${encoderHtml()}${monitorHtml()}${recordHtml()}</div>`;
  const root = stage.querySelector<HTMLElement>('[data-xe-bucket]')!;
  paint(root);

  root.addEventListener('click', (e) => {
    if (stepScreenClick(e, (g) => (g.dataset.step === 'dest' ? destOpts() : g.dataset.step === 'channel' ? chanOpts() : g.dataset.step === 'source' ? sourceOpts() : sceneOpts()),
      (g, v): Record<string, string> => ({ [`xe-${g.dataset.step === 'dest' ? 'dest' : g.dataset.step === 'channel' ? 'ch' : g.dataset.step === 'source' ? 'src' : 'scene'}`]: v }))) return;
    const t = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.xeDest) void press(root, 'x-encoder', { dest: +d.xeDest });
    else if (d.xeLeg) void press(root, 'x-encoder', { leg: d.xeLeg as EncoderPost['leg'] });
    else if (t.hasAttribute('data-xe-auto')) void press(root, 'x-encoder', { auto: !st.enc?.auto });
    else if (t.hasAttribute('data-xe-drm')) void press(root, 'x-encoder', { drm: !st.enc?.drm });
    else if (t.hasAttribute('data-xe-air')) void press(root, 'x-encoder', { on_air: !st.enc?.on_air });
    else if (d.xeCh) { browse.source = null; void press(root, 'x-monitor-out', { channel: +d.xeCh }); }
    else if (d.xeSrc) { browse.source = +d.xeSrc; paint(root); }
    else if (d.xeTake === 'source') {
      const f = st.mon?.sources[browse.source ?? 0];
      if (f) { browse.source = null; void press(root, 'x-monitor-out', { source: f.flow }); }
    } else if (d.xeOff) void press(root, 'x-monitor-out', { source: '', leg: d.xeOff as MonitorPost['leg'] });
    else if (d.xeRkey) void press(root, 'x-record', { key: d.xeRkey as RecordPost['key'] });
    else if (d.xeScene) { browse.scene = +d.xeScene; paint(root); }
    else if (d.xeTake === 'scene') { const i = browse.scene ?? st.rec?.scene ?? 0; browse.scene = null; void press(root, 'x-record', { scene: i }); }
  });

  // the FAILOVER knob: the drag law, the wheel, the arrows
  const knob = root.querySelector<HTMLElement>('[data-xe-knob]')!;
  const encMod = knob.closest('.xe-mod')!;
  let timer = 0;
  const turnTo = (v: number) => {
    const q = Math.min(FAILOVER.max, Math.max(FAILOVER.min, Math.round(v)));
    if (+(knob.dataset.v ?? NaN) === q) return;
    handUntil = performance.now() + SETTLE_MS;
    paintFailKnob(encMod, q);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { void press(root, 'x-encoder', { failover_s: q }); }, 150);
  };
  const tOf = () => (+(knob.dataset.v ?? 3) - FAILOVER.min) / (FAILOVER.max - FAILOVER.min);
  knob.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !st.enc?.link.online) return;
    handUntil = Infinity;
    knobDragT(e, knob, FAILOVER, tOf(), (t) => turnTo(FAILOVER.min + t * (FAILOVER.max - FAILOVER.min)), () => { handUntil = performance.now() + SETTLE_MS; });
  });
  knob.addEventListener('wheel', (e) => {
    if (!st.enc?.link.online) return;
    e.preventDefault();
    const d = wheelT(e, FAILOVER);
    if (d) turnTo(FAILOVER.min + (tOf() + d) * (FAILOVER.max - FAILOVER.min));
  }, { passive: false });
  knob.addEventListener('keydown', (e) => {
    const dir = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir || !st.enc?.link.online) return;
    e.preventDefault();
    turnTo(+(knob.dataset.v ?? 3) + dir);
  });

  let busy = false;
  new ShownTimer(POLL_MS, () => {
    if (busy) return;
    busy = true;
    void Promise.all([read<EncoderState>('x-encoder'), read<MonitorState>('x-monitor-out'), read<RecordState>('x-record')]).then(([a, b, c]) => {
      st.enc = a; st.mon = b; st.rec = c;
      paint(root);
    }).finally(() => { busy = false; });
  }).watch(root);
}
