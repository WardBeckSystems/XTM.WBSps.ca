/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The small parts that the CBC (Canadian Broadcasting Corporation) faces of the Tap page share: the call to the Tap, the lamp, the ring and the screen.
 *
 * Why a separate file: the check faces (cbc-checks.ts) and the application faces (cbc-apps.ts) draw the same parts,
 * and the Tap page imports nothing of the full XTM (Ward-Beck XTM console). Used by: src/tap/cbc-checks.ts, src/tap/cbc-apps.ts,
 * src/tap/cbc-sheet.ts.
 */
import { tapBase } from '../core/tap-base';
import { setDotName, setDotAlarm, clearDotAlarm, type DotColour } from '../views/xtm/lib/dot-name';

/** The characters on one row of a face's screen. Why: two rows of 8 fit the width of a module at 10 pixels a character. */
export const COLUMNS = 8;

/** Escapes text for HTML (HyperText Markup Language). Why: names from the Tap and the CBC applications go into the markup. */
export const escapeHtml = (text: unknown): string => String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/**
 * Calls the Tap: GET when `body` is undefined, else POST with a JSON (JavaScript Object Notation) body. Gives the JSON reply.
 *
 * Why: every CBC face reads and drives the Tap's /api/cbc routes. A reply that is not 2xx throws its `error` or
 * `detail`, so that the face can show it as a dot alarm.
 */
export async function tapCall<Answer = any>(path: string, body?: unknown): Promise<Answer> {
  const response = await fetch(`${tapBase()}${path}`, body === undefined ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await response.text();
  let parsed: any = null;
  try { parsed = JSON.parse(text); } catch { /* not JSON */ }
  if (!response.ok) throw new Error((parsed && (parsed.error || parsed.detail || parsed.refused)) || `HTTP ${response.status}`);
  return parsed as Answer;
}

/** Gives a lamp: a round light and its legend (`ink`: green or yellow when lit). Why: the faces show state as lamps (if it glows it goes). */
export const lampHtml = (key: string, legend: string, ink: 'green' | 'yellow' = 'green'): string =>
  `<span class="wr-tapface-lamp" data-tap-lamp="${key}" data-ink="${ink}"><i></i><b>${legend}</b></span>`;

/** Lights or unlights lamp `key` of `face`, with its tooltip. Why: each poll sets the lamps. */
export function setLamp(face: Element, key: string, on: boolean, title = ''): void {
  const lamp = face.querySelector<HTMLElement>(`[data-tap-lamp="${key}"]`);
  if (!lamp) return;
  lamp.classList.toggle('on', on);
  if (title && lamp.title !== title) lamp.title = title;
}

/** Gives a two-row dot-matrix screen (`key`: its data attribute). Why: rule 11 of docs/MODULE-CONTRACT.md (screens are dot matrix). */
export const screenHtml = (key: string, legend = ''): string =>
  `<div class="wbs-mod-grp tap-screen"${legend ? ` data-title="${legend}"` : ''}><span class="dm-name" data-tap-screen="${key}" style="--dm-cols:${COLUMNS}"></span></div>`;

/**
 * Writes screen `key` of `face`: the text on two rows, or the yellow dot alarm when `alarm` is given.
 *
 * Why: a fault on a face is a dot alarm (docs/MODULE-CONTRACT.md rule 17), and the full text goes in the tooltip.
 */
export function setScreen(face: Element, key: string, text: string, alarm?: string | null, colour: DotColour = 'red'): void {
  const screenElement = face.querySelector<HTMLElement>(`[data-tap-screen="${key}"]`);
  if (!screenElement) return;
  if (alarm) { setDotAlarm(screenElement, alarm, COLUMNS); return; }
  clearDotAlarm(screenElement);
  setDotName(screenElement, text || '-', COLUMNS, colour, 2);
  screenElement.title = text;
}

/** Gives a ring: a screen and its BACK / NEXT keys (`id`: the ring's name in data-ring). Why: a long list on a face is a ring (rule 11). */
export const ringHtml = (id: string, legend: string): string =>
  `${screenHtml(id, legend)}<div class="wbs-mod-grp"><div class="wbs-keys" style="--wbs-keys:2"><button type="button" class="wbs-key" data-ring="${id}" data-d="-1" title="${legend}: back">BACK</button><button type="button" class="wbs-key" data-ring="${id}" data-d="1" title="${legend}: next">NEXT</button></div></div>`;

/** Enables or disables the BACK / NEXT keys of ring `id`. Why: a ring with one choice, or an application that is down, has no step. */
export function setRing(face: Element, id: string, ok: boolean): void {
  face.querySelectorAll<HTMLButtonElement>(`[data-ring="${id}"]`).forEach((button) => { button.disabled = !ok; });
}

/** Gives the index one step from `i` in a list of `n` (wraps). Why: the BACK / NEXT keys of a ring. */
export const step = (count: number, index: number, delta: number): number => (count ? (index + delta + count) % count : 0);

/** Sets a latching key: lit (`on`) and its aria-pressed, and if it can be pushed. Why: every key is an IS-07 tally (rule 14). */
export function setKey(button: HTMLButtonElement | null, on: boolean, enabled = true): void {
  if (!button) return;
  button.classList.toggle('active', on);
  if (button.getAttribute('aria-pressed') !== String(on)) button.setAttribute('aria-pressed', String(on));
  button.disabled = !enabled;
}

/** Copies text to the clipboard. Why: the commands of SETUP and FIX and the flow ids are copied with a click. */
export function copy(text: string): void {
  navigator.clipboard?.writeText(text).catch(() => {});
}
