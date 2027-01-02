/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The faces of the PERFORMERS buckets. IMPORT: ./import-face.ts. A group: the list of all groups, its performers, each
 * with a name, a picture, a role, a microphone, an in-ear and the overflow of its file, and the M495 monitor module (no engine yet: it shows what it would play).
 */
import { tapBase } from '../../src/core/tap-base';
import { bayHtml, moduleHtml, optionsHtml, wordOptionsHtml } from './face';
import { floors, placeOn } from './floors';
import { GROUP_LETTERS } from './import';
import { readPicture } from './picture';
import { CHANGED, GROUP_SLOTS, PERFORMER_ROLES, groups, newPerformer, save, type Performer, type PerformerGroup } from './store';
import './performers.css';
import { ask, tell } from '../../src/app/ask';
import { escapeMarkup } from '../../src/core/escape-markup';

export { mountImport } from './import-face';
/** Draws the AIR SPACE bucket on `stage`. Its own file: it brings the floors of all venues, which the other faces do not need. */
export const mountAirSpace = (stage: HTMLElement): Promise<void> => import('./air-space-face').then((faces) => faces.mountAirSpace(stage));

/** The number of auxiliary sends of the console. */
const AUXILIARIES = 8;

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

/** The fields of an imported file that the console has no place for. */
function overflowHtml(performer: Performer): string {
  const fields = Object.entries(performer.categories ?? {});
  return `<b class="performer-list-title">OVERFLOW</b><dl class="performer-overflow" tabindex="0" aria-label="Overflow">${
    fields.map(([name, value]) => `<dt>${escapeMarkup(name)}</dt><dd>${escapeMarkup(value)}</dd>`).join('') || '<dd>NO MORE DATA</dd>'}</dl>`;
}

const auxiliaryOptions = (chosen: number): string =>
  optionsHtml(Array.from({ length: AUXILIARIES + 1 }, (_, number) => [String(number), number ? `AUX ${number}` : 'NONE']), String(chosen));

function performersHtml(group: PerformerGroup, all: PerformerGroup[], flows: [string, string][]): string {
  return group.performers.map((performer, place) => moduleHtml('PERF', 1, performer.name, `
      <button type="button" class="performer-picture" data-picture aria-label="Picture">${performer.picture ? `<img src="${escapeMarkup(performer.picture)}" alt="">` : 'ADD PICTURE'}</button>
      <input type="file" data-picture-file accept="image/*" hidden>
      <label>NAME<input data-field="name" value="${escapeMarkup(performer.name)}" maxlength="40"></label>
      <label>GROUP NAME<select data-field="group">${optionsHtml(all.map((other, slot) => [String(slot), other.name]), String(all.indexOf(group)))}</select></label>
      <label>ROLE<select data-field="role">${wordOptionsHtml('NONE', PERFORMER_ROLES, performer.role ?? '')}</select></label>
      <label>VENUE<select data-field="floor">${optionsHtml([['', 'WITH THE GROUP'], ...floors().map((floor): [string, string] => [floor.id, floor.name])], performer.spot?.floor ?? '')}</select></label>
      <label>FREQUENCY MHz<input class="performer-frequency" data-field="microphoneFrequency" value="${escapeMarkup(performer.microphoneFrequency)}" maxlength="16" inputmode="decimal"></label>
      <label>MICROPHONE<select data-field="microphone">${microphoneOptions(flows, performer.microphone)}</select></label>
      <label>IN-EAR FROM<select data-field="auxiliary">${auxiliaryOptions(performer.auxiliary)}</select></label>
      <label>IN-EAR MHz<input class="performer-frequency" data-field="earFrequency" value="${escapeMarkup(performer.earFrequency)}" maxlength="16" inputmode="decimal"></label>
      ${overflowHtml(performer)}
      <button type="button" class="wbs-key performer-key" data-remove>REMOVE</button>`, String(place))).join('');
}

/** Puts the text of a control in its performer. A move to a different group takes the performer out of `all[slot]`. */
function setField(all: PerformerGroup[], slot: number, place: number, field: string, text: string): void {
  const performer = all[slot]?.performers[place];
  if (!performer) return;
  if (field === 'group') all[Number(text)]?.performers.push(...all[slot]!.performers.splice(place, 1));
  else if (field === 'floor') placeOn(performer, text);
  else if (field === 'auxiliary') performer.auxiliary = Number(text);
  else if (field === 'name') { if (text) performer.name = text; }
  else if (field === 'microphone' || field === 'microphoneFrequency' || field === 'earFrequency' || field === 'role' || field === 'picture') performer[field] = text;
}

/** Keeps the list. When the browser has no room, it says so and the list stays as it was. */
function keep(all: PerformerGroup[]): void {
  try { save(all); } catch (failure) { void tell((failure as Error).message); window.dispatchEvent(new CustomEvent(CHANGED)); }
}

/** The options of a microphone picker. */
function microphoneOptions(flows: [string, string][], chosen: string): string {
  const known = !chosen || flows.some(([id]) => id === chosen);
  return optionsHtml([['', 'NONE'], ...(known ? [] : [[chosen, chosen] as [string, string]]), ...flows], chosen);
}

/** Draws the EDITOR bucket on `stage`: every group and performer in one table. */
export function mountEditor(stage: HTMLElement): void {
  let flows: [string, string][] = [];
  const draw = (): void => {
    const all = groups();
    const rows = all.map((group, slot) => `<tbody data-slot="${slot}"><tr class="performer-group-row">
      <th colspan="5"><input data-group-name value="${escapeMarkup(group.name)}" maxlength="${Number(GROUP_LETTERS)}" aria-label="Group name"></th>
      <th><button type="button" class="wbs-key performer-key" data-remove-group>REMOVE GROUP</button></th></tr>${
      group.performers.map((performer, place) => `<tr data-place="${place}">
        <td><input data-field="name" value="${escapeMarkup(performer.name)}" maxlength="40" aria-label="Performer"></td>
        <td><select data-field="group" aria-label="Group">${all.map((other, number) => `<option value="${number}"${number === slot ? ' selected' : ''}>${escapeMarkup(other.name)}</option>`).join('')}</select></td>
        <td><select data-field="microphone" aria-label="Microphone">${microphoneOptions(flows, performer.microphone)}</select>
          <input data-field="microphoneFrequency" value="${escapeMarkup(performer.microphoneFrequency)}" maxlength="16" placeholder="MHz" aria-label="Microphone frequency"></td>
        <td><select data-field="auxiliary" aria-label="In-ear from">${auxiliaryOptions(performer.auxiliary)}</select></td>
        <td><input data-field="earFrequency" value="${escapeMarkup(performer.earFrequency)}" maxlength="16" placeholder="MHz" aria-label="In-ear frequency"></td>
        <td><button type="button" class="wbs-key performer-key" data-remove>REMOVE</button></td></tr>`).join('')}
      <tr><td colspan="6"><input data-new-performer maxlength="40" placeholder="new performer, then Enter" aria-label="New performer"></td></tr></tbody>`).join('');
    stage.innerHTML = bayHtml(moduleHtml('EDITOR', 10, 'PERFORMERS AND GROUPS', `<div class="performer-editor">
      <input data-new-group maxlength="${Number(GROUP_LETTERS)}" placeholder="new group, then Enter" aria-label="New group"${all.length >= GROUP_SLOTS ? ' disabled' : ''}>
      <table><thead><tr><th>PERFORMER</th><th>GROUP</th><th>MICROPHONE</th><th>IN-EAR FROM</th><th>IN-EAR MHz</th><th></th></tr></thead>${rows}</table></div>`));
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
    else if (field) setField(all, all.indexOf(group), place, field, text);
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
  draw();
  void inputFlows().then((found) => { if (found.length) { flows = found; draw(); } });
}

/** The list of all groups, each a key that opens its bucket. */
const groupListHtml = (all: PerformerGroup[], slot: number): string => `<b class="performer-list-title">GROUPS</b><div class="performer-groups">${all.map((other, place) =>
  `<button type="button" class="wbs-key performer-key" data-open-group="${Number(place)}"${place === slot ? ' aria-current="true"' : ''}>${escapeMarkup(other.name)} (${other.performers.length})</button>`).join('')}</div>`;

/** Draws the group of slot `slot` (0 to GROUP_SLOTS - 1) on `stage`, and draws it again at each change. */
export function mountGroup(stage: HTMLElement, slot: number): void {
  let flows: [string, string][] = [];
  const draw = (): void => {
    const all = groups(), group = all[slot];
    if (!group || slot >= GROUP_SLOTS) { stage.innerHTML = ''; return; }
    const tied = [...new Set(group.performers.map((performer) => performer.auxiliary).filter(Boolean))].sort();
    const scrolled = stage.querySelector('.performer-groups')?.scrollTop ?? 0, across = stage.querySelector('.performer-bay')?.scrollLeft ?? 0;
    stage.innerHTML = bayHtml(moduleHtml('GROUP', 2, group.name, `
        <label>GROUP NAME<input data-group-name value="${escapeMarkup(group.name)}" maxlength="${Number(GROUP_LETTERS)}"></label>
        <label>NEW PERFORMER<input data-new-performer maxlength="40" placeholder="name, then Enter"></label>
        ${groupListHtml(all, slot)}
        <button type="button" class="wbs-key performer-key" data-remove-group>REMOVE GROUP</button>`)
      + performersHtml(group, all, flows)
      + moduleHtml('M495', 2, 'STEREO MONITOR', `<b class="performer-title">${tied.length ? tied.map((number) => `AUX ${Number(number)}`).join(' · ') : 'NO AUX TIED'}</b>
        <p>NOT CONNECTED: the Audio Tap has no monitor engine for performers yet.</p>`));
    stage.querySelector('.performer-groups')!.scrollTop = scrolled;
    stage.querySelector('.performer-bay')!.scrollLeft = across;
  };
  const change = (edit: (group: PerformerGroup, all: PerformerGroup[]) => void): void => {
    const all = groups(), group = all[slot];
    if (group) { edit(group, all); keep(all); }
  };
  const placeOf = (control: HTMLElement): number => Number(control.closest<HTMLElement>('[data-performer-module]')!.dataset.performerModule);
  const takePicture = async (picker: HTMLInputElement): Promise<void> => {
    const file = picker.files?.[0], place = placeOf(picker), performer = groups()[slot]?.performers[place];
    if (!file || !performer) return;
    try {
      const picture = await readPicture(file);
      // the list can change while the picture is read: find the performer again by its name
      change((group, all) => setField(all, slot, group.performers.findIndex((found) => found.name === performer.name), 'picture', picture));
    } catch { void tell(`${file.name} is not a picture that this browser can read.`); }
  };
  stage.addEventListener('change', (changeEvent) => {
    const control = changeEvent.target as HTMLInputElement, text = control.value.trim(), { field } = control.dataset;
    if ('pictureFile' in control.dataset) void takePicture(control);
    else if (field) change((_, all) => setField(all, slot, placeOf(control), field, text));
    else if ('groupName' in control.dataset && text) change((group) => { group.name = text.toUpperCase(); });
    else if ('newPerformer' in control.dataset && text) change((group) => { group.performers.push(newPerformer(text)); });
  });
  stage.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-remove], [data-remove-group], [data-open-group], [data-picture]');
    if (!key) return;
    if (key.dataset.openGroup !== undefined) document.getElementById(`btnViewperformer${key.dataset.openGroup}`)?.click();
    else if ('picture' in key.dataset) (key.nextElementSibling as HTMLInputElement).click();
    else if ('remove' in key.dataset) change((group) => { group.performers.splice(placeOf(key), 1); });
    else void ask('Remove this group and its performers?', 'REMOVE').then((yes) => { if (yes) change((_, all) => { all.splice(slot, 1); }); });
  });
  window.addEventListener(CHANGED, draw);
  draw();
  void inputFlows().then((found) => { if (found.length) { flows = found; draw(); } });
}
