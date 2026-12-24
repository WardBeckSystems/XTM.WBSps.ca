/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The bucket of one connected instrument: what it is, and a place to ask it questions. Queries only (ending in `?`):
 * nothing here changes a setting of the instrument.
 */
import { allDevices, deviceAt, deviceKind, DEVICES_CHANGED } from '../../src/app/bench-devices';
import { connect, farChoices, farEnd, portsOf } from './lab-connections';
import { knownQueries } from './lab-commands';
import './lab-bench.css';

/** The host's API (Application Programming Interface), on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
/** The queries every SCPI (Standard Commands for Programmable Instruments) instrument is likely to know. */
const COMMON_QUERIES = ['*IDN?', 'SYST:ERR?', '*STB?', '*ESR?', '*OPC?'];

const escapeText = (value: string): string => value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
const moduleHtml = (units: number, name: string, body: string): string =>
  `<section class="wbs-mod ir-mod bench-mod" data-rack-units="${units}" style="--rack-units:${units}" aria-label="${escapeText(name)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>BENCH</span></div>${body}<div class="wbs-mod-does">${escapeText(name)}</div></section>`;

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
    const facts: [string, string][] = [['KIND', deviceKind(device)], ['MAKER', device.maker], ['MODEL', device.model], ['SERIAL', device.serial], ['FIRMWARE', device.firmware],
      ['THROUGH', device.through], ['ADDRESS', [device.host, device.device].filter(Boolean).join(' · ')]];
    const queries = device.link === 'scpi' || device.link === 'vxi11';
    stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay">${moduleHtml(2, 'IDENTITY', `<div class="bench-host">${escapeText(device.model)}</div>
        <dl class="bench-facts">${facts.filter(([, value]) => value).map(([name, value]) => `<dt>${name}</dt><dd>${escapeText(value)}</dd>`).join('')}</dl>`)}
      ${moduleHtml(3, 'CONNECTIONS', `<div class="bench-host">${device.through === 'GPIB' ? `LAN → E5810 → ${escapeText(device.device.toUpperCase())}` : escapeText(device.through)}</div>
        <div class="bench-ports">${portsOf(device).map((port) => `<label><span>${port}</span><select data-port="${port}"><option value="">NOT CONNECTED</option>${farChoices(device)
          .map((choice) => `<option value="${escapeText(choice.value)}">${escapeText(choice.words)}</option>`).join('')}</select></label>`).join('') || '<span>NO SIGNAL PORTS</span>'}</div>`)}
      ${moduleHtml(3, 'COMMANDS', queries ? `<button type="button" class="wbs-key bench-key" data-test>TEST ${knownQueries(device.model).length} KNOWN COMMANDS</button>
        <ul class="bench-list bench-answers bench-tests" aria-live="polite"></ul>` : '<div class="bench-host">NO COMMANDS OVER THIS LINK</div>')}
      ${moduleHtml(2, 'QUERY', queries ? `<div class="bench-queries">${COMMON_QUERIES.map((query) => `<button type="button" class="wbs-key bench-key" data-query="${query}">${query}</button>`).join('')}</div>
        <form class="bench-ask"><input name="query" autocomplete="off" spellcheck="false" placeholder="A QUERY, ENDING IN ?" aria-label="A query for the instrument" /><button type="submit" class="wbs-key bench-key">ASK</button></form>
        <ul class="bench-list bench-answers" aria-live="polite"></ul>` : '<div class="bench-host">QUERIES OVER THIS LINK ARE NOT WRITTEN YET</div>')}</div>`;
    const answers = stage.querySelector('.bench-answers:not(.bench-tests)');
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
    stage.querySelector<HTMLButtonElement>('[data-test]')?.addEventListener('click', async (clickEvent) => {
      const button = clickEvent.currentTarget as HTMLButtonElement, tests = stage.querySelector('.bench-tests')!;
      button.disabled = true;
      tests.replaceChildren();
      // one after another: a GPIB (General Purpose Interface Bus) instrument answers one question at a time
      for (const query of knownQueries(device.model)) await ask(query, tests, true);
      button.disabled = false;
    });
    const showCables = (): void => stage.querySelectorAll<HTMLSelectElement>('[data-port]').forEach((select) => { select.value = farEnd(device, select.dataset.port!); });
    stage.querySelectorAll<HTMLSelectElement>('[data-port]').forEach((select) => select.addEventListener('change', () => {
      connect(device, select.dataset.port!, select.value);
      // the far end's bucket shows the same cable
      window.dispatchEvent(new Event(CABLES_CHANGED));
    }));
    cables = showCables;
    showCables();
    stage.querySelectorAll<HTMLButtonElement>('[data-query]').forEach((button) => button.addEventListener('click', () => void ask(button.dataset.query!)));
    stage.querySelector('form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const query = (stage.querySelector<HTMLInputElement>('.bench-ask input')!.value || '').trim();
      if (query) void ask(query);
    });
  };
  window.addEventListener(DEVICES_CHANGED, draw);
  draw();
}
