/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Google link: is the site's Google Drive folder open to this visitor? The footer gear shows it: grey = attached,
 * red = not connected (user, 2026-12-17).
 *
 * How: it loads a 16 px picture from the folder. A private folder, a blocked Google or no internet all give an error.
 * Why a picture: Google refuses a Drive file to fetch(), but not to <img>.
 * The Tap's own copy (localhost, a LAN address) makes no request to Google; its gear keeps the grey.
 * Used by: src/app.ts.
 */

/** xtm-attached.png, in the Drive folder "WEBSITE - XTM - CORE". */
const MARKER_ID = '1xIE1e-pPuwtbiPV_ZOcLEwtUlpHshr5F';
const CHECK_MS = 5 * 60_000;
const TIMEOUT_MS = 10_000;
const RETRY_MS = 4_000;

/** The public addresses only: a name with a dot that is not an IP address or a .local name. */
const PUBLIC_HOST = /^(?!.*\.local$)(?=.*[a-z])[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

function loadMarker(): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const done = (ok: boolean) => { clearTimeout(timer); img.onload = img.onerror = null; resolve(ok); };
    const timer = setTimeout(() => done(false), TIMEOUT_MS);
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.referrerPolicy = 'no-referrer';
    img.src = `https://lh3.googleusercontent.com/d/${MARKER_ID}=w16?t=${Date.now()}`;
  });
}

/** Colours the gear, and says the state in its title and its accessible name (not by colour only). */
function showGoogleLink(attached: boolean): void {
  document.body.classList.toggle('google-off', !attached);
  const btn = document.getElementById('btnOpenSettings');
  if (!btn) return;
  btn.setAttribute('aria-label', attached ? 'Views and settings' : 'Views and settings. Google Drive not connected');
  // the update notice owns the title once it shows (update-check.ts)
  if (!btn.classList.contains('has-update')) btn.title = `Views & Settings - Google Drive ${attached ? 'attached' : 'not connected'}`;
}

/** Starts the check: at the start, each 5 minutes, and when the network comes or goes. src/app.ts calls it once. */
export function initGoogleLink(): void {
  // A global test function, as testUpdatePulse: it shows either state at any time.
  (window as any).testGoogleLink = showGoogleLink;
  if (!PUBLIC_HOST.test(location.hostname)) return;

  let busy = false;
  const check = async () => {
    if (busy) return;
    busy = true;
    // a second try before red: Google now and then refuses one request (429)
    let ok = await loadMarker();
    if (!ok) { await new Promise((r) => setTimeout(r, RETRY_MS)); ok = await loadMarker(); }
    busy = false;
    showGoogleLink(ok);
  };
  void check();
  setInterval(() => { if (document.visibilityState === 'visible') void check(); }, CHECK_MS);
  window.addEventListener('online', () => void check());
  window.addEventListener('offline', () => showGoogleLink(false));
}
