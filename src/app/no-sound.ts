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
 * - The commands: now, stop the other TAPs, give the PTP (Precision Time Protocol) capabilities again if they are lost, and restart the TAP.
 *   For all time: 256 clients.
 * - The prompt closes by itself when the sound comes back.
 * - The state comes from src/core/sound-status.ts (one read each 5 s while the page is visible). The sound-server face
 *   reads the same state (XTM.WBSps.ca#50). A TAP without /api/sound gets no prompt.
 *
 * Used by: src/app.ts.
 */
import { onSoundStatus, type SoundFix as Fix } from '../core/sound-status';

/** Escapes text for HTML (HyperText Markup Language). Why: the fix text goes into innerHTML. */
const escapeText = (value: unknown): string => String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
/** Gives an identity for a fix. Why: the same fix shows once, and a dismissed fix does not show again. */
const keyOf = (fix: Fix) => `${fix.title}|${(fix.options ?? []).map((option) => option.command).join('|')}`;

/** The prompt on the page, or null. */
let element: HTMLElement | null = null;
/** The fixes that the user closed with "Not now". */
const dismissed = new Set<string>();

/** Removes the prompt. Why: the sound is back, or the user closed it. */
function close(): void {
  element?.remove();
  element = null;
}

/**
 * Shows the prompt for `fix`, with a Copy key for each command. It does nothing when the same fix shows or was dismissed.
 *
 * Why: the user needs the exact commands to get the sound back.
 */
function show(fix: Fix): void {
  const key = keyOf(fix);
  if (element?.dataset.key === key || dismissed.has(key)) return;
  close();
  element = document.createElement('div');
  element.className = 'pg-fix-backdrop';
  element.dataset.key = key;
  element.innerHTML = `
    <div class="pg-fix" role="alertdialog" aria-modal="true" aria-labelledby="nsFixTitle">
      <div class="pg-fix-kicker">Ward-Beck Audio Tap · sound</div>
      <h3 id="nsFixTitle">${escapeText(fix.title)}</h3>
      <p class="pg-fix-why">${escapeText(fix.why)}</p>
      ${(fix.options ?? []).map((option, optionIndex) => `
        <div class="pg-fix-opt">
          <div class="pg-fix-opt-head"><b>${escapeText(option.label)}</b>${option.note ? `<span>${escapeText(option.note)}</span>` : ''}</div>
          <div class="pg-fix-cmd"><code>${escapeText(option.command)}</code><button type="button" data-fix-copy="${optionIndex}">Copy</button></div>
        </div>`).join('')}
      <p class="pg-fix-how">Paste it into a terminal and press Enter${fix.options?.some((option) => option.command.includes('sudo')) ? ' (it asks for your password)' : ''}.
        This closes by itself once the sound is back.</p>
      <div class="pg-fix-actions"><button type="button" data-fix-dismiss>Not now</button></div>
    </div>`;
  element.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as HTMLElement;
    const copy = target.closest<HTMLElement>('[data-fix-copy]');
    if (copy) {
      void navigator.clipboard?.writeText(fix.options?.[+copy.dataset.fixCopy!]?.command ?? '').then(() => {
        copy.textContent = 'Copied';
        setTimeout(() => (copy.textContent = 'Copy'), 1500);
      });
      return;
    }
    if (target.closest('[data-fix-dismiss]') || target === element) { dismissed.add(key); close(); }
  });
  document.body.appendChild(element);
}

/** Starts to listen to the sound-server state: a fix shows the prompt, no fix closes it. Why: src/app.ts calls it once at start-up. */
export function initialiseNoSound(): void {
  onSoundStatus((status) => {
    if (!status) return; // No TAP, or an older TAP: the views show that themselves.
    if (status.fix) show(status.fix); else close();
  });
}
