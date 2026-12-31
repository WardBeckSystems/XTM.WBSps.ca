/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CCU (Camera Control Unit) BUCKET of MXL (Media eXchange Layer) VIDEO (XTM.WBSps.ca#194): camera shading, the RCP
 * (Remote Control Panel) side of the camera-control of SPOG (Like.audio SPOG). Two RCPs, A and B, five units each (ten
 * wide), each painting the camera its CAM ring picks:
 *
 * - X720 CCU MASTER (2 units): CAM ring, the camera's yellow label, IRIS, M.BLACK, M.GAIN (Elma double wing), GAMMA,
 *   SHUTTER (orange: a time).
 * - `X721 RGB GAIN`: red, green and blue gain (Elma double wing) and `AUTO WB` (white balance).
 * - `X722 RGB BLACK`: red, green and blue black.
 * - X723 CCU FUNCTIONS: BARS, GAMUT CLIP, SATURATION (double wing), SCENE 1-4 with STORE; the bottom screw brings out
 *   the camera's links (VISCA (Video System Control Architecture) address, camera model, colour-corrector address and
 *   channel).
 *
 * Control only: no picture. The Tap (`Ward-Beck-Audio-Tap apps/x-ccu`, GET / POST /api/ccu) sends each value to the
 * camera's head over VISCA where it has the control, else onto its flow through the `mxl-color-corrector`; a control
 * that nothing takes is dimmed (held). A send's error is the dot alarm on the camera's label. Polled only while shown.
 */
import './ccu.css';
import type { CamState, CcuPost, CcuState, Paint } from './api-types';
import { knobHtml, signed, turnArt, type KnobSpecification } from './knob';
import { tapBase } from '../../../src/core/tap-base';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { installKnobDefinitions } from '../../../src/modules/insert-rack';
import { installKnobLaw } from '../../../src/modules/knob-drag';
import { dotName, setDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id, its key's title and its place in the VIDEO drop-up. */
export const bucket = { id: 'ccu', title: 'CCU', order: 20 };

/** The poll period while shown (milliseconds). Why: the paint changes only by a hand; a second is enough for the other desks. */
const POLL_MILLISECONDS = 1000;
/** The fewest milliseconds between two sends of one knob while it turns. Why: about 15 a second, the last one always sent. */
const SEND_MILLISECONDS = 66;

/** One number control of the face: its key, label, range, default, cap and readout. Why: the modules draw from it. */
interface KnobControl { key: keyof Paint; label: string; minimum: number; maximum: number; step: number; defaultValue: number; cap: KnobSpecification['cap']; wings?: boolean; format: (value: number) => string; what: string }
const CONTROLS: Record<string, KnobControl> = {
  iris: { key: 'iris', label: 'IRIS', minimum: 0, maximum: 100, step: 1, defaultValue: 56, cap: 'black', format: (value) => `F${(1.8 + (1 - value / 100) * 14).toFixed(1)}`, what: 'IRIS: open (up) to closed (down), shown as the f-stop' },
  m_black: { key: 'm_black', label: 'M.BLACK', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'black', format: signed, what: 'MASTER BLACK (pedestal), ±100 %' },
  m_gain: { key: 'm_gain', label: 'M.GAIN', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'white', wings: true, format: signed, what: 'MASTER GAIN, ±100 %' },
  gamma: { key: 'gamma', label: 'GAMMA', minimum: -100, maximum: 100, step: 1, defaultValue: 0, cap: 'black', format: signed, what: 'GAMMA, ±100' },
  shutter_hz: { key: 'shutter_hz', label: 'SHUTTER', minimum: 50, maximum: 1000, step: 1, defaultValue: 50, cap: 'orange', format: (value) => `1/${Math.round(value)}`, what: 'SHUTTER, 1/50 … 1/1000 s' },
  r_gain: { key: 'r_gain', label: 'R', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'red', wings: true, format: signed, what: 'R GAIN (white balance), ±100 %' },
  g_gain: { key: 'g_gain', label: 'G', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'green', wings: true, format: signed, what: 'G GAIN (white balance), ±100 %' },
  b_gain: { key: 'b_gain', label: 'B', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'blue', wings: true, format: signed, what: 'B GAIN (white balance), ±100 %' },
  r_black: { key: 'r_black', label: 'R', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'red', format: signed, what: 'R BLACK, ±100 %' },
  g_black: { key: 'g_black', label: 'G', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'green', format: signed, what: 'G BLACK, ±100 %' },
  b_black: { key: 'b_black', label: 'B', minimum: -100, maximum: 100, step: 0.5, defaultValue: 0, cap: 'blue', format: signed, what: 'B BLACK, ±100 %' },
  saturation: { key: 'saturation', label: 'SAT', minimum: 0, maximum: 200, step: 1, defaultValue: 100, cap: 'white', wings: true, format: (value) => `${Math.round(value)}%`, what: 'SATURATION, 0 … 200 %' },
};
/** What each path is called in a tooltip. */
const VIA = { visca: 'at the camera (VISCA)', cc: 'on the flow (colour corrector)', held: 'HELD: no link takes it yet (bottom screw of FUNCTIONS)' } as const;

/** The camera models the CAMERA MODEL ring steps through: the Tap's name, then the ring's words. Why: the model decides what goes over VISCA. */
const MODELS: [string, string][] = [['standard', 'STANDARD'], ['sony-brc-x400', 'BRC-X400'], ['sony-brc-x1000', 'BRC-X1000'], ['sony-ilme-fr7', 'ILME-FR7']];

/** The CCU BUCKET's view. */
class CcuView {
  private state: CcuState | null = null;
  private online: boolean | null = null;
  private last = '';
  private held = false;
  /** the RCPs whose STORE is armed (the next SCENE key stores) */
  private storing = new Set<string>();
  /** the RCPs whose FUNCTIONS show the links (the bottom screw) */
  private linksOpen = new Set<string>();
  private sentAt = new Map<string, number>();

  constructor(private stage: HTMLElement) {}

  /** Draws the bucket, connects the hands and starts the poll. */
  build(): this {
    installKnobDefinitions();
    installKnobLaw();
    this.stage.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.stage.addEventListener('keydown', (keyEvent) => { if ((keyEvent.key === 'Enter' || keyEvent.key === ' ') && (keyEvent.target as HTMLElement).matches('[role="button"]')) this.click(keyEvent); });
    this.stage.addEventListener('input', (inputEvent) => this.slide(inputEvent.target as HTMLElement, false));
    this.stage.addEventListener('change', (changeEvent) => this.slide(changeEvent.target as HTMLElement, true));
    this.stage.addEventListener('pointerdown', (pointerEvent) => { if ((pointerEvent.target as HTMLElement).closest('input[type=range]')) this.held = true; });
    this.stage.addEventListener('dblclick', (doubleClickEvent) => {
      const range = (doubleClickEvent.target as HTMLElement).closest<HTMLInputElement>('input[data-ccu-k]');
      if (range && !range.disabled) { range.value = range.dataset.def ?? '0'; turnArt(range); this.slide(range, true); }
    });
    for (const eventName of ['pointerup', 'pointercancel'] as const) window.addEventListener(eventName, () => { if (this.held) { this.held = false; this.render(true); } });
    this.render(true);
    new ShownTimer(POLL_MILLISECONDS, () => this.poll()).watch(this.stage);
    return this;
  }

  /** Reads GET /api/ccu; draws again when anything changed. */
  private poll(): void {
    fetch(`${tapBase()}/api/ccu`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: CcuState) => { this.online = true; this.state = state; this.render(); })
      .catch(() => { this.online = false; this.render(); });
  }

  /** Posts a change; the reply is the new state. Why: every knob, key and ring goes through it. */
  private post(body: CcuPost, draw = true): void {
    fetch(`${tapBase()}/api/ccu`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (response) => { const reply = await response.json().catch(() => null); return response.ok ? reply : Promise.reject(reply?.error ?? `HTTP ${response.status}`); })
      .then((state: CcuState) => { this.state = state; if (draw) this.render(); })
      .catch((error) => { if (body.cam) { const nameElement = this.stage.querySelector(`[data-ccu-name="${body.cam}"]`); setDotAlarm(nameElement, String(error)); } });
  }

  /** The camera an RCP paints (1-8). */
  private camOf(rcp: string): CamState | null {
    const cameraNumber = this.state?.rcps.find((rcpEntry) => rcpEntry.id === rcp)?.cam ?? (rcp === 'A' ? 1 : 2);
    return this.state?.cams[cameraNumber - 1] ?? null;
  }

  /** Draws the bucket again unless a knob is held, a list or keyboard is open, or nothing changed (`force`: always). */
  private render(force = false): void {
    if (this.held || document.querySelector('.dm-menu, .dm-kbd, .dm-kbd-back')) return;
    const key = JSON.stringify([this.state, this.online, [...this.storing], [...this.linksOpen]]);
    if (!force && key === this.last) return;
    this.last = key;
    this.stage.innerHTML = `<div class="wbs-bay xv-bay xv-ccu${this.online === false ? ' ir-idle' : ''}">${['A', 'B'].map((rcp) => this.rcpHtml(rcp)).join('')}</div>`;
    for (const rcp of ['A', 'B']) {
      const cameraStep = this.stage.querySelector(`.dm-step[data-step="cam-${rcp}"]`);
      const camera = this.camOf(rcp);
      if (cameraStep) paintStep(cameraStep, this.cameraOptions(), String(camera?.n ?? (rcp === 'A' ? 1 : 2)), (pick) => ({ 'ccu-rcp': rcp, 'ccu-pick': pick }), !!camera && (!!camera.link.visca || !!camera.link.cc));
      const channelStep = this.stage.querySelector(`.dm-step[data-step="ch-${rcp}"]`);
      if (channelStep && camera) paintStep(channelStep, this.channelOptions(), String(camera.link.cc_channel), (channel) => ({ 'ccu-ch': channel, 'ccu-cam': String(camera.n) }), !!camera.link.cc);
      const modelStep = this.stage.querySelector(`.dm-step[data-step="model-${rcp}"]`);
      if (modelStep && camera) paintStep(modelStep, this.modelOptions(), camera.link.model || 'standard', (model) => ({ 'ccu-model': model, 'ccu-cam': String(camera.n) }), !!camera.link.visca);
      if (camera?.fault) setDotAlarm(this.stage.querySelector(`[data-ccu-name="${camera.n}"][data-rcp="${rcp}"]`), camera.fault);
    }
  }

  /** The CAM ring's states: the eight cameras by their labels. */
  private cameraOptions(): StepOption[] {
    return Array.from({ length: 8 }, (_, cameraIndex): StepOption => {
      const camera = this.state?.cams[cameraIndex];
      return [String(cameraIndex + 1), camera?.name || `CAM ${cameraIndex + 1}`, camera ? `${camera.link.visca ? `VISCA ${camera.link.visca}` : 'no VISCA'} · ${camera.link.cc ? `CC ${camera.link.cc} CH ${camera.link.cc_channel}` : 'no colour corrector'}` : '', [`CAM ${cameraIndex + 1}`, camera?.name ?? '']];
    });
  }
  /** The colour corrector's channels 1-16. */
  private channelOptions(): StepOption[] {
    return Array.from({ length: 16 }, (_, channelIndex): StepOption => [String(channelIndex + 1), `CH ${channelIndex + 1}`, `the colour corrector's channel ${channelIndex + 1}`, [`CH ${channelIndex + 1}`]]);
  }

  /** The camera models. */
  private modelOptions(): StepOption[] {
    return MODELS.map(([model, words]): StepOption => [model, words, model === 'standard' ? 'no model named: the common VISCA exposure and colour commands' : `Sony ${words}: its own VISCA commands`, [words]]);
  }

  /** The states of the ring `step`: cameras, corrector channels or camera models. */
  private stepOptions(step: HTMLElement): StepOption[] {
    const name = step.dataset.step!;
    return name.startsWith('ch-') ? this.channelOptions() : name.startsWith('model-') ? this.modelOptions() : this.cameraOptions();
  }

  /** A knob of camera `camera`. */
  private knob(camera: CamState | null, id: string): string {
    const control = CONTROLS[id]!;
    const value = (camera?.paint[control.key] as number | undefined) ?? control.defaultValue;
    const via = camera?.via[id] ?? 'held';
    return knobHtml({
      attributes: `data-ccu-k="${id}" data-cam="${camera?.n ?? 0}"`, label: control.label, value, minimum: control.minimum, maximum: control.maximum, step: control.step, defaultValue: control.defaultValue, cap: control.cap, wings: control.wings,
      readout: control.format(value), title: `${control.what} · ${VIA[via]} (drag up / down; double tap: ${control.format(control.defaultValue)})`, held: !!camera && via === 'held', off: !this.online || !camera,
    });
  }

  /** A latching key of a camera. */
  private key(attributes: string, label: string, on: boolean, title: string): string {
    return `<button type="button" class="wbs-key${on ? ' active' : ''}" ${attributes} aria-pressed="${on}" title="${escapeMarkup(title)}"${this.online ? '' : ' disabled'}>${label}</button>`;
  }

  /** The five units of RCP `rcp`. */
  private rcpHtml(rcp: string): string {
    const camera = this.camOf(rcp);
    const cameraNumber = camera?.n ?? 0;
    const top = (model: string) => `<div class="wbs-mod-top"><span>MXL</span><i class="wbs-screw"></i><span>${model}</span></div>`;
    const label = this.online === false ? 'NO TAP' : (camera?.name || `CAM ${cameraNumber || ''}`.trim());
    const name = `<span class="xv-name" data-ccu-name="${cameraNumber}" data-rcp="${rcp}" role="button" tabindex="0" title="the camera's label: click to name it">${dotName(label, 8, '', 'yellow')}</span>`;
    const paint = camera?.paint;
    const scenes = [1, 2, 3, 4].map((scene) => `<button type="button" class="wbs-key${camera?.scenes[scene - 1] ? ' xv-stored' : ''}" data-ccu-scene="${scene}" data-cam="${cameraNumber}" data-rcp="${rcp}" title="SCENE ${scene}: ${this.storing.has(rcp) ? 'store the paint here' : camera?.scenes[scene - 1] ? 'recall' : 'empty'}"${this.online ? '' : ' disabled'}>${scene}</button>`).join('');
    const showLinks = this.linksOpen.has(rcp);
    return `
      <section class="wbs-mod xv-mod xv-master" data-rack-units="2" style="--rack-units:2" aria-label="X720 CCU MASTER ${rcp}">${top('X720')}
        ${stepHtml(`RCP ${rcp} · CAM`, `cam-${rcp}`, `RCP ${rcp} camera`)}
        ${name}
        <div class="wbs-mod-grp" data-title="EXPOSURE"><div class="xv-knobs xv-k3">${this.knob(camera, 'iris')}${this.knob(camera, 'shutter_hz')}${this.knob(camera, 'gamma')}</div></div>
        <div class="wbs-mod-grp" data-title="MASTER"><div class="xv-knobs xv-k2">${this.knob(camera, 'm_black')}${this.knob(camera, 'm_gain')}</div></div>
        <div class="wbs-mod-does">CCU MASTER ${rcp}</div></section>
      <section class="wbs-mod xv-mod" aria-label="X721 RGB GAIN ${rcp}">${top('X721')}
        <div class="wbs-mod-grp" data-title="GAIN"><div class="xv-knobs xv-col">${this.knob(camera, 'r_gain')}${this.knob(camera, 'g_gain')}${this.knob(camera, 'b_gain')}</div></div>
        <div class="wbs-mod-grp" data-title="WHITE"><div class="xv-keys">${this.key(`data-ccu-awb="${cameraNumber}"`, 'AUTO WB', false, camera?.link.visca ? 'AUTO WB: one-push white balance at the camera' : 'AUTO WB needs the camera\'s VISCA (FUNCTIONS, bottom screw)')}</div></div>
        <div class="wbs-mod-does">RGB GAIN ${rcp}</div></section>
      <section class="wbs-mod xv-mod" aria-label="X722 RGB BLACK ${rcp}">${top('X722')}
        <div class="wbs-mod-grp" data-title="BLACK"><div class="xv-knobs xv-col">${this.knob(camera, 'r_black')}${this.knob(camera, 'g_black')}${this.knob(camera, 'b_black')}</div></div>
        <div class="wbs-mod-does">RGB BLACK ${rcp}</div></section>
      <section class="wbs-mod xv-mod xv-func${showLinks ? ' xv-cfg-open' : ''}" aria-label="X723 CCU FUNCTIONS ${rcp}">${top('X723')}
        <div class="xv-face">
          <div class="wbs-mod-grp" data-title="SIGNAL"><div class="xv-keys">
            ${this.key(`data-ccu-sw="bars" data-cam="${cameraNumber}"`, 'BARS', !!paint?.bars, `BARS: the camera's colour bars (${VIA[camera?.via['bars'] ?? 'held']})`)}
            ${this.key(`data-ccu-sw="gamut_clip" data-cam="${cameraNumber}"`, 'GAMUT CLIP', !!paint?.gamut_clip, `GAMUT CLIP: RGB gamut clip (${VIA[camera?.via['gamut_clip'] ?? 'held']})`)}</div></div>
          <div class="wbs-mod-grp" data-title="CHROMA"><div class="xv-knobs">${this.knob(camera, 'saturation')}</div></div>
          <div class="wbs-mod-grp" data-title="SCENE"><div class="xv-keys xv-scenes">${scenes}
            ${this.key(`data-ccu-store="${rcp}"`, 'STORE', this.storing.has(rcp), 'STORE: lit, the next SCENE key stores the paint')}</div></div>
        </div>
        <div class="xv-cfg">
          <div class="wbs-mod-grp" data-title="VISCA"><span class="xv-scr" data-ccu-link="visca" data-cam="${cameraNumber}" role="button" tabindex="0" title="the camera's VISCA host:port (52381: VISCA over IP); click to type">${dotName(camera?.link.visca || 'NONE', 10)}</span></div>
          <div class="wbs-mod-grp" data-title="COLOUR CORRECTOR"><span class="xv-scr" data-ccu-link="cc" data-cam="${cameraNumber}" role="button" tabindex="0" title="the mxl-color-corrector's address (host:8140); click to type">${dotName((camera?.link.cc || 'NONE').replace(/^https?:\/\//, ''), 10)}</span></div>
          ${stepHtml('CAMERA MODEL', `model-${rcp}`, `CAM ${cameraNumber} model`, true)}
          ${stepHtml('CC CHANNEL', `ch-${rcp}`, `CAM ${cameraNumber} colour corrector channel`, true)}
          <div class="xv-keys">${this.key(`data-ccu-resend="${cameraNumber}"`, 'RESEND', false, 'send the whole paint again (after the camera or the corrector restarted)')}</div>
        </div>
        <button type="button" class="xv-screw-btn${showLinks ? ' lit' : ''}" data-ccu-cfg="${rcp}" aria-pressed="${showLinks}" title="the camera's links: VISCA and colour corrector"><i class="wbs-screw"></i></button>
        <div class="wbs-mod-does">FUNCTIONS ${rcp}</div></section>`;
  }

  /** A knob turned: its art at once, its value to the Tap about 15 times a second (always on release). */
  private slide(target: HTMLElement, done: boolean): void {
    const range = target.closest<HTMLInputElement>('input[data-ccu-k]');
    if (!range) return;
    turnArt(range);
    const controlKey = range.dataset.ccuK!, cam = +range.dataset.cam!, value = +range.value;
    const read = range.closest('.xv-knob')?.querySelector('.xv-read');
    if (read) read.outerHTML = dotName(CONTROLS[controlKey]!.format(value), 6, 'xv-read');
    const id = `${cam}/${controlKey}`, now = performance.now();
    if (!done && now - (this.sentAt.get(id) ?? 0) < SEND_MILLISECONDS) return;
    this.sentAt.set(id, now);
    if (cam) this.post({ cam, set: { [controlKey]: value } }, done);
  }

  /** A click (or Enter / Space). */
  private click(clickEvent: Event): void {
    const stepAttributes = (step: HTMLElement, pick: string): Record<string, string> => {
      const [kind, rcp] = step.dataset.step!.split('-') as [string, string];
      if (kind === 'cam') return { 'ccu-rcp': rcp, 'ccu-pick': pick };
      return { [kind === 'ch' ? 'ccu-ch' : 'ccu-model']: pick, 'ccu-cam': String(this.camOf(rcp)?.n ?? 1) };
    };
    if (stepScreenClick(clickEvent, (step) => this.stepOptions(step), stepAttributes)) return;
    const target = clickEvent.target as HTMLElement;
    const at = (selector: string) => target.closest<HTMLElement>(selector);
    const screw = at('[data-ccu-cfg]');
    if (screw) { const rcp = screw.dataset.ccuCfg!; if (!this.linksOpen.delete(rcp)) this.linksOpen.add(rcp); this.render(true); return; }
    if (!this.online) return;
    const pick = at('[data-ccu-pick]');
    if (pick) { this.post({ rcp: pick.dataset.ccuRcp!, pick: +pick.dataset.ccuPick! }); return; }
    const channelKey = at('[data-ccu-ch]');
    if (channelKey) { this.post({ cam: +channelKey.dataset.ccuCam!, link: { cc_channel: +channelKey.dataset.ccuCh! } }); return; }
    const modelKey = at('[data-ccu-model]');
    if (modelKey) { this.post({ cam: +modelKey.dataset.ccuCam!, link: { model: modelKey.dataset.ccuModel! } }); return; }
    const switchKey = at('[data-ccu-sw]');
    if (switchKey) { const cam = +switchKey.dataset.cam!, paintKey = switchKey.dataset.ccuSw as 'bars' | 'gamut_clip'; this.post({ cam, set: { [paintKey]: !this.state?.cams[cam - 1]?.paint[paintKey] } }); return; }
    const autoWhiteBalance = at('[data-ccu-awb]');
    if (autoWhiteBalance) { this.post({ cam: +autoWhiteBalance.dataset.ccuAwb!, auto_wb: true }); return; }
    const store = at('[data-ccu-store]');
    if (store) { const rcp = store.dataset.ccuStore!; if (!this.storing.delete(rcp)) this.storing.add(rcp); this.render(true); return; }
    const sceneKey = at('[data-ccu-scene]');
    if (sceneKey) {
      const rcp = sceneKey.dataset.rcp!, storing = this.storing.delete(rcp);
      this.post({ cam: +sceneKey.dataset.cam!, scene: +sceneKey.dataset.ccuScene!, ...(storing ? { store: true } : {}) });
      return;
    }
    const resend = at('[data-ccu-resend]');
    if (resend) { this.post({ cam: +resend.dataset.ccuResend!, resend: true }); return; }
    const nameKey = at('[data-ccu-name]');
    if (nameKey && +nameKey.dataset.ccuName!) {
      const cam = +nameKey.dataset.ccuName!;
      openDotKeyboard({ title: `CAM ${cam} NAME`, value: this.state?.cams[cam - 1]?.name ?? '', maximum: 8, done: (name) => this.post({ cam, name }) });
      return;
    }
    const link = at('[data-ccu-link]');
    if (link && +link.dataset.cam!) {
      const cam = +link.dataset.cam!, which = link.dataset.ccuLink as 'visca' | 'cc';
      const now = this.state?.cams[cam - 1]?.link[which] ?? '';
      openDotKeyboard({
        title: which === 'visca' ? `CAM ${cam} VISCA HOST:PORT` : `CAM ${cam} COLOUR CORRECTOR HOST:PORT`, value: now.replace(/^https?:\/\//, ''), maximum: 32,
        done: (typed) => {
          const address = typed.trim().toLowerCase();
          this.post({ cam, link: { [which]: which === 'cc' && address && !/^https?:\/\//.test(address) ? `http://${address}` : address } });
        },
      });
    }
  }
}

/** Mounts the CCU BUCKET in `stage`. Why: the VIDEO drop-up calls it when the CCU key is pressed. */
export function mount(stage: HTMLElement): void {
  new CcuView(stage).build();
}
