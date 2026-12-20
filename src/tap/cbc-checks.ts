/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Tap's live checks in the CBC (Canadian Broadcasting Corporation) rack: TAP API (Application Programming Interface), SAP (Session Announcement Protocol), PTP (Precision Time Protocol), SIP and MXL (Media eXchange Layer), one face each.
 *
 * Why: the owner folded the Tap's /CBC page into the Tap page (2026-12-11, XTM.WBSps.ca#48), and the user asked for
 * a module for each check (user, 2026-12-11: "each of these needs to be a module in the rack"). Why a separate file:
 * the checks have their own read of the Tap. Used by: src/tap/main.ts.
 * - Lamps: OK (green: it found what it looks for), QUIET (yellow: it listens and hears nothing).
 * - A fault (no answer, not listening) is the yellow dot alarm on the screen; its reason is the tooltip.
 * - Keys: LOG (the Tap's log lines about the check), API (the GET it reads, in a new window), SETUP (its part of the
 *   deployment guide). TAP API has RESTART (POST /api/restart, after a confirm). PTP has FIX when the Tap gives one.
 * - The model numbers (cbc-setup.ts): the MXL check is the X701, the others X702 to X705 in the order of the page.
 * - One read of the three GETs each 5 s, only while a check face shows (lazy off screen).
 */
import { tapBase } from '../core/tap-base';
import { ShownTimer } from '../modules/visible-loop';
import { esc, lampHtml, screenHtml, setLamp, setScreen, setKey, tapCall } from './face-kit';
import { CHECKS, type Check, type CheckName } from './cbc-setup';
import { show, shown, setFix, onSheet, type PtpFix } from './cbc-sheet';

/** The poll time of the checks, in milliseconds. Why: the old /CBC page read them each 5 s. */
const POLL_MS = 5000;

/** The result of one check: its state, the screen text and the long text for the tooltip. */
interface Result { state: 'ok' | 'warn' | 'bad'; screen: string; long: string }

/** Gives the HTML (HyperText Markup Language) of the face of check `c`. Why: CbcChecks draws one for each check. */
function checkFace(c: Check): string {
  const extra = c.name === 'tap' ? `<button type="button" class="wbs-key" data-chk-key="restart" title="RESTART: tear down and build again the TAP's audio routing (POST /api/restart). The sound stops for a moment.">RESTART</button>`
    : c.name === 'ptp' ? `<button type="button" class="wbs-key" data-chk-key="fix" aria-pressed="false" disabled title="FIX: none needed">FIX</button>` : '';
  return `<section class="wbs-mod wr-tapface tap-chk" data-chk="${c.name}" aria-label="${esc(c.label)} check">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span title="${esc(c.label)}: ${esc(c.where)}">${c.model}</span></div>
    ${screenHtml('result')}
    <div class="wbs-mod-grp wr-tapface-lamps">${lampHtml('ok', 'OK')}${lampHtml('quiet', 'QUIET', 'yellow')}</div>
    <div class="wbs-mod-grp"><div class="wbs-keys wr-tapface-keys" style="--wbs-keys:2">
      <button type="button" class="wbs-key" data-chk-key="log:${c.name}" aria-pressed="false" title="LOG: the TAP's log, the lines about ${esc(c.label)}">LOG</button>
      <a class="wbs-key" href="${esc(tapBase() + c.api)}" target="_blank" rel="noopener" title="API: ${esc(c.api)} in a new window">API</a>
      <button type="button" class="wbs-key" data-chk-key="setup:${c.name}" aria-pressed="false" title="SETUP: how to set up ${esc(c.label)}">SETUP</button>
      ${extra}</div></div>
    <div class="wbs-mod-does">${esc(c.label)}</div>
  </section>`;
}

/**
 * Gives the result of each check from the three answers (null: no answer).
 *
 * Why: the same rules as the old /CBC page. Exported for the test (tools/check-tap-page.mjs).
 */
export function checkResults(status: any, multicast: any, mxl: any): Record<CheckName, Result> {
  const bad = (why: string): Result => ({ state: 'bad', screen: why, long: why });
  const r = {} as Record<CheckName, Result>;
  // source_count: a TAP of XTM (Ward-Beck XTM console)#42 or later (asked with ?fields=); an older TAP sends the whole list.
  const sources = typeof status?.source_count === 'number' ? status.source_count : (status?.sources ?? []).length;
  r.tap = status ? { state: 'ok', screen: `${sources} SOURCES`, long: `Source ${status.selected_source || 'online'}, ${sources} sources` }
    : bad('NO ANSWER');
  if (multicast) {
    const sap = multicast.sap ?? {}, ptp = multicast.ptp ?? {}, sip = multicast.sip ?? {};
    const n = (sap.sessions ?? []).length, k = (ptp.clocks ?? []).length, g = (ptp.grandmasters ?? []).length;
    r.sap = sap.listening ? { state: n ? 'ok' : 'warn', screen: `${n} HEARD`, long: `${n} session(s) heard` } : bad(sap.error || 'NOT LISTENING');
    r.ptp = ptp.listening ? { state: k ? 'ok' : 'warn', screen: `${k} CLOCKS ${g} GM`, long: `${ptp.mode || ''} · ${k} clock(s), ${g} grandmaster(s)` } : bad(ptp.error || 'NOT LISTENING');
    r.sip = sip.listening ? { state: (sip.messages ?? []).length ? 'ok' : 'warn', screen: `${(sip.messages ?? []).length} SENDERS`, long: `${(sip.messages ?? []).length} sender(s)` }
      : bad(sip.error || 'NOT LISTENING');
  } else {
    r.sap = r.ptp = r.sip = bad('TAP NOT ANSWERING');
  }
  if (mxl) {
    const n = Object.keys(mxl.domains ?? {}).length, f = (mxl.flows ?? []).length;
    r.mxl = { state: n ? 'ok' : 'warn', screen: `${n} DOMAINS ${f} FLOWS`, long: `${n} domain(s), ${f} Tap flow(s)` };
  } else r.mxl = bad('NO ANSWER');
  return r;
}

/** The check faces of one element: their HTML, keys and poll. Why: main.ts makes one in the CBC rack. */
export class CbcChecks {
  /** The faces, by check. */
  private faces = new Map<CheckName, HTMLElement>();
  /** True while the Tap gives a PTP fix. */
  private hasFix = false;

  /** Draws the five faces into `el`, connects the keys and polls while one of them shows. Why: the host makes one. */
  constructor(el: HTMLElement) {
    el.insertAdjacentHTML('beforeend', CHECKS.map(checkFace).join(''));
    const timer = new ShownTimer(POLL_MS, () => void this.probe());
    for (const c of CHECKS) {
      const f = el.querySelector<HTMLElement>(`[data-chk="${c.name}"]`)!;
      this.faces.set(c.name, f);
      timer.watch(f);
      setScreen(f, 'result', 'CHECKING');
    }
    el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-chk-key]');
      if (!b || b.disabled) return;
      const k = b.dataset.chkKey!;
      if (k === 'restart') {
        if (confirm("RESTART: tear down and build again the TAP's audio routing? The sound stops for a moment.")) {
          tapCall('/api/restart', {}).then(() => this.probe(), (err) => setScreen(this.faces.get('tap')!, 'result', '', `RESTART: ${err.message}`));
        }
        return;
      }
      show(k);
    });
    onSheet(() => this.lightKeys());
  }

  /** Lights the key of the sheet that shows. Why: a key is lit while its sheet is open (rule 14). */
  private lightKeys(): void {
    const open = shown();
    this.faces.forEach((f) => f.querySelectorAll<HTMLButtonElement>('button[data-chk-key]').forEach((b) => {
      if (b.dataset.chkKey !== 'restart') setKey(b, b.dataset.chkKey === open, b.dataset.chkKey !== 'fix' || this.hasFix);
    }));
  }

  /** Reads the three GETs and draws each check. Of /api/status only the two keys that checkResults reads (the whole is megabytes, XTM#42). Why: the poll. */
  private async probe(): Promise<void> {
    const got = (p: string) => tapCall(p).catch(() => null);
    const [status, multicast, mxl] = await Promise.all([got('/api/status?fields=source_count,selected_source'), got('/api/aoip/multicast'), got('/api/mxl')]);
    const res = checkResults(status, multicast, mxl);
    for (const c of CHECKS) {
      const f = this.faces.get(c.name)!, r = res[c.name];
      setScreen(f, 'result', r.screen, r.state === 'bad' ? `FAULT: ${r.long}` : null);
      f.querySelector('[data-tap-screen="result"]')!.setAttribute('title', `${c.label}: ${r.long}`);
      setLamp(f, 'ok', r.state === 'ok', `${c.label}: ${r.long}`);
      setLamp(f, 'quiet', r.state === 'warn', `${c.label}: ${r.long}`);
    }
    const fix: PtpFix | null = multicast?.ptp?.fix ?? null;
    setFix(fix);
    this.hasFix = !!fix;
    const fb = this.faces.get('ptp')?.querySelector<HTMLButtonElement>('[data-chk-key="fix"]');
    if (fb) fb.title = fix ? `FIX: ${fix.title}` : 'FIX: none needed';
    this.lightKeys();
  }
}
