/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The GUIDE board: what the module is for and its jobs, one job on a page, in the words of its manual (manual.json).
 *
 * Why the manual and not the steps of the card (user, 2026-12-31: "fix the guide board to use the manual text"): the
 * board, the help and the README then say the same. Some of the short steps of the cards did not fit the module.
 * Used by: module-board.ts.
 */
import { escapeMarkup } from '../core/escape-markup';
import { manualParts, type ManualEntry } from './manual-text';

const manuals = new WeakMap<HTMLElement, { entry: ManualEntry; page: number }>();

/** Shows the page `by` pages from the one that shows, of the guide in `host` (the opened board). */
export function turnGuide(host: HTMLElement, by: number): void {
  const shown = manuals.get(host);
  if (!shown) return;
  const tasks = manualParts(shown.entry).filter((part) => part.kind === 'task');
  shown.page = (shown.page + by + tasks.length) % tasks.length;
  const task = tasks[shown.page];
  if (!task) return;
  const steps = task.steps.map((step) => `<li>${escapeMarkup(step)}</li>`).join('');
  const text = host.querySelector<HTMLElement>('.pcb-guide-text')!;
  text.classList.remove('pcb-tight');
  text.innerHTML = `<p class="pcb-does">${escapeMarkup(task.heading)}</p><ol class="pcb-steps">${steps}</ol><p class="pcb-result"><b>Result:</b> ${escapeMarkup(task.result)}</p>`;
  const keys = host.querySelector<HTMLElement>('.pcb-guide .pcb-pages')!;
  keys.hidden = tasks.length < 2;
  keys.querySelector('b')!.textContent = `${shown.page + 1}/${tasks.length}`;
  // a long job in smaller letters, so that it does not go over the keys
  text.classList.toggle('pcb-tight', text.scrollHeight > text.clientHeight + 1);
}

/** Reads the manual of `face` and puts it on the GUIDE board in `host`. */
export async function fillGuide(host: HTMLElement, face: HTMLElement): Promise<void> {
  const entry = await (await import('./module-manual')).manualOf(face).catch(() => null);
  if (!host.isConnected) return;
  if (!entry?.tasks.length) { host.querySelector('.pcb-guide-text')!.innerHTML = '<p class="mp-none">NO GUIDE YET</p>'; return; }
  host.querySelector('.pcb-purpose')!.textContent = entry.purpose;
  manuals.set(host, { entry, page: 0 });
  turnGuide(host, 0);
}
