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
import { lampHtml, screenHtml, setLamp, setScreen, setKey, tapCall } from './face-kit';
import { CHECKS, type Check, type CheckName } from './cbc-setup';
import { show, shown, setFix, onSheet, type PtpFix } from './cbc-sheet';
import { ask } from '../app/ask';
import { escapeMarkup } from '../core/escape-markup';

/** The poll time of the checks, in milliseconds. Why: the old /CBC page read them each 5 s. */
const POLL_MILLISECONDS = 5000;

/** The result of one check: its state, the screen text and the long text for the tooltip. */
interface Result { state: 'ok' | 'warn' | 'bad'; screen: string; long: string }

/** Gives the HTML (HyperText Markup Language) of the face of check `c`. Why: CbcChecks draws one for each check. */
function checkFace(check: Check): string {
  const extra = check.name === 'tap' ? `<button type="button" class="wbs-key" data-chk-key="restart" title="RESTART: tear down and build again the TAP's audio routing (POST /api/restart). The sound stops for a moment.">RESTART</button>`
    : check.name === 'ptp' ? `<button type="button" class="wbs-key" data-chk-key="fix" aria-pressed="false" disabled title="FIX: none needed">FIX</button>` : '';
  return `<section class="wbs-mod wr-tapface tap-chk" data-chk="${check.name}" aria-label="${escapeMarkup(check.label)} check">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span title="${escapeMarkup(check.label)}: ${escapeMarkup(check.where)}">${check.model}</span></div>
    ${screenHtml('result')}
    <div class="wbs-mod-grp wr-tapface-lamps">${lampHtml('ok', 'OK')}${lampHtml('quiet', 'QUIET', 'yellow')}</div>
    <div class="wbs-mod-grp"><div class="wbs-keys wr-tapface-keys" style="--wbs-keys:2">
      <button type="button" class="wbs-key" data-chk-key="log:${check.name}" aria-pressed="false" title="LOG: the TAP's log, the lines about ${escapeMarkup(check.label)}">LOG</button>
      <a class="wbs-key" href="${escapeMarkup(tapBase() + check.api)}" target="_blank" rel="noopener" title="API: ${escapeMarkup(check.api)} in a new window">API</a>
      <button type="button" class="wbs-key" data-chk-key="setup:${check.name}" aria-pressed="false" title="SETUP: how to set up ${escapeMarkup(check.label)}">SETUP</button>
      ${extra}</div></div>
    <div class="wbs-mod-does">${escapeMarkup(check.label)}</div>
  </section>`;
}

/**
 * Gives the result of each check from the three answers (null: no answer).
 *
 * Why: the same rules as the old /CBC page. Exported for the test (tools/check-tap-page.mjs).
 */
export function checkResults(status: any, multicast: any, mxl: any): Record<CheckName, Result> {
  const bad = (why: string): Result => ({ state: 'bad', screen: why, long: why });
  const results = {} as Record<CheckName, Result>;
  // source_count: a TAP of XTM (Ward-Beck XTM console)#42 or later (asked with ?fields=); an older TAP sends the whole list.
  const sources = typeof status?.source_count === 'number' ? status.source_count : (status?.sources ?? []).length;
  results.tap = status ? { state: 'ok', screen: `${sources} SOURCES`, long: `Source ${status.selected_source || 'online'}, ${sources} sources` }
    : bad('NO ANSWER');
  if (multicast) {
    const sap = multicast.sap ?? {}, ptp = multicast.ptp ?? {}, sip = multicast.sip ?? {};
    const sessionCount = (sap.sessions ?? []).length, clockCount = (ptp.clocks ?? []).length, grandmasterCount = (ptp.grandmasters ?? []).length;
    results.sap = sap.listening ? { state: sessionCount ? 'ok' : 'warn', screen: `${sessionCount} HEARD`, long: `${sessionCount} session(s) heard` } : bad(sap.error || 'NOT LISTENING');
    results.ptp = ptp.listening ? { state: clockCount ? 'ok' : 'warn', screen: `${clockCount} CLOCKS ${grandmasterCount} GM`, long: `${ptp.mode || ''} · ${clockCount} clock(s), ${grandmasterCount} grandmaster(s)` } : bad(ptp.error || 'NOT LISTENING');
    results.sip = sip.listening ? { state: (sip.messages ?? []).length ? 'ok' : 'warn', screen: `${(sip.messages ?? []).length} SENDERS`, long: `${(sip.messages ?? []).length} sender(s)` }
      : bad(sip.error || 'NOT LISTENING');
  } else {
    results.sap = results.ptp = results.sip = bad('TAP NOT ANSWERING');
  }
  if (mxl) {
    const domainCount = Object.keys(mxl.domains ?? {}).length, flowCount = (mxl.flows ?? []).length;
    results.mxl = { state: domainCount ? 'ok' : 'warn', screen: `${domainCount} DOMAINS ${flowCount} FLOWS`, long: `${domainCount} domain(s), ${flowCount} Tap flow(s)` };
  } else results.mxl = bad('NO ANSWER');
  return results;
}

/** The check faces of one element: their HTML, keys and poll. Why: main.ts makes one in the CBC rack. */
export class CbcChecks {
  /** The faces, by check. */
  private faces = new Map<CheckName, HTMLElement>();
  /** True while the Tap gives a PTP fix. */
  private hasFix = false;

  /** Draws the five faces into `el`, connects the keys and polls while one of them shows. Why: the host makes one. */
  constructor(element: HTMLElement) {
    element.insertAdjacentHTML('beforeend', CHECKS.map(checkFace).join(''));
    const timer = new ShownTimer(POLL_MILLISECONDS, () => void this.probe());
    for (const check of CHECKS) {
      const face = element.querySelector<HTMLElement>(`[data-chk="${check.name}"]`)!;
      this.faces.set(check.name, face);
      timer.watch(face);
      setScreen(face, 'result', 'CHECKING');
    }
    element.addEventListener('click', (clickEvent) => {
      const button = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('button[data-chk-key]');
      if (!button || button.disabled) return;
      const key = button.dataset.chkKey!;
      if (key === 'restart') {
        void ask("RESTART: tear down and build again the TAP's audio routing? The sound stops for a moment.", 'RESTART').then((yes) => {
          if (yes) tapCall('/api/restart', {}).then(() => this.probe(), (restartError) => setScreen(this.faces.get('tap')!, 'result', '', `RESTART: ${restartError.message}`));
        });
        return;
      }
      show(key);
    });
    onSheet(() => this.lightKeys());
  }

  /** Lights the key of the sheet that shows. Why: a key is lit while its sheet is open (rule 14). */
  private lightKeys(): void {
    const open = shown();
    this.faces.forEach((face) => face.querySelectorAll<HTMLButtonElement>('button[data-chk-key]').forEach((button) => {
      if (button.dataset.chkKey !== 'restart') setKey(button, button.dataset.chkKey === open, button.dataset.chkKey !== 'fix' || this.hasFix);
    }));
  }

  /** Reads the three GETs and draws each check. Of /api/status only the two keys that checkResults reads (the whole is megabytes, XTM#42). Why: the poll. */
  private async probe(): Promise<void> {
    const got = (path: string) => tapCall(path).catch(() => null);
    const [status, multicast, mxl] = await Promise.all([got('/api/status?fields=source_count,selected_source'), got('/api/aoip/multicast'), got('/api/mxl')]);
    const results = checkResults(status, multicast, mxl);
    for (const check of CHECKS) {
      const face = this.faces.get(check.name)!, result = results[check.name];
      setScreen(face, 'result', result.screen, result.state === 'bad' ? `FAULT: ${result.long}` : null);
      face.querySelector('[data-tap-screen="result"]')!.setAttribute('title', `${check.label}: ${result.long}`);
      setLamp(face, 'ok', result.state === 'ok', `${check.label}: ${result.long}`);
      setLamp(face, 'quiet', result.state === 'warn', `${check.label}: ${result.long}`);
    }
    const fix: PtpFix | null = multicast?.ptp?.fix ?? null;
    setFix(fix);
    this.hasFix = !!fix;
    const fixButton = this.faces.get('ptp')?.querySelector<HTMLButtonElement>('[data-chk-key="fix"]');
    if (fixButton) fixButton.title = fix ? `FIX: ${fix.title}` : 'FIX: none needed';
    this.lightKeys();
  }
}
