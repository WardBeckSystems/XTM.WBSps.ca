/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TEST MODE key of SETTINGS (Ward-Beck-Audio-Tap#10, docs/INSTALL-PROFILES.md item 11). It is a latching key
 * under the Audio Tap rows. Lit (green): TEST MODE is on, and the Tap's test transmitters (tones on AES67, Bit
 * Spitter, batch, arpeggio, DA outputs, Discovery's wraps) can go on the wire. Out: the Tap holds them all; their
 * settings stay, and come back as they were left when the key goes in again. While they are held, Discovery announces
 * none of its wrapped streams (Audio Tap apps/discovery/src/wrap.rs `reconcile`: no SAP (Session Announcement
 * Protocol), no RAVENNA (RAVENNA audio-over-IP technology), none on NMOS (Networked Media Open Specifications)). It holds test signals only: timecode
 * and clock senders keep sending (Ward-Beck-Audio-Tap#31).
 *
 * - GET /api/profile reads `test_mode` when the key comes on screen (lazy: no poll while it is off screen).
 * - A click sends POST /api/profile {test_mode}. The Tap takes it only from this machine (loopback); otherwise the
 *   key keeps its state and says why in its tooltip.
 * - No Tap: the key is disabled, NO TAP in its tooltip.
 * - While a show is ON AIR, TEST MODE on takes two presses: the first arms the key, PRESS AGAIN (src/core/two-presses.ts).
 *
 * Why a separate file: the key is one job. Used by: src/app/settings-drawer.ts (the start-up hook of SETTINGS).
 */
import { fetchConfirmed } from '../core/tap-confirm';
import { key } from '../modules/wbs-module';
import { tapBase } from '../core/tap-base';
import { mayAct } from '../core/two-presses';

/** The tooltip of the key, by state. Why: the key carries no readout; the sentence is its title. */
const TITLE = {
  on: 'TEST MODE on: the test transmitters (tones on AES67, Bit Spitter, batch, arpeggio, DA outputs, wrapped streams) can go on the wire. Timecode and clock senders send with TEST MODE on or off. Click to hold the test transmitters.',
  off: 'TEST MODE off: the Tap holds every test transmitter off the wire (their settings stay), and Discovery announces none of its wrapped streams. Timecode and clock senders keep sending. Click to bring the test transmitters back as they were left.',
  away: 'NO TAP: start the Ward-Beck Audio Tap to switch TEST MODE',
};

/**
 * Sets the key's look and tooltip from the Tap's answer (null: no Tap).
 * Why: one place draws the three states.
 */
function show(button: HTMLButtonElement, on: boolean | null, why?: string): void {
  button.disabled = on === null;
  button.classList.toggle('active', on === true);
  button.setAttribute('aria-pressed', String(on === true));
  button.title = why ?? (on === null ? TITLE.away : on ? TITLE.on : TITLE.off);
}

/**
 * Reads `test_mode` from GET /api/profile, or null when the Tap does not answer.
 * Why: the key shows the Tap's state, never a guess.
 */
async function read(): Promise<boolean | null> {
  try {
    const response = await fetch(`${tapBase()}/api/profile`, { cache: 'no-store' });
    if (!response.ok) return null;
    return (await response.json()).test_mode === true;
  } catch {
    return null;
  }
}

/**
 * Sends POST /api/profile {test_mode: on}. Gives the new state, or the reason of a refusal.
 * Why: the click switches TEST MODE on the Tap, which saves it in tap.json.
 */
async function write(on: boolean): Promise<{ on: boolean | null; why?: string }> {
  try {
    const response = await fetchConfirmed(`${tapBase()}/api/profile`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test_mode: on }) });
    const reply = await response.json().catch(() => ({}));
    if (!response.ok) return { on: !on, why: `TEST MODE not switched: ${reply.error ?? reply.refused ?? `HTTP ${response.status}`}` };
    return { on: reply.test_mode === true };
  } catch {
    return { on: null };
  }
}

/**
 * Puts the TEST MODE key in SETTINGS, under the Audio Tap rows, and wires it.
 * Why: the user switches TEST MODE from the XTM (Ward-Beck XTM console) (docs/INSTALL-PROFILES.md: "Tap page, XTM SETTINGS").
 */
export function initialiseTestModeKey(): void {
  const anchor = document.getElementById('btnOpenMxlTab')?.closest('.drawer-row');
  if (!anchor || document.querySelector('.test-mode-key')) return;
  const row = document.createElement('div');
  row.className = 'drawer-row';
  row.style.marginBottom = '10px';
  row.innerHTML = key({ label: 'TEST MODE', className: 'test-mode-key', attributes: { style: 'width:100%;height:24px;font-size:11px' } });
  anchor.after(row);
  const button = row.querySelector<HTMLButtonElement>('.test-mode-key')!;
  show(button, null);
  const refresh = async (): Promise<void> => show(button, await read());
  // Lazy: read the Tap each time the key comes on screen, never while it is off screen.
  new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) void refresh(); }).observe(button);
  button.addEventListener('click', async (clickEvent) => {
    const was = button.classList.contains('active');
    // TEST MODE on while a show is ON AIR takes two presses (issue 400); off always takes one
    if (!was && !mayAct({ row: 'test_mode', target: 'profile/test_mode', root: row, selector: '.test-mode-key', words: 'TEST MODE ON', event: clickEvent })) return;
    const response = await write(!was);
    show(button, response.on, response.why);
  });
}
