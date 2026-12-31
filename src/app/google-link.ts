/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The lamp in the centre of the footer gear: where did this page's files come from? Green = Google Drive, red = the
 * backup: the site itself (user, 2026-12-17).
 *
 * How: deploy.py puts each release on Drive, and drive-files.json tells sw.js where each file is; sw.js stores a file
 * from Drive with the header X-WBS-From: drive. The page asks sw.js (message xtm-source?) how many came from each.
 * No worker yet (the first visit) or no file from Drive: red.
 * The Tap's own copy (localhost, a LAN (Local Area Network) address) uses neither: no lamp.
 * The connection to Drive, the remote cold storage (user, 2026-12-17: "indicate success and failure"): sw.js keeps the
 * last answer from Drive (and tests the link when it is over a minute old). The lamp follows that answer: green when
 * Drive answered, red when it failed; the gear's title says why, and the browser's console logs each change.
 * The same in plain words (XTM (Ward-Beck XTM console) #308): SETTINGS shows one line under the version, `sourceWords`,
 * so that a refusal by Google can be read without the pointer or the browser's console.
 * Used by: src/app.ts, src/app/settings-modules.ts.
 */

const CHECK_MILLISECONDS = 60_000;

/** The public addresses only: a name with a dot that is not an IP (Internet Protocol) address or a .local name. */
const PUBLIC_HOST = /^(?!.*\.local$)(?=.*[a-z])[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

type Link = { ok: boolean; at: number; file: string; why: string };
type Source = { drive: number; site: number; link?: Link | null };

/** Asks the service worker how many of the page's files came from Drive and how many from the site. */
function askWorker(): Promise<Source | null> {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return Promise.resolve(null);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 3000);
    channel.port1.onmessage = (messageEvent) => { clearTimeout(timer); resolve(messageEvent.data as Source); };
    worker.postMessage({ type: 'xtm-source?' }, [channel.port2]);
  });
}

/** The line of SETTINGS, and its listeners. Empty on the Tap's own copy, which uses neither Drive nor the site. */
let words = '';
const wordListeners = new Set<() => void>();
/** Gives where the files of this page came from, in plain words; empty when the question does not apply. */
export const sourceWords = (): string => words;
/** Calls `listener` when the words change. */
export const onSourceWords = (listener: () => void): void => { wordListeners.add(listener); };

/** The plain words of one state. `why`: the reason of the service worker, when Drive did not give the files. */
export function wordsOf(google: boolean, why = ''): string {
  if (google) return 'FILES: FROM GOOGLE DRIVE';
  if (!why) return 'FILES: FROM THIS SITE. NONE CAME FROM GOOGLE DRIVE';
  if (/no service worker/.test(why)) return 'FILES: FROM THIS SITE. FIRST VISIT: GOOGLE DRIVE IS ASKED ON THE NEXT ONE';
  if (/no key or files|no list of files/.test(why)) return 'FILES: FROM THIS SITE. THIS BUILD HAS NO COPY ON GOOGLE DRIVE';
  if (/^Google answered/.test(why)) return `FILES: FROM THIS SITE. GOOGLE DRIVE REFUSED: ${why.replace(/^Google answered /, '')}`;
  return `FILES: FROM THIS SITE. GOOGLE DRIVE FAILED: ${why}`;
}

/** Lights the lamp, and says the state in the gear's title, its accessible name and the line of SETTINGS (not by colour only). */
function showSource(google: boolean, why = ''): void {
  const now = wordsOf(google, why);
  if (now !== words) { words = now; wordListeners.forEach((listener) => listener()); }
  document.body.classList.toggle('from-google', google);
  document.body.classList.toggle('from-site', !google);
  const button = document.getElementById('btnOpenSettings');
  if (!button) return;
  const say = google ? 'served from Google Drive' : `served from the site (backup)${why ? `: Google Drive failed, ${why}` : ''}`;
  button.setAttribute('aria-label', `Buckets and settings. This page is ${say}`);
  // the update notice owns the title once it shows (update-check.ts)
  if (!button.classList.contains('has-update')) button.title = `Buckets & Settings - ${say}`;
}

/** Starts the lamp: at the start, when the worker takes the page, and each minute. src/app.ts calls it once. */
export function initialiseGoogleLink(): void {
  // A global test function, as testUpdatePulse: it shows either state at any time.
  (window as any).testGoogleLink = showSource;
  if (!PUBLIC_HOST.test(location.hostname)) return;

  let last = '';
  const check = async () => {
    const source = await askWorker();
    const link = source?.link;
    // the connection's last answer decides; with none yet, where the stored files came from
    const google = link ? link.ok : !!source && source.drive > 0;
    const why = link && !link.ok ? link.why : !source ? 'no service worker yet' : '';
    showSource(google, why);
    const now = google ? 'ok' : why;
    if (now !== last) {
      last = now;
      if (google) console.info('[WBS Drive] connected: the XTM is served from Google Drive');
      else console.warn(`[WBS Drive] not connected: ${why || 'no file came from Google Drive'}; the site's copy is used`);
    }
  };
  void check();
  navigator.serviceWorker?.addEventListener('controllerchange', () => void check());
  navigator.serviceWorker?.addEventListener('message', (messageEvent) => { if (messageEvent.data?.type === 'xtm-update-ready') void check(); });
  setInterval(() => { if (document.visibilityState === 'visible') void check(); }, CHECK_MILLISECONDS);
}
