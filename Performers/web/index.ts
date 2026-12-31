/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The faces of the PERFORMERS buckets. IMPORT: one module for each source of a list. A group: its performers, each
 * with a microphone and an in-ear, and the M495 monitor module (no engine yet: it shows what it would play).
 */
import { tapBase } from '../../src/core/tap-base';
import { SOURCES, readReport, type Source } from './import';
import { CHANGED, GROUP_SLOTS, groups, merge, newPerformer, save, type PerformerGroup } from './store';
import './performers.css';
import { STATUS_CHANGED, statusText } from './declare';
import { ask } from '../../src/app/ask';
import { escapeMarkup } from '../../src/core/escape-markup';

/** The number of auxiliary sends of the console. */
const AUXILIARIES = 8;

const moduleHtml = (maker: string, units: number, name: string, body: string): string =>
  `<section class="wbs-mod ir-mod performer-mod" data-rack-units="${units}" style="--rack-units:${units}" aria-label="${escapeMarkup(name)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${escapeMarkup(maker)}</span></div>${body}<div class="wbs-mod-does">${escapeMarkup(name)}</div></section>`;
/** What the DECLARE switch does, said beside it. */
const DECLARE_WARNING = 'DECLARE sends the name, and the microphone model, unencrypted to every device on the network. It is stated, not signed, not verified.';
const declareSwitch = (performer: PerformerGroup['performers'][number], place: number): string =>
  `<input type="checkbox" data-field="declare" data-place="${place}" title="${DECLARE_WARNING}" aria-label="Declare ${escapeMarkup(performer.name)} on the network"${performer.declare === true ? ' checked' : ''}>`;
const declareNotes = (): string => `<p>${DECLARE_WARNING}</p><p data-declare-status role="status">${statusText()}</p>`;
/** Keeps the status line of `stage` current. */
function showDeclareStatus(stage: HTMLElement): void {
  window.addEventListener(STATUS_CHANGED, () => {
    const line = stage.querySelector('[data-declare-status]');
    if (line) line.textContent = statusText();
  });
}
const bayHtml = (modules: string): string => `<div class="wbs-bay ir-bay performer-bay">${modules}</div>`;

/** Draws the IMPORT bucket on `stage`. */
export function mountImport(stage: HTMLElement): void {
  stage.innerHTML = bayHtml(SOURCES.map(({ source, title, accept, help }) => moduleHtml(source, 2, `${source} IMPORT`,
    `<b class="performer-title">${title}</b><p>${help}</p>
     <button type="button" class="wbs-key performer-key" data-performer-import>IMPORT</button>
     <input type="file" data-source="${source}" accept="${accept}" hidden><p role="status"></p>`)).join(''));
  stage.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest('[data-performer-import]');
    (key?.nextElementSibling as HTMLInputElement | null)?.click();
  });
  stage.addEventListener('change', async (changeEvent) => {
    const picker = changeEvent.target as HTMLInputElement, file = picker.files?.[0];
    if (!file) return;
    const status = picker.nextElementSibling!;
    try {
      if (file.size > 20_000_000) throw new Error('The file is larger than 20 MB.');
      const rows = await readReport(picker.dataset.source as Source, file.name, new Uint8Array(await file.arrayBuffer())), taken = merge(rows);
      status.textContent = `${taken} of ${rows.length} rows imported.`;
    } catch (failure) { status.textContent = (failure as Error).message; }
    picker.value = '';
  });
}

/**
 * The audio flows of the Audio Tap, for the microphone pickers. They are a convenience only: import and the making of
 * performers and groups need no Tap, and with no Tap the pickers offer NONE and the choice that is already kept.
 */
async function inputFlows(): Promise<[string, string][]> {
  try {
    const reply = await (await fetch(`${tapBase()}/api/mxl`, { cache: 'no-store' })).json();
    type Flow = { flow_id?: string; label?: string; media_type?: string };
    const flows = Object.values((reply.domains ?? {}) as Record<string, { flows?: Flow[] }>).flatMap((domain) => domain.flows ?? []);
    return [...new Map(flows.filter((flow) => flow.flow_id && /^audio\//.test(flow.media_type ?? '')).map((flow) => [flow.flow_id!, flow.label || flow.flow_id!]))];
  } catch { return []; }
}

function performersHtml(group: PerformerGroup, flows: [string, string][]): string {
  const option = (value: string | number, label: string, chosen: string | number) =>
    `<option value="${escapeMarkup(String(value))}"${value === chosen ? ' selected' : ''}>${escapeMarkup(label)}</option>`;
  return group.performers.map((performer, place) => {
    const known = !performer.microphone || flows.some(([id]) => id === performer.microphone);
    return moduleHtml('PERF', 1, performer.name, `
      <label>MICROPHONE<select data-field="microphone" data-place="${place}">${option('', 'NONE', performer.microphone)}${
        known ? '' : option(performer.microphone, performer.microphone, performer.microphone)}${flows.map(([id, label]) => option(id, label, performer.microphone)).join('')}</select></label>
      <span>${escapeMarkup(performer.microphoneFrequency)}</span>
      <label>IN-EAR FROM<select data-field="auxiliary" data-place="${place}">${option(0, 'NONE', performer.auxiliary)}${
        Array.from({ length: AUXILIARIES }, (_, number) => option(number + 1, `AUX ${number + 1}`, performer.auxiliary)).join('')}</select></label>
      <span>${escapeMarkup(performer.earFrequency)}</span>
      <label class="performer-declare">DECLARE ON NETWORK${declareSwitch(performer, place)}</label>
      <button type="button" class="wbs-key performer-key" data-remove="${place}">REMOVE</button>`);
  }).join('');
}

/** The options of a microphone picker. */
function microphoneOptions(flows: [string, string][], chosen: string): string {
  const known = !chosen || flows.some(([id]) => id === chosen);
  return [['', 'NONE'], ...(known ? [] : [[chosen, chosen]]), ...flows]
    .map(([id, label]) => `<option value="${escapeMarkup(id!)}"${id === chosen ? ' selected' : ''}>${escapeMarkup(label!)}</option>`).join('');
}

/** Draws the EDITOR bucket on `stage`: every group and performer in one table. */
export function mountEditor(stage: HTMLElement): void {
  let flows: [string, string][] = [];
  const draw = (): void => {
    const all = groups();
    const rows = all.map((group, slot) => `<tbody data-slot="${slot}"><tr class="performer-group-row">
      <th colspan="6"><input data-group-name value="${escapeMarkup(group.name)}" maxlength="24" aria-label="Group name"></th>
      <th><button type="button" class="wbs-key performer-key" data-remove-group>REMOVE GROUP</button></th></tr>${
      group.performers.map((performer, place) => `<tr data-place="${place}">
        <td><input data-field="name" value="${escapeMarkup(performer.name)}" maxlength="40" aria-label="Performer"></td>
        <td><select data-field="group" aria-label="Group">${all.map((other, number) => `<option value="${number}"${number === slot ? ' selected' : ''}>${escapeMarkup(other.name)}</option>`).join('')}</select></td>
        <td><select data-field="microphone" aria-label="Microphone">${microphoneOptions(flows, performer.microphone)}</select>
          <input data-field="microphoneFrequency" value="${escapeMarkup(performer.microphoneFrequency)}" maxlength="16" placeholder="MHz" aria-label="Microphone frequency"></td>
        <td><select data-field="auxiliary" aria-label="In-ear from">${Array.from({ length: AUXILIARIES + 1 }, (_, number) =>
          `<option value="${number}"${number === performer.auxiliary ? ' selected' : ''}>${number ? `AUX ${number}` : 'NONE'}</option>`).join('')}</select></td>
        <td><input data-field="earFrequency" value="${escapeMarkup(performer.earFrequency)}" maxlength="16" placeholder="MHz" aria-label="In-ear frequency"></td>
        <td>${declareSwitch(performer, place)}</td>
        <td><button type="button" class="wbs-key performer-key" data-remove>REMOVE</button></td></tr>`).join('')}
      <tr><td colspan="7"><input data-new-performer maxlength="40" placeholder="new performer, then Enter" aria-label="New performer"></td></tr></tbody>`).join('');
    stage.innerHTML = bayHtml(moduleHtml('EDITOR', 10, 'PERFORMERS AND GROUPS', `<div class="performer-editor">
      <input data-new-group maxlength="24" placeholder="new group, then Enter" aria-label="New group"${all.length >= GROUP_SLOTS ? ' disabled' : ''}>
      ${declareNotes()}
      <table><thead><tr><th>PERFORMER</th><th>GROUP</th><th>MICROPHONE</th><th>IN-EAR FROM</th><th>IN-EAR MHz</th><th>DECLARE ON NETWORK</th><th></th></tr></thead>${rows}</table></div>`));
  };
  stage.addEventListener('change', (changeEvent) => {
    const control = changeEvent.target as HTMLInputElement, text = control.value.trim(), all = groups();
    if ('newGroup' in control.dataset) {
      if (text && all.length < GROUP_SLOTS) save([...all, { name: text.toUpperCase(), performers: [] }]);
      return;
    }
    const group = all[Number(control.closest<HTMLElement>('[data-slot]')?.dataset.slot)];
    if (!group) return;
    const place = Number(control.closest<HTMLElement>('[data-place]')?.dataset.place), field = control.dataset.field;
    if ('groupName' in control.dataset) { if (text) group.name = text.toUpperCase(); }
    else if ('newPerformer' in control.dataset) { if (text) group.performers.push(newPerformer(text)); }
    else if (field === 'group') all[Number(text)]?.performers.push(...group.performers.splice(place, 1));
    else if (field === 'auxiliary') group.performers[place]!.auxiliary = Number(text);
    else if (field === 'name') { if (text) group.performers[place]!.name = text; }
    else if (field === 'declare') group.performers[place]!.declare = control.checked;
    else if (field === 'microphone' || field === 'microphoneFrequency' || field === 'earFrequency') group.performers[place]![field] = text;
    save(all);
  });
  stage.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-remove], [data-remove-group]');
    if (!key) return;
    const slot = Number(key.closest<HTMLElement>('[data-slot]')!.dataset.slot);
    // the groups are read again after the answer: they can change while the question shows
    if ('removeGroup' in key.dataset) { void ask('Remove this group and its performers?', 'REMOVE').then((yes) => { if (!yes) return; const now = groups(); now.splice(slot, 1); save(now); }); return; }
    const all = groups();
    all[slot]?.performers.splice(Number(key.closest<HTMLElement>('[data-place]')!.dataset.place), 1);
    save(all);
  });
  window.addEventListener(CHANGED, draw);
  showDeclareStatus(stage);
  draw();
  void inputFlows().then((found) => { if (found.length) { flows = found; draw(); } });
}

/** Draws the group of slot `slot` (0 to GROUP_SLOTS - 1) on `stage`, and draws it again at each change. */
export function mountGroup(stage: HTMLElement, slot: number): void {
  let flows: [string, string][] = [];
  const draw = (): void => {
    const group = groups()[slot];
    if (!group || slot >= GROUP_SLOTS) { stage.innerHTML = ''; return; }
    const tied = [...new Set(group.performers.map((performer) => performer.auxiliary).filter(Boolean))].sort();
    stage.innerHTML = bayHtml(moduleHtml('GROUP', 2, group.name, `
        <label>GROUP NAME<input data-group-name value="${escapeMarkup(group.name)}" maxlength="24"></label>
        <label>NEW PERFORMER<input data-new-performer maxlength="40" placeholder="name, then Enter"></label>
        <button type="button" class="wbs-key performer-key" data-remove-group>REMOVE GROUP</button>${declareNotes()}`)
      + performersHtml(group, flows)
      + moduleHtml('M495', 2, 'STEREO MONITOR', `<b class="performer-title">${tied.length ? tied.map((number) => `AUX ${number}`).join(' · ') : 'NO AUX TIED'}</b>
        <p>NOT CONNECTED: the Audio Tap has no monitor engine for performers yet.</p>`));
  };
  const change = (edit: (group: PerformerGroup, all: PerformerGroup[]) => void): void => {
    const all = groups(), group = all[slot];
    if (group) { edit(group, all); save(all); }
  };
  stage.addEventListener('change', (changeEvent) => {
    const control = changeEvent.target as HTMLInputElement, text = control.value.trim();
    const { field, place } = control.dataset;
    if (field) change((group) => {
      const performer = group.performers[Number(place)]!;
      if (field === 'declare') performer.declare = control.checked;
      else if (field === 'microphone') performer.microphone = text; else performer.auxiliary = Number(text);
    });
    else if ('groupName' in control.dataset && text) change((group) => { group.name = text.toUpperCase(); });
    else if ('newPerformer' in control.dataset && text) change((group) => { group.performers.push(newPerformer(text)); });
  });
  stage.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-remove], [data-remove-group]');
    if (!key) return;
    if (key.dataset.remove !== undefined) change((group) => { group.performers.splice(Number(key.dataset.remove), 1); });
    else void ask('Remove this group and its performers?', 'REMOVE').then((yes) => { if (yes) change((_, all) => { all.splice(slot, 1); }); });
  });
  window.addEventListener(CHANGED, draw);
  showDeclareStatus(stage);
  draw();
  void inputFlows().then((found) => { if (found.length) { flows = found; draw(); } });
}
