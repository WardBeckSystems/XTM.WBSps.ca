/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The help over a module: its manual in a panel beside it, and a number on each control that the manual names.
 *
 * Why: the user asked for a guide for each module, also in the console, "with feature rich help and overlays", and "they
 * should be one and the same text and context" (user, 2026-12-31). So every word comes from the manual.json of the module
 * (the build takes it from there: tools/module-manuals-plugin.mjs), which is also the MANUAL part of the README of its repository.
 *
 * - The module stays live: the user does the steps while the panel shows them.
 * - A number on the face and its line in the list light together, from either side.
 * - A step that names a control lights that control. A press on a step ticks it off.
 *
 * Why a separate file: it loads, with its CSS (Cascading Style Sheets) and the text, on the first use of the help.
 * Used by: module-help.ts.
 */
import '../../css/components/module-manual.css';
import { escapeMarkup } from '../core/escape-markup';
import { controlAt, elementsOf, faceRoot } from './manual-match';
import { controlText, manualParts, manualTitle, type ManualEntry, type ManualPart } from './manual-text';
import { cardOf } from './module-board';
import type { Card } from './board-meters';
import { footOf, modelOf, textOf } from './module-page';

/** A row of manuals/index.json: the names of a face, the file of its manual and its place there. */
interface FaceRow { model: string | null; name: string; foot?: string | string[]; view: string; file: string; at: number }

/** Reads a file of manuals/ one time; null when it is not there. */
const files = new Map<string, Promise<unknown>>();
const read = <Content>(name: string): Promise<Content | null> => {
  let loading = files.get(name);
  if (!loading) files.set(name, loading = fetch(`${import.meta.env.BASE_URL}manuals/${name}.json`).then((response) => (response.ok ? response.json() : null)).catch(() => { files.delete(name); return null; }));
  return loading as Promise<Content | null>;
};

/** Gives the manual of a face, or null when it has none. The face finds its row by the rule of the cards. */
export async function manualOf(face: HTMLElement): Promise<ManualEntry | null> {
  const index = await read<{ faces: FaceRow[] }>('index'), foot = footOf(face);
  // the bucket that the face stands in; its view can differ from the address when more than one bucket shows
  const stage = (face.closest('.meter-unit')?.id ?? '').replace(/Stage$/, '').replace(/^vb/, '').toLowerCase();
  const view = index?.faces.find((row) => row.view === stage)?.view ?? location.hash.slice(1).split('/')[0]!.replace(/-\d+$/, '').replace(/^vb/, '');
  const rows = (index?.faces ?? []) as unknown as Card[], model = modelOf(face), footText = foot ? textOf(foot) : '';
  // a face can say a card that is not in the list (a desk with the name of its sport): then its model number finds the manual
  const sameModel = rows.filter((row) => (row.model ?? '') === model);
  // the name first, in any case of letters (RALLY DESK is Rally Desk): a model number can be on two modules
  const named = face.dataset.card?.toLowerCase(), sameName = named ? sameModel.filter((card) => card.name.toLowerCase() === named) : [];
  const row = ((sameName.length === 1 ? sameName[0] : null) ?? cardOf(rows, model, footText, view, face.dataset.card) ?? cardOf(rows, model, footText, view)
    ?? (model && new Set(sameModel.map((card) => card.name)).size === 1 ? sameModel[0] : null)) as unknown as FaceRow | null;
  return row ? (await read<{ modules: ManualEntry[] }>(row.file))?.modules[row.at] ?? null : null;
}

/** Gives what the manual says of the control under `target`: its name and its text; '' for none. Why: the hover card shows it. */
export async function controlHelp(face: HTMLElement, target: Element): Promise<string> {
  const entry = await manualOf(face), place = entry ? controlAt(face, entry.controls, target) : -1;
  return place < 0 ? '' : controlText(entry!.controls[place]!);
}

/** Gives one part of the manual as markup. */
function partHtml(part: ManualPart): string {
  const words = escapeMarkup;
  const body = part.kind === 'text' ? `<p>${words(part.text)}</p>`
    : part.kind === 'controls' ? `<ol class="mh-controls">${part.controls.map((control, place) => `<li><button type="button" data-mh-control="${place}"><b class="mh-number">${place + 1}</b><span><strong>${words(control.name)}</strong> ${words(controlText(control))}</span></button></li>`).join('')}</ol>`
      : part.kind === 'task' ? `<ol class="mh-steps">${part.steps.map((step) => `<li><button type="button" aria-pressed="false" data-mh-step>${words(step)}</button></li>`).join('')}</ol><p class="mh-result"><b>Result:</b> ${words(part.result)}</p>`
        : part.kind === 'faults' ? `<dl>${part.faults.map((fault) => `<dt>${words(fault.sign)}</dt><dd><span>${words(fault.cause)}</span> <b>${words(fault.remedy)}</b></dd>`).join('')}</dl>`
          : `<ul>${part.notes.map((note) => `<li>${words(note)}</li>`).join('')}</ul>`;
  return `<details class="mh-part mh-${part.kind}"${part.kind === 'faults' || part.kind === 'notes' ? '' : ' open'}><summary>${words(part.heading)}</summary>${body}</details>`;
}

/** The open help. */
interface OpenHelp { face: HTMLElement; entry: ManualEntry | null; panel: HTMLElement; numbers: HTMLElement; lit: number; frame: number; before: Element | null }
let open: OpenHelp | null = null;
/** The face whose help shows, or null. */
export const helpFace = (): HTMLElement | null => open?.face ?? null;

/** Lights control `place` on the face and in the list; -1 for none. `scroll`: brings its line into view. */
function light(place: number, scroll = false): void {
  if (!open || open.lit === place) return;
  open.lit = place;
  open.numbers.querySelectorAll<HTMLElement>('[data-mh-number]').forEach((number) => number.classList.toggle('mh-lit', +number.dataset.mhNumber! === place));
  open.panel.querySelectorAll<HTMLElement>('[data-mh-control]').forEach((line) => {
    const on = +line.dataset.mhControl! === place;
    line.classList.toggle('mh-lit', on);
    if (on && scroll) line.scrollIntoView({ block: 'nearest' });
  });
}

/** Puts the frame and the numbers where the module is now. Why each frame: a bucket moves, pages and redraws its faces. */
function follow(): void {
  const help = open;
  if (!help) return;
  help.frame = requestAnimationFrame(follow);
  if (!help.face.isConnected || !help.face.offsetWidth) { closeHelp(); return; }
  const bounds = help.face.getBoundingClientRect(), outline = help.numbers.firstElementChild as HTMLElement;
  const height = faceRoot(help.face).getBoundingClientRect().bottom - bounds.top; // (a column goes down to the foot of its table)
  Object.assign(outline.style, { left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.width}px`, height: `${height}px` });
  // the panel stands on the side that has more room, so that it does not cover the module
  help.panel.classList.toggle('mh-left', bounds.left + bounds.width / 2 > innerWidth / 2);
  help.entry?.controls.forEach((control, place) => {
    const number = help.numbers.querySelector<HTMLElement>(`[data-mh-number="${place}"]`)!, element = elementsOf(help.face, control)[0];
    const box = element?.getBoundingClientRect();
    number.hidden = !box?.width;
    if (box?.width) Object.assign(number.style, { left: `${box.left}px`, top: `${box.top}px` });
  });
}

/** Closes the help. The focus goes back to where it was. */
export function closeHelp(): void {
  if (!open) return;
  const { panel, numbers, frame, before } = open;
  open = null;
  cancelAnimationFrame(frame);
  const hadFocus = panel.contains(document.activeElement);
  panel.remove();
  numbers.remove();
  if (hadFocus && before instanceof HTMLElement) before.focus({ preventScroll: true });
}

/** The control that a step names first, or -1: "Turn GAIN until the meter reads 0" is about GAIN. Of two names at one place the longer wins, because a short one can be a part of it. */
function controlInStep(entry: ManualEntry, step: string): number {
  const named = entry.controls.map((control, place) => ({ place, length: control.name.length, at: step.search(new RegExp(`(?<![\\p{L}\\p{N}])${control.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u')) })).filter(({ at }) => at >= 0);
  return named.sort((first, second) => first.at - second.at || second.length - first.length)[0]?.place ?? -1;
}

/** Connects the panel: the pointer and the keyboard on its lines, the ticks of the steps, CLOSE. */
function connect(help: OpenHelp): void {
  const placeOf = (target: EventTarget | null): number => {
    const line = (target as Element).closest<HTMLElement>('[data-mh-control], [data-mh-step]');
    if (!line || !help.entry) return -1;
    return line.dataset.mhControl ? +line.dataset.mhControl : controlInStep(help.entry, line.textContent ?? '');
  };
  help.panel.addEventListener('pointerover', (pointerEvent) => light(placeOf(pointerEvent.target)));
  help.panel.addEventListener('focusin', (focusEvent) => light(placeOf(focusEvent.target)));
  help.panel.addEventListener('click', (clickEvent) => {
    clickEvent.stopPropagation();
    const target = clickEvent.target as Element, step = target.closest<HTMLElement>('[data-mh-step]');
    if (step) step.setAttribute('aria-pressed', String(step.getAttribute('aria-pressed') !== 'true'));
    if (target.closest('[data-mh-close]')) closeHelp();
  });
  // the keys pressed in the panel are not those of the console
  help.panel.addEventListener('keydown', (keyboardEvent) => { if (keyboardEvent.key !== 'Escape' && keyboardEvent.key !== '?') keyboardEvent.stopPropagation(); });
}

/** Lights the line of the control that the pointer is over, on the face. */
document.addEventListener('pointerover', (pointerEvent) => {
  if (open?.entry && pointerEvent.target instanceof Element && faceRoot(open.face).contains(pointerEvent.target)) light(controlAt(open.face, open.entry.controls, pointerEvent.target), true);
}, { passive: true });

/** Opens the help of `face`; the help of another module closes. */
export async function openHelp(face: HTMLElement): Promise<void> {
  const before = document.activeElement, entry = await manualOf(face);
  closeHelp();
  const panel = document.createElement('aside'), numbers = document.createElement('div'), foot = footOf(face);
  const title = entry ? manualTitle(entry) : `${modelOf(face)} ${foot ? textOf(foot) : ''}`.trim();
  panel.className = 'mh-panel notranslate';
  panel.setAttribute('aria-label', `Manual: ${title}`);
  panel.tabIndex = -1;
  panel.innerHTML = `<header><h2>${escapeMarkup(title)}</h2><button type="button" data-mh-close title="Close the manual (Escape or ?)">CLOSE</button></header>
    <div class="mh-body">${entry ? manualParts(entry).map(partHtml).join('') : '<p>This module has no manual yet.</p>'}</div>`;
  numbers.className = 'mh-numbers';
  numbers.setAttribute('aria-hidden', 'true');
  numbers.innerHTML = `<div class="mh-outline"></div>${(entry?.controls ?? []).map((_, place) => `<b class="mh-number" data-mh-number="${place}" hidden>${place + 1}</b>`).join('')}`;
  document.body.append(numbers, panel);
  open = { face, entry, panel, numbers, lit: -1, frame: 0, before };
  connect(open);
  follow();
  panel.focus({ preventScroll: true });
}
