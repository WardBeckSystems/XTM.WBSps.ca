/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The NO SOUND prompt.
 *
 * Why: the user asked for it (user, 2026-12-06: "i had no audio and doing this cleaned it up … maybe this should be
 * a no sound???").
 * - The TAP's /api/sound tells if the TAP can connect to the sound server. PipeWire's PulseAudio accepts 64 clients.
 *   Old TAPs that still run can use all of them, and then the server refuses the TAP.
 * - When the TAP cannot connect, or the server is almost full, this file shows the fix as the Timing tab does
 *   (pg-fix): the reason, the commands and a Copy key.
 * - The commands: now, stop the other TAPs, give the PTP capabilities again if they are lost, and restart the TAP.
 *   For all time: 256 clients.
 * - The prompt closes by itself when the sound comes back.
 * - The file asks each 5 s while the page is visible. A TAP without /api/sound gets no prompt.
 *
 * Used by: src/app.ts.
 */

/** The address of the TAP. Why: /api/sound is on the local TAP. */
import { tapBase } from '../core/tap-base';
const DAEMON = tapBase();
/** The time between two checks, in ms. */
const EVERY_MS = 5000;

/** The fix that /api/sound sends: a title, the reason and the command options. Why: the prompt shows this shape. */
interface Fix { title: string; why: string; options?: { label: string; note?: string; command: string }[] }

/** Escapes text for HTML. Why: the fix text goes into innerHTML. */
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Gives an identity for a fix. Why: the same fix shows once, and a dismissed fix does not show again. */
const keyOf = (f: Fix) => `${f.title}|${(f.options ?? []).map((o) => o.command).join('|')}`;

/** The prompt on the page, or null. */
let el: HTMLElement | null = null;
/** The fixes that the user closed with "Not now". */
const dismissed = new Set<string>();

/** Removes the prompt. Why: the sound is back, or the user closed it. */
function close(): void {
  el?.remove();
  el = null;
}

/**
 * Shows the prompt for `fix`, with a Copy key for each command. It does nothing when the same fix shows or was dismissed.
 *
 * Why: the user needs the exact commands to get the sound back.
 */
function show(fix: Fix): void {
  const key = keyOf(fix);
  if (el?.dataset.key === key || dismissed.has(key)) return;
  close();
  el = document.createElement('div');
  el.className = 'pg-fix-backdrop';
  el.dataset.key = key;
  el.innerHTML = `
    <div class="pg-fix" role="alertdialog" aria-modal="true" aria-labelledby="nsFixTitle">
      <div class="pg-fix-kicker">Ward-Beck Audio Tap · sound</div>
      <h3 id="nsFixTitle">${esc(fix.title)}</h3>
      <p class="pg-fix-why">${esc(fix.why)}</p>
      ${(fix.options ?? []).map((o, i) => `
        <div class="pg-fix-opt">
          <div class="pg-fix-opt-head"><b>${esc(o.label)}</b>${o.note ? `<span>${esc(o.note)}</span>` : ''}</div>
          <div class="pg-fix-cmd"><code>${esc(o.command)}</code><button type="button" data-fix-copy="${i}">Copy</button></div>
        </div>`).join('')}
      <p class="pg-fix-how">Paste it into a terminal and press Enter${fix.options?.some((o) => o.command.includes('sudo')) ? ' (it asks for your password)' : ''}.
        This closes by itself once the sound is back.</p>
      <div class="pg-fix-actions"><button type="button" data-fix-dismiss>Not now</button></div>
    </div>`;
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const copy = t.closest<HTMLElement>('[data-fix-copy]');
    if (copy) {
      void navigator.clipboard?.writeText(fix.options?.[+copy.dataset.fixCopy!]?.command ?? '').then(() => {
        copy.textContent = 'Copied';
        setTimeout(() => (copy.textContent = 'Copy'), 1500);
      });
      return;
    }
    if (t.closest('[data-fix-dismiss]') || t === el) { dismissed.add(key); close(); }
  });
  document.body.appendChild(el);
}

/** Reads /api/sound once and shows or closes the prompt. Why: the timer and the visibility change call it. */
async function check(): Promise<void> {
  if (document.hidden) return;
  try {
    const r = await fetch(`${DAEMON}/api/sound`, { cache: 'no-store' });
    if (!r.ok) return; // An older TAP: no prompt.
    const s = await r.json();
    if (s?.fix) show(s.fix as Fix); else close();
  } catch {
    // No TAP: the views show that themselves.
  }
}

/** Starts the checks: now, each 5 s, and when the page becomes visible. Why: src/app.ts calls it once at start-up. */
export function initNoSound(): void {
  void check();
  window.setInterval(() => void check(), EVERY_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check(); });
}
