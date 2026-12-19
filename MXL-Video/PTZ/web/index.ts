/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PTZ bucket of MXL VIDEO (shown in the MXL look only): robotic cameras moved, framed and recalled.
 *
 * Why: WardBeckSystems/XTM.WBSps.ca #187 (the bucket) and its modules #189 … #193. Control only: no picture, no
 * preview; keys, knobs, faders, lamps and dot-matrix readouts. The TAP's PTZ engine (Ward-Beck-Audio-Tap
 * apps/x-ptz, /api/ptz) talks to the heads (VISCA over IP, Pelco-D, FreeD read-back). The controls come from SPOG
 * camera-control (the tally bank, the velocity joystick and RATE, zoom / iris / AUTO IRIS, ped / dolly, the six
 * presets with fly-to, SAVE, PATH, LOOK-AT); none of its drawing.
 *
 *   X710 CAMERA SELECT  8 latching keys (one lit), each with its yellow label and its tally lamp (red PGM, green PVW);
 *                       BANK ring when there are more than 8 cameras
 *   X711 JOYSTICK       the pan / tilt stick (deflection = speed, let go = stop), RATE (orange), STOP
 *   X712 LENS           ZOOM rocker + ZOOM position, FOCUS + AF, IRIS (f/1.8 … f/15.8) + AUTO IRIS
 *   X713 PED / DOLLY    two centre-detent speed faders; only for a head that has them, else its screen says so
 *   X714 PRESETS        6 keys (press = recall, hold 1 s = store, lit = stored), SAVE, FLY (orange, 0 … 10 s), PATH,
 *                       LOOK-AT (a PLACEMENT position) and AIM
 *
 * The bucket polls GET /api/ptz?watch=1 only while it shows (the TAP then reads the heads back each 200 ms).
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { layoutFootTitles } from '../../../src/modules/foot-title';
import { registerApiHover, type ApiTarget } from '../../../src/app/api-hover';
import { setDotName, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { installKnobDefs } from '../../../src/modules/insert-panel';
import { placement } from '../../../src/modules/venue/current';
import { ptz, POLL_MS, type PtzCam } from './state';
import { bindKnobs, bindSpring, esc, knobFree, knobHtml, paintKnob, throttle, type KnobSpec } from './controls';

/** The bucket, for the MXL VIDEO drop-up. */
export const bucket = { id: 'ptz', title: 'PTZ', order: 10 };

/** The camera keys on one bank of CAMERA SELECT (#189). */
const BANK = 8;
/** A press held this long on a preset key stores it (#193). */
const HOLD_STORE_MS = 1000;
/** The placement positions LOOK-AT offers. */
const POSITIONS = 16;

/** The module's top: brand (the theme sets it), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (attr: string, label: string, title: string, cls = '') =>
  `<button type="button" class="wbs-key${cls ? ` ${cls}` : ''}" ${attr} aria-pressed="false" title="${esc(title)}">${label}</button>`;
/** A dot screen to be filled by setDotName. */
const screen = (attr: string, cols: number) => `<span class="dm-name ptz-scr" ${attr} style="--dm-cols:${cols}"></span>`;
/** A number with one decimal, or dashes. */
const f1 = (v: number | null | undefined, dash = '--') => (v == null ? dash : v.toFixed(1));

/** The knobs of the bucket. Why: bindKnobs turns them; paint sets them from the read-back. */
const sendRate = throttle<number>((v) => { void ptz.move({ rate: v }); });
const sendZoom = throttle<number>((v) => { void ptz.move({ zoom: v }); });
const sendFocus = throttle<number>((v) => { void ptz.move({ focus: v }); });
const sendIris = throttle<number>((v) => { void ptz.move({ iris: v }); });
const sendFly = throttle<number>((v) => { ptz.bucket({ fly_s: v }).catch(() => undefined); });
const KNOBS: KnobSpec[] = [
  { id: 'rate', label: 'RATE', min: 0.1, max: 2, step: 0.1, def: 1, cap: 'orange', say: (v) => `${v.toFixed(1)}X`, set: sendRate },
  { id: 'zoom', label: 'ZOOM POSITION', min: 0, max: 100, step: 0.5, def: 0, cap: 'black', say: (v) => `${v.toFixed(0)}%`, set: sendZoom },
  { id: 'focus', label: 'FOCUS', min: 0, max: 100, step: 0.5, def: 50, cap: 'black', say: (v) => `${v.toFixed(0)}%`, set: sendFocus },
  { id: 'iris', label: 'IRIS', min: 1.8, max: 15.8, step: 0.1, def: 5.6, cap: 'black', say: (v) => `F/${v.toFixed(1)}`, set: sendIris },
  { id: 'fly', label: 'FLY TIME', min: 0, max: 10, step: 0.1, def: 2, cap: 'orange', say: (v) => (v < 0.05 ? 'CUT' : `${v.toFixed(1)}S`), set: sendFly },
];
const KNOB = new Map(KNOBS.map((k) => [k.id, k]));

/** X710 CAMERA SELECT. */
const selectHtml = () => `<section class="wbs-mod ptz-mod ptz-select" data-ptz-mod="select" data-rack-units="1" style="--rack-units:1" aria-label="PTZ CAMERA SELECT">
  ${top('X710')}
  <span class="dm-name ptz-alarm" data-ptz-alarm style="--dm-cols:10"></span>
  <div class="wbs-mod-grp" data-title="CAMERA"><div class="ptz-cams" data-ptz-cams></div></div>
  <div class="ptz-bank" data-ptz-bank hidden>${stepHtml('BANK', 'bank', 'CAMERA BANK', true)}</div>
  <div class="wbs-mod-does">CAMERA / SELECT</div>
</section>`;

/** One row of CAMERA SELECT: the key, the yellow label, the tally lamp. */
const camRow = (n: number) => `<div class="ptz-cam">${key(`data-ptz-sel="${n}"`, String(n), `Drive camera ${n} with this bucket`, 'ptz-cam-key')}
  <span class="dm-name ptz-name" data-ptz-name="${n}" role="button" tabindex="0" style="--dm-cols:8" aria-label="CAMERA ${n} NAME"></span>
  <i class="ir-led ir-led-red ptz-tally" data-ptz-tally="${n}" title="Tally: red on programme, green on preview"></i></div>`;

/** X711 JOYSTICK. */
const joystickHtml = () => `<section class="wbs-mod ptz-mod ptz-joy" data-ptz-mod="joy" data-rack-units="2" style="--rack-units:2" aria-label="PTZ JOYSTICK">
  ${top('X711')}
  ${screen('data-ptz-pt', 16)}
  <div class="ptz-stick" data-ptz-stick tabindex="0" role="slider" aria-label="PAN AND TILT: drag from the centre for speed; the arrows while it has focus" title="Drag from the centre: the further, the faster. Let go: stop."><i class="ptz-cross"></i><span class="ptz-puck"></span></div>
  <div class="ptz-pair">
    <div class="wbs-mod-grp" data-title="RATE"><div class="ptz-knob-row">${knobHtml(KNOB.get('rate')!)}${screen('data-ptz-say="rate"', 5)}</div></div>
    <div class="wbs-mod-grp" data-title="ALL AXES"><div class="wbs-keys" style="--wbs-keys:1">${key('data-ptz-act="stop"', 'STOP', 'Stop every axis of this camera', 'ptz-stop')}</div></div>
  </div>
  <div class="wbs-mod-does">JOYSTICK</div>
</section>`;

/** X712 LENS. */
const lensHtml = () => `<section class="wbs-mod ptz-mod ptz-lens" data-ptz-mod="lens" data-rack-units="2" style="--rack-units:2" aria-label="PTZ LENS">
  ${top('X712')}
  <div class="wbs-mod-grp" data-title="ZOOM">
    <div class="ptz-rocker" data-ptz-rocker tabindex="0" role="slider" aria-label="ZOOM SPEED: drag toward W or T" title="Drag toward W (wide) or T (tele): the further, the faster. Let go: stop."><b>W</b><span class="ptz-puck"></span><b>T</b></div>
    <div class="ptz-knob-row">${knobHtml(KNOB.get('zoom')!)}${screen('data-ptz-say="zoom"', 5)}</div>
  </div>
  <div class="wbs-mod-grp" data-title="FOCUS"><div class="ptz-knob-row">${knobHtml(KNOB.get('focus')!)}${screen('data-ptz-say="focus"', 5)}${key('data-ptz-act="af"', 'AF', 'Auto focus: lit while the camera focuses itself')}</div></div>
  <div class="wbs-mod-grp" data-title="IRIS"><div class="ptz-knob-row">${knobHtml(KNOB.get('iris')!)}${screen('data-ptz-say="iris"', 6)}${key('data-ptz-act="autoiris"', 'AUTO', 'Auto iris: lit while the camera sets its own exposure; turning IRIS puts it out')}</div></div>
  <div class="wbs-mod-does">LENS</div>
</section>`;

/** X713 PED / DOLLY. */
const pedHtml = () => `<section class="wbs-mod ptz-mod ptz-ped" data-ptz-mod="ped" data-rack-units="1" style="--rack-units:1" aria-label="PTZ PED AND DOLLY">
  ${top('X713')}
  <span class="dm-name ptz-scr ptz-ped-say" data-ptz-axes style="--dm-cols:8"></span>
  <div class="ptz-faders" data-ptz-faders>
    <div class="wbs-mod-grp" data-title="PED"><div class="ptz-fader" data-ptz-fader="ped" tabindex="0" role="slider" aria-label="PED: up and down speed" title="Drag up or down from the centre: the pedestal rises or falls, faster the further. Let go: stop."><i class="ptz-detent"></i><span class="ptz-puck"></span></div></div>
    <div class="wbs-mod-grp" data-title="DOLLY"><div class="ptz-fader" data-ptz-fader="dolly" tabindex="0" role="slider" aria-label="DOLLY: in and out speed" title="Drag up (in) or down (out) from the centre: faster the further. Let go: stop."><i class="ptz-detent"></i><span class="ptz-puck"></span></div></div>
  </div>
  <div class="wbs-mod-does">PED / DOLLY</div>
</section>`;

/** X714 PRESETS. */
const presetsHtml = () => `<section class="wbs-mod ptz-mod ptz-pre" data-ptz-mod="pre" data-rack-units="2" style="--rack-units:2" aria-label="PTZ PRESETS">
  ${top('X714')}
  <div class="wbs-mod-grp" data-title="PRESET"><div class="wbs-keys ptz-pre-keys" style="--wbs-keys:3">${Array.from({ length: 6 }, (_, i) => key(`data-ptz-pre="${i + 1}"`, String(i + 1), `Preset ${i + 1}: press to go there, hold 1 s to store where the camera is`, 'ptz-pre-key')).join('')}</div></div>
  <div class="wbs-mod-grp" data-title="STORE · RUN"><div class="wbs-keys" style="--wbs-keys:2">${key('data-ptz-act="save"', 'SAVE', 'Then a preset key: store there')}${key('data-ptz-act="path"', 'PATH', 'Run the stored presets 1 to 6 in order, each after its FLY time; press again to stop')}</div></div>
  <div class="wbs-mod-grp" data-title="FLY"><div class="ptz-knob-row">${knobHtml(KNOB.get('fly')!)}${screen('data-ptz-say="fly"', 5)}</div></div>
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
  /** The bank drawn (rows are drawn again only when it changes). */
  private drawnBank = -1;

  constructor(private stage: HTMLElement) {}

  /** Gives the element for a selector in the stage. */
  private q<T extends HTMLElement = HTMLElement>(s: string): T | null { return this.stage.querySelector<T>(s); }

  /** Draws the modules, binds the controls, starts the poll. */
  build(): void {
    installKnobDefs();
    this.stage.insertAdjacentHTML('beforeend', selectHtml() + joystickHtml() + lensHtml() + pedHtml() + presetsHtml());
    bindKnobs(this.stage, KNOB, (id, v) => this.say(id, v));
    bindSpring(this.q('[data-ptz-stick]')!, { axes: 'xy', send: (x, y) => { void ptz.move({ pan_speed: x, tilt_speed: y }); } });
    bindSpring(this.q('[data-ptz-rocker]')!, { axes: 'x', send: (x) => { void ptz.move({ zoom_speed: x }); } });
    bindSpring(this.q('[data-ptz-fader="ped"]')!, { axes: 'y', send: (_x, y) => { void ptz.move({ ped: y }); } });
    bindSpring(this.q('[data-ptz-fader="dolly"]')!, { axes: 'y', send: (_x, y) => { void ptz.move({ dolly: y }); } });
    this.stage.addEventListener('click', (e) => this.click(e));
    this.stage.addEventListener('keydown', (e) => {
      const n = (e.target as HTMLElement).closest<HTMLElement>('[data-ptz-name]')?.dataset.ptzName;
      if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.rename(+n); }
    });
    this.bindPresets();
    registerApiHover((el) => this.apiOf(el));
    ptz.onChange(() => this.paint());
    new ShownTimer(POLL_MS, () => ptz.poll()).watch(this.stage);
    this.paint();
  }

  /** Writes a knob's value on its screen. */
  private say(id: string, v: number): void {
    const k = KNOB.get(id);
    const el = this.q(`[data-ptz-say="${id}"]`);
    if (k && el) setDotName(el, k.say(v), +(el.style.getPropertyValue('--dm-cols') || 5));
  }

  /** The preset keys: a press recalls, a hold of 1 s stores, SAVE then a press stores. */
  private bindPresets(): void {
    let timer = 0, stored = false;
    this.stage.addEventListener('pointerdown', (e) => {
      const k = (e.target as Element).closest<HTMLElement>('[data-ptz-pre]');
      if (!k || e.button > 0 || !ptz.sel) return;
      stored = false;
      timer = window.setTimeout(() => { stored = true; this.preset(+k.dataset.ptzPre!, true); }, HOLD_STORE_MS);
    });
    const cancel = () => { window.clearTimeout(timer); timer = 0; };
    this.stage.addEventListener('pointerup', cancel);
    this.stage.addEventListener('pointercancel', cancel);
    // the click after a hold that stored is not a recall
    this.stage.addEventListener('click', (e) => {
      const k = (e.target as Element).closest<HTMLElement>('[data-ptz-pre]');
      if (!k) return;
      e.stopImmediatePropagation();
      if (stored) { stored = false; return; }
      this.preset(+k.dataset.ptzPre!, this.save);
    }, true);
  }

  /** Recalls or stores preset `k` on the selected camera. */
  private preset(k: number, store: boolean): void {
    const c = ptz.sel;
    if (!c) return;
    if (store) { this.save = false; }
    ptz.post(`/api/ptz/${c.n}/preset/${k}`, store ? { store: true } : {}).then(() => ptz.poll()).catch((err) => this.fault(String(err)));
    this.paint();
  }

  /** Shows a refusal from the TAP as the bucket's dot alarm for a moment. */
  private fault(msg: string): void {
    const el = this.q('[data-ptz-alarm]');
    setDotAlarm(el, msg, 10);
    window.setTimeout(() => this.paint(), 3000);
    this.lastFault = performance.now();
  }
  private lastFault = -1e9;

  /** Opens the keyboard on camera `n`'s yellow label. */
  private rename(n: number): void {
    openDotKeyboard({
      title: `CAMERA ${n}`,
      value: ptz.name(n),
      max: 8,
      words: ptz.cams.map((c) => ptz.name(c.n)),
      done: (name) => ptz.setName(n, name),
      neighbour: (dir) => (ptz.cam(n + dir) ? { title: `CAMERA ${n + dir}`, value: ptz.name(n + dir), max: 8, done: (nm) => ptz.setName(n + dir, nm) } : null),
    });
  }

  /** The LOOK-AT ring: the placement's positions by name. */
  private lookOpts(): StepOpt[] {
    const p = placement();
    return Array.from({ length: POSITIONS }, (_, i) => {
      const pos = `POS ${i + 1}`, nm = (p?.name(i + 1) || pos).toUpperCase();
      // the name over its number; a position with no name of its own shows its number once
      return [String(i + 1), nm, `Position ${i + 1} of the placement`, nm === pos ? [pos] : [nm.slice(0, 8), pos]] as StepOpt;
    });
  }

  /** One listener for the keys of the bucket. */
  private click(e: Event): void {
    if (stepScreenClick(e, (g) => (g.dataset.step === 'look' ? this.lookOpts() : g.dataset.step === 'bank' ? this.bankOpts() : undefined),
      (g, v): Record<string, string> => (g.dataset.step === 'look' ? { 'ptz-look': v } : { 'ptz-bank': v }))) return;
    const t = e.target as HTMLElement;
    const look = t.closest<HTMLElement>('[data-ptz-look]')?.dataset.ptzLook;
    if (look) { this.look = +look; this.paint(); return; }
    const bank = t.closest<HTMLElement>('[data-ptz-bank]')?.dataset.ptzBank;
    if (bank && t.closest('[data-step-dir]')) { this.bank = +bank; this.paint(); return; }
    const name = t.closest<HTMLElement>('[data-ptz-name]')?.dataset.ptzName;
    if (name) { this.rename(+name); return; }
    const sel = t.closest<HTMLElement>('[data-ptz-sel]')?.dataset.ptzSel;
    if (sel) { ptz.bucket({ select: +sel }).catch((err) => this.fault(String(err))); return; }
    const act = t.closest<HTMLElement>('[data-ptz-act]')?.dataset.ptzAct;
    const c = ptz.sel;
    if (!act) return;
    if (act === 'save') { this.save = !this.save; this.paint(); return; }
    if (!c) return;
    if (act === 'stop') void ptz.post(`/api/ptz/${c.n}/move`, { stop: true }).then(() => ptz.poll()).catch((err) => this.fault(String(err)));
    else if (act === 'af') void ptz.move({ autofocus: !c.autofocus }).then(() => ptz.poll());
    else if (act === 'autoiris') void ptz.move({ autoiris: !c.autoiris }).then(() => ptz.poll());
    else if (act === 'path') ptz.bucket({ path: !ptz.s?.path_on, camera: c.n }).catch((err) => this.fault(String(err)));
    else if (act === 'aim') this.aim(c);
  }

  /** LOOK-AT: aims the camera at the picked position of the placement (its own units; the camera's place is set in the TAP). */
  private aim(c: PtzCam): void {
    const p = placement();
    if (!p) { this.fault('NO PLACEMENT: PICK ONE FIRST'); return; }
    const [x, y] = p.xy(this.look);
    const z = p.z?.(this.look) ?? 0;
    ptz.post(`/api/ptz/${c.n}/look_at`, { x, y, z }).then(() => ptz.poll()).catch((err) => this.fault(String(err)));
  }

  /** The BANK ring: 1-8, 9-16 … */
  private bankOpts(): StepOpt[] {
    const max = Math.max(BANK, ...ptz.cams.map((c) => c.n));
    return Array.from({ length: Math.ceil(max / BANK) }, (_, i) => {
      const a = i * BANK + 1, b = a + BANK - 1;
      return [String(i * BANK), `CAMERAS ${a}-${b}`, '', [`${a}-${b}`]] as StepOpt;
    });
  }

  /** Paints every module from the TAP's state. */
  private paint(): void {
    const s = ptz.s, c = ptz.sel, on = ptz.online === true;
    // CAMERA SELECT: the bank, the keys, the labels, the tally lamps
    const banks = this.bankOpts();
    const bankEl = this.q('[data-ptz-bank]')!;
    bankEl.hidden = banks.length < 2;
    if (banks.length > 1) paintStep(bankEl.querySelector('.dm-step')!, banks, String(this.bank), (v) => ({ 'ptz-bank': v }));
    if (this.drawnBank !== this.bank) {
      this.drawnBank = this.bank;
      this.q('[data-ptz-cams]')!.innerHTML = Array.from({ length: BANK }, (_, i) => camRow(this.bank + i + 1)).join('');
    }
    for (let i = 0; i < BANK; i++) {
      const n = this.bank + i + 1, cam = ptz.cam(n);
      const k = this.q<HTMLButtonElement>(`[data-ptz-sel="${n}"]`)!;
      const lit = !!cam && s?.selected === n;
      k.classList.toggle('active', lit);
      if (k.getAttribute('aria-pressed') !== String(lit)) k.setAttribute('aria-pressed', String(lit));
      k.disabled = !cam;
      setDotName(this.q(`[data-ptz-name="${n}"]`), cam ? ptz.name(n) : '', 8, 'yellow');
      const lamp = this.q(`[data-ptz-tally="${n}"]`)!;
      lamp.classList.toggle('lit', !!cam && (cam.pgm || cam.pvw));
      lamp.classList.toggle('ir-led-red', !cam?.pvw || !!cam?.pgm);
      lamp.classList.toggle('ir-led-green', !!cam?.pvw && !cam?.pgm);
    }
    // the bucket's alarm: no TAP, no camera, the selected camera not answering (a fault is a dot alarm, rule 17)
    const alarm = this.q('[data-ptz-alarm]');
    const fault = ptz.online === null ? ''
      : !on ? 'NO TAP: THE PTZ BUCKET NEEDS THE WARD-BECK AUDIO TAP'
      : !ptz.cams.length ? 'NO CAMERAS: ADD ONE TO THIS BUCKET (POST /api/ptz add, or scan)'
        : c && !c.online && c.error ? `CAM ${c.n} OFFLINE: ${c.error}` : '';
    if (fault) setDotAlarm(alarm, fault, 10);
    else if (performance.now() - this.lastFault > 3000) clearDotAlarm(alarm);
    alarm?.classList.toggle('ptz-quiet', !fault && performance.now() - this.lastFault > 3000);
    this.stage.querySelectorAll('.ptz-mod').forEach((m) => m.classList.toggle('ptz-off', !c));

    // JOYSTICK
    setDotName(this.q('[data-ptz-pt]'), c ? `P${f1(c.pan).padStart(7)} T${f1(c.tilt).padStart(6)}` : 'NO CAMERA', 16);
    this.knob('rate', c?.rate);
    this.lamp('stop', false);
    // LENS
    this.knob('zoom', c?.zoom);
    this.knob('focus', c?.focus);
    this.knob('iris', c?.iris);
    this.lamp('af', !!c?.autofocus);
    this.lamp('autoiris', !!c?.autoiris);
    // PED / DOLLY: shown only for a head that has them (#192)
    const axes = c?.axes === true;
    this.q('[data-ptz-faders]')!.hidden = !axes;
    // two rows of eight: the pedestal height (H) over the track position (X), mm; or why there are no faders
    const mm = (v: number | null) => (v == null ? '--' : v.toFixed(0));
    setDotName(this.q('[data-ptz-axes]'), !c ? 'NO CAMERA' : c.axes === null ? 'ASKING' : axes ? `H:${mm(c.ped_mm)} X:${mm(c.dolly_mm)}` : 'NO PED NO DOLLY', 8, 'red', 2);
    // PRESETS
    for (let k = 1; k <= 6; k++) {
      const el = this.q(`[data-ptz-pre="${k}"]`)!;
      const stored = !!c?.presets[k - 1];
      el.classList.toggle('active', stored);
      if (el.getAttribute('aria-pressed') !== String(stored)) el.setAttribute('aria-pressed', String(stored));
      el.classList.toggle('ptz-going', c?.going_to === k);
    }
    this.lamp('save', this.save);
    this.lamp('path', !!s?.path_on);
    this.knob('fly', s?.fly_s);
    const lookGrp = this.q('[data-step="look"]');
    if (lookGrp) paintStep(lookGrp, this.lookOpts(), String(this.look), (v) => ({ 'ptz-look': v }));
  }

  /** Sets a knob from the read-back (not while a hand holds it), and its screen. */
  private knob(id: string, v: number | null | undefined): void {
    const k = KNOB.get(id)!, el = this.q(`[data-ptz-knob="${id}"]`);
    if (!el) return;
    if (v == null) { setDotName(this.q(`[data-ptz-say="${id}"]`), '--', +(this.q(`[data-ptz-say="${id}"]`)?.style.getPropertyValue('--dm-cols') || 5)); return; }
    if (!knobFree(id)) return;
    paintKnob(el, k, v);
    this.say(id, v);
  }

  /** Lights a key (`active` + aria-pressed: an IS-07 tally). */
  private lamp(act: string, on: boolean): void {
    const k = this.q(`[data-ptz-act="${act}"]`);
    if (!k) return;
    k.classList.toggle('active', on);
    if (k.getAttribute('aria-pressed') !== String(on)) k.setAttribute('aria-pressed', String(on));
  }

  /** What a control here is on the TAP (the card a resting pointer opens). */
  private apiOf(el: Element): ApiTarget | null {
    if (!this.stage.contains(el)) return null;
    const h = el as HTMLElement, c = ptz.sel, n = c?.n ?? 1;
    const does = 'PTZ: robotic cameras over VISCA over IP / Pelco-D (MXL VIDEO)';
    const sel = h.closest<HTMLElement>('[data-ptz-sel]')?.dataset.ptzSel;
    if (sel) return { module: 'X710 CAMERA SELECT', does, control: `CAMERA ${sel}`, value: String(ptz.s?.selected ?? ''), method: 'POST', path: '/api/ptz', body: { select: +sel }, read: '/api/ptz → selected', param: 'ptz/camera' };
    const kn = h.closest<HTMLElement>('[data-ptz-knob]')?.dataset.ptzKnob;
    if (kn === 'fly') return { module: 'X714 PRESETS', does, control: 'FLY', value: String(ptz.s?.fly_s ?? ''), range: '0 … 10 s', method: 'POST', path: '/api/ptz', body: { fly_s: ptz.s?.fly_s ?? 2 }, read: '/api/ptz → fly_s', param: 'ptz/fly' };
    if (kn) {
      const k = KNOB.get(kn)!;
      return { module: kn === 'rate' ? 'X711 JOYSTICK' : 'X712 LENS', does, control: k.label, value: h.dataset.v ?? '', range: `${k.min} … ${k.max}`, method: 'POST', path: `/api/ptz/${n}/move`, body: { [kn]: +(h.dataset.v ?? k.def) }, read: `/api/ptz → cameras.${n}.${kn}`, param: `ptz/${n}/${kn}` };
    }
    if (h.closest('[data-ptz-stick]')) return { module: 'X711 JOYSTICK', does, control: 'PAN / TILT', value: c ? `${f1(c.pan)}° ${f1(c.tilt)}°` : '', range: '−1 … 1 speed', method: 'POST', path: `/api/ptz/${n}/move`, body: { pan_speed: 0.5, tilt_speed: 0 }, read: `/api/ptz → cameras.${n}.pan` };
    if (h.closest('[data-ptz-rocker]')) return { module: 'X712 LENS', does, control: 'ZOOM SPEED', value: '', range: '−1 wide … 1 tele', method: 'POST', path: `/api/ptz/${n}/move`, body: { zoom_speed: 0.5 } };
    const fd = h.closest<HTMLElement>('[data-ptz-fader]')?.dataset.ptzFader;
    if (fd) return { module: 'X713 PED / DOLLY', does, control: fd.toUpperCase(), value: '', range: '−1 … 1 speed', method: 'POST', path: `/api/ptz/${n}/move`, body: { [fd]: 0.5 }, param: `ptz/${n}/${fd}` };
    const pre = h.closest<HTMLElement>('[data-ptz-pre]')?.dataset.ptzPre;
    if (pre) return { module: 'X714 PRESETS', does, control: `PRESET ${pre}`, value: c?.presets[+pre - 1] ? 'stored' : 'empty', method: 'POST', path: `/api/ptz/${n}/preset/${pre}`, body: {}, param: `ptz/${n}/preset` };
    const act = h.closest<HTMLElement>('[data-ptz-act]')?.dataset.ptzAct;
    if (act === 'stop') return { module: 'X711 JOYSTICK', does, control: 'STOP', value: '', method: 'POST', path: `/api/ptz/${n}/move`, body: { stop: true } };
    if (act === 'af' || act === 'autoiris') { const f = act === 'af' ? 'autofocus' : 'autoiris'; return { module: 'X712 LENS', does, control: act.toUpperCase(), value: String(!!c?.[f]), range: 'true | false', method: 'POST', path: `/api/ptz/${n}/move`, body: { [f]: !c?.[f] }, param: `ptz/${n}/${f}` }; }
    if (act === 'path') return { module: 'X714 PRESETS', does, control: 'PATH', value: String(!!ptz.s?.path_on), method: 'POST', path: '/api/ptz', body: { path: !ptz.s?.path_on, camera: n }, param: 'ptz/path' };
    if (act === 'aim') return { module: 'X714 PRESETS', does, control: 'LOOK-AT AIM', value: String(this.look), method: 'POST', path: `/api/ptz/${n}/look_at`, body: { x: 0, y: 0, z: 0 } };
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
