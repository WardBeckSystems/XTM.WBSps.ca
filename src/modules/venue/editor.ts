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

import { loadMics, micCatalogue, chosenOf, setMic, patName, type Chosen } from '../../../Faders.WBSps.ca/web/mic-panel';
import { PROPS, type Prop } from './props';
import { escapeHtml } from './faces';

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
  set(id: string, v: GearOwn): void {
    if (!v.name && !v.mic) delete this.all[id]; else this.all[id] = v;
    try { localStorage.setItem(this.key, JSON.stringify(this.all)); } catch {}
  }
}

/** The item that the editor edits: its title and its values, and the function that saves them. */
export interface EditTarget {
  title: string;
  name: string;
  /** The name when the user gives none. */
  dflt: string;
  /** The microphone to choose. Undefined: the item has no microphone (a speaker or a panel). Null: no microphone is chosen. */
  mic: Chosen | null | undefined;
  /** Puts the headsets first in the MAKER / MODEL lists. */
  headset?: boolean;
  /** What stands there (a position only). */
  what?: Prop;
  save: (v: { name: string; mic: Chosen | null; what?: Prop }) => void;
}

/** The open editor, or null. */
let open: HTMLElement | null = null;

/** Opens the editor for an item. Why: a double-click on the set calls it. */
export function openEditor(t: EditTarget): void {
  open?.remove();
  const el = document.createElement('div');
  el.className = 'vn-edit-backdrop';
  let mic: Chosen | null = t.mic ? { ...t.mic } : null;
  const hasMic = t.mic !== undefined;
  const sel = (key: string, label: string, opts: [string, string][], cur: string) =>
    `<label><span>${label}</span><select data-ed="${key}">${opts.map(([v, n]) => `<option value="${escapeHtml(v)}"${v === cur ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('')}</select></label>`;
  const draw = () => {
    const cat = micCatalogue();
    const heads = cat.filter((m) => m.body === 'headset');
    const pool = t.headset && heads.length ? [...heads, ...cat.filter((m) => m.body !== 'headset')] : cat;
    const makers = [...new Set(pool.map((m) => m.maker))];
    const models = pool.filter((m) => m.maker === mic?.maker);
    const m = models.find((x) => x.model === mic?.model);
    const micRows = !hasMic ? '' : !cat.length ? '<p class="vn-edit-wait">Loading the microphones…</p>'
      : sel('maker', 'MAKER', [['', t.headset ? 'HEADSET (none chosen)' : 'NONE'], ...makers.map((x): [string, string] => [x, x])], mic?.maker ?? '')
        + (mic?.maker ? sel('model', 'MODEL', models.map((x): [string, string] => [x.model, `${x.model} · ${x.body === 'headset' ? 'HEADSET' : x.type.toUpperCase()}`]), mic.model) : '')
        + (m && m.patterns.length ? sel('pattern', 'PATTERN', m.patterns.map((p): [string, string] => [p, patName(p)]), mic?.pattern ?? (m.patterns.includes('cardioid') ? 'cardioid' : m.patterns[0]!)) : '');
    el.innerHTML = `<form class="vn-edit" role="dialog" aria-modal="true" aria-labelledby="vnEditTitle">
      <div class="vn-edit-kicker">CHANNEL EDITOR</div>
      <h3 id="vnEditTitle">${escapeHtml(t.title)}</h3>
      <label><span>NAME</span><input data-ed="name" maxlength="8" spellcheck="false" autocomplete="off" value="${escapeHtml(t.name)}" placeholder="${escapeHtml(t.dflt)}"></label>
      ${micRows}
      ${t.what !== undefined ? sel('what', 'WHAT', PROPS.map((p): [string, string] => [p, p]), t.what) : ''}
      <div class="vn-edit-actions"><button type="button" data-ed-cancel>Cancel</button><button type="submit" class="vn-edit-ok">Save</button></div>
    </form>`;
  };
  const keepName = () => el.querySelector<HTMLInputElement>('[data-ed="name"]')?.value ?? t.name;
  el.addEventListener('change', (e) => {
    const s = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-ed]');
    if (!s || s.dataset.ed === 'what') return;
    const name = keepName(), what = el.querySelector<HTMLSelectElement>('[data-ed="what"]')?.value;
    if (s.dataset.ed === 'maker') {
      const first = micCatalogue().filter((m) => m.maker === s.value).sort((a, b) => Number(b.body === 'headset') - Number(a.body === 'headset'))[0];
      mic = s.value ? { maker: s.value, model: first?.model ?? '' } : null;
    } else if (s.dataset.ed === 'model' && mic) mic = { maker: mic.maker, model: s.value };
    else if (s.dataset.ed === 'pattern' && mic) mic = { ...mic, pattern: s.value };
    draw();
    el.querySelector<HTMLInputElement>('[data-ed="name"]')!.value = name;
    if (what) el.querySelector<HTMLSelectElement>('[data-ed="what"]')!.value = what;
  });
  const close = () => { el.remove(); if (open === el) open = null; document.removeEventListener('keydown', key, true); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const what = el.querySelector<HTMLSelectElement>('[data-ed="what"]')?.value as Prop | undefined;
    t.save({ name: keepName().trim().toUpperCase().slice(0, 8), mic: mic && mic.model ? mic : null, what });
    close();
  });
  el.addEventListener('click', (e) => { const x = e.target as HTMLElement; if (x === el || x.closest('[data-ed-cancel]')) close(); });
  el.addEventListener('input', (e) => { const i = e.target as HTMLInputElement; if (i.dataset.ed === 'name') { const p = i.selectionStart; i.value = i.value.toUpperCase(); i.setSelectionRange(p, p); } });
  document.addEventListener('keydown', key, true);
  draw();
  document.body.appendChild(el);
  open = el;
  el.querySelector<HTMLInputElement>('[data-ed="name"]')?.select();
  if (hasMic) loadMics(() => { if (open === el) { const n = keepName(); draw(); el.querySelector<HTMLInputElement>('[data-ed="name"]')!.value = n; } });
}

/** Gives the microphone of the fader channel of a position. Why: the editor of a position shows the same microphone as the faders. */
export const chosenMic = chosenOf;
/** Sets the microphone of the fader channel of a position. */
export const saveMic = setMic;
