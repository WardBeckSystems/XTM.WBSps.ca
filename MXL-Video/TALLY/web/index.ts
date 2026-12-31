/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TALLY bucket (MXL (Media eXchange Layer) VIDEO, XTM.WBSps.ca#203): who is on air, to everything that lights. Control only.
 *
 *   X738 TALLY MASTER (2 wide)  16 lamps (red programme, green preview, amber programme in `REH`) with their yellow source names; a
 *                               press on a lamp picks it for the SOURCE ring (the source-to-lamp map) and the CAMERA
 *                               ring (the PTZ (Pan-Tilt-Zoom) camera whose key that lamp lights); the SHOW ring (the
 *                               show whose state the lamp follows: amber while that show is in REHEARSE, #399); LIVE / REH
 *                               (they move the followed shows between OFF AIR and REHEARSE);
 *                               TEST ALL (every lamp lit while it is latched); TEST (the picked lamp lit while the
 *                               key is held, #449: the Tap ends it by itself)
 *   X739 TSL OUT (× 8)          per destination: its yellow name, ON (the lamp: packets going out), TSL (Television
 *                               Systems Limited tally protocol) 3.1 / 5, UDP (User Datagram Protocol) / TCP
 *                               (Transmission Control Protocol), the first ADDRESS, HOST and PORT (click a screen to type)
 *   X749 TALLY LAMPS            lamp devices over sACN (Streaming Architecture for Control Networks) and MQTT (Message Queuing Telemetry Transport), health (lamps.ts); hidden on a Tap without it
 *   X750 BLACKMAGIC             ATEM switchers, Videohub routers, HyperDeck recorders (blackmagic.ts); hidden without the plugin
 *   X754 CAMERA FOLLOW          the automatic camera director (camera-follow.ts); hidden without the plugin
 *   X748 TSL CONTROL            TSL taken in, its displays, and routes out (control.ts); hidden on a Tap without it
 *
 * The Tap (apps/x-tally) reads the programme and preview of the VISION MIXER from its IS-07 store, so this bucket needs
 * no page open to work. Control elements after the signaling editor of SPOG (Like.audio SPOG) (LIVE / Rehearsal,
 * programme / preview per camera); none of its drawing.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { tally, type TallyState } from './tally';
import './tally.css';
import { TslControl } from './control';
import { TallyLamps } from './lamps';
import { Blackmagic } from './blackmagic';
import { CameraFollow } from './camera-follow';
import { escapeMarkup } from '../../../src/core/escape-markup';
import { SHOW_SLOTS, sharedShows } from '../../../src/core/shows';
import { tapOrHold, type HeldKey } from '../../../src/core/tap-or-hold';
import { heldTestKey, holdsTest } from '../../../src/core/held-test';

/** The bucket: its id (#tally), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'tally', title: 'TALLY', order: 110 };

const LAMPS = 16;
const DESTINATIONS = 8;
/** The PTZ cameras the CAMERA ring offers (the Tap's `CAMERAS`, apps/x-tally). */
const CAMERAS = 64;
const POLL_MILLISECONDS = 250;

/** The lamp the SOURCE ring edits (the face's own). */
const ui = { lamp: 1 };

const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
const key = (label: string, attributes: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;

/** A wink switch (the console's, faders.css .mf-wink): open while its choice is on. */
const wink = (name: string, attributes: string, title: string) =>
  `<button type="button" class="mf-wink mf-wink-key mf-wink-amber tl-wink" aria-pressed="false" aria-label="${escapeMarkup(name)}" ${attributes} title="${escapeMarkup(title)}"><span class="mf-lens"></span></button>`;
/** A silkscreen legend with its line to the switch beside it. */
const silk = (words: string, side: 'left' | 'right') => `<span class="tl-silk tl-silk-${side}" aria-hidden="true">${escapeMarkup(words)}</span>`;

function html(): string {
  const lamps = Array.from({ length: LAMPS }, (_, lampIndex) => `<button type="button" class="tl-cell" data-tl-lamp="${lampIndex + 1}" aria-pressed="false" aria-label="LAMP ${lampIndex + 1}">
      <span class="tl-lamp" data-tl-led="${lampIndex + 1}"></span><span class="tl-no">${lampIndex + 1}</span><span class="dm-name tl-name" data-tl-name="${lampIndex + 1}"></span></button>`).join('');
  const master = `<section class="wbs-mod tl-mod tl-master" data-rack-units="2" style="--rack-units:2" aria-label="X738 TALLY MASTER">
    ${top('X738')}
    <span class="dm-name tl-state" data-tl-state></span>
    <div class="tl-grid">${lamps}</div>
    ${stepHtml('SOURCE', 'map', 'LAMP SOURCE', true)}
    ${stepHtml('CAMERA', 'cam', 'LAMP PTZ CAMERA', true)}
    ${stepHtml('SHOW', 'show', 'LAMP SHOW', true)}
    <div class="wbs-mod-grp" data-title="MODE"><div class="wbs-keys tl-big" style="--wbs-keys:4">
      ${key('LIVE', 'data-tl-mode="live"', 'LIVE: programme red, preset green. It takes the followed shows from REHEARSE to OFF AIR; a show that is ON AIR stays')}${key('REH', 'data-tl-mode="reh"', 'REHEARSAL: programme amber, nothing red goes out. It takes the followed shows from OFF AIR to REHEARSE; a show that is ON AIR stays')}${key('TEST ALL', 'data-tl-test', 'TEST ALL: every lamp lit while latched')}${key('TEST', 'data-tl-test-lamp hidden', 'TEST: the picked lamp is lit while this key is held, and all that the lamp feeds follows. The real state is back when you let go')}
    </div></div>
    <div class="wbs-mod-does">TALLY MASTER</div>
  </section>`;
  const destinationHtml = (destination: number) => `<section class="wbs-mod tl-mod tl-dest" data-tl-dest="${destination}" aria-label="X739 TSL OUT ${destination}">
    ${top('X739')}
    <span class="dm-name tl-dname" data-tl-dname="${destination}" role="button" tabindex="0" title="the destination's name: click to type it"></span>
    <div class="tl-toggle tl-on">${silk('ON', 'left')}${wink('ON', `data-tl-on="${destination}"`, 'ON: send TSL to this destination')}<span class="ir-lamp ir-lamp-green" data-tl-ok="${destination}"><i></i>SEND</span></div>
    <div class="wbs-mod-grp" data-title="TSL"><div class="tl-toggle">${silk('3.1', 'left')}${wink('TSL 3.1', `data-tl-ver="${destination}" data-v="3.1"`, 'TSL UMD v3.1: 18 bytes per lamp, tally 1 red, tally 2 green')}${wink('TSL 5', `data-tl-ver="${destination}" data-v="5"`, 'TSL UMD v5.0: every lamp in one packet, colours')}${silk('5', 'right')}</div></div>
    <div class="wbs-mod-grp" data-title="PROTOCOL"><div class="tl-toggle">${silk('UDP', 'left')}${wink('UDP', `data-tl-proto="${destination}" data-v="udp"`, 'UDP datagrams')}${wink('TCP', `data-tl-proto="${destination}" data-v="tcp"`, 'TCP (v5: DLE / STX framed)')}${silk('TCP', 'right')}</div></div>
    ${stepHtml('ADDRESS', `addr${destination}`, `TSL OUT ${destination} FIRST ADDRESS`, true)}
    <div class="wbs-mod-grp" data-title="HOST"><span class="dm-name tl-host" data-tl-host="${destination}" role="button" tabindex="0" title="the destination's address: click to type it"></span></div>
    <div class="wbs-mod-grp" data-title="PORT"><span class="dm-name tl-host" data-tl-port="${destination}" role="button" tabindex="0" title="the port: click to type it"></span></div>
    <div class="wbs-mod-does">TSL OUT</div>
  </section>`;
  const control = `<section class="wbs-mod tl-mod tsl-control" data-rack-units="3" style="--rack-units:3" aria-label="X748 TSL CONTROL" hidden>
    ${top('X748')}<div class="tsl-body"></div><div class="wbs-mod-does">TSL CONTROL</div></section>`;
  const devices = `<section class="wbs-mod tl-mod tsl-control tally-lamps" data-rack-units="3" style="--rack-units:3" aria-label="X749 TALLY LAMPS" hidden>
    ${top('X749')}<div class="tsl-body"></div><div class="wbs-mod-does">TALLY LAMPS</div></section>`;
  const blackmagic = `<section class="wbs-mod tl-mod tsl-control blackmagic" data-rack-units="3" style="--rack-units:3" aria-label="X750 BLACKMAGIC" hidden>
    ${top('X750')}<div class="tsl-body"></div><div class="wbs-mod-does">BLACKMAGIC</div></section>`;
  const cameraFollow = `<section class="wbs-mod tl-mod tsl-control camera-follow" data-rack-units="3" style="--rack-units:3" aria-label="X754 CAMERA FOLLOW" hidden>
    ${top('X754')}<div class="tsl-body"></div><div class="wbs-mod-does">CAMERA FOLLOW</div></section>`;
  return `<div class="wbs-bay tl-bay" data-rack-group="TALLY">${master}${Array.from({ length: DESTINATIONS }, (_, destinationIndex) => destinationHtml(destinationIndex + 1)).join('')}${control}${devices}${blackmagic}${cameraFollow}</div>`;
}

function lit(element: Element | null, on: boolean): void {
  if (!element) return;
  if (element.classList.contains('active') !== on) element.classList.toggle('active', on);
  element.classList.toggle('lit', on); // a wink switch opens (faders.css .mf-wink.lit)
  const pressed = String(on);
  if (element.getAttribute('aria-pressed') !== pressed) element.setAttribute('aria-pressed', pressed);
}

/** The address ring: v3.1 0 … 111 (16 lamps up to 126), v5 0 … 239 here (any index the protocol takes is in the API (Application Programming Interface)). */
function addressOptions(version: string): StepOption[] {
  const addressCount = version === '3.1' ? 112 : 240;
  return Array.from({ length: addressCount }, (_, address) => [String(address), `ADDRESS ${address}`, `lamps at ${address} … ${address + LAMPS - 1}`, [String(address)]] as const);
}

/** The SHOW ring: the console state, then each slot with the name of its show when the Tap has one there. */
function showOptions(): StepOption[] {
  const names = new Map((sharedShows()?.shows ?? []).map((show) => [show.slot, show.label]));
  return Array.from({ length: SHOW_SLOTS + 1 }, (_, slot) => slot
    ? [String(slot), `SHOW ${slot}${names.get(slot) ? ` ${names.get(slot)}` : ''}`, `the lamp follows the state of the show in slot ${slot}: amber while it is in REHEARSE`, [fitDots(names.get(slot) || `SHOW ${slot}`, 8), `SHOW ${slot}`]] as const
    : ['0', 'CONSOLE', 'the lamp follows the console state: the strictest state of all shows', ['CONSOLE']] as const);
}

class Tally {
  private root!: HTMLElement;
  constructor(private stage: HTMLElement) {}

  mount(): void {
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.tl-bay')!;
    tally.onChange(() => this.paint());
    const control = new TslControl(this.find('.tsl-control:not(.tally-lamps):not(.blackmagic):not(.camera-follow)')!);
    const lamps = new TallyLamps(this.find('.tally-lamps')!);
    // the held TEST keys (#449), before the click code: `tapOrHold` stops their clicks
    tapOrHold(this.root, (target) => this.testKeyAt(target) ?? control.testKeyAt(target) ?? lamps.testKeyAt(target));
    this.root.addEventListener('click', (clickEvent) => this.click(clickEvent));
    const blackmagic = new Blackmagic(this.find('.blackmagic')!);
    const cameraFollow = new CameraFollow(this.find('.camera-follow')!);
    new ShownTimer(POLL_MILLISECONDS, () => { tally.poll(); control.poll(); lamps.poll(); blackmagic.poll(); cameraFollow.poll(); }).watch(this.root);
    this.paint();
  }

  private find<Found extends Element = HTMLElement>(selector: string): Found | null { return this.root.querySelector<Found>(selector); }
  private findAll<Found extends Element = HTMLElement>(selector: string): Found[] { return [...this.root.querySelectorAll<Found>(selector)]; }

  private send(body: Record<string, unknown>): void {
    tally.set(body).then((error) => { if (error) setDotAlarm(this.find('[data-tl-state]'), `REFUSED: ${error}`, 12); });
  }

  /** Gives the held TEST key of the picked lamp at `target`, for `tapOrHold`. */
  private testKeyAt(target: Element): HeldKey | null {
    const lamp = ui.lamp;
    if (!tally.state || !target.closest('[data-tl-test-lamp]')) return null;
    return heldTestKey({ name: `tally/lamp/${lamp}/test`, route: '/api/tally', body: (on, holder) => ({ test_lamp: lamp, on, holder }), answered: (reply) => { if ((reply as TallyState | null)?.lamps) tally.take(reply as TallyState, true); else this.paint(); } });
  }

  /** A screen to type on. */
  private type(title: string, value: string, maximum: number, done: (typed: string) => void): void {
    openDotKeyboard({ title, value, maximum: maximum, done });
  }

  private optionsOf(id: string, state: TallyState): StepOption[] {
    if (id === 'map') return [['0', 'NONE', 'the lamp stays dark', ['NONE']], ...state.sources.map((source) => [String(source.n), `${source.n} ${source.name}`, '', [fitDots(source.name, 8), `SRC ${source.n}`]] as const)];
    if (id === 'cam') return Array.from({ length: CAMERAS + 1 }, (_, camera) => camera
      ? [String(camera), `PTZ CAMERA ${camera}`, `the lamp lights the key of camera ${camera}`, [`CAM ${camera}`]] as const
      : ['0', 'NONE', 'the lamp lights no camera', ['NONE']] as const);
    if (id === 'show') return showOptions();
    const destination = state.dests[+id.slice(4) - 1]!;
    return addressOptions(destination.version);
  }

  private click(clickEvent: Event): void {
    const state = tally.state;
    if (stepScreenClick(clickEvent, (step) => (state ? this.optionsOf(step.dataset.step!, state) : undefined), () => ({}))) return;
    const target = (clickEvent.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
    if (!target || !state) return;
    const data = target.dataset;
    if (data.stepDir) {
      const id = target.closest<HTMLElement>('.dm-step')!.dataset.step!;
      const value = +(data.tlStep ?? 0);
      if (id === 'map') this.send({ lamp: ui.lamp, source: value });
      else if (id === 'cam') this.send({ lamp: ui.lamp, camera: value });
      else if (id === 'show') this.send({ lamp: ui.lamp, show: value });
      else this.send({ dest: +id.slice(4), address: value });
      return;
    }
    if (data.tlLamp) { ui.lamp = +data.tlLamp; this.paint(); return; }
    if (data.tlMode) this.send({ mode: data.tlMode });
    else if (data.tlTest !== undefined) this.send({ test: !state.test });
    else if (data.tlOn) this.send({ dest: +data.tlOn, on: !state.dests[+data.tlOn - 1]!.on });
    else if (data.tlVer) this.send({ dest: +data.tlVer, version: data.v });
    else if (data.tlProto) this.send({ dest: +data.tlProto, proto: data.v });
    else if (data.tlDname) { const destination = state.dests[+data.tlDname - 1]!; this.type(`TSL OUT ${destination.n}`, destination.name, 12, (name) => this.send({ dest: destination.n, name: name || `DEST ${destination.n}` })); }
    else if (data.tlHost) { const destination = state.dests[+data.tlHost - 1]!; this.type(`${destination.name} HOST`, destination.host, 40, (host) => this.send({ dest: destination.n, host: host })); }
    else if (data.tlPort) { const destination = state.dests[+data.tlPort - 1]!; this.type(`${destination.name} PORT`, String(destination.port), 5, (port) => { if (+port > 0) this.send({ dest: destination.n, port: +port }); }); }
  }

  private paint(): void {
    const state = tally.state;
    this.root.classList.toggle('tl-off', !state);
    const stateScreen = this.find('[data-tl-state]');
    if (!state) { clearDotAlarm(stateScreen); setDotName(stateScreen, tally.tap === false ? 'NO TAP' : '', 12, 'red'); return; }
    // the VISION MIXER's tallies not in the store: a fault seen across the room
    if (!state.vmix) setDotAlarm(stateScreen, 'NO MIXER: the VISION MIXER (X730) has not given its tallies', 12);
    else { clearDotAlarm(stateScreen); setDotName(stateScreen, state.mode === 'reh' ? 'REHEARSAL' : 'LIVE', 12, state.mode === 'reh' ? 'yellow' : 'green'); }
    for (const lamp of state.lamps) {
      const led = this.find(`[data-tl-led="${lamp.n}"]`);
      if (led && led.dataset.c !== lamp.colour) {
        led.dataset.c = lamp.colour;
        led.className = `tl-lamp tl-${lamp.colour}${lamp.colour === 'off' ? '' : ' lit'}`;
      }
      const cell = this.find(`[data-tl-lamp="${lamp.n}"]`);
      lit(cell, ui.lamp === lamp.n);
      if (cell) cell.title = `LAMP ${lamp.n}: ${lamp.source ? `${lamp.source} ${lamp.name}` : 'nothing'} (${lamp.colour.toUpperCase()})`;
      const nameScreen = this.find(`[data-tl-name="${lamp.n}"]`);
      setDotName(nameScreen, lamp.name, 6, 'yellow');
    }
    const map = this.find('[data-step="map"]');
    if (map) { map.setAttribute('data-title', `LAMP ${ui.lamp} SOURCE`); paintStep(map, this.optionsOf('map', state), String(state.map[ui.lamp - 1] ?? 0), (pick) => ({ 'tl-step': pick }), true); }
    const cameraRing = this.find('[data-step="cam"]');
    // a Tap without the camera map answers no `cams`: the ring stays dark
    if (cameraRing && state.cams) { cameraRing.setAttribute('data-title', `LAMP ${ui.lamp} PTZ`); paintStep(cameraRing, this.optionsOf('cam', state), String(state.cams[ui.lamp - 1] ?? 0), (pick) => ({ 'tl-step': pick }), !!state.cams[ui.lamp - 1]); }
    const showRing = this.find('[data-step="show"]');
    // a Tap from before the shows answers no `shows`: the ring stays dark
    if (showRing && state.shows) { showRing.setAttribute('data-title', `LAMP ${ui.lamp} SHOW`); paintStep(showRing, showOptions(), String(state.shows[ui.lamp - 1] ?? 0), (pick) => ({ 'tl-step': pick }), !!state.shows[ui.lamp - 1]); }
    for (const modeKey of this.findAll('[data-tl-mode]')) lit(modeKey, modeKey.dataset.tlMode === state.mode);
    lit(this.find('[data-tl-test]'), state.test);
    // a Tap from before the TEST of one lamp answers no `test` in a lamp: the key stays hidden
    const testKey = this.find('[data-tl-test-lamp]');
    const pickedLamp = state.lamps[ui.lamp - 1];
    if (testKey) {
      testKey.hidden = pickedLamp?.test === undefined;
      this.find('.tl-big')?.style.setProperty('--wbs-keys', testKey.hidden ? '3' : '4');
      lit(testKey, pickedLamp?.test === true || holdsTest(`tally/lamp/${ui.lamp}/test`));
    }
    for (const destination of state.dests) {
      setDotName(this.find(`[data-tl-dname="${destination.n}"]`), destination.name, 8, 'yellow');
      lit(this.find(`[data-tl-on="${destination.n}"]`), destination.on);
      this.find(`[data-tl-ok="${destination.n}"]`)?.classList.toggle('lit', destination.ok);
      for (const versionKey of this.findAll(`[data-tl-ver="${destination.n}"]`)) lit(versionKey, versionKey.dataset.v === destination.version);
      for (const protocolKey of this.findAll(`[data-tl-proto="${destination.n}"]`)) lit(protocolKey, protocolKey.dataset.v === destination.proto);
      const addressStep = this.find(`[data-step="addr${destination.n}"]`);
      if (addressStep) paintStep(addressStep, addressOptions(destination.version), String(destination.address), (pick) => ({ 'tl-step': pick }), destination.ok);
      const host = this.find(`[data-tl-host="${destination.n}"]`);
      if (destination.on && destination.error) setDotAlarm(host, `NO SEND: ${destination.error}`, 8);
      else { clearDotAlarm(host); setDotName(host, destination.host || '-', 8, 'red'); }
      setDotName(this.find(`[data-tl-port="${destination.n}"]`), String(destination.port), 8, 'red');
    }
  }
}

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  new Tally(stage).mount();
}
