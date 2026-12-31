/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The bucket of one connected instrument: what it is, and a place to ask it questions. Queries only (ending in `?`):
 * nothing here changes a setting of the instrument.
 */
import { allDevices, deviceAt, deviceKind, deviceName, lampOf, slotOf, takeDevices, DEVICES_CHANGED, type BenchDevice } from '../../src/app/bench-devices';
import { connect, farChoices, farEnd, portsOf } from './lab-connections';
import { commandsHtml, wireCommands } from './lab-commands';
import { puckHtml, wirePuck } from './lab-puck';
import './lab-bench.css';
import { escapeMarkup } from '../../src/core/escape-markup';

/** The host's API (Application Programming Interface), on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
/** The queries every SCPI (Standard Commands for Programmable Instruments) instrument is likely to know. */
const COMMON_QUERIES = ['*IDN?', 'SYST:ERR?', '*STB?', '*ESR?', '*OPC?'];

const moduleHtml = (units: number, name: string, body: string): string =>
  `<section class="wbs-mod ir-mod bench-mod" data-rack-units="${units}" style="--rack-units:${units}" aria-label="${escapeMarkup(name)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>BENCH</span></div>${body}<div class="wbs-mod-does">${escapeMarkup(name)}</div></section>`;

/** The first module of every instrument's bucket (user, 2026-12-24: "the first one always a list of all the lab bench
 *  devices"): each opens its own bucket, the one shown is marked. */
const devicesHtml = (shown: BenchDevice): string => moduleHtml(2, 'BENCH DEVICES', `<ul class="bench-list">${allDevices().map((device) =>
  `<li class="bench-${lampOf(device)}${device.id === shown.id ? ' lit' : ''}"><i></i><button type="button" class="bench-open" data-open-slot="${slotOf(device.id)}"${device.id === shown.id ? ' aria-current="true"' : ''}>${escapeMarkup(deviceName(device))}</button></li>`).join('')}</ul>`);
const wireDevices = (stage: HTMLElement): void => stage.querySelectorAll<HTMLElement>('[data-open-slot]').forEach((button) =>
  button.addEventListener('click', () => document.getElementById(`btnViewbenchdevice${button.dataset.openSlot}`)?.click()));

/** Sent on `window` after a cable is moved. */
const CABLES_CHANGED = 'xtm-bench-cables';

/** Draws the instrument in `slot` on `stage`, and again when the list changes. */
export function mount(stage: HTMLElement, slot: number): void {
  let drawn = '';
  let cables = (): void => {};
  window.addEventListener(CABLES_CHANGED, () => cables());
  const draw = (): void => {
    const device = deviceAt(slot);
    const listed = JSON.stringify([device, allDevices()]);
    if (listed === drawn) return;
    drawn = listed;
    if (!device) {
      stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay">${moduleHtml(4, 'INSTRUMENT', '<div class="bench-host">NO INSTRUMENT HERE: SCAN IN LAB MANAGER</div>')}</div>`;
      return;
    }
    if (device.link === 'puck') {
      stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay">${devicesHtml(device)}${moduleHtml(2, 'IDENTITY', `<div class="bench-host">${escapeMarkup(device.model)}</div>`)}${puckHtml(moduleHtml)}</div>`;
      wireDevices(stage);
      wirePuck(stage);
      return;
    }
    const facts: [string, string][] = [['KIND', deviceKind(device)], ['MAKER', device.maker], ['MODEL', device.model], ['SERIAL', device.serial], ['FIRMWARE', device.firmware],
      ['THROUGH', device.through], ['ADDRESS', [device.host, device.device].filter(Boolean).join(' · ')]];
    const queries = ['scpi', 'vxi11', 'serial', 'usb', 'gpib'].includes(device.link);
    stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay">${devicesHtml(device)}${moduleHtml(2, 'IDENTITY', `<div class="bench-host">${escapeMarkup(device.model || 'NOT IDENTIFIED')}</div>
        ${device.error ? `<div class="bench-why" role="status">${escapeMarkup(device.error)}</div>` : ''}<dl class="bench-facts">${facts.filter(([, value]) => value).map(([name, value]) => `<dt>${name}</dt><dd>${escapeMarkup(value)}</dd>`).join('')}</dl>${device.link === 'serial'
          ? `<form class="bench-ask bench-name"><input name="alias" maxlength="40" autocomplete="off" spellcheck="false" value="${escapeMarkup(device.alias ?? '')}" placeholder="A NAME FOR THIS METER" aria-label="A name for this meter" /><button type="submit" class="wbs-key bench-key">NAME</button></form>
        <div class="bench-host bench-name-said" role="status" hidden></div>` : ''}${device.manual ? `<div class="bench-all"><button type="button" class="wbs-key bench-key" data-forget title="FORGET this address: the host does not ask it again">FORGET</button></div>
        <div class="bench-why" role="status" data-forget-said></div>` : ''}`)}
      ${moduleHtml(2, 'CONNECTIONS', `<div class="bench-host">${device.through === 'GPIB' ? `LAN → E5810 → ${escapeMarkup(device.device.toUpperCase())}` : escapeMarkup(device.through)}</div>
        <div class="bench-ports">${portsOf(device).map((port) => `<label><span>${port}</span><select data-port="${port}" data-dm-up="1"><option value="">NOT CONNECTED</option>${farChoices(device)
          .map((choice) => `<option value="${escapeMarkup(choice.value)}">${escapeMarkup(choice.words)}</option>`).join('')}</select></label>`).join('') || '<span>NO SIGNAL PORTS</span>'}</div>`)}
      ${moduleHtml(2, 'COMMANDS', queries ? commandsHtml(device.model) : '<div class="bench-host">NO COMMANDS OVER THIS LINK</div>')}
      ${moduleHtml(2, 'QUERY', queries ? `<div class="bench-queries">${COMMON_QUERIES.map((query) => `<button type="button" class="wbs-key bench-key" data-query="${query}">${query}</button>`).join('')}</div>
        <form class="bench-ask bench-query"><input name="query" autocomplete="off" spellcheck="false" placeholder="A QUERY, ENDING IN ?" aria-label="A query for the instrument" /><button type="submit" class="wbs-key bench-key">ASK</button></form>
        <ul class="bench-list bench-answers" aria-live="polite"></ul>` : '<div class="bench-host">QUERIES OVER THIS LINK ARE NOT WRITTEN YET</div>')}</div>`;
    wireDevices(stage);
    const answers = stage.querySelector('.bench-query + .bench-answers');
    /** Asks one query and writes it and its answer in `list`, at the top or the bottom. */
    const ask = async (query: string, list: Element | null = answers, atEnd = false): Promise<void> => {
      let words: string, answeredWell = false;
      try {
        const response = await fetch(`${HOST}/instruments/${device.id}/query`, { method: 'POST', headers: { 'X-Lab-Manager': '1' }, body: query });
        const answered = await response.json() as { answer?: string; error?: string };
        words = answered.answer ?? answered.error ?? 'no answer';
        answeredWell = answered.answer !== undefined;
      } catch { words = 'no lab host on this computer'; }
      const row = document.createElement('li');
      row.textContent = `${list === answers ? '' : answeredWell ? '✓ ' : '✗ '}${query}  →  ${words}`;
      if (atEnd) list?.append(row); else list?.prepend(row);
    };
    if (queries) wireCommands(stage, device, ask);
    const showCables = (): void => stage.querySelectorAll<HTMLSelectElement>('[data-port]').forEach((select) => { select.value = farEnd(device, select.dataset.port!); });
    stage.querySelectorAll<HTMLSelectElement>('[data-port]').forEach((select) => select.addEventListener('change', () => {
      connect(device, select.dataset.port!, select.value);
      // the far end's bucket shows the same cable
      window.dispatchEvent(new Event(CABLES_CHANGED));
    }));
    cables = showCables;
    showCables();
    stage.querySelectorAll<HTMLButtonElement>('[data-query]').forEach((button) => button.addEventListener('click', () => void ask(button.dataset.query!)));
    stage.querySelector('.bench-name')?.addEventListener('submit', (event) => {
      event.preventDefault();
      void rename(stage.querySelector<HTMLInputElement>('.bench-name input')!.value.trim());
    });
    stage.querySelector('[data-forget]')?.addEventListener('click', () => void forget());
    /** Tells the host to forget the address that a person gave; the instrument leaves the lists at once. */
    const forget = async (): Promise<void> => {
      let words: string;
      try {
        const response = await fetch(`${HOST}/instruments/${encodeURIComponent(device.id)}/forget`, { method: 'POST', headers: { 'X-Lab-Manager': '1' } });
        if (response.ok) { takeDevices(allDevices().filter((listed) => listed.id !== device.id)); return; }
        words = ((await response.json().catch(() => ({}))) as { error?: string }).error || (response.status === 404 ? 'UPDATE THE HOST' : `THE HOST ANSWERED ${response.status}`);
      } catch { words = 'NO LAB HOST ON THIS COMPUTER'; }
      const said = stage.querySelector('[data-forget-said]');
      if (said) said.textContent = `NOT FORGOTTEN: ${words}`;
    };
    /** Names this meter at the host, which keeps the name for its adapter; the keys and lists take it at once. */
    const rename = async (name: string): Promise<void> => {
      let words: string;
      try {
        const response = await fetch(`${HOST}/instruments/${device.id}/alias`, { method: 'POST', headers: { 'X-Lab-Manager': '1' }, body: name });
        const answered = await response.json() as { answer?: string; error?: string };
        if (answered.answer !== undefined) {
          takeDevices(allDevices().map((listed) => listed.id === device.id ? { ...listed, alias: answered.answer } : listed));
          return;
        }
        words = response.status === 404 ? 'UPDATE THE HOST' : answered.error ?? 'NOT NAMED';
      } catch { words = 'NO LAB HOST ON THIS COMPUTER'; }
      const said = stage.querySelector<HTMLElement>('.bench-name-said');
      if (said) { said.textContent = words; said.hidden = false; }
    };
    stage.querySelector('.bench-query')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const query = (stage.querySelector<HTMLInputElement>('.bench-query input')!.value || '').trim();
      if (query) void ask(query);
    });
  };
  window.addEventListener(DEVICES_CHANGED, draw);
  draw();
}
