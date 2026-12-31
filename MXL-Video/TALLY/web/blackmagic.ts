/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X750 BLACKMAGIC: ATEM switchers, Videohub routers and HyperDeck recorders over the network (XTM (Ward-Beck XTM
 * console) issue WardBeckSystems/XTM.WBSps.ca#299). Control only; the Tap's plugin (apps/x-blackmagic,
 * /api/blackmagic) does the work, with no vendor SDK (Software Development Kit).
 *
 * DEVICES: a click picks one. ADD by hand, or take one that was heard on the network. The picked device: ON, HOST,
 * REMOVE, and for a switcher TALLY (its programme and preview light the TALLY MASTER), PROGRAMME and PREVIEW rows,
 * CUT and AUTO; for a router each output and its input; for a recorder PLAY, STOP, RECORD and the clip.
 *
 * A Tap without the plugin: the module is not shown.
 */

import { tapBase } from '../../../src/core/tap-base';
import { escapeMarkup } from '../../../src/core/escape-markup';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';

export type Kind = 'atem' | 'videohub' | 'hyperdeck';
export interface BlackmagicDevice {
  number: number; kind: Kind; name: string; host: string; on: boolean; tally: boolean; connected: boolean; error: string;
  switcher?: { product: string; inputs: { source: number; name: string; short: string }[]; buses: { mix_effect: number; program: number; preview: number }[] };
  router?: { model: string; inputs: string[]; outputs: { label: string; input: number; locked: boolean }[] };
  deck?: { model: string; status: string; clip: number; timecode: string; refusal: string };
}
export interface BlackmagicState { devices: BlackmagicDevice[]; found: { name: string; host: string; kind: Kind }[] }

const ROUTE = '/api/blackmagic';
/** The most devices (the Tap's `DEVICES`). */
const DEVICES = 8;

const key = (label: string, attributes: string, title: string, on = false) =>
  `<button type="button" class="wbs-key${on ? ' active lit' : ''}" aria-pressed="${on}" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;

/** The controls of a connected device. */
function controlsHtml(device: BlackmagicDevice): string {
  const { switcher, router, deck } = device;
  if (switcher) {
    return switcher.buses.map((bus) => {
      const row = (field: 'program' | 'preview') => switcher.inputs.filter((input) => input.source > 0 && input.source < 1000).map((input) =>
        key(input.short || String(input.source), `data-bm-${field}="${input.source}" data-bm-me="${bus.mix_effect}"`, `ME ${bus.mix_effect} ${field}: ${input.name}`, bus[field] === input.source)).join('');
      return `<div class="wbs-mod-grp" data-title="ME ${bus.mix_effect} PROGRAMME"><div class="wbs-keys bm-keys">${row('program')}</div></div>
        <div class="wbs-mod-grp" data-title="ME ${bus.mix_effect} PREVIEW"><div class="wbs-keys bm-keys">${row('preview')}${key('CUT', `data-bm-cut data-bm-me="${bus.mix_effect}"`, 'cut')}${key('AUTO', `data-bm-auto data-bm-me="${bus.mix_effect}"`, 'auto transition')}</div></div>`;
    }).join('');
  }
  if (router) {
    const outputs = router.outputs.map((output, place) => `<li>${key(`${place + 1} ${output.label}`, `data-bm-output="${place + 1}"`, output.locked ? 'locked by another' : 'click to type the input', false)}
        <span class="tsl-note">‹ ${escapeMarkup(output.input ? `${output.input} ${router.inputs[output.input - 1] ?? ''}` : '-')}${output.locked ? ' · LOCKED' : ''}</span></li>`).join('');
    return `<div class="wbs-mod-grp tsl-list" data-title="OUTPUTS"><ul class="tsl-inputs">${outputs}</ul></div>`;
  }
  if (deck) {
    return `<div class="wbs-mod-grp" data-title="TRANSPORT"><div class="wbs-keys bm-keys">
        ${key('PLAY', 'data-bm-transport="play"', 'play', deck.status === 'play')}${key('STOP', 'data-bm-transport="stop"', 'stop', deck.status === 'stopped')}${key('REC', 'data-bm-transport="record"', 'record', deck.status === 'record')}
        ${key(`CLIP ${deck.clip}`, 'data-bm-clip', 'click to type the clip to go to')}</div>
      <span class="tsl-note${deck.refusal ? ' tsl-fault' : ''}">${escapeMarkup(deck.refusal || `${deck.status.toUpperCase()} ${deck.timecode}`)}</span></div>`;
  }
  return '';
}

/** Gives the inside of the module for a state and the picked device (0 none). */
export function blackmagicHtml(state: BlackmagicState, picked: number): string {
  const devices = state.devices.map((device) => `<li><button type="button" class="tsl-display${device.number === picked ? ' tsl-picked' : ''}" data-bm-pick="${device.number}" aria-pressed="${device.number === picked}">
      <span class="tsl-name">${device.number}</span><span class="tsl-text">${escapeMarkup(device.name)}</span>
      <span class="tsl-source${device.on && !device.connected ? ' tsl-fault' : ''}">${escapeMarkup(!device.on ? 'OFF' : device.connected ? 'CONNECTED' : device.error || 'CONNECTING')}</span></button></li>`).join('');
  const found = state.found.filter((one) => !state.devices.some((device) => device.host === one.host && device.kind === one.kind)).map((one, place) =>
    `<li>${key('ADD', `data-bm-found="${place}" data-bm-host="${escapeMarkup(one.host)}" data-bm-kind="${one.kind}" data-bm-name="${escapeMarkup(one.name)}"`, `add ${one.name}`)}<span class="tsl-note">${escapeMarkup(`${one.name} · ${one.host}`)}</span></li>`).join('');
  const device = state.devices.find((one) => one.number === picked);
  return `<div class="wbs-mod-grp" data-title="DEVICES"><ul>${devices || '<li class="tsl-note">NONE YET</li>'}</ul><ul class="tsl-inputs">${found}</ul>
      <div class="wbs-keys bm-keys">${key('+ ATEM', 'data-bm-add="atem"', 'add a switcher by its address')}${key('+ HUB', 'data-bm-add="videohub"', 'add a router by its address')}${key('+ DECK', 'data-bm-add="hyperdeck"', 'add a recorder by its address')}</div></div>
    ${device ? `<div class="wbs-mod-grp" data-title="${escapeMarkup(`DEVICE ${device.number}`)}"><div class="wbs-keys bm-keys">
      ${key('ON', 'data-bm-on', 'connect', device.on)}${key('HOST', 'data-bm-hostname', device.host || 'no address')}${device.kind === 'atem' ? key('TALLY', 'data-bm-tally', 'its programme and preview light the TALLY MASTER', device.tally) : ''}${key('REMOVE', 'data-bm-remove', 'take the device away')}
    </div></div>${controlsHtml(device)}` : ''}`;
}

/** Reads and shows the module inside `section`. */
export class Blackmagic {
  private state: BlackmagicState | null = null;
  private picked = 0;
  private shown = '';

  constructor(private section: HTMLElement) {
    section.hidden = true;
    section.addEventListener('click', (clickEvent) => this.click(clickEvent));
  }

  poll(): void {
    fetch(`${tapBase()}${ROUTE}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: BlackmagicState) => this.paint(state))
      .catch(() => this.paint(null));
  }

  private send(body: Record<string, unknown>): void {
    fetch(`${tapBase()}${ROUTE}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: BlackmagicState) => this.paint(state))
      .catch(() => this.poll());
  }

  private paint(state: BlackmagicState | null): void {
    this.state = state?.devices ? state : null;
    this.section.hidden = !this.state;
    if (!this.state) return;
    if (!this.state.devices.some((device) => device.number === this.picked)) this.picked = this.state.devices[0]?.number ?? 0;
    const markup = blackmagicHtml(this.state, this.picked);
    if (markup === this.shown) return;
    this.section.querySelector<HTMLElement>('.tsl-body')!.innerHTML = markup;
    this.shown = markup;
  }

  private type(title: string, value: string, done: (typed: string) => void): void {
    openDotKeyboard({ title, value, maximum: 40, done });
  }

  private click(clickEvent: Event): void {
    const target = (clickEvent.target as HTMLElement).closest<HTMLElement>('button');
    const state = this.state;
    if (!target || !state) return;
    const data = target.dataset;
    const free = Array.from({ length: DEVICES }, (_, place) => place + 1).find((number) => !state.devices.some((device) => device.number === number));
    if (data.bmPick) { this.picked = +data.bmPick; this.paint(state); return; }
    if (data.bmFound !== undefined) {
      if (free) this.send({ device: free, kind: data.bmKind, name: data.bmName, host: data.bmHost, on: true });
      return;
    }
    if (data.bmAdd) {
      if (free) this.type('DEVICE ADDRESS', '', (host) => { if (host) { this.picked = free; this.send({ device: free, kind: data.bmAdd, host: host.toLowerCase(), on: true }); } });
      return;
    }
    const device = state.devices.find((one) => one.number === this.picked);
    if (!device) return;
    const to = (body: Record<string, unknown>) => this.send({ device: device.number, ...body });
    const mixEffect = +(data.bmMe ?? 1);
    if (data.bmOn !== undefined) to({ on: !device.on });
    else if (data.bmTally !== undefined) to({ tally: !device.tally });
    else if (data.bmRemove !== undefined) to({ remove: true });
    else if (data.bmHostname !== undefined) this.type('DEVICE ADDRESS', device.host, (host) => to({ host: host.toLowerCase() }));
    else if (data.bmProgram) to({ program: +data.bmProgram, mix_effect: mixEffect });
    else if (data.bmPreview) to({ preview: +data.bmPreview, mix_effect: mixEffect });
    else if (data.bmCut !== undefined) to({ cut: true, mix_effect: mixEffect });
    else if (data.bmAuto !== undefined) to({ auto: true, mix_effect: mixEffect });
    else if (data.bmTransport) to({ transport: data.bmTransport });
    else if (data.bmClip !== undefined) this.type('GO TO CLIP', String(device.deck?.clip ?? 1), (typed) => { if (+typed > 0) to({ clip: +typed }); });
    else if (data.bmOutput) {
      const output = +data.bmOutput;
      this.type(`OUTPUT ${output}: INPUT`, String(device.router?.outputs[output - 1]?.input ?? 1), (typed) => { if (+typed > 0) to({ output, input: +typed }); });
    }
  }
}
