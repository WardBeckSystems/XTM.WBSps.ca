/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TEST MODE key of SETTINGS (Ward-Beck-Audio-Tap#10, docs/INSTALL-PROFILES.md item 11). It is a latching key
 * under the Audio Tap rows. Lit (green): TEST MODE is on, and the Tap's test transmitters (tones on AES67, Bit
 * Spitter, batch, arpeggio, DA outputs, Discovery's wraps) can go on the wire. Out: the Tap holds them all; their
 * settings stay, and come back as they were left when the key goes in again.
 *
 * - GET /api/profile reads `test_mode` when the key comes on screen (lazy: no poll while it is off screen).
 * - A click sends POST /api/profile {test_mode}. The Tap takes it only from this machine (loopback); otherwise the
 *   key keeps its state and says why in its tooltip.
 * - No Tap: the key is disabled, NO TAP in its tooltip.
 *
 * Why a separate file: the key is one job. Used by: src/app/settings-drawer.ts (the start-up hook of SETTINGS).
 */
import { key } from '../modules/wbs-module';
import { tapBase } from '../core/tap-base';

/** The tooltip of the key, by state. Why: the key carries no readout; the sentence is its title. */
const TITLE = {
  on: 'TEST MODE on: the test transmitters (tones on AES67, Bit Spitter, batch, arpeggio, DA outputs, wrapped streams) can go on the wire. Click to hold them all.',
  off: 'TEST MODE off: the Tap holds every test transmitter off the wire (their settings stay). Click to bring them back as they were left.',
  away: 'NO TAP: start the Ward-Beck Audio Tap to switch TEST MODE',
};

/**
 * Sets the key's look and tooltip from the Tap's answer (null: no Tap).
 * Why: one place draws the three states.
 */
function show(btn: HTMLButtonElement, on: boolean | null, why?: string): void {
  btn.disabled = on === null;
  btn.classList.toggle('active', on === true);
  btn.setAttribute('aria-pressed', String(on === true));
  btn.title = why ?? (on === null ? TITLE.away : on ? TITLE.on : TITLE.off);
}

/**
 * Reads `test_mode` from GET /api/profile, or null when the Tap does not answer.
 * Why: the key shows the Tap's state, never a guess.
 */
async function read(): Promise<boolean | null> {
  try {
    const r = await fetch(`${tapBase()}/api/profile`, { cache: 'no-store' });
    if (!r.ok) return null;
    return (await r.json()).test_mode === true;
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
    const r = await fetch(`${tapBase()}/api/profile`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test_mode: on }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { on: !on, why: `TEST MODE not switched: ${d.error ?? d.refused ?? `HTTP ${r.status}`}` };
    return { on: d.test_mode === true };
  } catch {
    return { on: null };
  }
}

/**
 * Puts the TEST MODE key in SETTINGS, under the Audio Tap rows, and wires it.
 * Why: the user switches TEST MODE from the XTM (docs/INSTALL-PROFILES.md: "Tap page, XTM SETTINGS").
 */
export function initTestModeKey(): void {
  const anchor = document.getElementById('btnOpenMxlTab')?.closest('.drawer-row');
  if (!anchor || document.querySelector('.test-mode-key')) return;
  const row = document.createElement('div');
  row.className = 'drawer-row';
  row.style.marginBottom = '10px';
  row.innerHTML = key({ label: 'TEST MODE', cls: 'test-mode-key', attrs: { style: 'width:100%;height:24px;font-size:11px' } });
  anchor.after(row);
  const btn = row.querySelector<HTMLButtonElement>('.test-mode-key')!;
  show(btn, null);
  const refresh = async (): Promise<void> => show(btn, await read());
  // Lazy: read the Tap each time the key comes on screen, never while it is off screen.
  new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) void refresh(); }).observe(btn);
  btn.addEventListener('click', async () => {
    const was = btn.classList.contains('active');
    const r = await write(!was);
    show(btn, r.on, r.why);
  });
}
