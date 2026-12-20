/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The sheet over the Tap page: the SETUP of a check, its LOG lines, or the PTP (Precision Time Protocol) FIX. A click on a command copies it.
 *
 * Why: on the old /CBC page these showed in a panel under the rack. The Tap page has only modules in its rack
 * (docs/MODULE-CONTRACT.md rule 1), so the text opens on a sheet over it, and a second push of the key (or Esc)
 * closes it. Why a separate file: the sheet and its log poll are one job. Used by: src/tap/cbc-checks.ts.
 */
import { esc, tapCall, copy } from './face-kit';
import { CHECKS, LOG_WORDS, SETUP, type CheckName } from './cbc-setup';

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
  let d = document.getElementById('tapSheet') as HTMLDialogElement | null;
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'tapSheet';
  d.className = 'tap-sheet';
  d.addEventListener('click', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-copy]');
    if (c) { copy(c.dataset.copy!); c.classList.add('copied'); setTimeout(() => c.classList.remove('copied'), 600); return; }
    if ((e.target as HTMLElement).closest('[data-sheet-close]') || e.target === d) show('');
  });
  d.addEventListener('close', () => { if (open) show(''); });
  document.body.append(d);
  return d;
}

/** Gives the HTML (HyperText Markup Language) of a command: its label and the command (click: copy). Why: SETUP and FIX list commands. */
const cmd = (label: string, command: string, note = ''): string =>
  `<h3>${esc(label)}${note ? ` · ${esc(note)}` : ''}</h3><pre class="tap-cmd" data-copy="${esc(command)}" title="Click: copy">${esc(command)}</pre>`;

/** Draws the sheet for `open`. Why: each change of the sheet and each new log line. */
function draw(): void {
  const d = dialog();
  let body = '';
  if (open === 'fix' && fix) {
    body = `<h2>${esc(fix.title)}</h2><p>${esc(fix.why)}</p>${(fix.options ?? []).map((o) => cmd(o.label, o.command, o.note)).join('')}`;
  } else if (open.startsWith('setup:')) {
    const g = SETUP[open.slice(6) as CheckName];
    body = `<h2>${esc(g.title)}</h2><p>${esc(g.why)}</p>${g.cmds.map(([l, c]) => cmd(l, c)).join('')}`;
  } else if (open.startsWith('log:')) {
    const k = open.slice(4) as CheckName, re = LOG_WORDS[k], mine = re ? log.lines.filter((l) => re.test(l)) : log.lines;
    const label = CHECKS.find((c) => c.name === k)?.label ?? k;
    body = `<h2>LOG · ${esc(label)}${re && !mine.length ? ' · NOTHING ABOUT IT YET, THE WHOLE LOG' : ''}</h2><p>${esc(log.file || '/api/log')}</p>`
      + `<pre class="tap-log">${esc((mine.length ? mine : log.lines).slice(-200).join('\n'))}</pre>`;
  }
  d.innerHTML = `<button type="button" class="wbs-key tap-sheet-close" data-sheet-close aria-label="Close">CLOSE</button>${body}`;
  const pre = d.querySelector('pre.tap-log');
  if (pre) pre.scrollTop = pre.scrollHeight;
}

/** Reads the new lines of the Tap's log (GET /api/log?since=). Why: LOG shows the log as it grows, only while it shows. */
async function pollLog(): Promise<void> {
  if (!open.startsWith('log:')) return;
  try {
    const j = await tapCall<{ lines?: string[]; seq?: number; file?: string }>(`/api/log?since=${log.seq}`);
    log.lines = log.lines.concat(j.lines ?? []).slice(-1000);
    log.seq = j.seq ?? log.seq;
    log.file = j.file ?? log.file;
  } catch (e) {
    log.lines.push(`(the TAP did not answer /api/log: ${(e as Error).message})`);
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
  const d = dialog();
  if (!open) { if (d.open) d.close(); changed(); return; }
  draw();
  if (!d.open) d.showModal();
  if (open.startsWith('log:')) { void pollLog(); timer = window.setInterval(() => void pollLog(), 2000); }
  changed();
}

/** Gives what the sheet shows ('' when closed). Why: the faces light the key of the open sheet. */
export const shown = (): string => open;

/** Keeps the PTP fix that the Tap gives (null: none). Why: the PTP check shows a FIX key only when there is one. */
export function setFix(f: PtpFix | null): void { fix = f; if (open === 'fix' && !f) show(''); }

/** Sets the call for a change of the sheet. Why: cbc-checks.ts lights its keys from it. */
export function onSheet(fn: () => void): void { changed = fn; }
