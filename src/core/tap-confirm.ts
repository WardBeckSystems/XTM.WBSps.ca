/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * CONFIRM ON THE TAP: a POST that the Audio Tap holds until a person confirms it on the Tap's own page.
 *
 * Why: a hosted page must not stop, restart or change a Tap on its own say (Audio Tap host/src/confirm.rs). The Tap
 * answers such a POST with 428 and {confirm: {identifier, page, expires_seconds}}. This file then shows where to
 * confirm, asks GET /api/confirm/<identifier> each second, and gives the caller the answer that the route gave.
 * A Tap without confirmation, and a page that a Tap served, never answer 428: the caller sees its answer at once.
 *
 * Used by: site-update.ts, version-prompt.ts, test-mode-key.ts, tap-choice-face.ts, config-whole.ts (the restore of a
 * console file), the profile keys of WebRouter (profile-face.ts) and COMPANIONS.
 */

/** What the Tap says about a held request. */
interface Held {
  identifier: string;
  page: string;
  expires_seconds: number;
}

/** The outcome that GET /api/confirm/<identifier> gives. */
interface Outcome {
  state: 'waiting' | 'running' | 'refused' | 'done';
  status?: number;
  body?: unknown;
}

/** The time between two reads of the outcome. */
const POLL_MILLISECONDS = 1000;
/** The address a confirmation page must have: the Tap on this computer, nothing else. */
const CONFIRM_PAGE = /^http:\/\/127\.0\.0\.1:\d{1,5}\/tap\/confirm$/;

/** An answer for the caller when there is no answer of the route: it did not run, or its result is not known. */
const notRun = (why: string): Response => new Response(JSON.stringify({ error: why }), { status: 428, headers: { 'Content-Type': 'application/json' } });

/** The notice on screen. */
interface Notice {
  /** Says that the Tap has the confirmation and runs the request. */
  running: () => void;
  /** Takes the notice away and gives the focus back. */
  close: () => void;
}

/**
 * Shows where to confirm. `cancel` runs when the user stops the wait (the key, or Escape).
 * The focus moves into the notice and stays there, as in ask.ts: else Enter would send the same request again.
 */
function notice(page: string, cancel: () => void): Notice {
  if (typeof document === 'undefined') return { running: () => undefined, close: () => undefined };
  const before = document.activeElement as HTMLElement | null;
  const element = document.createElement('div');
  element.className = 'pg-fix-backdrop';
  element.innerHTML = `<div class="pg-fix" role="alertdialog" aria-modal="true" aria-label="Confirm on the Audio Tap">
      <div class="pg-fix-kicker">Ward-Beck Audio Tap</div>
      <h3>Confirm on the Tap</h3>
      <p class="pg-fix-why">The Audio Tap holds this request until you confirm it on its own page, on the computer it runs on.</p>
      <div class="pg-fix-actions"><a target="_blank" rel="noopener">Open the Tap page</a> <button type="button">Stop waiting</button></div>
    </div>`;
  const link = element.querySelector('a')!;
  const stopKey = element.querySelector('button')!;
  link.href = page;
  stopKey.addEventListener('click', cancel);
  element.addEventListener('click', (clickEvent) => clickEvent.stopPropagation());
  element.addEventListener('keydown', (keyEvent) => {
    keyEvent.stopPropagation(); // the console's keys do not act while the notice shows
    if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); cancel(); }
    else if (keyEvent.key === 'Tab') { keyEvent.preventDefault(); (document.activeElement === link ? stopKey : link).focus(); }
  });
  document.body.appendChild(element);
  link.focus();
  return {
    running: () => { element.querySelector('p')!.textContent = 'Confirmed on the Tap. The Audio Tap runs the request now.'; },
    close: () => { element.remove(); before?.focus(); },
  };
}

/**
 * Asks for the outcome until there is one or the user stops the wait. A request that waits expires; a request that
 * runs does not: each "running" answer starts the time again, so only a Tap that stays silent ends that wait.
 */
async function outcomeOf(address: URL, held: Held, pollMilliseconds: number): Promise<Response> {
  let stopped = false;
  let running = false;
  const shown = notice(held.page, () => { stopped = true; });
  try {
    const lifeMilliseconds = held.expires_seconds * 1000;
    let end = Date.now() + lifeMilliseconds;
    while (!stopped && Date.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, pollMilliseconds));
      let response: Response;
      // a Tap that restarts does not answer for a moment
      try { response = await fetch(address, { cache: 'no-store' }); } catch { continue; }
      if (response.status === 404) return notRun('the Tap no longer knows this request: check what it did');
      if (!response.ok) continue;
      const outcome = await response.json() as Outcome;
      if (outcome.state === 'refused') return notRun('refused on the Tap');
      if (outcome.state === 'done') return new Response(JSON.stringify(outcome.body ?? null), { status: outcome.status ?? 200, headers: { 'Content-Type': 'application/json' } });
      if (outcome.state === 'running') {
        running = true;
        end = Date.now() + lifeMilliseconds;
        shown.running();
      }
    }
    if (running) return notRun('confirmed on the Tap, but no result yet: check what it did there');
    return notRun(stopped ? 'not confirmed yet: it still waits on the Tap page' : 'not confirmed in time');
  } finally {
    shown.close();
  }
}

/** fetch() for a POST that the Tap may hold. Gives the route's own answer, or 428 with `error` when there is none. */
export async function fetchConfirmed(url: string, request: RequestInit, pollMilliseconds = POLL_MILLISECONDS): Promise<Response> {
  const response = await fetch(url, request);
  if (response.status !== 428) return response;
  const held = ((await response.clone().json().catch(() => ({}))) as { confirm?: Held }).confirm;
  if (!held || !CONFIRM_PAGE.test(held.page) || !/^[0-9a-f]{32}$/.test(held.identifier)) return response;
  const base = typeof location === 'undefined' ? undefined : location.href;
  return outcomeOf(new URL(`/api/confirm/${held.identifier}`, new URL(url, base)), held, pollMilliseconds);
}
