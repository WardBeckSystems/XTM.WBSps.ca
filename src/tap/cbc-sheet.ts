/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The sheet over the Tap page: the SETUP of a check, its LOG lines, or the PTP (Precision Time Protocol) FIX. A click on a command copies it.
 *
 * Why: on the old /CBC page these showed in a panel under the rack. The Tap page has only modules in its rack
 * (docs/MODULE-CONTRACT.md rule 1), so the text opens on a sheet over it, and a second push of the key (or the Escape key)
 * closes it. Why a separate file: the sheet and its log poll are one job. Used by: src/tap/cbc-checks.ts.
 */
import { tapCall, copy } from './face-kit';
import { CHECKS, LOG_WORDS, SETUP, type CheckName } from './cbc-setup';
import { escapeMarkup } from '../core/escape-markup';

/** The PTP fix that the Tap gives (GET /api/aoip/multicast → ptp.fix). */
export interface PtpFix { title: string; why: string; options?: { label: string; note?: string; command: string }[] }

/** What the sheet shows: '' (closed), 'setup:<check>', 'log:<check>' or 'fix'. */
let open = '';
/** The Tap's log lines read so far, the last sequence number and the log file. */
const log = { lines: [] as string[], seq: 0, file: '' };
/** The log poll's timer, while a LOG shows. */
let timer = 0;
/** The fix to show, set by the PTP check. */
let fix: PtpFix | null = null;
/** Called when the sheet opens or closes, so that the faces light their keys. */
let changed: () => void = () => {};

/** Gives the dialog element; the first call makes it. Why: the sheet exists only after a key asks for it. */
function dialog(): HTMLDialogElement {
  let sheet = document.getElementById('tapSheet') as HTMLDialogElement | null;
  if (sheet) return sheet;
  sheet = document.createElement('dialog');
  sheet.id = 'tapSheet';
  sheet.className = 'tap-sheet';
  sheet.addEventListener('click', (clickEvent) => {
    const copyElement = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-copy]');
    if (copyElement) { copy(copyElement.dataset.copy!); copyElement.classList.add('copied'); setTimeout(() => copyElement.classList.remove('copied'), 600); return; }
    if ((clickEvent.target as HTMLElement).closest('[data-sheet-close]') || clickEvent.target === sheet) show('');
  });
  sheet.addEventListener('close', () => { if (open) show(''); });
  document.body.append(sheet);
  return sheet;
}

/** Gives the HTML (HyperText Markup Language) of a command: its label and the command (click: copy). Why: SETUP and FIX list commands. */
const commandHtml = (label: string, command: string, note = ''): string =>
  `<h3>${escapeMarkup(label)}${note ? ` · ${escapeMarkup(note)}` : ''}</h3><pre class="tap-cmd" data-copy="${escapeMarkup(command)}" title="Click: copy">${escapeMarkup(command)}</pre>`;

/** Draws the sheet for `open`. Why: each change of the sheet and each new log line. */
function draw(): void {
  const sheet = dialog();
  let body = '';
  if (open === 'fix' && fix) {
    body = `<h2>${escapeMarkup(fix.title)}</h2><p>${escapeMarkup(fix.why)}</p>${(fix.options ?? []).map((option) => commandHtml(option.label, option.command, option.note)).join('')}`;
  } else if (open.startsWith('setup:')) {
    const setup = SETUP[open.slice(6) as CheckName];
    body = `<h2>${escapeMarkup(setup.title)}</h2><p>${escapeMarkup(setup.why)}</p>${setup.commands.map(([label, command]) => commandHtml(label, command)).join('')}`;
  } else if (open.startsWith('log:')) {
    const checkName = open.slice(4) as CheckName, pattern = LOG_WORDS[checkName], mine = pattern ? log.lines.filter((line) => pattern.test(line)) : log.lines;
    const label = CHECKS.find((check) => check.name === checkName)?.label ?? checkName;
    body = `<h2>LOG · ${escapeMarkup(label)}${pattern && !mine.length ? ' · NOTHING ABOUT IT YET, THE WHOLE LOG' : ''}</h2><p>${escapeMarkup(log.file || '/api/log')}</p>`
      + `<pre class="tap-log">${escapeMarkup((mine.length ? mine : log.lines).slice(-200).join('\n'))}</pre>`;
  }
  sheet.innerHTML = `<button type="button" class="wbs-key tap-sheet-close" data-sheet-close aria-label="Close">CLOSE</button>${body}`;
  const logElement = sheet.querySelector('pre.tap-log');
  if (logElement) logElement.scrollTop = logElement.scrollHeight;
}

/** Reads the new lines of the Tap's log (GET /api/log?since=). Why: LOG shows the log as it grows, only while it shows. */
async function pollLog(): Promise<void> {
  if (!open.startsWith('log:')) return;
  try {
    const answer = await tapCall<{ lines?: string[]; seq?: number; file?: string }>(`/api/log?since=${log.seq}`);
    log.lines = log.lines.concat(answer.lines ?? []).slice(-1000);
    log.seq = answer.seq ?? log.seq;
    log.file = answer.file ?? log.file;
  } catch (readError) {
    log.lines.push(`(the TAP did not answer /api/log: ${(readError as Error).message})`);
  }
  draw();
}

/**
 * Opens the sheet on `what` ('setup:<check>', 'log:<check>', 'fix'), or closes it ('' or the same key again).
 *
 * Why: the SETUP, LOG and FIX keys of the check faces call it.
 */
export function show(what: string): void {
  open = what === open ? '' : what;
  clearInterval(timer);
  timer = 0;
  const sheet = dialog();
  if (!open) { if (sheet.open) sheet.close(); changed(); return; }
  draw();
  if (!sheet.open) sheet.showModal();
  if (open.startsWith('log:')) { void pollLog(); timer = window.setInterval(() => void pollLog(), 2000); }
  changed();
}

/** Gives what the sheet shows ('' when closed). Why: the faces light the key of the open sheet. */
export const shown = (): string => open;

/** Keeps the PTP fix that the Tap gives (null: none). Why: the PTP check shows a FIX key only when there is one. */
export function setFix(ptpFix: PtpFix | null): void { fix = ptpFix; if (open === 'fix' && !ptpFix) show(''); }

/** Sets the call for a change of the sheet. Why: cbc-checks.ts lights its keys from it. */
export function onSheet(callback: () => void): void { changed = callback; }
