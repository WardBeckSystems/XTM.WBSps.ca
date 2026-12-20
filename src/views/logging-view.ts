/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Logging tab. It holds these modules:
 * - TAP LOG: the live log of the TAP (GET /api/log?since=) and the diagnostics bundle that a tester can send.
 *
 * Why a separate file: the tab has one job, to show the logs. app.ts uses it.
 */
import { shownEvery } from '../modules/visible-loop';
import { tapBase } from '../core/tap-base';

/** The address of the TAP. */
const DAEMON = tapBase();
/** The poll interval of the log, in milliseconds. */
const POLL_MILLISECONDS = 2000;
/** The maximum number of log lines that the view keeps. Why: a long session must not fill the memory. */
const KEEP = 1500;

/** Escapes text for HTML (HyperText Markup Language). Why: log lines go into innerHTML. */
const escapeText = (value: unknown) =>
  String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/**
 * The view of the Logging tab.
 *
 * Why: a tester must see the TAP log and send it when something is wrong.
 */
export class LoggingView {
  /** The sequence number of the last line received. Why: the poll asks only for newer lines. */
  private sequence = 0;
  private lines: string[] = [];
  private unwatch: (() => void) | null = null;
  private online: boolean | null = null;
  private filter = '';
  private problemsOnly = false;

  /** Keeps the host element. Why: build() draws into it later. */
  constructor(private element: HTMLElement) {}

  /** Draws the tab, moves the export controls into it and starts the poll. Why: app.ts calls it once. */
  build(): this {
    this.element.innerHTML = `
      <div class="wbs-bay lg-bay lg-logging" aria-label="Logging">
        <!-- the console's memory and the data export are SETTINGS ▸ MEMORY now (user, 2026-12-13: "many settings were
             lost"; src/app/settings-modules.ts) -->
        <section class="wbs-mod lg-mod-log" data-rack-units="3" style="--rack-units:3">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M749L</span></div><div class="wbs-mod-does">TAP LOG</div>
        <div class="lg-tap-head">
          <span class="lg-tools">
            <input type="search" class="lg-filter" id="lgFilter" placeholder="filter" aria-label="Filter the TAP log">
            <label class="tm-opt"><input type="checkbox" id="lgProblems"> warnings only</label>
            <button type="button" class="lg-btn" id="lgCopy" title="Copy the log lines shown (filter applies)">copy</button>
            <a class="lg-btn" href="${DAEMON}/api/diagnostics/bundle" download title="One file with the TAP's full report and log: send it when something is wrong">diagnostics</a>
          </span>
        </div>
        <div class="pg-status" id="lgStatus"></div>
        <div class="lg-log" id="lgLog" role="log" aria-live="off"></div>
        </section>
      </div>`;
    this.element.querySelector('#lgFilter')!.addEventListener('input', (inputEvent) => { this.filter = (inputEvent.target as HTMLInputElement).value.toLowerCase(); this.draw(); });
    this.element.querySelector('#lgProblems')!.addEventListener('change', (changeEvent) => { this.problemsOnly = (changeEvent.target as HTMLInputElement).checked; this.draw(); });
    const copy = this.element.querySelector('#lgCopy') as HTMLButtonElement;
    copy.addEventListener('click', () => {
      const text = this.shown().join('\n') + '\n';
      const done = (ok: boolean) => { copy.textContent = ok ? 'copied' : 'copy failed'; setTimeout(() => { copy.textContent = 'copy'; }, 1500); };
      navigator.clipboard?.writeText(text).then(() => done(true), () => done(this.copyFallback(text))) ?? done(this.copyFallback(text));
    });
    // Poll only while the tab is on screen (lazy fast load: no poll at the start).
    this.unwatch = shownEvery(this.element, POLL_MILLISECONDS, () => this.poll());
    return this;
  }

  /** Stops the poll. Why: the view must not load the TAP after it closes. */
  destroy(): void {
    this.unwatch?.();
    this.unwatch = null;
  }

  /** Gets the new log lines from the TAP. Why: the log is live. */
  private async poll(): Promise<void> {
    try {
      const response = await fetch(`${DAEMON}/api/log?since=${this.sequence}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      const reply = await response.json();
      if (typeof reply.seq === 'number' && reply.seq < this.sequence) this.lines = []; // The TAP started again.
      this.sequence = reply.seq ?? this.sequence;
      const fresh: string[] = reply.lines ?? [];
      if (fresh.length || this.online !== true) {
        this.lines.push(...fresh);
        if (this.lines.length > KEEP) this.lines.splice(0, this.lines.length - KEEP);
        this.online = true;
        this.setStatus(reply.file);
        this.draw(fresh.length > 0);
      }
    } catch {
      if (this.online !== false) { this.online = false; this.setStatus(); this.draw(); }
    }
  }

  /** Shows the TAP chip and the log file name, or "offline". Why: the user must see if the log is live. */
  private setStatus(file?: string): void {
    const statusElement = this.element.querySelector('#lgStatus');
    if (!statusElement) return;
    statusElement.innerHTML = this.online
      ? `<span class="pg-chip pg-chip-on"><i></i>TAP</span><span class="pg-iface">${escapeText(file || '')}</span>`
      : `<span class="pg-chip pg-chip-err"><i></i>TAP</span><span class="pg-iface">offline: no log to show</span>`;
  }

  /** Gives the raw lines that pass the filter and "warnings only". Why: draw() and copy use the same lines. */
  private shown(): string[] {
    const levelOf = (line: string) => (line.includes(' ERROR [') ? 'err' : line.includes(' WARN  [') ? 'warn' : 'info');
    return this.lines.filter((line) => (!this.problemsOnly || levelOf(line) !== 'info') && (!this.filter || line.toLowerCase().includes(this.filter)));
  }

  /** Copies text with a hidden textarea and execCommand. Why: the Clipboard API (Application Programming Interface) refuses outside a secure context. */
  private copyFallback(text: string): boolean {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;left:-9999px';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
    return ok;
  }

  /** Draws the shown lines and keeps the scroll at the end. Why: the poll and the filters call it. */
  private draw(grew = false): void {
    const box = this.element.querySelector('#lgLog') as HTMLElement | null;
    if (!box) return;
    // Do not remove a selection that the user makes. New lines wait until the selection is clear.
    const selection = window.getSelection();
    if (grew && selection && !selection.isCollapsed && selection.anchorNode && box.contains(selection.anchorNode)) return;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 24;
    const levelOf = (line: string) => (line.includes(' ERROR [') ? 'err' : line.includes(' WARN  [') ? 'warn' : 'info');
    const rows = this.shown();
    box.innerHTML = rows.map((line) => {
      // Split `"2026-11-24T13:15:37.664Z INFO  [start] text"` into time, area and text.
      const match = /^(\S+)\s+(\w+)\s+\[([^\]]*)\]\s?(.*)$/.exec(line);
      if (!match) return `<div class="lg-line">${escapeText(line)}</div>`;
      const time = new Date(match[1]);
      const hms = isNaN(time.getTime()) ? match[1] : time.toLocaleTimeString([], { hour12: false });
      return `<div class="lg-line lg-${levelOf(line)}"><span class="lg-t" title="${escapeText(match[1])}">${escapeText(hms)}</span><span class="lg-area">${escapeText(match[3])}</span>${escapeText(match[4])}</div>`;
    }).join('');
    if (atEnd || !grew) box.scrollTop = box.scrollHeight;
  }
}
