/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PTZ (Pan-Tilt-Zoom) bucket of MXL (Media eXchange Layer) VIDEO (shown in the MXL look only): robotic cameras moved, framed and recalled.
 *
 * Why: WardBeckSystems/XTM.WBSps.ca #187 (the bucket) and its modules #189 … #193. Control only: no picture, no
 * preview; keys, knobs, faders, lamps and dot-matrix readouts. The TAP's PTZ engine (Ward-Beck-Audio-Tap
 * apps/x-ptz, /api/ptz) talks to the heads (VISCA (Video System Control Architecture) over IP (Internet Protocol),
 * Pelco-D, FreeD read-back). The controls come from SPOG (Like.audio SPOG)
 * camera-control (the tally bank, the velocity joystick and RATE, zoom / iris / AUTO IRIS, pedestal / dolly, the six
 * presets with fly-to, SAVE, PATH, LOOK-AT); none of its drawing.
 *
 *   X710 CAMERA SELECT  8 latching keys (one lit), each with its yellow label and its tally lamp (red: programme, green: preview);
 *                       BANK ring when there are more than 8 cameras; ADD (type the address), SCAN (a /24), the delete key
 *                       (press twice) and the MODEL ring of the selected camera
 *   X711 JOYSTICK       the pan / tilt stick (deflection = speed, let go = stop), RATE (orange), STOP
 *   X712 LENS           ZOOM rocker + ZOOM position, FOCUS + AF, IRIS (f/1.8 … f/15.8) + AUTO IRIS
 *   `X713 PED / DOLLY`  two centre-detent speed faders, for a head with them and for a DMX (Digital Multiplex lighting
 *                       control) rig; DMX: the output over sACN, its patch on the screen (click to type it)
 *   X714 PRESETS        6 keys (press = recall, hold 1 s = store, lit = stored), SAVE, FLY (orange, 0 … 10 s), PATH,
 *                       LOOK-AT (a PLACEMENT position) and AIM
 *
 * The bucket polls GET /api/ptz?watch=1 only while it shows (the TAP then reads the heads back each 200 milliseconds).
 */

import './ptz.css';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { layoutFootTitles } from '../../../src/modules/foot-title';
import { registerApiHover, type ApiTarget } from '../../../src/app/api-hover';
import { setDotName, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { installKnobDefinitions } from '../../../src/modules/insert-panel';
import { placement } from '../../../src/modules/venue/current';
import { ptz, POLL_MILLISECONDS, type PtzCamera } from './state';
import { bindKnobs, bindSpring, knobFree, knobHtml, paintKnob, throttle, type KnobSpecification } from './controls';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket, for the MXL VIDEO drop-up. */
export const bucket = { id: 'ptz', title: 'PTZ', order: 10 };

/** The camera keys on one bank of CAMERA SELECT (#189). */
const BANK = 8;
/** A press held this long on a preset key stores it (#193). */
const HOLD_STORE_MILLISECONDS = 1000;
/** A second push of the delete key within this removes the camera. */
const CONFIRM_MILLISECONDS = 3000;
/** The localStorage key of the last subnet scanned. */
const SUBNET_KEY = 'xtm.ptz.subnet';
/** The words of a camera model on the MODEL screen. */
const MODEL_WORDS: Record<string, string> = { 'standard': 'STANDARD', 'sony-brc-x400': 'BRC-X400', 'sony-brc-x1000': 'BRCX1000', 'sony-ilme-fr7': 'ILME-FR7' };
/** The placement positions LOOK-AT offers. */
const POSITIONS = 16;

/** The module's top: brand (the theme sets it), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (attributes: string, label: string, title: string, className = '') =>
  `<button type="button" class="wbs-key${className ? ` ${className}` : ''}" ${attributes} aria-pressed="false" title="${escapeMarkup(title)}">${label}</button>`;
/** A dot screen to be filled by setDotName. */
const screen = (attributes: string, columns: number) => `<span class="dm-name ptz-scr" ${attributes} style="--dm-cols:${columns}"></span>`;
/** A number with one decimal, or dashes. */
const oneDecimal = (value: number | null | undefined, dash = '--') => (value == null ? dash : value.toFixed(1));

/** The knobs of the bucket. Why: bindKnobs turns them; paint sets them from the read-back. */
const sendRate = throttle<number>((rate) => { void ptz.move({ rate: rate }); });
const sendZoom = throttle<number>((zoom) => { void ptz.move({ zoom: zoom }); });
const sendFocus = throttle<number>((focus) => { void ptz.move({ focus: focus }); });
const sendIris = throttle<number>((iris) => { void ptz.move({ iris: iris }); });
const sendFly = throttle<number>((flySeconds) => { ptz.bucket({ fly_s: flySeconds }).catch(() => undefined); });
const KNOBS: KnobSpecification[] = [
  { id: 'rate', label: 'RATE', minimum: 0.1, maximum: 2, step: 0.1, defaultValue: 1, cap: 'orange', say: (value) => `${value.toFixed(1)}X`, set: sendRate },
  { id: 'zoom', label: 'ZOOM POSITION', minimum: 0, maximum: 100, step: 0.5, defaultValue: 0, cap: 'black', say: (value) => `${value.toFixed(0)}%`, set: sendZoom },
  { id: 'focus', label: 'FOCUS', minimum: 0, maximum: 100, step: 0.5, defaultValue: 50, cap: 'black', say: (value) => `${value.toFixed(0)}%`, set: sendFocus },
  { id: 'iris', label: 'IRIS', minimum: 1.8, maximum: 15.8, step: 0.1, defaultValue: 5.6, cap: 'black', say: (value) => `F/${value.toFixed(1)}`, set: sendIris },
  { id: 'fly', label: 'FLY TIME', minimum: 0, maximum: 10, step: 0.1, defaultValue: 2, cap: 'orange', say: (value) => (value < 0.05 ? 'CUT' : `${value.toFixed(1)}S`), set: sendFly },
];
const KNOB_BY_ID = new Map(KNOBS.map((knob) => [knob.id, knob]));

/** X710 CAMERA SELECT. */
const selectHtml = () => `<section class="wbs-mod ptz-mod ptz-select" data-ptz-mod="select" data-rack-units="1" style="--rack-units:1" aria-label="PTZ CAMERA SELECT">
  ${top('X710')}
  <span class="dm-name ptz-alarm" data-ptz-alarm style="--dm-cols:10"></span>
  <div class="wbs-mod-grp" data-title="CAMERA"><div class="ptz-cams" data-ptz-cams></div></div>
  <div class="ptz-bank" data-ptz-bank hidden>${stepHtml('BANK', 'bank', 'CAMERA BANK', true)}</div>
  <div class="wbs-mod-grp" data-title="SETUP"><div class="wbs-keys" style="--wbs-keys:3">${key('data-ptz-act="add"', 'ADD', 'Add a camera: type its network address')}${key('data-ptz-act="scan"', 'SCAN', 'Look for VISCA cameras on one network (a /24) and add the new ones')}${key('data-ptz-act="remove"', 'DEL', 'Remove the selected camera: press twice')}</div></div>
  ${stepHtml('MODEL', 'model', 'CAMERA MODEL', true)}
  <div class="wbs-mod-does">CAMERA / SELECT</div>
</section>`;

/** One row of CAMERA SELECT: the key, the yellow label, the tally lamp. */
const cameraRow = (cameraNumber: number) => `<div class="ptz-cam">${key(`data-ptz-sel="${cameraNumber}"`, String(cameraNumber), `Drive camera ${cameraNumber} with this bucket`, 'ptz-cam-key')}
  <span class="dm-name ptz-name" data-ptz-name="${cameraNumber}" role="button" tabindex="0" style="--dm-cols:8" aria-label="CAMERA ${cameraNumber} NAME"></span>
  <i class="ir-led ir-led-red ptz-tally" data-ptz-tally="${cameraNumber}" title="Tally: red on programme, green on preview"></i></div>`;

/** X711 JOYSTICK. */
const joystickHtml = () => `<section class="wbs-mod ptz-mod ptz-joy" data-ptz-mod="joy" data-rack-units="2" style="--rack-units:2" aria-label="PTZ JOYSTICK">
  ${top('X711')}
  ${screen('data-ptz-pt', 16)}
  <div class="ptz-stick" data-ptz-stick tabindex="0" role="slider" aria-label="PAN AND TILT: drag from the centre for speed; the arrows while it has focus" title="Drag from the centre: the further, the faster. Let go: stop."><i class="ptz-cross"></i><span class="ptz-puck"></span></div>
  <div class="ptz-pair">
    <div class="wbs-mod-grp" data-title="RATE"><div class="ptz-knob-row">${knobHtml(KNOB_BY_ID.get('rate')!)}${screen('data-ptz-say="rate"', 5)}</div></div>
    <div class="wbs-mod-grp" data-title="ALL AXES"><div class="wbs-keys" style="--wbs-keys:1">${key('data-ptz-act="stop"', 'STOP', 'Stop every axis of this camera', 'ptz-stop')}</div></div>
  </div>
  <div class="wbs-mod-does">JOYSTICK</div>
</section>`;

/** X712 LENS. */
const lensHtml = () => `<section class="wbs-mod ptz-mod ptz-lens" data-ptz-mod="lens" data-rack-units="2" style="--rack-units:2" aria-label="PTZ LENS">
  ${top('X712')}
  <div class="wbs-mod-grp" data-title="ZOOM">
    <div class="ptz-rocker" data-ptz-rocker tabindex="0" role="slider" aria-label="ZOOM SPEED: drag toward W or T" title="Drag toward W (wide) or T (tele): the further, the faster. Let go: stop."><b>W</b><span class="ptz-puck"></span><b>T</b></div>
    <div class="ptz-knob-row">${knobHtml(KNOB_BY_ID.get('zoom')!)}${screen('data-ptz-say="zoom"', 5)}</div>
  </div>
  <div class="wbs-mod-grp" data-title="FOCUS"><div class="ptz-knob-row">${knobHtml(KNOB_BY_ID.get('focus')!)}${screen('data-ptz-say="focus"', 5)}${key('data-ptz-act="af"', 'AF', 'Auto focus: lit while the camera focuses itself')}</div></div>
  <div class="wbs-mod-grp" data-title="IRIS"><div class="ptz-knob-row">${knobHtml(KNOB_BY_ID.get('iris')!)}${screen('data-ptz-say="iris"', 6)}${key('data-ptz-act="autoiris"', 'AUTO', 'Auto iris: lit while the camera sets its own exposure; turning IRIS puts it out')}</div></div>
  <div class="wbs-mod-does">LENS</div>
</section>`;

/** `X713 PED / DOLLY`. */
const pedestalHtml = () => `<section class="wbs-mod ptz-mod ptz-ped" data-ptz-mod="ped" data-rack-units="1" style="--rack-units:1" aria-label="PTZ PED AND DOLLY">
  ${top('X713')}
  <span class="dm-name ptz-scr ptz-ped-say" data-ptz-axes style="--dm-cols:8"></span>
  <div class="ptz-faders" data-ptz-faders>
    <div class="wbs-mod-grp" data-title="PED"><div class="ptz-fader" data-ptz-fader="ped" tabindex="0" role="slider" aria-label="PED: up and down speed" title="Drag up or down from the centre: the pedestal rises or falls, faster the further. Let go: stop."><i class="ptz-detent"></i><span class="ptz-puck"></span></div></div>
    <div class="wbs-mod-grp" data-title="DOLLY"><div class="ptz-fader" data-ptz-fader="dolly" tabindex="0" role="slider" aria-label="DOLLY: in and out speed" title="Drag up (in) or down (out) from the centre: faster the further. Let go: stop."><i class="ptz-detent"></i><span class="ptz-puck"></span></div></div>
  </div>
  <div class="wbs-mod-grp" data-title="DMX"><div class="wbs-keys" style="--wbs-keys:1">${key('data-ptz-act="dmx"', 'DMX', 'Also send this bucket as DMX (sACN): 8 slots a camera: PAN TILT ZOOM FOCUS PED DOLLY speeds, IRIS, TALLY')}</div>
    <span class="dm-name ptz-scr" data-ptz-dmx-patch role="button" tabindex="0" style="--dm-cols:8" aria-label="DMX UNIVERSE AND ADDRESS"></span></div>
  <div class="wbs-mod-does">PED / DOLLY</div>
</section>`;

/** X714 PRESETS. */
const presetsHtml = () => `<section class="wbs-mod ptz-mod ptz-pre" data-ptz-mod="pre" data-rack-units="2" style="--rack-units:2" aria-label="PTZ PRESETS">
  ${top('X714')}
  <div class="wbs-mod-grp" data-title="PRESET"><div class="wbs-keys ptz-pre-keys" style="--wbs-keys:3">${Array.from({ length: 6 }, (_, presetIndex) => key(`data-ptz-pre="${presetIndex + 1}"`, String(presetIndex + 1), `Preset ${presetIndex + 1}: press to go there, hold 1 s to store where the camera is`, 'ptz-pre-key')).join('')}</div></div>
  <div class="wbs-mod-grp" data-title="STORE · RUN"><div class="wbs-keys" style="--wbs-keys:2">${key('data-ptz-act="save"', 'SAVE', 'Then a preset key: store there')}${key('data-ptz-act="path"', 'PATH', 'Run the stored presets 1 to 6 in order, each after its FLY time; press again to stop')}</div></div>
  <div class="wbs-mod-grp" data-title="FLY"><div class="ptz-knob-row">${knobHtml(KNOB_BY_ID.get('fly')!)}${screen('data-ptz-say="fly"', 5)}</div></div>
  ${stepHtml('LOOK-AT', 'look', 'LOOK-AT POSITION')}
  <div class="wbs-keys" style="--wbs-keys:1">${key('data-ptz-act="aim"', 'AIM', 'Aim the camera at the LOOK-AT position of the placement')}</div>
  <div class="wbs-mod-does">PRESETS</div>
</section>`;

/** The bucket on one stage. */
class PtzBucket {
  /** The first camera on the CAMERA SELECT bank shown. */
  private bank = 0;
  /** SAVE latched: the next preset key stores. */
  private save = false;
  /** The LOOK-AT position picked (1 … 16). */
  private look = 1;
  /** When the delete key was first pressed (0: not waiting for the second press), and on which camera. */
  private removeAsked = { camera: 0, at: 0 };
  /** The bank drawn (rows are drawn again only when it changes). */
  private drawnBank = -1;

  constructor(private stage: HTMLElement) {}

  /** Gives the element for a selector in the stage. */
  private find<Element extends HTMLElement = HTMLElement>(selector: string): Element | null { return this.stage.querySelector<Element>(selector); }

  /** Draws the modules, binds the controls, starts the poll. */
  build(): void {
    installKnobDefinitions();
    this.stage.insertAdjacentHTML('beforeend', selectHtml() + joystickHtml() + lensHtml() + pedestalHtml() + presetsHtml());
    bindKnobs(this.stage, KNOB_BY_ID, (id, value) => this.say(id, value));
    bindSpring(this.find('[data-ptz-stick]')!, { axes: 'xy', send: (horizontal, vertical) => { void ptz.move({ pan_speed: horizontal, tilt_speed: vertical }); } });
    bindSpring(this.find('[data-ptz-rocker]')!, { axes: 'x', send: (horizontal) => { void ptz.move({ zoom_speed: horizontal }); } });
    bindSpring(this.find('[data-ptz-fader="ped"]')!, { axes: 'y', send: (_horizontal, vertical) => { void ptz.move({ ped: vertical }); } });
    bindSpring(this.find('[data-ptz-fader="dolly"]')!, { axes: 'y', send: (_horizontal, vertical) => { void ptz.move({ dolly: vertical }); } });
    this.stage.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.stage.addEventListener('keydown', (keyEvent) => {
      const cameraNumber = (keyEvent.target as HTMLElement).closest<HTMLElement>('[data-ptz-name]')?.dataset.ptzName;
      if (cameraNumber && (keyEvent.key === 'Enter' || keyEvent.key === ' ')) { keyEvent.preventDefault(); this.rename(+cameraNumber); }
    });
    this.bindPresets();
    registerApiHover((element) => this.apiOf(element));
    ptz.onChange(() => this.paint());
    new ShownTimer(POLL_MILLISECONDS, () => ptz.poll()).watch(this.stage);
    this.paint();
  }

  /** Writes a knob's value on its screen. */
  private say(id: string, value: number): void {
    const knob = KNOB_BY_ID.get(id);
    const screenElement = this.find(`[data-ptz-say="${id}"]`);
    if (knob && screenElement) setDotName(screenElement, knob.say(value), +(screenElement.style.getPropertyValue('--dm-cols') || 5));
  }

  /** The preset keys: a press recalls, a hold of 1 s stores, SAVE then a press stores. */
  private bindPresets(): void {
    let timer = 0, stored = false;
    this.stage.addEventListener('pointerdown', (pointerEvent) => {
      const presetKey = (pointerEvent.target as Element).closest<HTMLElement>('[data-ptz-pre]');
      if (!presetKey || pointerEvent.button > 0 || !ptz.selectedCamera) return;
      stored = false;
      timer = window.setTimeout(() => { stored = true; this.preset(+presetKey.dataset.ptzPre!, true); }, HOLD_STORE_MILLISECONDS);
    });
    const cancel = () => { window.clearTimeout(timer); timer = 0; };
    this.stage.addEventListener('pointerup', cancel);
    this.stage.addEventListener('pointercancel', cancel);
    // the click after a hold that stored is not a recall
    this.stage.addEventListener('click', (clickEvent) => {
      const presetKey = (clickEvent.target as Element).closest<HTMLElement>('[data-ptz-pre]');
      if (!presetKey) return;
      clickEvent.stopImmediatePropagation();
      if (stored) { stored = false; return; }
      this.preset(+presetKey.dataset.ptzPre!, this.save);
    }, true);
  }

  /** Recalls or stores preset `k` on the selected camera. */
  private preset(presetNumber: number, store: boolean): void {
    const camera = ptz.selectedCamera;
    if (!camera) return;
    if (store) { this.save = false; }
    ptz.post(`/api/ptz/${camera.n}/preset/${presetNumber}`, store ? { store: true } : {}).then(() => ptz.poll()).catch((error) => this.fault(String(error)));
    this.paint();
  }

  /** Shows a refusal from the TAP as the bucket's dot alarm for a moment. */
  private fault(message: string): void {
    const alarmElement = this.find('[data-ptz-alarm]');
    setDotAlarm(alarmElement, message, 10);
    window.setTimeout(() => this.paint(), 3000);
    this.lastFault = performance.now();
  }
  private lastFault = -1e9;

  /** Opens the keyboard on camera `n`'s yellow label. */
  private rename(cameraNumber: number): void {
    openDotKeyboard({
      title: `CAMERA ${cameraNumber}`,
      value: ptz.name(cameraNumber),
      maximum: 8,
      words: ptz.cameras.map((camera) => ptz.name(camera.n)),
      done: (name) => ptz.setName(cameraNumber, name),
      neighbour: (direction) => (ptz.cam(cameraNumber + direction) ? { title: `CAMERA ${cameraNumber + direction}`, value: ptz.name(cameraNumber + direction), maximum: 8, done: (name) => ptz.setName(cameraNumber + direction, name) } : null),
    });
  }

  /** The LOOK-AT ring: the placement's positions by name. */
  private lookOptions(): StepOption[] {
    const currentPlacement = placement();
    return Array.from({ length: POSITIONS }, (_, positionIndex) => {
      const position = `POS ${positionIndex + 1}`, name = (currentPlacement?.name(positionIndex + 1) || position).toUpperCase();
      // the name over its number; a position with no name of its own shows its number once
      return [String(positionIndex + 1), name, `Position ${positionIndex + 1} of the placement`, name === position ? [position] : [name.slice(0, 8), position]] as StepOption;
    });
  }

  /** One listener for the keys of the bucket. */
  private click(clickEvent: Event): void {
    if (stepScreenClick(clickEvent, (step) => (step.dataset.step === 'look' ? this.lookOptions() : step.dataset.step === 'bank' ? this.bankOptions() : step.dataset.step === 'model' ? this.modelOptions() : undefined),
      (step, pick): Record<string, string> => ({ [`ptz-${step.dataset.step}`]: pick }))) return;
    const target = clickEvent.target as HTMLElement;
    const look = target.closest<HTMLElement>('[data-ptz-look]')?.dataset.ptzLook;
    if (look) { this.look = +look; this.paint(); return; }
    const bank = target.closest<HTMLElement>('[data-ptz-bank]')?.dataset.ptzBank;
    if (bank && target.closest('[data-step-dir]')) { this.bank = +bank; this.paint(); return; }
    const model = target.closest<HTMLElement>('[data-ptz-model]')?.dataset.ptzModel;
    if (model) { const driven = ptz.selectedCamera; if (driven) ptz.bucket({ camera: driven.n, model }).catch((error) => this.fault(String(error))); return; }
    const name = target.closest<HTMLElement>('[data-ptz-name]')?.dataset.ptzName;
    if (name) { this.rename(+name); return; }
    if (target.closest('[data-ptz-dmx-patch]')) { this.patchDmx(); return; }
    const select = target.closest<HTMLElement>('[data-ptz-sel]')?.dataset.ptzSel;
    if (select) { ptz.bucket({ select: +select }).catch((error) => this.fault(String(error))); return; }
    const action = target.closest<HTMLElement>('[data-ptz-act]')?.dataset.ptzAct;
    const camera = ptz.selectedCamera;
    if (!action) return;
    if (action === 'save') { this.save = !this.save; this.paint(); return; }
    if (action === 'add') { this.addCamera(); return; }
    if (action === 'scan') { this.scanCameras(); return; }
    if (action === 'dmx') { ptz.bucket({ dmx: { enabled: !ptz.status?.dmx?.enabled } }).catch((error) => this.fault(String(error))); return; }
    if (!camera) return;
    if (action === 'stop') void ptz.post(`/api/ptz/${camera.n}/move`, { stop: true }).then(() => ptz.poll()).catch((error) => this.fault(String(error)));
    else if (action === 'af') void ptz.move({ autofocus: !camera.autofocus }).then(() => ptz.poll());
    else if (action === 'autoiris') void ptz.move({ autoiris: !camera.autoiris }).then(() => ptz.poll());
    else if (action === 'path') ptz.bucket({ path: !ptz.status?.path_on, camera: camera.n }).catch((error) => this.fault(String(error)));
    else if (action === 'aim') this.aim(camera);
    else if (action === 'remove') this.removeCamera(camera);
  }

  /** LOOK-AT: aims the camera at the picked position of the placement (its own units; the camera's place is set in the TAP). */
  private aim(camera: PtzCamera): void {
    const currentPlacement = placement();
    if (!currentPlacement) { this.fault('NO PLACEMENT: PICK ONE FIRST'); return; }
    const [horizontal, vertical] = currentPlacement.position(this.look);
    const height = currentPlacement.height?.(this.look) ?? 0;
    ptz.post(`/api/ptz/${camera.n}/look_at`, { x: horizontal, y: vertical, z: height }).then(() => ptz.poll()).catch((error) => this.fault(String(error)));
  }

  /** DMX patch: the keyboard takes UNIVERSE/ADDRESS (`201/1`). */
  private patchDmx(): void {
    const output = ptz.status?.dmx;
    openDotKeyboard({
      title: 'DMX UNIVERSE/ADDRESS', value: output ? `${output.universe}/${output.address}` : '201/1', maximum: 9,
      done: (patch) => {
        const found = /^\s*(\d+)\s*(?:\/\s*(\d+))?\s*$/.exec(patch);
        if (!found) { if (patch) this.fault('TYPE UNIVERSE/ADDRESS'); return; }
        ptz.bucket({ dmx: { universe: +found[1]!, address: +(found[2] ?? 1) } }).catch((error) => this.fault(String(error)));
      },
    });
  }

  /** ADD: the keyboard takes the camera's address; the new camera is then the selected one. */
  private addCamera(): void {
    openDotKeyboard({
      title: 'CAMERA ADDRESS', value: '', maximum: 21,
      done: (address) => {
        if (!address) return;
        ptz.post('/api/ptz', { add: { address: address.toLowerCase() } })
          .then((reply: { added: number }) => this.pick(reply.added))
          .catch((error) => this.fault(String(error)));
      },
    });
  }

  /** SCAN: the keyboard takes a /24, the Tap asks every address on it, new heads are added. */
  private scanCameras(): void {
    let last = '192.168.1.0/24';
    try { last = localStorage.getItem(SUBNET_KEY) || last; } catch { /* a private window: the usual one */ }
    openDotKeyboard({
      title: 'SCAN NETWORK', value: last, maximum: 18,
      done: (subnet) => {
        if (!subnet) return;
        try { localStorage.setItem(SUBNET_KEY, subnet); } catch { /* this window only */ }
        this.fault('SCANNING');
        ptz.post('/api/ptz', { scan: subnet })
          .then((reply: { found: string[]; added: number[] }) => {
            this.fault(`FOUND ${reply.found.length}, NEW ${reply.added.length}`);
            if (reply.added.length) this.pick(reply.added[0]!);
            else ptz.poll();
          })
          .catch((error) => this.fault(String(error)));
      },
    });
  }

  /** Drives camera `cameraNumber` and shows its bank. */
  private pick(cameraNumber: number): void {
    this.bank = Math.floor((cameraNumber - 1) / BANK) * BANK;
    ptz.bucket({ select: cameraNumber }).catch((error) => this.fault(String(error)));
  }

  /** The delete key: the first press asks, a second press on the same camera removes it. */
  private removeCamera(camera: PtzCamera): void {
    if (this.removeAsked.camera === camera.n && performance.now() - this.removeAsked.at < CONFIRM_MILLISECONDS) {
      this.removeAsked = { camera: 0, at: 0 };
      ptz.bucket({ remove: camera.n }).catch((error) => this.fault(String(error)));
      return;
    }
    this.removeAsked = { camera: camera.n, at: performance.now() };
    this.fault(`DEL CAM ${camera.n}? PUSH DEL AGAIN`);
    this.paint();
  }

  /** The MODEL ring: the camera models the Tap knows. */
  private modelOptions(): StepOption[] {
    return (ptz.status?.models ?? ['standard']).map((model) => [model, MODEL_WORDS[model] ?? model.toUpperCase(), 'The numbers its pan, tilt, focus and iris are sent in', [MODEL_WORDS[model] ?? model]] as StepOption);
  }

  /** The BANK ring: 1-8, 9-16 … */
  private bankOptions(): StepOption[] {
    const lastCamera = Math.max(BANK, ...ptz.cameras.map((camera) => camera.n));
    return Array.from({ length: Math.ceil(lastCamera / BANK) }, (_, bankIndex) => {
      const first = bankIndex * BANK + 1, last = first + BANK - 1;
      return [String(bankIndex * BANK), `CAMERAS ${first}-${last}`, '', [`${first}-${last}`]] as StepOption;
    });
  }

  /** Paints every module from the TAP's state. */
  private paint(): void {
    const status = ptz.status, camera = ptz.selectedCamera, on = ptz.online === true;
    // CAMERA SELECT: the bank, the keys, the labels, the tally lamps
    const banks = this.bankOptions();
    const bankElement = this.find('[data-ptz-bank]')!;
    bankElement.hidden = banks.length < 2;
    if (banks.length > 1) paintStep(bankElement.querySelector('.dm-step')!, banks, String(this.bank), (pick) => ({ 'ptz-bank': pick }));
    if (this.drawnBank !== this.bank) {
      this.drawnBank = this.bank;
      this.find('[data-ptz-cams]')!.innerHTML = Array.from({ length: BANK }, (_, rowIndex) => cameraRow(this.bank + rowIndex + 1)).join('');
    }
    for (let rowIndex = 0; rowIndex < BANK; rowIndex++) {
      const cameraNumber = this.bank + rowIndex + 1, camera = ptz.cam(cameraNumber);
      const selectKey = this.find<HTMLButtonElement>(`[data-ptz-sel="${cameraNumber}"]`)!;
      const lit = !!camera && status?.selected === cameraNumber;
      selectKey.classList.toggle('active', lit);
      if (selectKey.getAttribute('aria-pressed') !== String(lit)) selectKey.setAttribute('aria-pressed', String(lit));
      selectKey.disabled = !camera;
      setDotName(this.find(`[data-ptz-name="${cameraNumber}"]`), camera ? ptz.name(cameraNumber) : '', 8, 'yellow');
      const lamp = this.find(`[data-ptz-tally="${cameraNumber}"]`)!;
      lamp.classList.toggle('lit', !!camera && (camera.pgm || camera.pvw));
      lamp.classList.toggle('ir-led-red', !camera?.pvw || !!camera?.pgm);
      lamp.classList.toggle('ir-led-green', !!camera?.pvw && !camera?.pgm);
    }
    // the bucket's alarm: no TAP, no camera, the selected camera not answering (a fault is a dot alarm, rule 17)
    const alarm = this.find('[data-ptz-alarm]');
    const fault = ptz.online === null ? ''
      : !on ? 'NO TAP: THE PTZ BUCKET NEEDS THE WARD-BECK AUDIO TAP'
      : !ptz.cameras.length ? 'NO CAMERAS: PUSH ADD OR SCAN'
        : camera && !camera.online && camera.error ? `CAM ${camera.n} OFFLINE: ${camera.error}` : '';
    if (fault) setDotAlarm(alarm, fault, 10);
    else if (performance.now() - this.lastFault > 3000) clearDotAlarm(alarm);
    alarm?.classList.toggle('ptz-quiet', !fault && performance.now() - this.lastFault > 3000);
    this.stage.querySelectorAll('.ptz-mod').forEach((module) => module.classList.toggle('ptz-off', !camera));

    const modelStep = this.find('[data-step="model"]');
    if (modelStep) paintStep(modelStep, this.modelOptions(), camera?.model ?? 'standard', (pick) => ({ 'ptz-model': pick }));
    this.lamp('remove', !!camera && this.removeAsked.camera === camera.n && performance.now() - this.removeAsked.at < CONFIRM_MILLISECONDS);

    // JOYSTICK
    setDotName(this.find('[data-ptz-pt]'), camera ? `P${oneDecimal(camera.pan).padStart(7)} T${oneDecimal(camera.tilt).padStart(6)}` : 'NO CAMERA', 16);
    this.knob('rate', camera?.rate);
    this.lamp('stop', false);
    // LENS
    this.knob('zoom', camera?.zoom);
    this.knob('focus', camera?.focus);
    this.knob('iris', camera?.iris);
    this.lamp('af', !!camera?.autofocus);
    this.lamp('autoiris', !!camera?.autoiris);
    // `PED / DOLLY`: the faders always stand (user, 2026-12-29: a DMX rig takes them too); the screen says what takes them
    const axes = camera?.axes === true;
    const output = ptz.status?.dmx;
    this.lamp('dmx', !!output?.enabled);
    setDotName(this.find('[data-ptz-dmx-patch]'), output ? `${output.universe}/${output.address}` : '--', 8, output?.enabled ? 'green' : 'red');
    // two rows of eight: the pedestal height (H) over the track position (X), millimetres; or why there are no faders
    const millimetres = (value: number | null) => (value == null ? '--' : value.toFixed(0));
    setDotName(this.find('[data-ptz-axes]'), !camera ? 'NO CAMERA' : camera.axes === null ? 'ASKING' : axes ? `H:${millimetres(camera.ped_mm)} X:${millimetres(camera.dolly_mm)}` : output?.enabled ? 'DMX ONLY' : 'NO PED NO DOLLY', 8, 'red', 2);
    // PRESETS
    for (let presetNumber = 1; presetNumber <= 6; presetNumber++) {
      const presetKey = this.find(`[data-ptz-pre="${presetNumber}"]`)!;
      const stored = !!camera?.presets[presetNumber - 1];
      presetKey.classList.toggle('active', stored);
      if (presetKey.getAttribute('aria-pressed') !== String(stored)) presetKey.setAttribute('aria-pressed', String(stored));
      presetKey.classList.toggle('ptz-going', camera?.going_to === presetNumber);
    }
    this.lamp('save', this.save);
    this.lamp('path', !!status?.path_on);
    this.knob('fly', status?.fly_s);
    const lookStep = this.find('[data-step="look"]');
    if (lookStep) paintStep(lookStep, this.lookOptions(), String(this.look), (pick) => ({ 'ptz-look': pick }));
  }

  /** Sets a knob from the read-back (not while a hand holds it), and its screen. */
  private knob(id: string, value: number | null | undefined): void {
    const knob = KNOB_BY_ID.get(id)!, knobElement = this.find(`[data-ptz-knob="${id}"]`);
    if (!knobElement) return;
    if (value == null) { setDotName(this.find(`[data-ptz-say="${id}"]`), '--', +(this.find(`[data-ptz-say="${id}"]`)?.style.getPropertyValue('--dm-cols') || 5)); return; }
    if (!knobFree(id)) return;
    paintKnob(knobElement, knob, value);
    this.say(id, value);
  }

  /** Lights a key (`active` + aria-pressed: an IS-07 tally). */
  private lamp(action: string, on: boolean): void {
    const actionKey = this.find(`[data-ptz-act="${action}"]`);
    if (!actionKey) return;
    actionKey.classList.toggle('active', on);
    if (actionKey.getAttribute('aria-pressed') !== String(on)) actionKey.setAttribute('aria-pressed', String(on));
  }

  /** What a control here is on the TAP (the card a resting pointer opens). */
  private apiOf(element: Element): ApiTarget | null {
    if (!this.stage.contains(element)) return null;
    const target = element as HTMLElement, camera = ptz.selectedCamera, cameraNumber = camera?.n ?? 1;
    const does = 'PTZ: robotic cameras over VISCA over IP / Pelco-D (MXL VIDEO)';
    const setup = target.closest<HTMLElement>('[data-ptz-act="add"], [data-ptz-act="scan"], [data-ptz-act="remove"], [data-step="model"]');
    if (setup) {
      const which = setup.dataset.ptzAct ?? 'model';
      const body: Record<string, unknown> = which === 'add' ? { add: { address: '192.168.1.20' } } : which === 'scan' ? { scan: '192.168.1.0/24' } : which === 'remove' ? { remove: cameraNumber } : { camera: cameraNumber, model: camera?.model ?? 'standard' };
      return { module: 'X710 CAMERA SELECT', does, control: which === 'remove' ? 'DEL' : which.toUpperCase(), value: which === 'model' ? camera?.model ?? '' : '', method: 'POST', path: '/api/ptz', body, read: '/api/ptz → cameras' };
    }
    const select = target.closest<HTMLElement>('[data-ptz-sel]')?.dataset.ptzSel;
    if (select) return { module: 'X710 CAMERA SELECT', does, control: `CAMERA ${select}`, value: String(ptz.status?.selected ?? ''), method: 'POST', path: '/api/ptz', body: { select: +select }, read: '/api/ptz → selected', parameter: 'ptz/camera' };
    const knobId = target.closest<HTMLElement>('[data-ptz-knob]')?.dataset.ptzKnob;
    if (knobId === 'fly') return { module: 'X714 PRESETS', does, control: 'FLY', value: String(ptz.status?.fly_s ?? ''), range: '0 … 10 s', method: 'POST', path: '/api/ptz', body: { fly_s: ptz.status?.fly_s ?? 2 }, read: '/api/ptz → fly_s', parameter: 'ptz/fly' };
    if (knobId) {
      const knob = KNOB_BY_ID.get(knobId)!;
      return { module: knobId === 'rate' ? 'X711 JOYSTICK' : 'X712 LENS', does, control: knob.label, value: target.dataset.v ?? '', range: `${knob.minimum} … ${knob.maximum}`, method: 'POST', path: `/api/ptz/${cameraNumber}/move`, body: { [knobId]: +(target.dataset.v ?? knob.defaultValue) }, read: `/api/ptz → cameras.${cameraNumber}.${knobId}`, parameter: `ptz/${cameraNumber}/${knobId}` };
    }
    if (target.closest('[data-ptz-stick]')) return { module: 'X711 JOYSTICK', does, control: 'PAN / TILT', value: camera ? `${oneDecimal(camera.pan)}° ${oneDecimal(camera.tilt)}°` : '', range: '−1 … 1 speed', method: 'POST', path: `/api/ptz/${cameraNumber}/move`, body: { pan_speed: 0.5, tilt_speed: 0 }, read: `/api/ptz → cameras.${cameraNumber}.pan` };
    if (target.closest('[data-ptz-rocker]')) return { module: 'X712 LENS', does, control: 'ZOOM SPEED', value: '', range: '−1 wide … 1 tele', method: 'POST', path: `/api/ptz/${cameraNumber}/move`, body: { zoom_speed: 0.5 } };
    const fader = target.closest<HTMLElement>('[data-ptz-fader]')?.dataset.ptzFader;
    if (fader) return { module: 'X713 PED / DOLLY', does, control: fader.toUpperCase(), value: '', range: '−1 … 1 speed', method: 'POST', path: `/api/ptz/${cameraNumber}/move`, body: { [fader]: 0.5 }, parameter: `ptz/${cameraNumber}/${fader}` };
    const preset = target.closest<HTMLElement>('[data-ptz-pre]')?.dataset.ptzPre;
    if (preset) return { module: 'X714 PRESETS', does, control: `PRESET ${preset}`, value: camera?.presets[+preset - 1] ? 'stored' : 'empty', method: 'POST', path: `/api/ptz/${cameraNumber}/preset/${preset}`, body: {}, parameter: `ptz/${cameraNumber}/preset` };
    const action = target.closest<HTMLElement>('[data-ptz-act]')?.dataset.ptzAct;
    if (action === 'stop') return { module: 'X711 JOYSTICK', does, control: 'STOP', value: '', method: 'POST', path: `/api/ptz/${cameraNumber}/move`, body: { stop: true } };
    if (action === 'af' || action === 'autoiris') { const field = action === 'af' ? 'autofocus' : 'autoiris'; return { module: 'X712 LENS', does, control: action.toUpperCase(), value: String(!!camera?.[field]), range: 'true | false', method: 'POST', path: `/api/ptz/${cameraNumber}/move`, body: { [field]: !camera?.[field] }, parameter: `ptz/${cameraNumber}/${field}` }; }
    if (action === 'path') return { module: 'X714 PRESETS', does, control: 'PATH', value: String(!!ptz.status?.path_on), method: 'POST', path: '/api/ptz', body: { path: !ptz.status?.path_on, camera: cameraNumber }, parameter: 'ptz/path' };
    if (action === 'aim') return { module: 'X714 PRESETS', does, control: 'LOOK-AT AIM', value: String(this.look), method: 'POST', path: `/api/ptz/${cameraNumber}/look_at`, body: { x: 0, y: 0, z: 0 } };
    return null;
  }
}

/** Builds the PTZ bucket's modules into `stage`. Why: the MXL VIDEO drop-up mounts each bucket so. */
export function mount(stage: HTMLElement): void {
  // the stage is the lower unit's slot; the modules stand in a bay of their own (MODULE-CONTRACT.md markup)
  const bay = document.createElement('div');
  bay.className = 'wbs-bay ptz-bay';
  bay.setAttribute('aria-label', 'PTZ BUCKET');
  stage.appendChild(bay);
  new PtzBucket(bay).build();
  // the names at the feet, whole (DESIGN §2.2: split about the screw, never cut)
  requestAnimationFrame(() => layoutFootTitles(bay));
}
