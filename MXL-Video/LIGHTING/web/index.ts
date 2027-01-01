/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LIGHTING bucket of the MXL (Media eXchange Layer) VIDEO set (XTM (Ward-Beck XTM console)#206, umbrella #185): the studio rig, by scene and cue.
 *
 * Why: XTM#206 ("The studio rig, by scene and cue"), from SPOG (Like.audio SPOG)'s lighting editor, control only (no picture, no rig
 * plan): keys, rings, faders, lamps and dot-matrix screens. The Tap plugin is Ward-Beck-Audio-Tap/apps/x-lighting
 * (/api/lighting), sent as sACN through the same sender as the meters (utils/sacn), or as Art-Net to one node.
 *
 *   X780 LIGHT SCENES   the SCENE ring (the armed cue), CUE GO / CUE BACK, the FADE ring, the LIVE screen, MASTER fader
 *   X781 LIGHT CHANNELS one per floor (2 wide): the floor's name on a yellow screen (click: rename), KEY FILL BACK SET faders,
 *     The wink key over a zone opens its 24 fixtures on a rack of their own, each with its DMX (Digital Multiplex lighting
 *     control) channel and universe; the key under any fader is its bump: full while held.
 *                       each with its colour temperature knob (3200 to 5600 K, sent when SLOTS is DIM+`CCT`)
 *   X782 sACN OUT       (2 wide) DMX (Digital Multiplex lighting control) OUTPUT (the lighting's own), PROTOCOL (SACN (Streaming Architecture
 *                       for Control Networks) or Art-Net), UNIVERSE, SLOTS (DIM / DIM+`CCT`), PRIORITY (sACN only) rings, the
 *                       NETWORK ring (the interface the sACN multicast goes out on), and the
 *                       NODE screen (click: type the address that is sent to; Art-Net needs one)
 *
 * Every control is an IS-12 parameter of the plugin (lighting/…); GO and BACK are actions. Nothing is sent until
 * DMX OUTPUT is lit. Without the Tap the controls are disabled and the LIVE screen says NO TAP.
 */
import { showRackPage } from '../../../src/app/rack-ratio';
import './lighting.css';
import { interfaceOptions, type SacnInterface } from '../../../Meter-sACN/web/sacn-api';
import { tapBase } from '../../../src/core/tap-base';
import { dotNameSvg, fitDots, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { PG_CAP, installPgDefinitions } from '../../../src/modules/pg-fader';
import { shownEvery } from '../../../src/modules/visible-loop';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefinitions } from '../../../src/modules/insert-panel';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its key in the MXL VIDEO set. */
export const bucket = { id: 'lighting', title: 'LIGHTING', order: 140 };

/** GET /api/lighting (apps/x-lighting/src/lib.rs). */
interface Channel { name: string; level: number; 'cct': number; kelvin: number; out: number; fixtures?: number[] }
interface LightState {
  enabled: boolean; protocol?: string; universe: number; address: number; footprint: string; priority: number; 'dest': string;
  /** the network interface of the sACN multicast ('' = the system picks); not there on an Audio Tap without the choice */
  interface?: string; interfaces?: SacnInterface[];
  running: boolean; sent: number; 'packets_per_s': number; error: string;
  floors: { name: string; channels: Channel[] }[]; scenes: { name: string; levels: number[] }[];
  patch?: { floor: string; universe: number; channels: { name: string; addresses?: number[] }[] }[];
  live: number | null; armed: number; armed_name: string | null; live_name: string | null; 'fade_s': number; master: number; fading: boolean;
}

/** The colour temperature knob: kelvin, in the Tap's range (apps/x-lighting `desk::kelvin`). */
const KELVIN: KnobRange = { minimum: 3200, maximum: 5600, step: 100 };
/** The knob and its readout under one fader. */
const kelvinKnob = (floor: number, channel: number, name: string): string =>
  `<span class="ir-knob lx-kelvin" data-lx-kelvin="${floor}/${channel}" tabindex="0" role="slider" aria-valuemin="3200" aria-valuemax="5600" aria-label="floor ${floor + 1} ${name} colour temperature" title="${name} colour temperature (K), sent when SLOTS is DIM+CCT"></span><span class="lx-kelvin-screen" data-lx-kelvin-screen="${floor}/${channel}"></span>`;

const CHANNEL_NAMES = ['KEY', 'FILL', 'BACK', 'SET'];
// SCENE, FADE, SLOTS and PRIORITY have one-row screens: the row is the value (the group's title says what it is)
const FADES: StepOption[] = [0, 1, 2, 3, 5, 10].map((seconds) => [String(seconds), `FADE ${seconds} s`, seconds ? `GO and BACK fade in ${seconds} s` : 'GO and BACK cut', [seconds ? `${seconds} S` : 'CUT']] as const);
const SLOTS: StepOption[] = [['DIM', 'DIM', '1 slot a channel: intensity', ['DIM']], ['DIM+CCT', 'DIM+CCT', '2 slots: intensity, colour temperature', ['DIM+CCT']]];
const PROTOCOLS: StepOption[] = [['SACN', 'SACN', 'ANSI E1.31: multicast, or to the NODE', ['SACN']], ['ART-NET', 'ART-NET', 'ArtDmx to the NODE only', ['ART-NET']]];
const PRIOS: StepOption[] = [50, 100, 150, 200].map((priority) => [String(priority), `PRIORITY ${priority}`, 'sACN priority (the highest source wins a universe)', [String(priority)]] as const);
const unis = (current: number): StepOption[] => {
  const count = Array.from({ length: 64 }, (_, index) => 100 + index + 1);
  if (!count.includes(current)) count.unshift(current);
  return count.map((universe) => [String(universe), `UNIVERSE ${universe}`, 'the first floor\'s universe; each next floor one more', ['UNIV', String(universe)]] as const);
};

/** The top of a module: brand by theme, model no. */
const top = (model: string): string => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A P&G fader: its label above, the slot, the cap and the range. */
const fader = (label: string, attributes: string, aria: string, below = '', head = `<span class="lx-fdr-name">${label}</span>`): string =>
  `<div class="lx-fdr">${head}<div class="pgf lx-pgf" style="--pos:0"><i class="pgf-slot" aria-hidden="true"></i>${PG_CAP}`
  + `<input type="range" class="pgf-range" min="0" max="1" step="0.001" value="0" ${attributes} aria-label="${escapeMarkup(aria)}" disabled></div>${below}</div>`;
/** The key under a fader: full while it is held (user, 2026-12-24: "buttons below the faders are the bump to full"). */
const bumpKey = (target: string, name: string): string =>
  `<button type="button" class="mf-wink mf-wink-key mf-wink-red lx-bump" data-lx-bump="${target}" aria-label="${name} bump to full" title="${name}: full while held" disabled><span class="mf-lens"></span></button>`;
/** A zone's wink key, its name printed above: a press opens the zone's 24 faders (user, 2026-12-24: "open up and break out 24 faders perzone"). */
const zoneKey = (floor: number, channel: number, name: string): string =>
  `<span class="lx-zone"><span class="lx-fdr-name">${name}</span><button type="button" class="mf-wink mf-wink-key mf-wink-amber" data-lx-zone="${floor}/${channel}" aria-label="floor ${floor + 1} ${name}: 24 faders" aria-pressed="false" title="${name}: open its 24 faders"><span class="mf-lens"></span></button></span>`;
/** The 24 faders of one zone, each with its DMX (Digital Multiplex lighting control) channel and universe under it. */
const breakout = (floor: number, channel: number, name: string): string => `<section class="wbs-mod lx-mod lx-break" data-rack-units="10" style="--rack-units:10" data-lx-break="${floor}/${channel}" aria-label="X781 ${name} FIXTURES">
  ${top('X781')}
  <div class="lx-break-head"><span class="lx-floor" data-lx-break-name></span><button type="button" class="mf-wink mf-wink-key mf-wink-amber lit lx-close" data-lx-zone="${floor}/${channel}" aria-label="close the 24 faders" aria-pressed="true" title="close"><span class="mf-lens"></span></button></div>
  <div class="wbs-mod-grp lx-fdrs" data-title="${name}">${Array.from({ length: 24 }, (_, fixture) => fader(String(fixture + 1), `data-lx-fixture="${fixture}" data-lx-floor="${floor}" data-lx-ch="${channel}"`, `floor ${floor + 1} ${name} fixture ${fixture + 1}`,
    bumpKey(`${floor}/${channel}/${fixture}`, `${name} ${fixture + 1}`) + '<span class="lx-patch" data-lx-patch></span>')).join('')}</div>
  <div class="wbs-mod-does">${name} · 24 FIXTURES</div></section>`;
/** A square LED push button (DESIGN.md §10), legend above. */
const ledKey = (legend: string, attributes: string, title: string, preset = false): string =>
  `<button type="button" class="wr-ams-btn${preset ? ' wr-ams-preset' : ''} lx-key" ${attributes} aria-pressed="false" title="${escapeMarkup(title)}" disabled><span>${legend}</span></button>`;

/** The bucket's view. */
class LightingBucket {
  private st: LightState | null = null;
  /** the zones whose 24 faders are open: `floor/channel` */
  private open = new Set<string>();
  private floors = -1;
  /** the time of the last fader move (the poll does not move a fader under a finger) */
  private touched = 0;
  private pending = new Map<string, number>();
  private sendTimer = 0;

  constructor(private element: HTMLElement) {
    installPgDefinitions();
    installKnobDefinitions();
    element.addEventListener('pointerdown', (pointerEvent) => this.turnKelvin(pointerEvent));
    element.addEventListener('wheel', (wheelEvent) => this.wheelKelvin(wheelEvent), { passive: false });
    element.addEventListener('keydown', (keyEvent) => this.keyKelvin(keyEvent));
    element.addEventListener('pointerdown', (pointerEvent) => this.bump(pointerEvent));
    element.addEventListener('keydown', (keyEvent) => this.bump(keyEvent));
    element.addEventListener('click', (domEvent) => this.click(domEvent));
    element.addEventListener('input', (domEvent) => this.input(domEvent));
    element.addEventListener('dblclick', (domEvent) => this.rename(domEvent));
    shownEvery(element, 500, () => void this.read());
    void this.read();
  }

  private async read(): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/lighting`, { cache: 'no-store' });
      this.st = response.ok ? ((await response.json()) as LightState) : null;
    } catch { this.st = null; }
    this.paint();
  }

  private async post(body: Record<string, unknown>): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/lighting`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (response.ok) this.st = (await response.json()) as LightState;
    } catch { this.st = null; }
    this.paint();
  }

  /** Draws the modules (again when the number of floors changes). */
  private build(count: number): void {
    this.floors = count;
    const floorMods = Array.from({ length: count }, (_, floor) => `<section class="wbs-mod lx-mod lx-chan" data-rack-units="2" style="--rack-units:2" data-floor="${floor}" aria-label="X781 LIGHT CHANNELS ${floor + 1}" title="X781: KEY, FILL, BACK and SET of one floor">
      ${top('X781')}
      <span class="lx-floor" role="button" tabindex="0" data-lx-rename="${floor}" title="the floor (double-click: rename)"></span>
      <div class="wbs-mod-grp lx-fdrs" data-title="CHANNELS">${CHANNEL_NAMES.map((channelName, index) => fader(channelName, `data-lx-floor="${floor}" data-lx-ch="${index}"`, `floor ${floor + 1} ${channelName}`, bumpKey(`${floor}/${index}`, channelName) + kelvinKnob(floor, index, channelName), zoneKey(floor, index, channelName))).join('')}</div>
      <div class="wbs-mod-does">LIGHT CHANNELS</div></section>`).join('');
    this.element.innerHTML = `<div class="wbs-bay lx-bay">
      <section class="wbs-mod lx-mod lx-scenes" data-rack-units="2" style="--rack-units:2" aria-label="X780 LIGHT SCENES" title="X780: the scenes and the cue stack of the rig">
        ${top('X780')}
        <span class="lx-live" title="the live cue"></span>
        ${stepHtml('SCENE', 'armed', 'SCENE: the next cue', true)}
        <div class="wbs-mod-grp" data-title="CUE"><div class="wr-ams-btns lx-cues">${ledKey('BACK', 'data-lx-act="back"', 'CUE BACK: fade to the cue before the live one')}${ledKey('GO', 'data-lx-act="go"', 'CUE GO: fade to the armed scene', true)}</div></div>
        ${stepHtml('FADE', 'fade', 'FADE time', true)}
        <div class="wbs-mod-grp lx-fdrs" data-title="MASTER">${fader('MASTER', 'data-lx-master="1"', 'lighting master')}</div>
        <div class="wbs-mod-does">LIGHT SCENES</div></section>
      ${floorMods}
      <section class="wbs-mod lx-mod lx-out" data-rack-units="2" style="--rack-units:2" aria-label="X782 sACN OUT" title="X782: the lighting's output, sACN (ANSI E1.31, UDP 5568) or Art-Net (UDP 6454)">
        ${top('X782')}
        <span class="lx-unis" title="the universes in use"></span>
        <div class="wbs-mod-grp" data-title="OUTPUT"><div class="wr-ams-btns">${ledKey('SACN DMX OUTPUT', 'data-lx-act="enable"', 'SACN DMX OUTPUT: send the rig as sACN (off: nothing is sent)')}</div><span class="lx-rate"></span></div>
        ${stepHtml('PROTOCOL', 'protocol', 'PROTOCOL of the output', true)}
        ${stepHtml('UNIVERSE', 'universe', 'UNIVERSE of the first floor')}
        ${stepHtml('SLOTS', 'footprint', 'SLOTS a channel', true)}
        ${stepHtml('PRIORITY', 'priority', 'sACN PRIORITY', true)}
        ${stepHtml('NETWORK', 'interface', 'NETWORK interface of the sACN multicast', true)}
        <div class="wbs-mod-grp" data-title="NODE"><span class="lx-node" role="button" tabindex="0" data-lx-node title="the address that is sent to (click: type it)"></span></div>
        <div class="wbs-mod-does">sACN OUT</div></section>
    </div>`;
  }

  private optionsOf(key: string): readonly StepOption[] {
    const state = this.st;
    if (key === 'armed') return (state?.scenes ?? []).map((floor, index) => [String(index), floor.name, `cue ${index + 1}: ${floor.name}`, [fitDots(floor.name.toUpperCase(), 8)]] as const);
    if (key === 'fade') return FADES;
    if (key === 'protocol') return PROTOCOLS;
    if (key === 'universe') return unis(state?.universe ?? 101);
    if (key === 'footprint') return SLOTS;
    if (key === 'priority') return PRIOS;
    if (key === 'interface') return interfaceOptions(state?.interface ?? '', state?.interfaces ?? []);
    return [];
  }

  private valueOf(key: string): string {
    const state = this.st;
    if (!state) return '';
    if (key === 'protocol') return state.protocol ?? 'SACN';
    if (key === 'interface') return state.interface ?? '';
    return key === 'armed' ? String(state.armed) : key === 'fade' ? String(state.fade_s) : key === 'universe' ? String(state.universe) : key === 'footprint' ? state.footprint : String(state.priority);
  }

  private paint(): void {
    const seconds = this.st;
    const count = seconds?.floors.length ?? 2;
    if (count !== this.floors) this.build(count);
    const on = !!seconds;
    this.element.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input').forEach((button) => { button.disabled = !on; });
    // LIVE: the live cue (green while it fades in), else a fault
    const live = this.element.querySelector<HTMLElement>('.lx-live');
    if (live) {
      if (!seconds) setDotAlarm(live, 'NO TAP: start the Ward-Beck Audio Tap', 8);
      else {
        clearDotAlarm(live);
        const text = (seconds.live_name ?? 'MANUAL').slice(0, 8);
        const key = `${text}|${seconds.fading}`;
        if (live.dataset.dm !== key) { live.dataset.dm = key; live.innerHTML = dotNameSvg(text, 8, seconds.fading ? 'green' : 'red'); }
      }
    }
    this.element.querySelectorAll<HTMLElement>('.dm-step').forEach((group) => {
      const channel = group.dataset.step ?? '';
      const stepOptions = this.optionsOf(channel);
      // no scenes yet (no Tap): nothing to step through, and the ring's next and back would read an empty list
      if (!stepOptions.length) return;
      // the interface is for sACN multicast only; an Audio Tap without the choice has no NETWORK ring
      if (channel === 'interface') group.hidden = !!seconds && seconds.interface === undefined;
      const lit = channel !== 'armed' && !!seconds?.enabled && !(channel === 'interface' && (seconds.protocol === 'ART-NET' || !!seconds.dest));
      paintStep(group, stepOptions, this.valueOf(channel), (value) => ({ 'lx-val': value }), lit);
    });
    const fresh = performance.now() - this.touched > 800;
    if (seconds && fresh) {
      seconds.floors.forEach((floor, index) => {
        const floorElement = this.element.querySelector<HTMLElement>(`.lx-chan[data-floor="${index}"]`);
        const nameElement = floorElement?.querySelector<HTMLElement>('.lx-floor');
        if (nameElement && nameElement.dataset.dm !== floor.name) { nameElement.dataset.dm = floor.name; nameElement.innerHTML = dotNameSvg(floor.name.slice(0, 8), 8, 'yellow'); }
        floor.channels.forEach((channel, channelIndex) => this.drawKelvin(floorElement?.querySelector<HTMLElement>(`[data-lx-kelvin="${index}/${channelIndex}"]`), channel.kelvin));
        floor.channels.forEach((channelName, index) => this.setFader(floorElement?.querySelector<HTMLInputElement>(`[data-lx-ch="${index}"]`), channelName.level, `${floor.name} ${channelName.name} ${Math.round(channelName.level * 100)} % · ${channelName.kelvin} K`));
      });
      this.element.querySelectorAll<HTMLElement>('[data-lx-break]').forEach((module) => {
        const [floor, channel] = module.dataset.lxBreak!.split('/').map(Number) as [number, number];
        const zone = seconds.floors[floor]?.channels[channel];
        const patch = seconds.patch?.[floor];
        const nameElement = module.querySelector<HTMLElement>('[data-lx-break-name]')!;
        const heading = `${seconds.floors[floor]?.name ?? ''} ${CHANNEL_NAMES[channel]}`;
        if (nameElement.dataset.dm !== heading) { nameElement.dataset.dm = heading; nameElement.innerHTML = dotNameSvg(heading, 16, 'yellow'); }
        module.querySelectorAll<HTMLInputElement>('[data-lx-fixture]').forEach((range) => {
          const fixture = Number(range.dataset.lxFixture);
          const address = patch?.channels[channel]?.addresses?.[fixture];
          const level = zone?.fixtures?.[fixture];
          const patchElement = range.closest('.lx-fdr')!.querySelector<HTMLElement>('[data-lx-patch]')!;
          const words = address === undefined ? 'NEW TAP' : `CH ${address}<br>U ${patch!.universe}`;
          if (patchElement.innerHTML !== words) patchElement.innerHTML = words;
          // an Audio Tap without fixtures: the faders stay off
          range.disabled = level === undefined;
          if (level !== undefined) this.setFader(range, level, `${heading} fixture ${fixture + 1}: channel ${address}, universe ${patch?.universe}, ${Math.round(level * 100)} %`);
        });
      });
      this.setFader(this.element.querySelector<HTMLInputElement>('[data-lx-master]'), seconds.master, `MASTER ${Math.round(seconds.master * 100)} %`);
    }
    // the keys: GO lit while a fade runs; SACN DMX OUTPUT lit while on, blinking while it sends
    const act = (action: string) => this.element.querySelector<HTMLButtonElement>(`[data-lx-act="${action}"]`);
    const lamp = (button: HTMLButtonElement | null, lit: boolean) => { if (!button) return; button.classList.toggle('active', lit); button.setAttribute('aria-pressed', String(lit)); };
    lamp(act('go'), !!seconds?.fading);
    lamp(act('back'), false);
    const enableKey = act('enable');
    lamp(enableKey, !!seconds?.enabled);
    enableKey?.classList.toggle('lx-blink', !!seconds?.enabled && (seconds?.packets_per_s ?? 0) > 0);
    // the output key names the protocol that it sends
    const artNet = seconds?.protocol === 'ART-NET';
    const legend = enableKey?.querySelector('span');
    const legendText = `${artNet ? 'ART-NET' : 'SACN'} DMX OUTPUT`;
    if (legend && legend.textContent !== legendText) legend.textContent = legendText;
    const node = this.element.querySelector<HTMLElement>('.lx-node');
    if (node) {
      // an Audio Tap without Art-Net has no protocol: its destination can still be typed
      const text = !seconds ? '-' : seconds.dest || (artNet ? 'SET NODE' : 'MULTICAST');
      if (node.dataset.dm !== text) { node.dataset.dm = text; node.innerHTML = dotNameSvg(text, 15, 'yellow'); }
    }
    const rate = this.element.querySelector<HTMLElement>('.lx-rate');
    if (rate) {
      if (seconds?.error) setDotAlarm(rate, `${artNet ? 'ART-NET' : 'SACN'} FAULT: ${seconds.error}`, 8);
      else {
        clearDotAlarm(rate);
        const text = seconds?.enabled ? `${seconds.packets_per_s}/S` : 'OFF';
        if (rate.dataset.dm !== text) { rate.dataset.dm = text; rate.innerHTML = dotNameSvg(text, 8, seconds?.enabled ? 'green' : 'red'); }
      }
    }
    const element = this.element.querySelector<HTMLElement>('.lx-unis');
    if (element && seconds) {
      const text = seconds.floors.length > 1 ? `U${seconds.universe}-${seconds.universe + seconds.floors.length - 1}` : `U${seconds.universe}`;
      if (element.dataset.dm !== text) { element.dataset.dm = text; element.innerHTML = dotNameSvg(text, 8, 'yellow'); }
    }
  }

  /** Puts the open zones' 24 faders beside their floor, and takes the closed ones away. */
  private breakOut(): void {
    this.element.querySelectorAll<HTMLElement>('[data-lx-break]').forEach((module) => { if (!this.open.has(module.dataset.lxBreak!)) module.remove(); });
    for (const zone of [...this.open].sort().reverse()) {
      const [floor, channel] = zone.split('/').map(Number) as [number, number];
      const home = this.element.querySelector(`.lx-chan[data-floor="${floor}"]`);
      if (home && !this.element.querySelector(`[data-lx-break="${zone}"]`)) home.insertAdjacentHTML('afterend', breakout(floor, channel, CHANNEL_NAMES[channel]!));
    }
    this.element.querySelectorAll<HTMLElement>('[data-lx-zone]').forEach((button) => {
      const lit = this.open.has(button.dataset.lxZone!);
      button.classList.toggle('lit', lit);
      button.setAttribute('aria-pressed', String(lit));
    });
  }

  /** Bumps the fader of a key to full while the pointer, the space bar or Enter holds it; renewed so that the Tap keeps it. */
  private bump(domEvent: PointerEvent | KeyboardEvent): void {
    const button = (domEvent.target as Element).closest<HTMLButtonElement>('[data-lx-bump]');
    if (!button || button.disabled) return;
    if (domEvent instanceof KeyboardEvent && (domEvent.repeat || (domEvent.key !== ' ' && domEvent.key !== 'Enter'))) return;
    domEvent.preventDefault();
    const [floor, channel, fixture] = button.dataset.lxBump!.split('/').map(Number) as [number, number, number?];
    const send = (held: boolean) => void this.post({ floor, ch: channel, ...(fixture === undefined ? {} : { fixture }), bump: held });
    const lamp = (held: boolean) => { button.classList.toggle('lit', held); button.setAttribute('aria-pressed', String(held)); };
    lamp(true);
    send(true);
    const renew = window.setInterval(() => send(true), 500);
    const release = () => {
      window.clearInterval(renew);
      for (const name of ['pointerup', 'pointercancel', 'keyup', 'blur']) window.removeEventListener(name, release, true);
      lamp(false);
      send(false);
    };
    for (const name of ['pointerup', 'pointercancel', 'keyup', 'blur']) window.addEventListener(name, release, true);
  }

  /** Turns the rack to the tab of an opened zone, or back to its floor's tab when it closed: after the rack's fit. */
  private showBreak(zone: string): void {
    const target = this.open.has(zone) ? `[data-lx-break="${zone}"]` : `.lx-chan[data-floor="${zone.split('/')[0]}"]`;
    window.setTimeout(() => {
      const module = this.element.querySelector<HTMLElement>(target);
      const stage = module?.closest<HTMLElement>('.meter-unit.routing-unit');
      if (module && stage) showRackPage(stage, Number(module.dataset.rackPage || 0));
    }, 300);
  }

  private setFader(range: HTMLInputElement | null | undefined, value: number, title: string): void {
    if (!range) return;
    const seconds = value.toFixed(3);
    if (range.value !== seconds) range.value = seconds;
    range.title = title;
    (range.closest('.pgf') as HTMLElement | null)?.style.setProperty('--pos', seconds);
  }

  private click(domEvent: Event): void {
    if (stepScreenClick(domEvent, (group) => this.optionsOf(group.dataset.step ?? ''), (_group, value) => ({ 'lx-val': value }))) return;
    const text = domEvent.target as Element;
    if (text.closest('[data-lx-node]')) {
      this.typeNode();
      return;
    }
    const zone = text.closest<HTMLElement>('[data-lx-zone]')?.dataset.lxZone;
    if (zone) {
      if (!this.open.delete(zone)) this.open.add(zone);
      this.breakOut();
      this.paint();
      this.showBreak(zone);
      return;
    }
    const actionKey = text.closest<HTMLButtonElement>('[data-lx-act]');
    if (actionKey && !actionKey.disabled) {
      const channel = actionKey.dataset.lxAct;
      if (channel === 'go') void this.post({ go: true });
      else if (channel === 'back') void this.post({ back: true });
      else if (channel === 'enable') void this.setParameter('lighting/enabled', !this.st?.enabled);
      return;
    }
    const step = text.closest<HTMLButtonElement>('[data-step-dir]');
    const group = step?.closest<HTMLElement>('.dm-step');
    if (!step || !group || step.disabled) return;
    const value = step.dataset.lxVal ?? '';
    const channel = group.dataset.step ?? '';
    if (channel === 'armed') void this.post({ armed: Number(value) });
    else if (channel === 'fade') void this.post({ fade_s: Number(value) });
    else if (channel === 'protocol') void this.post({ protocol: value });
    else if (channel === 'universe') void this.post({ universe: Number(value) });
    else if (channel === 'footprint') void this.post({ footprint: value });
    else if (channel === 'priority') void this.post({ priority: Number(value) });
    else if (channel === 'interface') void this.post({ interface: value });
  }

  /** SACN DMX OUTPUT goes through the parameter API (Application Programming Interface) (lighting/enabled), as every key does. */
  private async setParameter(path: string, value: unknown): Promise<void> {
    try {
      await fetch(`${tapBase()}/api/params`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, value }) });
    } catch { /* no Tap */ }
    await this.read();
  }

  /** A fader moved: the cap follows at once; the Tap gets the newest value of each fader at most 20 times a second. */
  private input(domEvent: Event): void {
    const response = domEvent.target as HTMLInputElement;
    if (!response.classList.contains('pgf-range')) return;
    this.touched = performance.now();
    (response.closest('.pgf') as HTMLElement | null)?.style.setProperty('--pos', response.value);
    // a fader of the 24 carries its fixture, so that it does not move the whole zone
    const data = response.dataset;
    const key = data.lxMaster ? 'm' : [data.lxFloor, data.lxCh, data.lxFixture].filter((part) => part !== undefined).join('/');
    this.pending.set(key, Number(response.value));
    if (this.sendTimer) return;
    this.sendTimer = window.setTimeout(() => {
      this.sendTimer = 0;
      const all = [...this.pending];
      this.pending.clear();
      for (const [channel, value] of all) {
        if (channel === 'm') void this.post({ master: value });
        else {
          const [floor, character, fixture] = channel.split('/').map(Number) as [number, number, number?];
          void this.post({ floor, ch: character, ...(fixture === undefined ? {} : { fixture }), level: value });
        }
      }
    }, 50);
  }

  /** Draws one colour temperature knob and its readout at `kelvin`. */
  private drawKelvin(knob: HTMLElement | null | undefined, kelvin: number): void {
    if (!knob) return;
    const drawn = String(Math.round(kelvin));
    if (knob.dataset.drawn === drawn) return;
    knob.dataset.drawn = drawn;
    knob.innerHTML = knobSvg((kelvin - KELVIN.minimum) / (KELVIN.maximum - KELVIN.minimum), { cap: 'black' });
    knob.setAttribute('aria-valuenow', drawn);
    const screen = this.element.querySelector<HTMLElement>(`[data-lx-kelvin-screen="${knob.dataset.lxKelvin}"]`);
    if (screen) screen.innerHTML = dotNameSvg(drawn, 4, 'yellow');
  }

  /** Sends a knob's new kelvin (on the step of the knob) to the Tap, as the 0 to 1 it takes. */
  private setKelvin(knob: HTMLElement, kelvin: number): void {
    const step = KELVIN.step!;
    const value = Math.max(KELVIN.minimum, Math.min(KELVIN.maximum, Math.round(kelvin / step) * step));
    if (knob.dataset.drawn === String(value)) return;
    this.touched = performance.now();
    this.drawKelvin(knob, value);
    const [floor, channel] = knob.dataset.lxKelvin!.split('/');
    void this.post({ floor: Number(floor), ch: Number(channel), cct: (value - KELVIN.minimum) / (KELVIN.maximum - KELVIN.minimum) });
  }

  /** The knob under an event, when there is a Tap to hear it. */
  private kelvinKnobOf(event: Event): HTMLElement | null {
    return this.st ? (event.target as Element).closest<HTMLElement>('[data-lx-kelvin]') : null;
  }

  /** Turns a colour temperature knob by the drag law (knob-drag.ts). */
  private turnKelvin(pointerEvent: PointerEvent): void {
    const knob = this.kelvinKnobOf(pointerEvent);
    if (!knob) return;
    const span = KELVIN.maximum - KELVIN.minimum;
    knobDragTravel(pointerEvent, knob, KELVIN, (Number(knob.dataset.drawn) - KELVIN.minimum) / span, (travel) => this.setKelvin(knob, KELVIN.minimum + travel * span));
  }

  /** Turns a colour temperature knob by the wheel: one step a notch. */
  private wheelKelvin(wheelEvent: WheelEvent): void {
    const knob = this.kelvinKnobOf(wheelEvent);
    if (!knob) return;
    wheelEvent.preventDefault();
    this.setKelvin(knob, Number(knob.dataset.drawn) + Math.sign(wheelTravel(wheelEvent, KELVIN)) * KELVIN.step!);
  }

  /** Turns a colour temperature knob by the arrow keys: one step a press. */
  private keyKelvin(keyEvent: KeyboardEvent): void {
    const knob = this.kelvinKnobOf(keyEvent);
    const direction = keyEvent.key === 'ArrowUp' || keyEvent.key === 'ArrowRight' ? 1 : keyEvent.key === 'ArrowDown' || keyEvent.key === 'ArrowLeft' ? -1 : 0;
    if (!knob || !direction) return;
    keyEvent.preventDefault();
    this.setKelvin(knob, Number(knob.dataset.drawn) + direction * KELVIN.step!);
  }

  /** Types the address that is sent to on the dot keyboard (the NODE screen of X782); empty: sACN multicast. */
  private typeNode(): void {
    if (!this.st) return;
    openDotKeyboard({
      title: 'NODE ADDRESS', value: this.st.dest, maximum: 15,
      done: (value) => void this.post({ dest: value.trim() }),
    });
  }

  /** Renames a floor on the dot keyboard (the yellow screen of X781). */
  private rename(domEvent: Event): void {
    const element = (domEvent.target as Element).closest<HTMLElement>('[data-lx-rename]');
    if (!element || !this.st) return;
    const floor = Number(element.dataset.lxRename);
    const names = this.st.floors.map((floor) => floor.name);
    openDotKeyboard({
      title: `FLOOR ${floor + 1}`, value: names[floor] ?? '', maximum: 8, words: names,
      done: (value) => { names[floor] = value.trim().toUpperCase() || `STUDIO ${String.fromCharCode(65 + floor)}`; void this.post({ floors: names }); },
    });
  }
}

/** Mounts the LIGHTING bucket into `stage`. */
export function mount(stage: HTMLElement): void {
  new LightingBucket(stage);
}
