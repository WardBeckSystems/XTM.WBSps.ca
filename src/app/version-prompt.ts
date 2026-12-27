/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * NEW VERSION, then RESTART THE TAP: a new XTM (Ward-Beck XTM console) is out → a prompt to refresh to it; after the refresh → a prompt to
 * restart the Tap, so the new page and the Tap talk again from a clean start (user, 2026-12-19: "if there is a new
 * version... it should give the user the prompt to reconnect to the tap the user should refresh to a new version and
 * be asked to restart the tap").
 *
 * - Step 1 (update-check.ts finds version.json newer than this build): NEW VERSION vX with REFRESH and LATER. LATER
 *   leaves the orange gear pulse as the reminder; the prompt comes again for the next version only.
 * - REFRESH marks the tab (sessionStorage xtm.restartTap) and reloads.
 * - Step 2 (the tab was marked, and a Tap answers): RESTART THE TAP with RESTART TAP and LATER. RESTART TAP sends
 *   POST /api/processes/upgrade: the split Tap replaces its processes one at a time and the port never closes (Tap
 *   racks/roll.rs; only from this machine). A Tap of one process answers 409: the prompt then gives the command.
 * - The look: the runtime prompts' (.pg-fix, as no-sound.ts and site-update.ts).
 *
 * Used by: update-check.ts (step 1), src/app.ts (step 2 at start).
 */
import { fetchConfirmed } from '../core/tap-confirm';
import { tapBase } from '../core/tap-base';
import { onTapVersion } from '../core/tap-version';
import { escapeMarkup } from '../core/escape-markup';

const MARK = 'xtm.restartTap';
const SEEN = 'xtm.versionPrompted';

let box: HTMLElement | null = null;
const close = (): void => { box?.remove(); box = null; };

/** Shows one prompt: its title, its words and its keys ([label, action]). */
function prompt(title: string, words: string, keys: [string, () => void][]): void {
  close();
  box = document.createElement('div');
  box.className = 'pg-fix-backdrop';
  box.innerHTML = `<div class="pg-fix" role="alertdialog" aria-modal="true" aria-labelledby="vpTitle">
      <div class="pg-fix-kicker">Ward-Beck XTM · version</div>
      <h3 id="vpTitle">${escapeMarkup(title)}</h3>
      <p class="pg-fix-why">${words}</p>
      <div class="pg-fix-actions">${keys.map(([label], keyIndex) => `<button type="button" data-vp="${keyIndex}">${escapeMarkup(label)}</button>`).join('')}</div>
    </div>`;
  box.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-vp]');
    if (key) keys[Number(key.dataset.vp)]![1]();
  });
  document.body.append(box);
  box.querySelector<HTMLButtonElement>('button')?.focus();
}

/** Step 1: a new version is out. Once per version (LATER keeps the gear's pulse). */
export function promptNewVersion(version: string): void {
  try { if (sessionStorage.getItem(SEEN) === version) return; sessionStorage.setItem(SEEN, version); } catch { /* storage blocked */ }
  const versionText = version.startsWith('v') ? version : `v${version}`;
  prompt(`NEW VERSION ${versionText}`, `This page is ${escapeMarkup(`v${__BUILD_STAMP__.replace(/^v/, '')}`)}. Refresh to load ${escapeMarkup(versionText)}; then restart the Tap, so the two start together.`, [
    ['REFRESH', () => { try { sessionStorage.setItem(MARK, '1'); } catch { /* storage blocked */ } location.reload(); }],
    ['LATER', close],
  ]);
}

/** Says one time for each page load that the installed Tap must be replaced, when it is too old for this page. */
export function initialiseReplaceTapPrompt(): void {
  let said = false;
  onTapVersion((state) => {
    if (said || !state?.alarm || !state.replace) return;
    said = true;
    prompt('REPLACE THE TAP', `${escapeMarkup(state.alarm.replace(/^REPLACE TAP: /, ''))}. Download the new Tap and install it over the old one.`, [
      ['DOWNLOAD', () => { window.open('https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest', '_blank', 'noopener'); close(); }],
      ['LATER', close],
    ]);
  });
}

/** Sends the restart and shows how it went. */
async function restartTap(): Promise<void> {
  box?.querySelectorAll('button').forEach((button) => (button.disabled = true));
  let response: Response | null = null;
  try { response = await fetchConfirmed(`${tapBase()}/api/processes/upgrade`, { method: 'POST' }); } catch { response = null; }
  if (response?.ok) {
    prompt('THE TAP IS RESTARTING', 'One process at a time; the sound and the meters carry on. The page reconnects by itself.', [['OK', close]]);
    setTimeout(close, 8000);
  } else if (response?.status === 409) {
    prompt('RESTART THE TAP BY HAND', 'This Tap runs as one process, so it cannot restart itself. On this computer run:<br><code>systemctl --user restart ward-beck-audio-tap</code>', [['DONE', close]]);
  } else if (response?.status === 403) {
    prompt('RESTART THE TAP ON ITS COMPUTER', 'Only the computer the Tap runs on can restart it. Open this page there, or run <code>systemctl --user restart ward-beck-audio-tap</code> on it.', [['OK', close]]);
  } else if (response?.status === 428) {
    const why = ((await response.json().catch(() => ({}))) as { error?: string }).error ?? 'not confirmed on the Tap';
    prompt('THE TAP DID NOT RESTART', escapeMarkup(why), [['OK', close]]);
  } else {
    prompt('NO TAP ANSWERED', 'Start the Ward-Beck Audio Tap, then refresh this page.', [['OK', close]]);
  }
}

/** Step 2, at start: after a REFRESH to a new version, ask to restart the Tap (when a Tap answers). */
export async function initialiseRestartPrompt(): Promise<void> {
  try { if (sessionStorage.getItem(MARK) !== '1') return; sessionStorage.removeItem(MARK); } catch { return; }
  try {
    const response = await fetch(`${tapBase()}/api/version`, { cache: 'no-store' });
    if (!response.ok) return;
  } catch { return; }
  prompt('RESTART THE TAP', `This page is now v${escapeMarkup(__BUILD_STAMP__.replace(/^v/, ''))}. Restart the Tap so it reconnects to the new version.`, [
    ['RESTART TAP', () => void restartTap()],
    ['LATER', close],
  ]);
}
