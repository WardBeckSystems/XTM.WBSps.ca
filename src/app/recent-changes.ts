/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * RECENT CHANGES: the last ten changes with their times, one press away on the CHANGES key of the footer (XTM (Ward-Beck
 * XTM console) issue 328).
 *
 * Why: the operator could not check what they already did. The line at the foot goes after some seconds, and the API
 * (Application Programming Interface) card of a control lists only the changes of that one parameter.
 *
 * Two sources, one list, newest first:
 * - The change log of the Tap (GET /api/params/history): parameters and the statebase, from each window and from the Tap
 *   itself. The Tap keeps 5 minutes, so this window reads the log each minute and keeps what it read.
 * - The routes that a hand made in this window (WebRouter calls noteChange): the log of the Tap does not hold them.
 *
 * The list is kept in sessionStorage: a reload keeps it, a new window starts its own.
 *
 * Used by: app.ts (wires the key) and WebRouter (routes).
 */

import { tapBase } from '../core/tap-base';
import { clientName, formatValue, type Change } from './rewindle';
import '../../css/components/recent-changes.css';

/** The number of changes in the list. */
const SHOWN = 10;
/** The time that the Tap keeps a change, in milliseconds (Tap plugin/src/rewindle.rs). */
const TAP_KEEPS_MILLISECONDS = 5 * 60 * 1000;
/** The time between two reads of the log while the list is closed. Why: well below the time that the Tap keeps a change. */
const CLOSED_READ_MILLISECONDS = 60_000;
/** The time between two reads of the log while the list shows. */
const OPEN_READ_MILLISECONDS = 2000;
/** The sessionStorage key of the list. */
const STORAGE_KEY = 'xtm.recent.changes';

/** One line of the list. */
export interface RecentChange {
  /** unix time in milliseconds */
  at: number;
  /** what changed */
  label: string;
  /** the value before and after, in the words of the console */
  from: string;
  to: string;
  /** who made it */
  who: string;
  /** the revision in the log of the Tap; none for a route of this window */
  revision?: number;
  undone?: boolean;
}

/** The kept changes, newest first. */
let kept: RecentChange[] = load();
/** Why the log of the Tap is not in the list now; empty when it is. */
let tapFault = '';

/** Reads the list of this window. */
function load(): RecentChange[] {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]') as RecentChange[];
    return Array.isArray(stored) ? stored : [];
  } catch { return []; }
}

/** Orders `changes` newest first, keeps the last ten and stores them. */
function keep(changes: RecentChange[]): void {
  kept = changes.sort((first, second) => second.at - first.at).slice(0, SHOWN);
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(kept)); } catch { /* storage blocked: for this page only */ }
}

/** Gives the last ten changes, newest first. */
export function recentChanges(): readonly RecentChange[] {
  return kept;
}

/**
 * Adds a change that this window made and that the log of the Tap does not hold.
 *
 * Why: a route of the router is a thing that the operator did, with or without a Tap.
 */
export function noteChange(label: string, from: string, to: string): void {
  keep([{ at: Date.now(), label, from, to, who: 'THIS WINDOW' }, ...kept]);
  if (panel && !panel.hidden) draw();
}

/** Gives a change of the Tap in the words of the list. */
function fromTap(change: Change): RecentChange {
  const name = clientName();
  const by = (client: string | undefined) => (client === name ? 'THIS WINDOW' : client ?? '?');
  return {
    at: change.at,
    label: change.label,
    from: formatValue(change.old),
    to: formatValue(change.new),
    who: change.who === 'undo' ? `UNDO by ${by(change.by)}` : by(change.who),
    revision: change.rev,
    undone: change.undone,
  };
}

/**
 * Puts the log of the Tap into the list. The log is the truth for what it holds; a kept change of the Tap that is older
 * than the 5 minutes of the Tap and is no longer in the log stays.
 *
 * Why: the list must still have ten changes after the Tap dropped them, and a fader drag must stay one line.
 */
export function mergeTapLog(log: Change[], now = Date.now()): void {
  const listed = new Set(log.map((change) => `${change.rev}/${change.at}`));
  const older = kept.filter((entry) => entry.revision === undefined || (now - entry.at > TAP_KEEPS_MILLISECONDS && !listed.has(`${entry.revision}/${entry.at}`)));
  keep([...older, ...log.map(fromTap)]);
}

/** Reads the log of the Tap one time. */
export async function readTapLog(): Promise<void> {
  try {
    const response = await fetch(`${tapBase()}/api/params/history`, { cache: 'no-store' });
    if (!response.ok) { tapFault = `This Tap gives no change log (${response.status}): only the routes of this window are listed.`; return; }
    const { changes } = (await response.json()) as { changes?: Change[] };
    if (Array.isArray(changes)) mergeTapLog(changes);
    tapFault = '';
  } catch {
    tapFault = 'The Tap does not answer: its new changes are not listed.';
  }
}

/** The list on screen (made on the first press). */
let panel: HTMLElement | null = null;

/** Writes the list into the panel. */
function draw(): void {
  if (!panel) return;
  const heading = document.createElement('h2');
  heading.textContent = 'LAST TEN CHANGES';
  const list = document.createElement('ol');
  for (const change of kept) {
    const row = document.createElement('li');
    const time = document.createElement('time');
    time.dateTime = new Date(change.at).toISOString();
    time.textContent = new Date(change.at).toTimeString().slice(0, 8);
    const what = document.createElement('span');
    what.textContent = `${change.label}: ${change.from} → ${change.to}${change.undone ? ' (undone)' : ''}`;
    const who = document.createElement('small');
    who.textContent = change.who;
    row.append(time, what, who);
    list.append(row);
  }
  const notes = [kept.length ? '' : 'No change yet.', tapFault].filter(Boolean).map((text) => Object.assign(document.createElement('p'), { textContent: text }));
  panel.replaceChildren(heading, list, ...notes);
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
  const isOpen = () => !!panel && !panel.hidden;
  const read = () => void readTapLog().then(() => { if (isOpen()) draw(); });
  const readEach = (milliseconds: number) => { clearInterval(timer); timer = setInterval(read, milliseconds); };
  const setOpen = (open: boolean) => {
    if (open && !panel) {
      panel = Object.assign(document.createElement('div'), { className: 'recent-changes', id: 'recentChanges', hidden: true, tabIndex: -1 });
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'Last ten changes');
      document.body.append(panel);
    }
    if (!panel) return;
    panel.hidden = !open;
    key.setAttribute('aria-expanded', String(open));
    readEach(open ? OPEN_READ_MILLISECONDS : CLOSED_READ_MILLISECONDS);
    if (!open) return;
    draw();
    panel.focus();
    read();
  };
  key.addEventListener('click', (clickEvent) => {
    clickEvent.stopPropagation();
    setOpen(!isOpen());
  });
  document.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as Node;
    if (isOpen() && !panel!.contains(target) && !key.contains(target)) setOpen(false);
  }, true);
  document.addEventListener('keydown', (keyboardEvent) => {
    if (keyboardEvent.key !== 'Escape' || !isOpen()) return;
    keyboardEvent.preventDefault();
    setOpen(false);
    key.focus();
  }, true);
  read();
  readEach(CLOSED_READ_MILLISECONDS);
}
