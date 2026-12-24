/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The live part of an instrument's face: which instrument of the module is connected, discovery, and reading, writing,
 * getting and setting it (user, 2026-12-24: "all of them to handle the discovery connection and reading and writing,
 * getting setting").
 */
import { ask, discover, escapeText, readInstruments, typedValue, type Answer, type LabDevice } from './host';

const POLL_MILLISECONDS = 3000;

/** The link strip's HTML (HyperText Markup Language), for the instrument's big module. */
export const LINK_HTML = `<div class="bench-link">
  <div class="bench-link-row"><i></i><select data-link-device data-dm-up="1" aria-label="instrument" disabled></select><button type="button" class="wbs-key bench-key" data-link-discover title="discover instruments now" disabled>DISCOVER</button></div>
  <div class="bench-link-row"><select data-link-command data-dm-up="1" aria-label="command" disabled></select><input data-link-value aria-label="value" placeholder="value"><button type="button" class="wbs-key bench-key" data-link-run disabled>GET / SET</button></div>
  <div class="bench-link-row"><input data-link-line aria-label="SCPI line" placeholder="SCPI: FREQ? reads, FREQ 1000 writes"><button type="button" class="wbs-key bench-key" data-link-send disabled>SEND</button></div>
  <output class="bench-answer" role="status">NO LAB HOST ON THIS COMPUTER</output></div>`;

const STATES: Record<string, string> = { connected: 'CONNECTED', searching: 'SEARCHING', no_instrument: 'NO INSTRUMENT', no_family: 'NO INSTRUMENT IN THE LIBRARY' };

export const shownAnswer = (answer: Answer): string => answer.error ?? (typeof answer.value === 'string' ? answer.value : answer.value == null ? 'DONE' : JSON.stringify(answer.value));

/** Drives the strip on `stage` for `module`; `chosen` hears the instrument picked, or none. */
export function mountLink(stage: HTMLElement, module: string, chosen: (device: LabDevice | undefined) => void = () => undefined): void {
  const find = <Element extends HTMLElement>(selector: string): Element => stage.querySelector<Element>(selector)!;
  const devices = find<HTMLSelectElement>('[data-link-device]'), commands = find<HTMLSelectElement>('[data-link-command]');
  const value = find<HTMLInputElement>('[data-link-value]'), line = find<HTMLInputElement>('[data-link-line]'), answer = find<HTMLOutputElement>('.bench-answer');
  let known: LabDevice[] = [], listed = '', heard = '';

  const pick = async (): Promise<void> => {
    const device = known.find((one) => one.device === devices.value);
    chosen(device?.connected ? device : undefined);
    const wanted = device ? `${device.device} ${device.model}` : '';
    if (wanted === listed) return;
    listed = wanted;
    commands.innerHTML = '';
    if (!device) return;
    const table = (await ask(module, { operation: 'list', device: device.device })).value as Record<string, string[] | null> | undefined;
    commands.innerHTML = (['get', 'set', 'do'] as const).map((operation) => `<optgroup label="${operation.toUpperCase()}">${
      (table?.[operation] ?? []).map((name) => `<option data-operation="${operation}">${escapeText(name)}</option>`).join('')}</optgroup>`).join('');
    commands.disabled = !commands.options.length;
    find<HTMLButtonElement>('[data-link-run]').disabled = commands.disabled;
  };

  const poll = async (): Promise<void> => {
    let state = '';
    try {
      const all = await readInstruments(), mine = all.modules?.find((one) => one.module === module);
      known = mine?.devices ?? [];
      state = !all.broker || !mine ? 'MODULE NOT RUNNING: START IT IN LAB MANAGER' : all.scan === 'scanning' && !known.length ? 'SEARCHING' : STATES[mine.state] ?? mine.state;
    } catch { known = []; state = 'NO LAB HOST ON THIS COMPUTER'; }
    const before = devices.value;
    devices.innerHTML = known.map((device) => `<option value="${escapeText(device.device)}">${escapeText(`${device.model} · ${device.serial || device.resource}${device.connected ? '' : ' · OFF LINE'}`)}</option>`).join('');
    if (known.some((device) => device.device === before)) devices.value = before;
    const live = known.some((device) => device.connected);
    devices.disabled = !known.length;
    find('.bench-link').classList.toggle('lit', live);
    find<HTMLButtonElement>('[data-link-discover]').disabled = state.startsWith('NO LAB') || state.startsWith('MODULE');
    find<HTMLButtonElement>('[data-link-send]').disabled = !live;
    stage.querySelectorAll<HTMLElement>('.bench-nothing').forEach((words) => { words.textContent = state; });
    if (state !== heard) { heard = state; answer.textContent = state; }
    await pick();
  };

  const run = async (request: Record<string, unknown>): Promise<void> => {
    answer.textContent = '…';
    answer.textContent = shownAnswer(await ask(module, { device: devices.value, ...request }));
  };

  devices.addEventListener('change', () => void pick());
  find('.bench-link').addEventListener('click', (clickEvent) => {
    const button = (clickEvent.target as Element).closest<HTMLButtonElement>('button');
    if (!button) return;
    if (button.matches('[data-link-discover]')) void discover().then(poll);
    else if (button.matches('[data-link-run]')) {
      const option = commands.selectedOptions[0];
      if (option) void run({ operation: option.dataset.operation, command: option.value, value: typedValue(value.value) });
    } else if (line.value.trim()) void run({ operation: line.value.includes('?') ? 'read' : 'write', command: line.value.trim() });
  });
  const shown = (): boolean => stage.offsetParent !== null && !document.hidden;
  void poll();
  window.setInterval(() => { if (shown()) void poll(); }, POLL_MILLISECONDS);
}
