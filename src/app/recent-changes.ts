/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * RECENT CHANGES: the last changes with their dates and times, one press away on the CHANGES key of the footer (XTM
 * (Ward-Beck XTM console) issues 328 and 304).
 *
 * Why: the operator could not check what they already did. The line at the foot goes after some seconds, and the API
 * (Application Programming Interface) card of a control lists only the changes of that one parameter.
 *
 * Two sources, one list, newest first:
 * - The change log of the Tap (GET /api/params/history): parameters and the statebase, from each window and from the Tap
 *   itself. The Tap keeps 5 minutes, so this window reads the log each minute and keeps what it read.
 * - The routes that a hand made in this window (WebRouter calls noteChange): the log of the Tap does not hold them.
 *
 * When the user allows memory, the browser keeps the list for days and for every window; else a reload keeps the last
 * ten and a new window starts its own (recent-changes-store.ts). CLEAR empties it.
 *
 * Used by: app.ts (wires the key, and passes on the answer to the memory question) and WebRouter (routes).
 */

import { readConsent } from '../config/consent';
import { tapBase } from '../core/tap-base';
import { clientName, formatValue, type Change } from './rewindle';
import {
  clearChanges, clearedUntil, followConsent, keepChanges, KEPT_COUNT, KEPT_DAYS, keptBetweenVisits, keptChanges, onOtherWindow, readChanges,
  storageRefused, type RecentChange,
} from './recent-changes-store';
import '../../css/components/recent-changes.css';

/** The time that the Tap keeps a change, in milliseconds (Tap plugin/src/rewindle.rs). */
const TAP_KEEPS_MILLISECONDS = 5 * 60 * 1000;
/** The time between two reads of the log while the list is closed. Why: well below the time that the Tap keeps a change. */
const CLOSED_READ_MILLISECONDS = 60_000;
/** The time between two reads of the log while the list shows. */
const OPEN_READ_MILLISECONDS = 2000;
/** Why the log of the Tap is not in the list now; empty when it is. */
let tapFault = '';
/** The time of the newest change that the log of the Tap gave, on the clock of the Tap. */
let newestTapTime = 0;

/** Gives the kept changes, newest first. */
export function recentChanges(): readonly RecentChange[] {
  return keptChanges();
}

/**
 * Adds a change that this window made and that the log of the Tap does not hold.
 *
 * Why: a route of the router is a thing that the operator did, with or without a Tap.
 */
export function noteChange(label: string, from: string, to: string): void {
  keepChanges([{ at: Date.now(), label, from, to, who: clientName() }, ...readChanges()]);
  drawOpen();
}

/** Gives a change of the Tap in the words of the list. */
function fromTap(change: Change): RecentChange {
  return {
    at: change.at,
    label: change.label,
    from: formatValue(change.old),
    to: formatValue(change.new),
    who: change.who === 'undo' ? `UNDO by ${change.by ?? '?'}` : change.who ?? '?',
    revision: change.rev,
    undone: change.undone,
  };
}

/**
 * Puts the log of the Tap into the list. The log is the truth for what it holds; a kept change of the Tap that is older
 * than the 5 minutes of the Tap and is no longer in the log stays.
 *
 * Why: the list must still have its changes after the Tap dropped them, and a fader drag must stay one line.
 */
export function mergeTapLog(log: Change[], now = Date.now()): void {
  const listed = new Set(log.map((change) => `${change.rev}/${change.at}`));
  const cleared = clearedUntil();
  newestTapTime = Math.max(newestTapTime, ...log.map((change) => change.at));
  const older = readChanges().filter((entry) => entry.revision === undefined || (now - entry.at > TAP_KEEPS_MILLISECONDS && !listed.has(`${entry.revision}/${entry.at}`)));
  keepChanges([...log.filter((change) => change.at > cleared).map(fromTap), ...older]);
}

/** Reads the log of the Tap one time. */
export async function readTapLog(): Promise<void> {
  try {
    const response = await fetch(`${tapBase()}/api/params/history`, { cache: 'no-store' });
    if (!response.ok) { tapFault = `This Tap gives no change log (${response.status}): only routes made by hand are added.`; return; }
    const { changes } = (await response.json()) as { changes?: Change[] };
    if (Array.isArray(changes)) mergeTapLog(changes);
    tapFault = '';
  } catch {
    tapFault = 'The Tap does not answer: its new changes are not listed.';
  }
}

/** The list on screen (made on the first press), and its parts. A redraw keeps the CLEAR key: it must not take the focus or half a press. */
interface Panel { box: HTMLElement; heading: HTMLElement; list: HTMLElement; clear: HTMLButtonElement }
let panel: Panel | null = null;

/** The words of the CLEAR key, and of its second press. */
const CLEAR_WORDS = 'CLEAR';
const CONFIRM_WORDS = 'PRESS AGAIN TO CLEAR';

/** Gives the calendar date of a time here: "2026-12-29". */
function dateOf(time: Date): string {
  return [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

/** Gives the heading of a day: "TODAY · 2026-12-30", "YESTERDAY · 2026-12-29", then the date alone. */
function dayHeading(date: string): string {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date === dateOf(today)) return `TODAY · ${date}`;
  return date === dateOf(yesterday) ? `YESTERDAY · ${date}` : date;
}

/** Gives the line of one change. */
function lineOf(change: RecentChange): HTMLElement {
  const row = document.createElement('li');
  const time = document.createElement('time');
  time.dateTime = new Date(change.at).toISOString();
  time.textContent = new Date(change.at).toTimeString().slice(0, 8);
  const what = document.createElement('span');
  what.textContent = `${change.label}: ${change.from} → ${change.to}${change.undone ? ' (undone)' : ''}`;
  const who = document.createElement('small');
  // The name of a window ("xtm#3f2c") says nothing to an operator: it is in the tooltip. OTHER is also an earlier visit.
  who.textContent = change.who.replace(clientName(), 'THIS WINDOW').replace(/xtm#[0-9a-f]{4}/, 'OTHER WINDOW');
  who.title = change.who;
  row.append(time, what, who);
  return row;
}

/** Says how long the list is kept. Why: the operator must know if tomorrow can still show it. */
function keptNote(): string {
  if (storageRefused()) return 'NOT KEPT: the storage of this browser is full or blocked. The list ends with this window.';
  if (keptBetweenVisits()) return `Kept in this browser: the last ${KEPT_COUNT} changes, up to ${KEPT_DAYS} days.`;
  // SETTINGS has no key that allows memory: the key under the coffee cup has it, while nobody answered the question.
  const way = readConsent() === 'session_only' ? 'CHANGE in SETTINGS (CONSOLE MEMORY), then ALLOW MEMORY,' : 'ALLOW MEMORY,';
  return `NOT KEPT: the last ten, for this window only. ${way} on the key under the coffee cup, keeps them for days.`;
}

/** Gives a paragraph of the panel. */
function paragraph(text: string, className = ''): HTMLElement {
  return Object.assign(document.createElement('p'), { textContent: text, className });
}

/** Gives the days, newest first: a heading and the changes of each. `changes` is newest first. */
function daysOf(changes: readonly RecentChange[]): HTMLElement[] {
  const drawn: HTMLElement[] = [];
  let shownDate = '';
  let list = document.createElement('ol');
  for (const change of changes) {
    const date = dateOf(new Date(change.at));
    if (date !== shownDate) {
      shownDate = date;
      list = document.createElement('ol');
      drawn.push(Object.assign(document.createElement('h3'), { textContent: dayHeading(date) }), list);
    }
    list.append(lineOf(change));
  }
  return drawn;
}

/** Writes the list into the panel, when it shows. */
function drawOpen(): void {
  if (!panel || panel.box.hidden) return;
  const changes = keptChanges();
  panel.heading.textContent = keptBetweenVisits() ? 'RECENT CHANGES' : 'LAST TEN CHANGES';
  const faults = [changes.length ? '' : 'No change yet.', tapFault].filter(Boolean).map((text) => paragraph(text));
  panel.list.replaceChildren(...daysOf(changes), ...faults, paragraph(keptNote(), storageRefused() ? '' : 'recent-changes-kept'));
  panel.clear.hidden = !changes.length;
}

/** Makes the panel, hidden. */
function makePanel(): Panel {
  const box = Object.assign(document.createElement('div'), { className: 'recent-changes', id: 'recentChanges', hidden: true, tabIndex: -1 });
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Recent changes');
  const clear = Object.assign(document.createElement('button'), {
    type: 'button' as const, className: 'recent-changes-clear', textContent: CLEAR_WORDS, title: 'Clear this list: two presses. No setting changes',
  });
  // Two presses: a cleared list does not come back.
  clear.addEventListener('click', () => {
    if (clear.textContent === CLEAR_WORDS) { clear.textContent = CONFIRM_WORDS; return; }
    clear.textContent = CLEAR_WORDS;
    clearChanges(newestTapTime);
    drawOpen();
    box.focus(); // the key hides with the last line
  });
  clear.addEventListener('blur', () => { clear.textContent = CLEAR_WORDS; });
  const made = { box, heading: document.createElement('h2'), list: document.createElement('div'), clear };
  box.append(clear, made.heading, made.list);
  document.body.append(box);
  return made;
}

/** Keeps the list by the new answer to the memory question (app.ts calls it). */
export function recentChangesConsent(): void {
  followConsent();
  drawOpen();
}

/**
 * Wires the CHANGES key of the footer: a press shows the list, a second press, Escape or a press elsewhere takes it away.
 * Also starts the reads of the log.
 *
 * Why: the list is one press away in every view.
 */
export function wireRecentChanges(key: HTMLElement | null = document.getElementById('btnRecentChanges')): void {
  if (!key) return;
  let timer: ReturnType<typeof setInterval> | undefined;
  const isOpen = () => !!panel && !panel.box.hidden;
  const read = () => void readTapLog().then(drawOpen);
  const readEach = (milliseconds: number) => { clearInterval(timer); timer = setInterval(read, milliseconds); };
  const setOpen = (open: boolean) => {
    if (open) panel ??= makePanel();
    if (!panel) return;
    panel.box.hidden = !open;
    panel.clear.textContent = CLEAR_WORDS;
    key.setAttribute('aria-expanded', String(open));
    readEach(open ? OPEN_READ_MILLISECONDS : CLOSED_READ_MILLISECONDS);
    if (!open) return;
    drawOpen();
    panel.box.focus();
    read();
  };
  key.addEventListener('click', (clickEvent) => {
    clickEvent.stopPropagation();
    setOpen(!isOpen());
  });
  document.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as Node;
    if (isOpen() && !panel!.box.contains(target) && !key.contains(target)) setOpen(false);
  }, true);
  document.addEventListener('keydown', (keyboardEvent) => {
    if (keyboardEvent.key !== 'Escape' || !isOpen()) return;
    keyboardEvent.preventDefault();
    setOpen(false);
    key.focus();
  }, true);
  followConsent(); // what grew too old since the last visit goes
  onOtherWindow(drawOpen);
  read();
  readEach(CLOSED_READ_MILLISECONDS);
}
