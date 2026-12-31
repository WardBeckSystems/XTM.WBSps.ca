/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SITE UPDATE prompt: a Tap with benefits offers a newer XTM (Ward-Beck XTM console), and updates only after the user's OK.
 *
 * Why: the user asked for it (user, 2026-12-10: "JUST UPDATE ITSELF WITH THE USERS ok"; Ward-Beck-Audio-Tap#16).
 * - Only on a page that a Tap served (servedByTap()). The Tap's /api/site/update tells if its release has a newer
 *   site (the Tap checks once a day, online only, never in Local only).
 * - The prompt has three keys: Update now, Later (asks again the next day), Never ask.
 * - Update now: the Tap downloads site.zip, checks its SHA-256 and swaps its site/ (the one before is kept). The
 *   prompt shows each step, then the page reloads on the new site.
 * - A choice that the Tap does not take (refused, not confirmed, no answer) stays on the screen with the reason.
 * - Nothing updates without the click. A Tap without /api/site/update gets no prompt.
 * - The prompt uses the runtime-prompt look of src/app/no-sound.ts (pg-fix).
 *
 * Used by: src/app.ts.
 */
import { fetchConfirmed } from '../core/tap-confirm';
import { servedByTap, tapBase } from '../core/tap-base';
import { escapeMarkup } from '../core/escape-markup';

/** The answer of GET /api/site/update (apps/siteupdate status.rs json()). */
interface SiteUpdate {
  available: boolean;
  current: string;
  latest: string | null;
  notes_url: string | null;
  state: 'idle' | 'downloading' | 'verifying' | 'swapping' | 'done' | 'error';
  error: string | null;
}

/** The time between two reads while no update runs: one hour. */
const HOURLY_MILLISECONDS = 3_600_000;
/** The time between two reads while an update runs. */
const BUSY_MILLISECONDS = 1000;
/** The text of each step of an update. */
const STEP: Record<string, string> = {
  downloading: 'Downloading the new site…',
  verifying: 'Checking the download…',
  swapping: 'Putting the new site in place…',
  done: 'Done. Loading the new site…',
};


/** What the user can choose in the prompt. */
type Choice = 'now' | 'later' | 'never';
/** The words before the reason, when a choice did not run. */
const NOT_DONE: Record<Choice, string> = {
  now: 'The site was not updated',
  later: 'Later was not saved',
  never: 'Never ask was not saved',
};

/** The prompt on the page, or null. */
let element: HTMLElement | null = null;
/** The state that the prompt shows. */
let offered: SiteUpdate | null = null;
/** The timer of the next read. */
let timer: ReturnType<typeof setTimeout> | undefined;

/** Reads the state from the Tap, or null (no Tap, or a Tap without the route). Why: each read of the loop. */
async function read(): Promise<SiteUpdate | null> {
  try {
    const response = await fetch(`${tapBase()}/api/site/update`, { cache: 'no-store' });
    return response.ok ? ((await response.json()) as SiteUpdate) : null;
  } catch { return null; }
}

/** Sends one choice to the Tap: {do: now | later | never}. Gives the new state, or the reason why it did not run. */
async function send(what: Choice): Promise<SiteUpdate | string> {
  try {
    const response = await fetchConfirmed(`${tapBase()}/api/site/update`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ do: what }) });
    if (response.ok) return (await response.json()) as SiteUpdate;
    const reply = (await response.json().catch(() => null)) as { error?: string } | null;
    return reply?.error || `the Tap answered ${response.status}`;
  } catch { return 'no Audio Tap answers'; }
}

/** Removes the prompt. Why: the user chose later or never, or no newer site is known. */
function close(): void {
  element?.remove();
  element = null;
}

/** Runs a key of the prompt. A refusal keeps the offer on screen, with the reason and its keys. */
async function choose(what: Choice, offer: SiteUpdate): Promise<void> {
  element?.querySelectorAll('button').forEach((button) => (button.disabled = true));
  const reply = await send(what);
  if (typeof reply === 'string') { if (element) show(offer, `${NOT_DONE[what]}: ${reply}.`); return; }
  if (what !== 'now') { close(); return; }
  schedule(0);
  show(reply);
}

/**
 * Shows the prompt for a state: the offer with its keys, or the step of the update that runs, or the fault. `refusal`:
 * why the last key did nothing; the prompt then has a key to put it away.
 *
 * Why: one prompt for the whole update, so the user sees where it is.
 */
function show(update: SiteUpdate, refusal = ''): void {
  const busy = update.state in STEP;
  const body = busy
    ? `<p class="pg-fix-why">${escapeMarkup(STEP[update.state])}</p>`
    : `<p class="pg-fix-why">This XTM is ${escapeMarkup(update.current)}. The Tap's release has ${escapeMarkup(update.latest)}${update.notes_url ? ` (<a href="${escapeMarkup(update.notes_url)}" target="_blank" rel="noopener">what is new</a>)` : ''}.
        The Tap keeps this site, so it can go back.</p>
       ${update.state === 'error' ? `<p class="pg-fix-how">The last try failed, and this site stays: ${escapeMarkup(update.error)}</p>` : ''}
       ${refusal ? `<p class="pg-fix-how">${escapeMarkup(refusal)}</p>` : ''}
       <div class="pg-fix-actions">
         <button type="button" data-su="now">Update now</button>
         <button type="button" data-su="later">Later</button>
         <button type="button" data-su="never">Never ask</button>
         ${refusal ? '<button type="button" data-su="close">Close</button>' : ''}
       </div>`;
  offered = update;
  if (!element) {
    element = document.createElement('div');
    element.className = 'pg-fix-backdrop';
    element.addEventListener('click', (clickEvent) => {
      const key = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-su]');
      if (!key) return;
      if (key.dataset.su === 'close') close();
      else if (offered) void choose(key.dataset.su as Choice, offered);
    });
    document.body.appendChild(element);
  }
  element.innerHTML = `
    <div class="pg-fix" role="alertdialog" aria-modal="true" aria-labelledby="suTitle">
      <div class="pg-fix-kicker">Ward-Beck Audio Tap · site</div>
      <h3 id="suTitle">A newer XTM is ready</h3>
      ${body}
    </div>`;
}

/** Reads the state again after `ms`. Why: hourly while idle, each second while an update runs. */
function schedule(milliseconds: number): void {
  clearTimeout(timer);
  timer = setTimeout(() => void tick(), milliseconds);
}

/** One read: show, step on, reload at "done", or close. Why: the loop of the prompt. */
async function tick(): Promise<void> {
  const update = await read();
  if (!update) { close(); schedule(HOURLY_MILLISECONDS); return; }
  if (update.state === 'done' && element) { show(update); location.reload(); return; }
  if (update.state in STEP && update.state !== 'done') { show(update); schedule(BUSY_MILLISECONDS); return; }
  if (update.available) show(update); else close();
  schedule(HOURLY_MILLISECONDS);
}

/** Starts the prompt on a page that a Tap served: one read at load, then each hour. Why: src/app.ts calls it once. */
export function initialiseSiteUpdate(): void {
  if (!servedByTap()) return;
  void tick();
}
