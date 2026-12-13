/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Logging tab. It holds these modules:
 * - CONSOLE MEMORY (the .WBS export and import),
 * - DATA EXPORT (the telemetry export, moved here from Settings),
 * - TAP LOG: the live log of the TAP (GET /api/log?since=) and the diagnostics bundle that a tester can send.
 *
 * Why a separate file: the tab has one job, to show the logs. app.ts uses it.
 */
import { shownEvery } from '../modules/visible-loop';
import { tapBase } from '../core/tap-base';

/** The address of the TAP. */
const DAEMON = tapBase();
/** The poll interval of the log, in ms. */
const POLL_MS = 2000;
/** The maximum number of log lines that the view keeps. Why: a long session must not fill the memory. */
const KEEP = 1500;

/** Escapes text for HTML. Why: log lines go into innerHTML. */
const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * The view of the Logging tab.
 *
 * Why: a tester must see the TAP log and send it when something is wrong.
 */
export class LoggingView {
  /** The sequence number of the last line received. Why: the poll asks only for newer lines. */
  private seq = 0;
  private lines: string[] = [];
  private unwatch: (() => void) | null = null;
  private online: boolean | null = null;
  private filter = '';
  private problemsOnly = false;

  /** Keeps the host element. Why: build() draws into it later. */
  constructor(private el: HTMLElement) {}

  /** Draws the tab, moves the export controls into it and starts the poll. Why: app.ts calls it once. */
  build(): this {
    this.el.innerHTML = `
      <div class="wbs-bay lg-bay lg-logging" aria-label="Logging">
        <!-- the console's memory, .WBS export / import, a module of its own (user, 2026-12-09: "this should be a logging
             module"; was a Settings card) -->
        <section class="wbs-mod lg-mod-profile">
          <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>.WBS</span></div><div class="wbs-mod-does">CONSOLE MEMORY</div>
          <div class="lg-profile-face" id="lgProfile"></div>
        </section>
        <section class="wbs-mod lg-mod-export">
          <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">DATA EXPORT</div>
          <div class="lg-export" id="lgExport"></div>
        </section>
        <i class="wbs-spacer" aria-hidden="true"></i>
        <section class="wbs-mod lg-mod-log" data-rack-units="3" style="--rack-units:3">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">TAP LOG</div>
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
    // The export controls keep their ids and handlers (csv-export.ts): they are moved, not copied.
    const prof = this.el.querySelector('#lgProfile')!;
    document.querySelectorAll('[data-logging-profile]').forEach((n) => { if (!n.classList.contains('drawer-section-sub')) prof.appendChild(n); else n.remove(); });
    const exp = this.el.querySelector('#lgExport')!;
    document.querySelectorAll('[data-logging-move]').forEach((n) => { if (!n.classList.contains('drawer-section-sub')) exp.appendChild(n); else n.remove(); });
    this.el.querySelector('#lgFilter')!.addEventListener('input', (e) => { this.filter = (e.target as HTMLInputElement).value.toLowerCase(); this.draw(); });
    this.el.querySelector('#lgProblems')!.addEventListener('change', (e) => { this.problemsOnly = (e.target as HTMLInputElement).checked; this.draw(); });
    const copy = this.el.querySelector('#lgCopy') as HTMLButtonElement;
    copy.addEventListener('click', () => {
      const text = this.shown().join('\n') + '\n';
      const done = (ok: boolean) => { copy.textContent = ok ? 'copied' : 'copy failed'; setTimeout(() => { copy.textContent = 'copy'; }, 1500); };
      navigator.clipboard?.writeText(text).then(() => done(true), () => done(this.copyFallback(text))) ?? done(this.copyFallback(text));
    });
    // Poll only while the tab is on screen (lazy fast load: no poll at the start).
    this.unwatch = shownEvery(this.el, POLL_MS, () => this.poll());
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
      const r = await fetch(`${DAEMON}/api/log?since=${this.seq}`, { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json();
      if (typeof d.seq === 'number' && d.seq < this.seq) this.lines = []; // The TAP started again.
      this.seq = d.seq ?? this.seq;
      const fresh: string[] = d.lines ?? [];
      if (fresh.length || this.online !== true) {
        this.lines.push(...fresh);
        if (this.lines.length > KEEP) this.lines.splice(0, this.lines.length - KEEP);
        this.online = true;
        this.setStatus(d.file);
        this.draw(fresh.length > 0);
      }
    } catch {
      if (this.online !== false) { this.online = false; this.setStatus(); this.draw(); }
    }
  }

  /** Shows the TAP chip and the log file name, or "offline". Why: the user must see if the log is live. */
  private setStatus(file?: string): void {
    const s = this.el.querySelector('#lgStatus');
    if (!s) return;
    s.innerHTML = this.online
      ? `<span class="pg-chip pg-chip-on"><i></i>TAP</span><span class="pg-iface">${esc(file || '')}</span>`
      : `<span class="pg-chip pg-chip-err"><i></i>TAP</span><span class="pg-iface">offline: no log to show</span>`;
  }

  /** Gives the raw lines that pass the filter and "warnings only". Why: draw() and copy use the same lines. */
  private shown(): string[] {
    const lvl = (l: string) => (l.includes(' ERROR [') ? 'err' : l.includes(' WARN  [') ? 'warn' : 'info');
    return this.lines.filter((l) => (!this.problemsOnly || lvl(l) !== 'info') && (!this.filter || l.toLowerCase().includes(this.filter)));
  }

  /** Copies text with a hidden textarea and execCommand. Why: the Clipboard API refuses outside a secure context. */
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
    const box = this.el.querySelector('#lgLog') as HTMLElement | null;
    if (!box) return;
    // Do not remove a selection that the user makes. New lines wait until the selection is clear.
    const sel = window.getSelection();
    if (grew && sel && !sel.isCollapsed && sel.anchorNode && box.contains(sel.anchorNode)) return;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 24;
    const lvl = (l: string) => (l.includes(' ERROR [') ? 'err' : l.includes(' WARN  [') ? 'warn' : 'info');
    const rows = this.shown();
    box.innerHTML = rows.map((l) => {
      // Split "2026-11-24T13:15:37.664Z INFO  [start] text" into time, area and text.
      const m = /^(\S+)\s+(\w+)\s+\[([^\]]*)\]\s?(.*)$/.exec(l);
      if (!m) return `<div class="lg-line">${esc(l)}</div>`;
      const t = new Date(m[1]);
      const hms = isNaN(t.getTime()) ? m[1] : t.toLocaleTimeString([], { hour12: false });
      return `<div class="lg-line lg-${lvl(l)}"><span class="lg-t" title="${esc(m[1])}">${esc(hms)}</span><span class="lg-area">${esc(m[3])}</span>${esc(m[4])}</div>`;
    }).join('');
    if (atEnd || !grew) box.scrollTop = box.scrollHeight;
  }
}
