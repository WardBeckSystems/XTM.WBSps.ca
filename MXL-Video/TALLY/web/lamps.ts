/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X749 TALLY LAMPS: lamp devices lit from the tally map over sACN (Streaming Architecture for Control Networks) and
 * MQTT (Message Queuing Telemetry Transport), with their health (XTM (Ward-Beck XTM console) issue
 * WardBeckSystems/XTM.WBSps.ca#298). Control only; the Tap (apps/x-tally, lamps.rs, /api/tally/lamps) does the work.
 *
 * OUTPUTS: sACN ON and universe; MQTT ON, broker, user and password; the fail-safe state. LAMPS: each with its two
 * lights, what it follows, battery, signal and STALE; a click picks it for IDENTIFY, FOLLOW, BRIGHT and REMOVE.
 *
 * A lamp can be the ON AIR light of a venue (XTM issue 450): VENUE gives the picked lamp the next venue of the list.
 * Each venue with a lamp has a line: its state, its lamps, and NOT PROVEN when a lamp did not confirm. These show only
 * when the Tap's answer has `venues` (an older Tap has not).
 *
 * A lamp line also says its receipt (XTM issue 451): SHOWN when the lamp reports the light that was sent, WAITING,
 * NOT RECEIVED (a fault), or SENT for a lamp that cannot confirm. An older Tap gives no receipt, and no word shows.
 *
 * A Tap without /api/tally/lamps (an older one): the module is not shown.
 */

import { tapBase } from '../../../src/core/tap-base';
import { escapeMarkup } from '../../../src/core/escape-markup';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { venueWords, nextVenue, type LampVenue } from './lamp-venues';
import { walkWords, type LampWalk } from './lamp-walk';

export interface LampDevice { number: number; name: string; follow: string; brightness: number; state: string; left: string; right: string; heard_seconds: number; battery_volts: number | null; signal_decibel_milliwatts: number | null; stale: boolean; low_battery: boolean; receipt?: string;
  /** The lamp is under a held TEST or is the step of the WALK (XTM (Ward-Beck XTM console) issue 449); missing in an older Tap */
  test?: boolean }
export interface LampsState {
  sacn: { on: boolean; universe: number; error: string };
  mqtt: { on: boolean; host: string; port: number; username: string; password_set: boolean; connected: boolean; error: string };
  fail_safe: 'off' | 'programme';
  /** The fail state of the ON AIR lights of the venues; missing in an older Tap. */
  venue_fail_safe?: 'off' | 'programme';
  lamps: LampDevice[];
  /** Each venue that has a lamp; `state` is '' until the Tap has read it. Missing in an older Tap. */
  venues?: LampVenue[];
  /** Missing in an older Tap: then the face has no TEST and no WALK. */
  walk?: LampWalk;
}

import { heldTestKey } from '../../../src/core/held-test';
import type { HeldKey } from '../../../src/core/tap-or-hold';

const ROUTE = '/api/tally/lamps';
/** The most lamp devices (the Tap's `DEVICES`). */
const DEVICES = 32;

const key = (label: string, attributes: string, title: string, on = false) =>
  `<button type="button" class="wbs-key${on ? ' active lit' : ''}" aria-pressed="${on}" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;

const light = (colour: string) => {
  const safe = /^#[0-9a-f]{6}$/.test(colour) ? colour : '#000000';
  return `<i class="tsl-light" style="${safe === '#000000' ? '' : `background:${safe};box-shadow:0 0 6px 1px ${safe}`}"></i>`;
};

/** Gives the words about the receipt of a lamp: whether it shows the light that was sent (issue 451). An older Tap has none. */
export function receiptWords(lamp: LampDevice): string {
  return ({ sent: 'SENT', waiting: 'WAITING', shown: 'SHOWN', not_received: 'NOT RECEIVED' } as Record<string, string>)[lamp.receipt ?? ''] ?? '';
}

/** Gives the words about a lamp's health. */
export function healthWords(lamp: LampDevice): string {
  if (lamp.heard_seconds < 0) return ['NO REPORT', receiptWords(lamp)].filter(Boolean).join(' · ');
  const parts = [receiptWords(lamp), lamp.stale ? `STALE ${lamp.heard_seconds} S` : '', lamp.battery_volts === null ? '' : `${lamp.low_battery ? 'LOW ' : ''}${lamp.battery_volts.toFixed(2)} V`, lamp.signal_decibel_milliwatts === null ? '' : `${lamp.signal_decibel_milliwatts} DBM`];
  return parts.filter(Boolean).join(' · ') || 'OK';
}

/** Gives the TEST and WALK keys and the words of the walk; nothing with an older Tap. */
function testKeys(state: LampsState, picked: number): string {
  const walk = state.walk;
  if (!walk) return '';
  const tested = state.lamps.find((lamp) => lamp.number === picked)?.test === true;
  const words = walkWords(walk);
  return `${key('TEST', 'data-lamp-test', 'the picked lamp shows programme in red (amber in rehearsal) while this key is held; its real state is back when you let go', tested)}${key(walk.running ? 'STOP' : 'WALK', 'data-lamp-walk', `WALK: each lamp in number order for ${walk.seconds} seconds, then the list of the lamps that were not received. It runs in the Tap, with no page needed`, walk.running)}
      </div><span class="tsl-note${!walk.running && walk.not_received.length ? ' tsl-fault' : ''}" data-lamp-walk-words>${escapeMarkup(words)}</span><div class="wbs-keys tsl-keys">`;
}

/** Gives the inside of the module for a state and the picked lamp (0 none). */
export function lampsHtml(state: LampsState, picked: number): string {
  const { sacn, mqtt } = state;
  const lamps = state.lamps.map((lamp) => `<li><button type="button" class="tsl-display${lamp.number === picked ? ' tsl-picked' : ''}" data-lamp-pick="${lamp.number}" aria-pressed="${lamp.number === picked}">
      <span class="tsl-name">${lamp.number}</span>${light(lamp.left)}<span class="tsl-text">${escapeMarkup(`${lamp.follow} · ${lamp.state}`.toUpperCase())}</span>${light(lamp.right)}
      <span class="tsl-source${lamp.stale || lamp.low_battery || lamp.receipt === 'not_received' ? ' tsl-fault' : ''}">${escapeMarkup(healthWords(lamp))}</span></button></li>`).join('');
  const venues = (state.venues ?? []).map((venue) => `<li class="tsl-note tsl-venue${venue.unproven.length || !venue.state ? ' tsl-fault' : ''}" data-show-state="${escapeMarkup(venue.state)}">${escapeMarkup(venueWords(venue))}</li>`).join('');
  const venueKeys = state.venues ? `${key('VENUE', 'data-lamp-venue', 'make the picked lamp the ON AIR light of a venue: each press gives it the next venue')}${key(`V FAIL ${state.venue_fail_safe === 'off' ? 'OFF' : 'PGM'}`, 'data-lamp-venue-fail', 'what the ON AIR light of a venue shows when it lost the Tap during a show: PGM stays red, OFF goes dark. It is never red after a rehearsal')}` : '';
  const fault = sacn.error || (mqtt.on && !mqtt.connected ? mqtt.error || 'connecting' : '');
  return `<div class="wbs-mod-grp" data-title="OUTPUTS"><div class="wbs-keys tsl-keys">
      ${key('SACN', 'data-lamp-sacn', 'send sACN', sacn.on)}${key(`U ${sacn.universe}`, 'data-lamp-universe', 'the sACN universe, click to type it')}${key(`FAIL ${state.fail_safe === 'off' ? 'OFF' : 'PGM'}`, 'data-lamp-fail', 'what a lamp that lost the Tap shows')}
      ${key('MQTT', 'data-lamp-mqtt', 'send MQTT', mqtt.on)}${key('BROKER', 'data-lamp-host', `${mqtt.host || 'no broker'}:${mqtt.port}`)}${key('LOGIN', 'data-lamp-login', mqtt.password_set ? `${mqtt.username}: a password is set` : 'no password')}
    </div><span class="tsl-note${fault ? ' tsl-fault' : ''}">${escapeMarkup(fault || (mqtt.connected ? 'BROKER CONNECTED' : ''))}</span></div>
    <div class="wbs-mod-grp tsl-list" data-title="LAMPS"><ul>${venues}${lamps || '<li class="tsl-note">NONE YET: ADD</li>'}</ul></div>
    <div class="wbs-mod-grp" data-title="LAMP ${picked || '-'}"><div class="wbs-keys tsl-keys">
      ${key('ADD', 'data-lamp-add', 'a new lamp that follows a tally master lamp, a TSL display or a venue (venue arena)')}${key('IDENTIFY', 'data-lamp-identify', 'blink the picked lamp white for five seconds')}${key('FOLLOW', 'data-lamp-follow', 'what the picked lamp follows: lamp 1 … 16, or display screen.index')}
      ${key('BRIGHT', 'data-lamp-bright', 'brightness of the picked lamp, 0 … 100')}${key('REMOVE', 'data-lamp-remove', 'take the picked lamp away')}${venueKeys}${testKeys(state, picked)}
    </div></div>`;
}

/** Reads and shows the module inside `section`. */
export class TallyLamps {
  private state: LampsState | null = null;
  private picked = 0;
  private shown = '';

  constructor(private section: HTMLElement) {
    section.hidden = true;
    section.addEventListener('click', (clickEvent) => this.click(clickEvent));
  }

  poll(): void {
    fetch(`${tapBase()}${ROUTE}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: LampsState) => this.paint(state))
      .catch(() => this.paint(null));
  }

  private send(body: Record<string, unknown>): void {
    fetch(`${tapBase()}${ROUTE}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: LampsState) => this.paint(state))
      .catch(() => this.poll());
  }

  private paint(state: LampsState | null): void {
    this.state = state?.lamps ? state : null;
    this.section.hidden = !this.state;
    if (!this.state) return;
    if (!this.state.lamps.some((lamp) => lamp.number === this.picked)) this.picked = this.state.lamps[0]?.number ?? 0;
    const markup = lampsHtml(this.state, this.picked);
    if (markup === this.shown) return;
    const body = this.section.querySelector<HTMLElement>('.tsl-body')!;
    const scrolled = body.querySelector('.tsl-list ul')?.scrollTop ?? 0;
    body.innerHTML = markup;
    this.shown = markup;
    body.querySelector('.tsl-list ul')!.scrollTop = scrolled;
  }

  /** Gives the held TEST key at `target`, for `tapOrHold`. */
  testKeyAt(target: Element): HeldKey | null {
    const lamp = this.picked;
    if (!lamp || !this.state || !target.closest('[data-lamp-test]')) return null;
    return heldTestKey({ name: `tally/device/${lamp}/test`, route: ROUTE, body: (on, holder) => ({ test: lamp, on, holder }), answered: (reply) => { if ((reply as LampsState | null)?.lamps) this.paint(reply as LampsState); } });
  }

  private type(title: string, value: string, done: (typed: string) => void): void {
    openDotKeyboard({ title, value, maximum: 40, done });
  }

  private click(clickEvent: Event): void {
    const target = (clickEvent.target as HTMLElement).closest<HTMLElement>('button');
    const state = this.state;
    if (!target || !state) return;
    const data = target.dataset;
    const lamp = state.lamps.find((one) => one.number === this.picked);
    if (data.lampPick) { this.picked = +data.lampPick; this.paint(state); }
    else if (data.lampSacn !== undefined) this.send({ sacn: { on: !state.sacn.on } });
    else if (data.lampUniverse !== undefined) this.type('SACN UNIVERSE', String(state.sacn.universe), (typed) => { if (+typed > 0) this.send({ sacn: { universe: +typed } }); });
    else if (data.lampFail !== undefined) this.send({ fail_safe: state.fail_safe === 'off' ? 'programme' : 'off' });
    else if (data.lampMqtt !== undefined) this.send({ mqtt: { on: !state.mqtt.on } });
    else if (data.lampHost !== undefined) this.type('MQTT BROKER HOST:PORT', `${state.mqtt.host}:${state.mqtt.port}`, (typed) => { const [host, port] = typed.split(':'); this.send({ mqtt: { host: host!.toLowerCase(), port: +(port || 1883) } }); });
    else if (data.lampLogin !== undefined) this.type('MQTT USER', state.mqtt.username, (username) => this.type('MQTT PASSWORD', '', (password) => this.send({ mqtt: { username, password } })));
    else if (data.lampAdd !== undefined) {
      const free = Array.from({ length: DEVICES }, (_, place) => place + 1).find((number) => !state.lamps.some((one) => one.number === number));
      if (!free) return;
      this.picked = free;
      this.type(`LAMP ${free} FOLLOWS`, `lamp ${Math.min(free, 16)}`, (follow) => this.send({ lamp: free, follow: follow.toLowerCase() }));
    } else if (data.lampWalk !== undefined) this.send({ walk: { on: !state.walk?.running, seconds: state.walk?.seconds || 2 } });
    else if (data.lampVenueFail !== undefined) this.send({ venue_fail_safe: state.venue_fail_safe === 'off' ? 'programme' : 'off' });
    else if (!lamp) return;
    else if (data.lampVenue !== undefined) this.send({ lamp: lamp.number, follow: nextVenue(lamp.follow) });
    else if (data.lampIdentify !== undefined) this.send({ identify: lamp.number });
    else if (data.lampFollow !== undefined) this.type(`LAMP ${lamp.number} FOLLOWS`, lamp.follow, (follow) => { if (follow) this.send({ lamp: lamp.number, follow: follow.toLowerCase() }); });
    else if (data.lampBright !== undefined) this.type(`LAMP ${lamp.number} BRIGHTNESS`, String(lamp.brightness), (typed) => { if (typed !== '') this.send({ lamp: lamp.number, brightness: +typed }); });
    else if (data.lampRemove !== undefined) this.send({ lamp: lamp.number, follow: '' });
  }
}
