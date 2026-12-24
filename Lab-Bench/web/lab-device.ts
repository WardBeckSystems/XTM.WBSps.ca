/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The bucket of one connected instrument: what it is, and a place to ask it questions. Queries only (ending in `?`):
 * nothing here changes a setting of the instrument.
 */
import { deviceAt, deviceKind, DEVICES_CHANGED } from '../../src/app/bench-devices';
import './lab-bench.css';

/** The host's API (Application Programming Interface), on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
/** The queries every SCPI (Standard Commands for Programmable Instruments) instrument is likely to know. */
const COMMON_QUERIES = ['*IDN?', 'SYST:ERR?', '*STB?', '*ESR?', '*OPC?'];

const escapeText = (value: string): string => value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
const moduleHtml = (units: number, name: string, body: string): string =>
  `<section class="wbs-mod ir-mod bench-mod" data-rack-units="${units}" style="--rack-units:${units}" aria-label="${escapeText(name)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>BENCH</span></div>${body}<div class="wbs-mod-does">${escapeText(name)}</div></section>`;

/** Draws the instrument in `slot` on `stage`, and again when the list changes. */
export function mount(stage: HTMLElement, slot: number): void {
  let drawn = '';
  const draw = (): void => {
    const device = deviceAt(slot);
    if (JSON.stringify(device) === drawn) return;
    drawn = JSON.stringify(device);
    if (!device) {
      stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay">${moduleHtml(4, 'INSTRUMENT', '<div class="bench-host">NO INSTRUMENT HERE: SCAN IN LAB MANAGER</div>')}</div>`;
      return;
    }
    const facts: [string, string][] = [['KIND', deviceKind(device)], ['MAKER', device.maker], ['MODEL', device.model], ['SERIAL', device.serial], ['FIRMWARE', device.firmware],
      ['THROUGH', device.through], ['ADDRESS', [device.host, device.device].filter(Boolean).join(' · ')]];
    const queries = device.link === 'scpi' || device.link === 'vxi11';
    stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay">${moduleHtml(4, 'IDENTITY', `<div class="bench-host">${escapeText(device.model)}</div>
        <dl class="bench-facts">${facts.filter(([, value]) => value).map(([name, value]) => `<dt>${name}</dt><dd>${escapeText(value)}</dd>`).join('')}</dl>`)}
      ${moduleHtml(6, 'QUERY', queries ? `<div class="bench-queries">${COMMON_QUERIES.map((query) => `<button type="button" class="wbs-key bench-key" data-query="${query}">${query}</button>`).join('')}</div>
        <form class="bench-ask"><input name="query" autocomplete="off" spellcheck="false" placeholder="A QUERY, ENDING IN ?" aria-label="A query for the instrument" /><button type="submit" class="wbs-key bench-key">ASK</button></form>
        <ul class="bench-list bench-answers" aria-live="polite"></ul>` : '<div class="bench-host">QUERIES OVER THIS LINK ARE NOT WRITTEN YET</div>')}</div>`;
    const answers = stage.querySelector('.bench-answers');
    const ask = async (query: string): Promise<void> => {
      let words: string;
      try {
        const response = await fetch(`${HOST}/instruments/${device.id}/query`, { method: 'POST', headers: { 'X-Lab-Manager': '1' }, body: query });
        const answered = await response.json() as { answer?: string; error?: string };
        words = answered.answer ?? answered.error ?? 'no answer';
      } catch { words = 'no lab host on this computer'; }
      const row = document.createElement('li');
      row.textContent = `${query}  →  ${words}`;
      answers?.prepend(row);
    };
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
