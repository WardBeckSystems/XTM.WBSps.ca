/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X748 TSL CONTROL: the TSL (Television Systems Limited tally protocol) that comes in, and where it goes
 * (XTM (Ward-Beck XTM console) issue WardBeckSystems/XTM.WBSps.ca#296). Control only; the Tap (apps/x-tally,
 * control.rs, /api/tally/tsl) does the work.
 *
 * INPUTS: eight, each ON, UDP (User Datagram Protocol) / TCP (Transmission Control Protocol), PORT and PRIORITY.
 * DISPLAYS: every display that has arrived, with its text, its left, text and right lamps, its source and STALE.
 * The picked display: TEST, RELEASE (a value set by hand or by IS-12 ends), TEXT, the PICTURE (the IS-04 sender it
 * stands for) and a ROUTE out to a TSL OUT destination, by number or following an IS-05 receiver.
 *
 * A Tap without /api/tally/tsl (an older one): the module is not shown.
 */

import { tapBase } from '../../../src/core/tap-base';
import { escapeMarkup } from '../../../src/core/escape-markup';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';

export interface TslInput { number: number; name: string; on: boolean; protocol: 'udp' | 'tcp'; port: number; priority: number; packets: number; error: string }
export interface TslDisplay { screen: number; index: number; text: string; left: string; text_lamp: string; right: string; source: string; stale: boolean; picture: string;
  /** A TEST lies over the display (XTM (Ward-Beck XTM console) issue 449); missing in an older Tap, whose TEST lasts three seconds */
  test?: boolean }
export interface TslRoute { number: number; destination: number; address: number; screen: number; receiver: string; show: string; display: string; error: string }
export interface TslState { inputs: TslInput[]; outputs: TslRoute[]; displays: Record<string, TslDisplay>; dropped: number }

import { heldTestKey } from '../../../src/core/held-test';
import type { HeldKey } from '../../../src/core/tap-or-hold';

const ROUTE = '/api/tally/tsl';

const key = (label: string, attributes: string, title: string, on = false) =>
  `<button type="button" class="wbs-key${on ? ' active lit' : ''}" aria-pressed="${on}" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;

const lamp = (colour: string, name: string) => `<i class="tl-lamp tl-${escapeMarkup(colour)}${colour === 'off' ? '' : ' lit'}" role="img" aria-label="${name} ${escapeMarkup(colour)}"></i>`;

/** Gives the inside of the module for a state and the picked display. */
export function controlHtml(state: TslState, picked: string): string {
  const inputs = state.inputs.map((input) => `<li>
      ${key(String(input.number), `data-tsl-on="${input.number}"`, `${input.name}: take TSL in`, input.on)}
      ${key(input.protocol.toUpperCase(), `data-tsl-protocol="${input.number}"`, 'UDP or TCP')}
      ${key(String(input.port), `data-tsl-port="${input.number}"`, `${input.name}: the port, click to type it`)}
      ${key(`P${input.priority}`, `data-tsl-priority="${input.number}"`, `${input.name}: priority (the highest wins a shared display), click to type it`)}
      <span class="tsl-note${input.error ? ' tsl-fault' : ''}">${escapeMarkup(input.error || (input.on ? `${input.packets} packets` : ''))}</span></li>`).join('');
  const displays = Object.entries(state.displays).sort(([, first], [, second]) => first.screen - second.screen || first.index - second.index).map(([name, display]) => `<li>
      <button type="button" class="tsl-display${name === picked ? ' tsl-picked' : ''}${display.stale ? ' tsl-stale' : ''}" data-tsl-display="${escapeMarkup(name)}" aria-pressed="${name === picked}">
        <span class="tsl-name">${escapeMarkup(name)}</span>${lamp(display.left, 'left')}${lamp(display.text_lamp, 'text')}<span class="tsl-text">${escapeMarkup(display.text)}</span>${lamp(display.right, 'right')}
        <span class="tsl-source">${escapeMarkup(display.stale ? 'STALE' : display.source)}</span></button></li>`).join('');
  const display = state.displays[picked];
  const routes = state.outputs.filter((route) => route.destination > 0).map((route) => `<li>
      <span class="tsl-note">${escapeMarkup(`${route.receiver ? `receiver ${route.receiver.slice(0, 8)}` : `display ${route.show}`} › OUT ${route.destination} address ${route.address}${route.error ? `: ${route.error}` : ''}`)}</span>
      ${key('×', `data-tsl-unroute="${route.number}"`, 'take this route away')}</li>`).join('');
  return `<div class="wbs-mod-grp" data-title="TSL IN"><ul class="tsl-inputs">${inputs}</ul></div>
    <div class="wbs-mod-grp tsl-list" data-title="DISPLAYS${state.dropped ? ` (${state.dropped} REFUSED)` : ''}"><ul>${displays || '<li class="tsl-note">NONE YET: turn an input ON</li>'}</ul></div>
    <div class="wbs-mod-grp" data-title="DISPLAY ${escapeMarkup(display ? picked : '-')}"><div class="wbs-keys tsl-keys">
      ${display?.test === undefined
    ? key('TEST', 'data-tsl-test', 'red on all three lamps with TEST, for three seconds')
    : key('TEST', 'data-tsl-test data-tsl-held', 'red on all three lamps with TEST while this key is held; a value set by hand is back when you let go', display.test)}${key('RELEASE', 'data-tsl-release', 'end the value set by hand or by IS-12')}
      ${key('TEXT', 'data-tsl-text', 'set the text by hand')}${key('PICTURE', 'data-tsl-picture', 'the IS-04 sender that this display stands for: a route by receiver follows it')}
      ${key('ROUTE', 'data-tsl-route', 'send out: destination and address, then an IS-05 receiver to follow (or none)')}
    </div></div>
    <div class="wbs-mod-grp tsl-routes" data-title="ROUTES"><ul>${routes || '<li class="tsl-note">NONE</li>'}</ul></div>`;
}

/** Reads and shows the module inside `section`. */
export class TslControl {
  private state: TslState | null = null;
  private picked = '';
  private shown = '';

  constructor(private section: HTMLElement) {
    section.hidden = true;
    section.addEventListener('click', (clickEvent) => this.click(clickEvent));
  }

  poll(): void {
    fetch(`${tapBase()}${ROUTE}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: TslState) => this.paint(state))
      .catch(() => this.paint(null));
  }

  private send(body: Record<string, unknown>): void {
    fetch(`${tapBase()}${ROUTE}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: TslState) => this.paint(state))
      .catch(() => this.poll());
  }

  private paint(state: TslState | null): void {
    this.state = state?.inputs ? state : null;
    this.section.hidden = !this.state;
    if (!this.state) return;
    if (!this.state.displays[this.picked]) this.picked = Object.keys(this.state.displays)[0] ?? '';
    const markup = controlHtml(this.state, this.picked);
    const body = this.section.querySelector<HTMLElement>('.tsl-body')!;
    if (markup === this.shown) return;
    const scrolled = body.querySelector('.tsl-list ul')?.scrollTop ?? 0;
    body.innerHTML = markup;
    this.shown = markup;
    body.querySelector('.tsl-list ul')!.scrollTop = scrolled;
  }

  /** Gives the held TEST key at `target`, for `tapOrHold`: null on an older Tap, whose TEST is a click of three seconds. */
  testKeyAt(target: Element): HeldKey | null {
    const display = this.picked;
    if (!display || !this.state || !target.closest('[data-tsl-held]')) return null;
    return heldTestKey({ name: `tsl/${display}/test`, route: ROUTE, body: (on, holder) => ({ test: display, on, holder }), answered: (reply) => { if ((reply as TslState | null)?.inputs) this.paint(reply as TslState); } });
  }

  private type(title: string, value: string, done: (typed: string) => void): void {
    openDotKeyboard({ title, value, maximum: 40, done });
  }

  private click(clickEvent: Event): void {
    const target = (clickEvent.target as HTMLElement).closest<HTMLElement>('button');
    const state = this.state;
    if (!target || !state) return;
    const data = target.dataset;
    const input = state.inputs[+(data.tslOn ?? data.tslProtocol ?? data.tslPort ?? data.tslPriority ?? 0) - 1];
    const display = this.picked;
    if (data.tslOn) this.send({ input: input!.number, on: !input!.on });
    else if (data.tslProtocol) this.send({ input: input!.number, protocol: input!.protocol === 'udp' ? 'tcp' : 'udp' });
    else if (data.tslPort) this.type(`${input!.name} PORT`, String(input!.port), (typed) => { if (+typed > 0) this.send({ input: input!.number, port: +typed }); });
    else if (data.tslPriority) this.type(`${input!.name} PRIORITY`, String(input!.priority), (typed) => { if (typed !== '') this.send({ input: input!.number, priority: +typed }); });
    else if (data.tslDisplay) { this.picked = data.tslDisplay; this.paint(state); }
    else if (data.tslUnroute) this.send({ output: +data.tslUnroute, destination: 0 });
    else if (!display) return;
    else if (data.tslTest !== undefined) this.send({ test: display });
    else if (data.tslRelease !== undefined) this.send({ display, release: true });
    else if (data.tslText !== undefined) this.type(`DISPLAY ${display} TEXT`, state.displays[display]!.text, (text) => this.send({ display, text }));
    else if (data.tslPicture !== undefined) this.type(`DISPLAY ${display} SENDER`, state.displays[display]!.picture, (picture) => this.send({ display, picture: picture.toLowerCase() }));
    else if (data.tslRoute !== undefined) {
      const free = state.outputs.find((route) => route.destination === 0);
      if (!free) return;
      this.type('OUT DESTINATION, ADDRESS', '1 0', (typed) => {
        const [destination, address] = typed.trim().split(/[ ,]+/).map(Number);
        if (!destination || !Number.isInteger(address)) return;
        this.type('FOLLOW IS-05 RECEIVER (EMPTY: NONE)', '', (receiver) => this.send({ output: free.number, destination, address, receiver: receiver.toLowerCase(), show: receiver ? '' : display }));
      });
    }
  }
}
