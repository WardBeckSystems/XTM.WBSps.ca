/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The COMMANDS module of an instrument's bucket (user, 2026-12-24: "all the nab commands so they bring back the biggest
 * parameter catch", "there are huge grouped commands that save replies"). The lab host holds each model's NAB groups,
 * queries chained in one message, and sends them; GRAB is the biggest. A model with no groups is asked its known queries.
 */
import type { BenchDevice } from '../../src/app/bench-devices';

/** The host's API (Application Programming Interface), on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
/** One NAB group as the host lists it. */
interface Group { name: string; description: string; fields: string[] }

/** IEEE (Institute of Electrical and Electronics Engineers) 488.2 and SCPI (Standard Commands for Programmable Instruments). */
const COMMON = ['*IDN?', '*STB?', '*ESR?', '*OPC?', 'SYST:ERR?'];
const BY_MODEL: [RegExp, string[]][] = [
  [/^33(210|220|250)/, ['SYST:VERS?', 'FUNC?', 'FREQ?', 'VOLT?', 'VOLT:OFFS?', 'OUTP?', 'OUTP:LOAD?']],
  [/^546[0-9]{2}/, [':TIMEBASE:SCALE?', ':CHANNEL1:SCALE?', ':CHANNEL1:DISPLAY?', ':CHANNEL2:SCALE?', ':CHANNEL2:DISPLAY?', ':TRIGGER:MODE?', ':ACQUIRE:TYPE?']],
  [/^661[0-9]{2}/, ['VOLTAGE?', 'CURRENT?', 'OUTPUT?', 'MEASURE:VOLTAGE?', 'MEASURE:CURRENT?']],
  [/^606[03]/, ['MODE?', 'INPUT?', 'CURRENT?', 'VOLTAGE?', 'RESISTANCE?', 'MEASURE:VOLTAGE?', 'MEASURE:CURRENT?']],
  [/^4263/, [':SOURCE:FREQUENCY?', ':SOURCE:VOLTAGE?', ':CALCULATE1:FORMAT?', ':CALCULATE2:FORMAT?', ':TRIGGER:SOURCE?']],
];
export const knownQueries = (model: string): string[] => [...COMMON, ...(BY_MODEL.find(([pattern]) => pattern.test(model.toUpperCase()))?.[1] ?? [])];

export const commandsHtml = (model: string): string =>
  `<div class="bench-queries"><button type="button" class="wbs-key bench-key" data-grab disabled>GRAB EVERYTHING</button>
    <button type="button" class="wbs-key bench-key" data-groups disabled>ALL NAB GROUPS</button>
    <button type="button" class="wbs-key bench-key" data-save disabled>SAVE</button>
    <button type="button" class="wbs-key bench-key" data-test>TEST ${knownQueries(model).length} COMMON QUERIES</button></div>
    <div class="bench-host" role="status">LOOKING FOR THE NAB GROUPS</div>
    <ul class="bench-list bench-answers bench-tests" aria-live="polite"></ul>`;

/** Wires the module's keys; `ask` sends one query and writes its answer in a list. */
export function wireCommands(stage: HTMLElement, device: BenchDevice, ask: (query: string, list: Element, atEnd: boolean) => Promise<void>): void {
  const list = stage.querySelector<HTMLElement>('.bench-tests')!;
  const status = list.previousElementSibling as HTMLElement;
  const key = (name: string): HTMLButtonElement => stage.querySelector<HTMLButtonElement>(`[data-${name}]`)!;
  const keys = ['grab', 'groups', 'test'].map(key);
  /** What SAVE writes: group, value's name, value. */
  let caught: string[][] = [];
  let groups: Group[] = [];
  const row = (words: string): void => {
    const item = document.createElement('li');
    item.textContent = words;
    list.append(item);
  };
  /** Sends one group and writes each value it answers beside its name. */
  const nab = async (group: Group): Promise<boolean> => {
    let answered: { answer?: string; error?: string };
    try {
      answered = await (await fetch(`${HOST}/instruments/${device.id}/nab`, { method: 'POST', headers: { 'X-Lab-Manager': '1' }, body: group.name })).json() as typeof answered;
    } catch { answered = { error: 'no lab host on this computer' }; }
    if (answered.answer === undefined) { row(`✗ ${group.name} → ${answered.error}`); return false; }
    const values = answered.answer.split(';');
    // one row for each value when the names match them, else the answer whole
    const named = values.map((value, index) => [group.name, group.fields[index] ?? (group.fields.length ? '' : group.name), value]);
    caught.push(...named);
    for (const [, field, value] of named) row(`✓ ${field || group.name} = ${value}`);
    return true;
  };
  const run = async (work: () => Promise<string>): Promise<void> => {
    keys.forEach((button) => { button.disabled = true; });
    list.replaceChildren();
    caught = [];
    status.textContent = 'ASKING…';
    status.textContent = await work();
    keys.forEach((button) => { button.disabled = false; });
    key('grab').disabled = !groups.some((group) => group.name === 'GRAB');
    key('groups').disabled = !groups.length;
    key('save').disabled = !caught.length;
  };
  key('grab').addEventListener('click', () => void run(async () => {
    await nab(groups.find((group) => group.name === 'GRAB')!);
    return `${caught.length} VALUES`;
  }));
  key('groups').addEventListener('click', () => void run(async () => {
    let answered = 0, silent = 0;
    // one after another; a run of silence means the instrument is gone or busy
    for (const group of groups.filter((found) => found.name !== 'GRAB')) {
      const well = await nab(group);
      answered += Number(well);
      silent = well ? 0 : silent + 1;
      status.textContent = `${answered} GROUPS · ${caught.length} VALUES`;
      if (silent > 10) return `STOPPED: NO ANSWER · ${caught.length} VALUES`;
    }
    return `${answered} GROUPS · ${caught.length} VALUES`;
  }));
  key('test').addEventListener('click', () => void run(async () => {
    for (const query of knownQueries(device.model)) await ask(query, list, true);
    return 'COMMON QUERIES';
  }));
  key('save').addEventListener('click', () => {
    const quoted = [['group', 'name', 'value'], ...caught].map((cells) => cells.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([quoted.join('\n') + '\n'], { type: 'text/csv' }));
    link.download = `${device.model}-${device.id}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  });
  void (async () => {
    try {
      groups = ((await (await fetch(`${HOST}/instruments/${device.id}/groups`)).json()) as { groups?: Group[] }).groups ?? [];
    } catch { groups = []; }
    const biggest = groups.find((group) => group.name === 'GRAB');
    status.textContent = groups.length ? `${groups.length} NAB GROUPS${biggest ? ` · GRAB ASKS ${biggest.fields.length}` : ''}` : 'NO NAB GROUPS FOR THIS MODEL';
    key('grab').disabled = !biggest;
    key('groups').disabled = !groups.length;
  })();
}
