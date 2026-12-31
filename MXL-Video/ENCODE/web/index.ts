/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ENCODE bucket of MXL (Media eXchange Layer) VIDEO (shown in the MXL look only): out to the world.
 *
 * Why: WardBeckSystems/XTM.WBSps.ca #204 (umbrella #185). Control only: keys, rings, a knob, lamps and dot-matrix
 * readouts; no picture. The Tap's plugins (Ward-Beck-Audio-Tap apps/x-encode) drive mxl-srt-gateway and
 * mxl-webrtc-monitor over HTTP (HyperText Transfer Protocol) (and its NMOS (Networked Media Open Specifications) node by
 * IS-05), and OBS (Open Broadcaster Software) Studio over obs-websocket. The controls come from the encoder of SPOG
 * (Like.audio SPOG) (destination, failover, `drm`, `egress_mbps`) and obs-recorder (record, stop, pause, scenes), none of its
 * drawing.
 *
 *   X755 ENCODER             yellow: the destination's name. DESTINATION ring (name / link state), PRIMARY and
 *                            SECONDARY (the leg it calls), AUTO with its FAILOVER time (an orange knob), DRM (Digital
 *                            Rights Management: SRT (Secure Reliable Transport) AES-256), ON AIR (red), EGRESS in
 *                            megabits a second with the green CONNECTED lamp.
 *   X756 MONITOR OUT         CHANNEL ring 1 … 4 (yellow: its name), SOURCE ring (the MXL flows: name / VIDEO or
 *                            AUDIO), TAKE; VIDEO and AUDIO: what each leg takes, the green lamp while media arrives,
 *                            OFF keys.
 *   X757 RECORD DESTINATION  yellow: OBS. The record time; `REC` (red), PAUSE, STOP; SCENE ring and TAKE (the
 *                            programme scene: lit green on the screen when the ring shows it).
 *
 * The rings of MONITOR OUT and RECORD only browse; TAKE sends (a monitor route or a programme scene is not changed by
 * a turn of a ring). The bucket reads the Tap each 500 milliseconds while it shows; it POSTs on a press only.
 */
import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { elmaKnobSvg, installKnobDefinitions } from '../../../src/modules/insert-panel';
import { read, send, type EncoderState, type MonitorState, type RecordState, type Route, type EncoderPost, type MonitorPost, type RecordPost } from './api';
import './encode.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket, for the MXL VIDEO drop-up. */
export const bucket = { id: 'encode', title: 'ENCODE', order: 120 };

const POLL_MILLISECONDS = 500;
const SETTLE_MILLISECONDS = 1500;
/** The FAILOVER knob: seconds PRIMARY may be down before AUTO moves. */
const FAILOVER: KnobRange = { minimum: 1, maximum: 30, step: 1 };

const state: { encoder: EncoderState | null; monitor: MonitorState | null; record: RecordState | null } = { encoder: null, monitor: null, record: null };
/** The rings that only browse: the place shown (null: follow the Tap). */
const browse: { source: number | null; scene: number | null } = { source: null, scene: null };
let handUntil = 0;

const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
const key = (attributes: string, label: string, title: string, className = '') =>
  `<button type="button" class="wbs-key${className ? ` ${className}` : ''}" ${attributes} aria-pressed="false" title="${escapeMarkup(title)}">${label}</button>`;
const screen = (attributes: string, columns: number, className = '') => `<span class="dm-name xe-scr${className ? ` ${className}` : ''}" ${attributes} style="--dm-cols:${columns}"></span>`;
const lamp = (attributes: string, colour: 'red' | 'green' | 'amber', title: string) => `<i class="ir-led ir-led-${colour} xe-lamp" ${attributes} title="${escapeMarkup(title)}"></i>`;

/** X755 ENCODER. */
const encoderHtml = () => `<section class="wbs-mod xe-mod" data-xe-mod="enc" data-rack-units="1" style="--rack-units:1" aria-label="X755 ENCODER">
  ${top('X755')}
  ${screen('data-xe-alarm', 10, 'xe-alarm')}
  ${screen('data-xe-name', 8, 'xe-label')}
  ${stepHtml('DESTINATION', 'dest', 'DESTINATION')}
  <div class="wbs-mod-grp" data-title="LEG"><div class="wbs-keys" style="--wbs-keys:2">${key('data-xe-leg="primary"', 'PRIMARY', 'Call the PRIMARY address')}${key('data-xe-leg="secondary"', 'SECOND', 'Call the SECONDARY address')}</div></div>
  <div class="wbs-mod-grp" data-title="FAILOVER"><div class="xe-auto">
    ${key('data-xe-auto', 'AUTO', 'AUTO: to SECONDARY when PRIMARY is down the FAILOVER time')}
    <span class="xe-knob ir-knob" data-xe-knob role="slider" tabindex="0" aria-label="FAILOVER time in seconds" aria-valuemin="${FAILOVER.minimum}" aria-valuemax="${FAILOVER.maximum}">${elmaKnobSvg('orange')}</span>
    ${screen('data-xe-fail', 3)}
  </div></div>
  <div class="wbs-mod-grp" data-title="OUT"><div class="wbs-keys" style="--wbs-keys:2">${key('data-xe-drm', 'DRM', 'DRM: SRT AES-256 with the Tap\u2019s passphrase; out: clear')}${key('data-xe-air', 'ON AIR', 'ON AIR: the encoder sends', 'xe-red')}</div></div>
  <div class="wbs-mod-grp" data-title="EGRESS MBIT/S"><div class="xe-row">${screen('data-xe-egress', 6)}${lamp('data-xe-conn', 'green', 'CONNECTED: the SRT link is up')}</div></div>
  <div class="wbs-mod-does">ENCODER</div>
</section>`;

/** X756 MONITOR OUT. */
const monitorHtml = () => `<section class="wbs-mod xe-mod" data-xe-mod="mon" data-rack-units="1" style="--rack-units:1" aria-label="X756 MONITOR OUT">
  ${top('X756')}
  ${screen('data-xe-alarm', 10, 'xe-alarm')}
  ${screen('data-xe-chname', 8, 'xe-label')}
  ${stepHtml('CHANNEL', 'channel', 'MONITOR CHANNEL', true)}
  ${stepHtml('SOURCE', 'source', 'SOURCE')}
  <div class="wbs-mod-grp" data-title="ROUTE"><div class="wbs-keys" style="--wbs-keys:1">${key('data-xe-take="source"', 'TAKE', 'TAKE: the SOURCE to the channel (a video flow to its video, an audio flow to its audio)')}</div></div>
  <div class="wbs-mod-grp" data-title="VIDEO"><div class="xe-leg">${screen('data-xe-vflow', 8)}${lamp('data-xe-vlive', 'green', 'VIDEO arrives')}${key('data-xe-off="video"', 'OFF', 'Take the video off this channel')}</div></div>
  <div class="wbs-mod-grp" data-title="AUDIO"><div class="xe-leg">${screen('data-xe-aflow', 8)}${lamp('data-xe-alive', 'green', 'AUDIO arrives')}${key('data-xe-off="audio"', 'OFF', 'Take the audio off this channel')}</div></div>
  <div class="wbs-mod-does">MONITOR OUT</div>
</section>`;

/** X757 RECORD DESTINATION. */
const recordHtml = () => `<section class="wbs-mod xe-mod" data-xe-mod="rec" data-rack-units="1" style="--rack-units:1" aria-label="X757 RECORD DESTINATION">
  ${top('X757')}
  ${screen('data-xe-alarm', 10, 'xe-alarm')}
  ${screen('data-xe-obs', 8, 'xe-label')}
  <div class="wbs-mod-grp" data-title="TIME"><div class="xe-row">${screen('data-xe-time', 8)}${lamp('data-xe-reclamp', 'red', 'OBS records')}</div></div>
  <div class="wbs-mod-grp" data-title="RECORD"><div class="wbs-keys xe-big" style="--wbs-keys:3">${key('data-xe-rkey="rec"', 'REC', 'REC: OBS starts recording', 'xe-red')}${key('data-xe-rkey="pause"', 'PAUSE', 'PAUSE / go on')}${key('data-xe-rkey="stop"', 'STOP', 'STOP: OBS stops recording')}</div></div>
  ${stepHtml('SCENE', 'scene', 'OBS SCENE')}
  <div class="wbs-mod-grp" data-title="PROGRAMME"><div class="wbs-keys" style="--wbs-keys:1">${key('data-xe-take="scene"', 'TAKE', 'TAKE: the SCENE to OBS\u2019s programme')}</div></div>
  <div class="wbs-mod-does">RECORD DESTINATION</div>
</section>`;

const lit = (element: Element | null, on: boolean) => {
  if (!element) return;
  element.classList.toggle(element.matches('.ir-led') ? 'lit' : 'active', on);
  if (element.matches('button')) element.setAttribute('aria-pressed', String(on));
};

/** A fault a press got, shown for a while. */
const flash = new Map<string, { text: string; until: number }>();
function alarm(module: Element, name: string, status: { link: { online: boolean; error: string }; fault?: string } | null, far: string): boolean {
  const alarmElement = module.querySelector('[data-xe-alarm]');
  const flashed = flash.get(name);
  const [fault, why] = flashed && flashed.until > Date.now() ? [flashed.text, flashed.text] : !status ? ['NO TAP', 'Start the Ward-Beck Audio Tap: it runs the ENCODE bucket'] : !status.link.online ? [`NO ${far}`, status.link.error] : status.fault ? [status.fault, status.fault] : ['', ''];
  if (alarmElement) { (alarmElement as HTMLElement).title = why; if (fault) setDotAlarm(alarmElement, fault, 10); else clearDotAlarm(alarmElement); }
  const on = !!status?.link.online;
  module.classList.toggle('xe-off', !on);
  module.querySelectorAll<HTMLButtonElement>('button:not([data-step-dir])').forEach((button) => { button.disabled = !on; });
  return on;
}

function paintFailKnob(module: Element, seconds: number): void {
  const knob = module.querySelector<HTMLElement>('[data-xe-knob]');
  if (!knob) return;
  const turn = (seconds - FAILOVER.minimum) / (FAILOVER.maximum - FAILOVER.minimum);
  knob.style.setProperty('--rot', `${(-135 + 270 * Math.min(1, Math.max(0, turn))).toFixed(1)}deg`);
  knob.dataset.v = String(seconds);
  knob.setAttribute('aria-valuenow', String(seconds));
  setDotName(module.querySelector('[data-xe-fail]'), `${Math.round(seconds)}S`, 3, 'red');
}

const destinationOptions = (): StepOption[] => {
  const destinations = state.encoder?.dests ?? [];
  return destinations.length ? destinations.map((destination, destinationIndex) => [String(destinationIndex), destination.label, destination.peer || 'listener', [destination.label.slice(0, 8), destinationIndex === state.encoder!.dest ? (state.encoder!.state || '?').slice(0, 8) : '']]) : [['0', 'NO EGRESS', undefined, ['NO', 'EGRESS']]];
};
function paintEncoder(root: HTMLElement): void {
  const module = root.querySelector('[data-xe-mod="enc"]')!;
  const encoder = state.encoder;
  const on = alarm(module, 'enc', encoder, 'GATEWAY');
  setDotName(module.querySelector('[data-xe-name]'), encoder?.dests[encoder.dest]?.label ?? 'ENCODER', 8, 'yellow');
  paintStep(module.querySelector('[data-step="dest"]')!, destinationOptions(), String(encoder?.dest ?? 0), (pick) => ({ 'xe-dest': pick }), on && !!encoder?.connected);
  module.querySelectorAll<HTMLButtonElement>('[data-xe-leg]').forEach((button) => {
    lit(button, button.dataset.xeLeg === encoder?.leg);
    const address = button.dataset.xeLeg === 'primary' ? encoder?.primary : encoder?.secondary;
    button.title = `${button.dataset.xeLeg!.toUpperCase()}: ${address || 'no address (POST /api/x-encoder)'}`;
    if (!address) button.disabled = true;
  });
  lit(module.querySelector('[data-xe-auto]'), !!encoder?.auto);
  lit(module.querySelector('[data-xe-drm]'), !!encoder?.drm);
  lit(module.querySelector('[data-xe-air]'), !!encoder?.on_air);
  lit(module.querySelector('[data-xe-conn]'), !!encoder?.connected);
  setDotName(module.querySelector('[data-xe-egress]'), on && encoder!.egress_mbps >= 0 ? encoder!.egress_mbps.toFixed(1) : '--', 6, 'red');
  if (performance.now() > handUntil) paintFailKnob(module, encoder?.failover_s ?? 3);
}

const channelOptions = (): StepOption[] => [1, 2, 3, 4].map((channel) => [String(channel), `CHANNEL ${channel}`, state.monitor?.channels[channel - 1]?.label, [`CH ${channel}`]]);
const sourceOptions = (): StepOption[] => {
  const sources = state.monitor?.sources ?? [];
  return sources.length ? sources.map((source, sourceIndex) => [String(sourceIndex), source.label, `${source.kind} · ${source.flow}`, [source.label.slice(0, 8), source.kind.toUpperCase()]]) : [['0', 'NO FLOWS', undefined, ['NO', 'FLOWS']]];
};
function paintMonitor(root: HTMLElement): void {
  const module = root.querySelector('[data-xe-mod="mon"]')!;
  const monitor = state.monitor;
  const on = alarm(module, 'mon', monitor, 'MONITOR');
  const channel = monitor?.channels[(monitor?.channel ?? 1) - 1];
  setDotName(module.querySelector('[data-xe-chname]'), channel?.label ?? `CH ${monitor?.channel ?? 1}`, 8, 'yellow');
  paintStep(module.querySelector('[data-step="channel"]')!, channelOptions(), String(monitor?.channel ?? 1), (pick) => ({ 'xe-ch': pick }), on);
  const sources = monitor?.sources ?? [];
  const sourceIndex = browse.source ?? Math.max(0, sources.findIndex((source) => source.flow === channel?.video.flow));
  const pick = sources[sourceIndex];
  const routed = !!pick && (pick.flow === channel?.video.flow || pick.flow === channel?.audio.flow);
  paintStep(module.querySelector('[data-step="source"]')!, sourceOptions(), String(sourceIndex), (pick) => ({ 'xe-src': pick }), on && routed);
  const name = (flow: string) => sources.find((source) => source.flow === flow)?.label ?? flow;
  setDotName(module.querySelector('[data-xe-vflow]'), channel?.video.flow ? name(channel.video.flow) : 'OFF', 8, 'red');
  setDotName(module.querySelector('[data-xe-aflow]'), channel?.audio.flow ? name(channel.audio.flow) : 'OFF', 8, 'red');
  lit(module.querySelector('[data-xe-vlive]'), !!channel?.video.live);
  lit(module.querySelector('[data-xe-alive]'), !!channel?.audio.live);
  if (!pick) (module.querySelector('[data-xe-take="source"]') as HTMLButtonElement).disabled = true;
}

const sceneOptions = (): StepOption[] => {
  const scenes = state.record?.scenes ?? [];
  return scenes.length ? scenes.map((scene, sceneIndex) => [String(sceneIndex), scene.name, undefined, [scene.name.slice(0, 8), scene.name.slice(8, 16)]]) : [['0', 'NO SCENES', undefined, ['NO', 'SCENES']]];
};
function paintRecord(root: HTMLElement): void {
  const module = root.querySelector('[data-xe-mod="rec"]')!;
  const record = state.record;
  const on = alarm(module, 'rec', record, 'OBS');
  setDotName(module.querySelector('[data-xe-obs]'), 'OBS', 8, 'yellow');
  setDotName(module.querySelector('[data-xe-time]'), on ? (record!.timecode || '00:00:00') : '--:--:--', 8, record?.recording ? 'green' : 'red');
  lit(module.querySelector('[data-xe-reclamp]'), !!record?.recording && !record.paused);
  lit(module.querySelector('[data-xe-rkey="rec"]'), !!record?.recording);
  lit(module.querySelector('[data-xe-rkey="pause"]'), !!record?.paused);
  const sceneIndex = browse.scene ?? record?.scene ?? 0;
  paintStep(module.querySelector('[data-step="scene"]')!, sceneOptions(), String(sceneIndex), (pick) => ({ 'xe-scene': pick }), on && sceneIndex === record?.scene);
  if (!record?.scenes.length) (module.querySelector('[data-xe-take="scene"]') as HTMLButtonElement).disabled = true;
}

function paint(root: HTMLElement): void {
  paintEncoder(root);
  paintMonitor(root);
  paintRecord(root);
}

async function press(root: HTMLElement, route: Route, body: EncoderPost | MonitorPost | RecordPost): Promise<void> {
  const moduleName = route === 'x-encoder' ? 'enc' : route === 'x-monitor-out' ? 'mon' : 'rec';
  try {
    const reply = await send<EncoderState & MonitorState & RecordState>(route, body);
    if (moduleName === 'enc') state.encoder = reply; else if (moduleName === 'mon') state.monitor = reply; else state.record = reply;
    flash.delete(moduleName);
  } catch (error) {
    flash.set(moduleName, { text: String((error as Error).message || error).toUpperCase(), until: Date.now() + 4000 });
  }
  paint(root);
}

/** Mounts the bucket into its stage. Why: the MXL VIDEO drop-up calls it the first time the bucket shows. */
export function mount(stage: HTMLElement): void {
  installKnobDefinitions();
  stage.innerHTML = `<div class="wbs-bay xe-bay" data-xe-bucket aria-label="ENCODE BUCKET">${encoderHtml()}${monitorHtml()}${recordHtml()}</div>`;
  const root = stage.querySelector<HTMLElement>('[data-xe-bucket]')!;
  paint(root);

  root.addEventListener('click', (clickEvent) => {
    if (stepScreenClick(clickEvent, (step) => (step.dataset.step === 'dest' ? destinationOptions() : step.dataset.step === 'channel' ? channelOptions() : step.dataset.step === 'source' ? sourceOptions() : sceneOptions()),
      (step, pick): Record<string, string> => ({ [`xe-${step.dataset.step === 'dest' ? 'dest' : step.dataset.step === 'channel' ? 'ch' : step.dataset.step === 'source' ? 'src' : 'scene'}`]: pick }))) return;
    const button = (clickEvent.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    const data = button.dataset;
    if (data.xeDest) void press(root, 'x-encoder', { dest: +data.xeDest });
    else if (data.xeLeg) void press(root, 'x-encoder', { leg: data.xeLeg as EncoderPost['leg'] });
    else if (button.hasAttribute('data-xe-auto')) void press(root, 'x-encoder', { auto: !state.encoder?.auto });
    else if (button.hasAttribute('data-xe-drm')) void press(root, 'x-encoder', { drm: !state.encoder?.drm });
    else if (button.hasAttribute('data-xe-air')) void press(root, 'x-encoder', { on_air: !state.encoder?.on_air });
    else if (data.xeCh) { browse.source = null; void press(root, 'x-monitor-out', { channel: +data.xeCh }); }
    else if (data.xeSrc) { browse.source = +data.xeSrc; paint(root); }
    else if (data.xeTake === 'source') {
      const source = state.monitor?.sources[browse.source ?? 0];
      if (source) { browse.source = null; void press(root, 'x-monitor-out', { source: source.flow }); }
    } else if (data.xeOff) void press(root, 'x-monitor-out', { source: '', leg: data.xeOff as MonitorPost['leg'] });
    else if (data.xeRkey) void press(root, 'x-record', { key: data.xeRkey as RecordPost['key'] });
    else if (data.xeScene) { browse.scene = +data.xeScene; paint(root); }
    else if (data.xeTake === 'scene') { const sceneIndex = browse.scene ?? state.record?.scene ?? 0; browse.scene = null; void press(root, 'x-record', { scene: sceneIndex }); }
  });

  // the FAILOVER knob: the drag law, the wheel, the arrows
  const knob = root.querySelector<HTMLElement>('[data-xe-knob]')!;
  const encoderModule = knob.closest('.xe-mod')!;
  let timer = 0;
  const turnTo = (seconds: number) => {
    const whole = Math.min(FAILOVER.maximum, Math.max(FAILOVER.minimum, Math.round(seconds)));
    if (+(knob.dataset.v ?? NaN) === whole) return;
    handUntil = performance.now() + SETTLE_MILLISECONDS;
    paintFailKnob(encoderModule, whole);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { void press(root, 'x-encoder', { failover_s: whole }); }, 150);
  };
  const turnOf = () => (+(knob.dataset.v ?? 3) - FAILOVER.minimum) / (FAILOVER.maximum - FAILOVER.minimum);
  knob.addEventListener('pointerdown', (pointerEvent) => {
    if (pointerEvent.button > 0 || !state.encoder?.link.online) return;
    handUntil = Infinity;
    knobDragTravel(pointerEvent, knob, FAILOVER, turnOf(), (turn) => turnTo(FAILOVER.minimum + turn * (FAILOVER.maximum - FAILOVER.minimum)), () => { handUntil = performance.now() + SETTLE_MILLISECONDS; });
  });
  knob.addEventListener('wheel', (wheelEvent) => {
    if (!state.encoder?.link.online) return;
    wheelEvent.preventDefault();
    const turnDelta = wheelTravel(wheelEvent, FAILOVER);
    if (turnDelta) turnTo(FAILOVER.minimum + (turnOf() + turnDelta) * (FAILOVER.maximum - FAILOVER.minimum));
  }, { passive: false });
  knob.addEventListener('keydown', (keyEvent) => {
    const direction = keyEvent.key === 'ArrowUp' || keyEvent.key === 'ArrowRight' ? 1 : keyEvent.key === 'ArrowDown' || keyEvent.key === 'ArrowLeft' ? -1 : 0;
    if (!direction || !state.encoder?.link.online) return;
    keyEvent.preventDefault();
    turnTo(+(knob.dataset.v ?? 3) + direction);
  });

  let busy = false;
  new ShownTimer(POLL_MILLISECONDS, () => {
    if (busy) return;
    busy = true;
    void Promise.all([read<EncoderState>('x-encoder'), read<MonitorState>('x-monitor-out'), read<RecordState>('x-record')]).then(([encoder, monitor, record]) => {
      state.encoder = encoder; state.monitor = monitor; state.record = record;
      paint(root);
    }).finally(() => { busy = false; });
  }).watch(root);
}
