/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The channel editor. A double-click on an item on the set of the M456 opens it.
 *
 * Why: the user asked for it (user, 2026-12-12: "double clicking anything should bring up a channel editor that allows
 * renaming and microphone and thing choosing").
 *
 *   a position   Its NAME (8 letters, the yellow name on the M456B), its MICROPHONE (maker, model, pattern: the microphone of the
 *                M470R, the same channel on the faders, Microphones.Like.audio) and WHAT stands there (props.ts).
 *   a turret     Its NAME (the talent) and the HEADSET of its announcer (the headsets of the catalogue first).
 *   a panel, a headset, a speaker   Its NAME, and for a headset its MICROPHONE.
 *
 * This browser keeps the names and microphones of the intercom and the outputs for each place (GearStore). The positions
 * keep theirs where they always were (PlaceNames, PlaceProps, the microphones of the faders).
 *
 * Why a separate file: the set, the intercom gear and the view all open the same editor. Used by: view.ts, set.ts and
 * coms-gear.ts.
 */

import { loadMicrophones, microphoneCatalogue, chosenOf, setMicrophone, patternName, type Chosen } from '../../../SUB MODULE - Faders.WBSps.ca/web/mic-panel';
import { PROPERTIES, type Property } from './props';
import { escapeMarkup } from '../../core/escape-markup';

/** The own values of an item of gear (a turret, a panel, a headset, a speaker): the name from the user and its microphone. */
export interface GearOwn { name?: string; mic?: Chosen }

/** The own values of the gear of one place, kept in this browser. Why: the intercom and the outputs have no store in the TAP. */
export class GearStore {
  readonly all: Record<string, GearOwn>;
  constructor(private key: string) {
    this.all = (() => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; } })();
  }
  /** Gives the own values of an item. */
  of(id: string): GearOwn { return this.all[id] ?? {}; }
  /** Sets the own values of an item and keeps them. An empty value removes the item. */
  set(id: string, values: GearOwn): void {
    if (!values.name && !values.mic) delete this.all[id]; else this.all[id] = values;
    try { localStorage.setItem(this.key, JSON.stringify(this.all)); } catch {}
  }
}

/** The item that the editor edits: its title and its values, and the function that saves them. */
export interface EditTarget {
  title: string;
  name: string;
  /** The name when the user gives none. */
  fallbackName: string;
  /** The microphone to choose. Undefined: the item has no microphone (a speaker or a panel). Null: no microphone is chosen. */
  mic: Chosen | null | undefined;
  /** Puts the headsets first in the MAKER / MODEL lists. */
  headset?: boolean;
  /** What stands there (a position only). */
  what?: Property;
  save: (values: { name: string; mic: Chosen | null; what?: Property }) => void;
}

/** The open editor, or null. */
let open: HTMLElement | null = null;

/** Opens the editor for an item. Why: a double-click on the set calls it. */
export function openEditor(target: EditTarget): void {
  open?.remove();
  const backdrop = document.createElement('div');
  backdrop.className = 'vn-edit-backdrop';
  let microphone: Chosen | null = target.mic ? { ...target.mic } : null;
  const hasMicrophone = target.mic !== undefined;
  const selectHtml = (key: string, label: string, options: [string, string][], current: string) =>
    `<label><span>${label}</span><select data-ed="${key}">${options.map(([value, text]) => `<option value="${escapeMarkup(value)}"${value === current ? ' selected' : ''}>${escapeMarkup(text)}</option>`).join('')}</select></label>`;
  const draw = () => {
    const cat = microphoneCatalogue();
    const heads = cat.filter((model) => model.body === 'headset');
    const pool = target.headset && heads.length ? [...heads, ...cat.filter((model) => model.body !== 'headset')] : cat;
    const makers = [...new Set(pool.map((model) => model.maker))];
    const models = pool.filter((model) => model.maker === microphone?.maker);
    const chosenModel = models.find((candidate) => candidate.model === microphone?.model);
    const microphoneRows = !hasMicrophone ? '' : !cat.length ? '<p class="vn-edit-wait">Loading the microphones…</p>'
      : selectHtml('maker', 'MAKER', [['', target.headset ? 'HEADSET (none chosen)' : 'NONE'], ...makers.map((maker): [string, string] => [maker, maker])], microphone?.maker ?? '')
        + (microphone?.maker ? selectHtml('model', 'MODEL', models.map((candidate): [string, string] => [candidate.model, `${candidate.model} · ${candidate.body === 'headset' ? 'HEADSET' : candidate.type.toUpperCase()}`]), microphone.model) : '')
        + (chosenModel && chosenModel.patterns.length ? selectHtml('pattern', 'PATTERN', chosenModel.patterns.map((pattern): [string, string] => [pattern, patternName(pattern)]), microphone?.pattern ?? (chosenModel.patterns.includes('cardioid') ? 'cardioid' : chosenModel.patterns[0]!)) : '');
    backdrop.innerHTML = `<form class="vn-edit" role="dialog" aria-modal="true" aria-labelledby="vnEditTitle">
      <div class="vn-edit-kicker">CHANNEL EDITOR</div>
      <h3 id="vnEditTitle">${escapeMarkup(target.title)}</h3>
      <label><span>NAME</span><input data-ed="name" maxlength="8" spellcheck="false" autocomplete="off" value="${escapeMarkup(target.name)}" placeholder="${escapeMarkup(target.fallbackName)}"></label>
      ${microphoneRows}
      ${target.what !== undefined ? selectHtml('what', 'WHAT', PROPERTIES.map((property): [string, string] => [property, property]), target.what) : ''}
      <div class="vn-edit-actions"><button type="button" data-ed-cancel>Cancel</button><button type="submit" class="vn-edit-ok">Save</button></div>
    </form>`;
  };
  const keepName = () => backdrop.querySelector<HTMLInputElement>('[data-ed="name"]')?.value ?? target.name;
  backdrop.addEventListener('change', (changeEvent) => {
    const select = (changeEvent.target as HTMLElement).closest<HTMLSelectElement>('select[data-ed]');
    if (!select || select.dataset.ed === 'what') return;
    const name = keepName(), what = backdrop.querySelector<HTMLSelectElement>('[data-ed="what"]')?.value;
    if (select.dataset.ed === 'maker') {
      const first = microphoneCatalogue().filter((model) => model.maker === select.value).sort((left, right) => Number(right.body === 'headset') - Number(left.body === 'headset'))[0];
      microphone = select.value ? { maker: select.value, model: first?.model ?? '' } : null;
    } else if (select.dataset.ed === 'model' && microphone) microphone = { maker: microphone.maker, model: select.value };
    else if (select.dataset.ed === 'pattern' && microphone) microphone = { ...microphone, pattern: select.value };
    draw();
    backdrop.querySelector<HTMLInputElement>('[data-ed="name"]')!.value = name;
    if (what) backdrop.querySelector<HTMLSelectElement>('[data-ed="what"]')!.value = what;
  });
  const close = () => { backdrop.remove(); if (open === backdrop) open = null; document.removeEventListener('keydown', key, true); };
  const key = (keyEvent: KeyboardEvent) => { if (keyEvent.key === 'Escape') { keyEvent.stopPropagation(); close(); } };
  backdrop.addEventListener('submit', (submitEvent) => {
    submitEvent.preventDefault();
    const what = backdrop.querySelector<HTMLSelectElement>('[data-ed="what"]')?.value as Property | undefined;
    target.save({ name: keepName().trim().toUpperCase().slice(0, 8), mic: microphone && microphone.model ? microphone : null, what });
    close();
  });
  backdrop.addEventListener('click', (clickEvent) => { const clicked = clickEvent.target as HTMLElement; if (clicked === backdrop || clicked.closest('[data-ed-cancel]')) close(); });
  backdrop.addEventListener('input', (inputEvent) => { const input = inputEvent.target as HTMLInputElement; if (input.dataset.ed === 'name') { const caret = input.selectionStart; input.value = input.value.toUpperCase(); input.setSelectionRange(caret, caret); } });
  document.addEventListener('keydown', key, true);
  draw();
  document.body.appendChild(backdrop);
  open = backdrop;
  backdrop.querySelector<HTMLInputElement>('[data-ed="name"]')?.select();
  if (hasMicrophone) loadMicrophones(() => { if (open === backdrop) { const keptName = keepName(); draw(); backdrop.querySelector<HTMLInputElement>('[data-ed="name"]')!.value = keptName; } });
}

/** Gives the microphone of the fader channel of a position. Why: the editor of a position shows the same microphone as the faders. */
export const chosenMicrophone = chosenOf;
/** Sets the microphone of the fader channel of a position. */
export const saveMicrophone = setMicrophone;
