/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// Cache-first service worker.
//
// First visit: the site is served from the network and every app file is stored on the
// user's machine (Cache Storage). Every later visit: the page is served instantly from that
// local copy, then the network copy is fetched in the background and compared with the
// stored one. If it changed, the new version is stored (and its new assets pre-fetched) and
// the page is told an update is ready; it is used on the next load.
//
// Google Drive (user, 2026-12-17): drive-files.json (written by deploy.py) names each file's copy on Drive with its
// SHA-256. A file in that list is fetched from Drive through the Drive API (Application Programming Interface) and checked; a slow, refused or wrong
// answer falls back to the site's own copy, so Drive cannot take the console down. A file stored from Drive carries
// the header X-WBS-From: drive; the page asks which (message xtm-source?) to light the gear's centre.
// The link itself (user, 2026-12-17: "indicate success and failure on the connection to remote cold storage"): every
// Drive answer is kept as the last result (ok, when, file, why it failed) and logged here once per change; the page asks
// with xtm-source? and, when the last result is over a minute old, the worker asks Drive for one file's metadata first.
// A refusal (XTM (Ward-Beck XTM console) #308): the reason is Google's own words where its answer has them (an API key that this address may not
// use, a quota), and after a failure Drive is left alone for a minute, so a refused or blocked Drive costs one request
// and not one wait for each file.

const CACHE = 'wbs-xtm-app';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
  './icon-192.png',
  './icon-512.png',
  './meter-dsp.js',
  './meter-dsp.wasm',
  './meter-processor.js',
];

const DRIVE_WAIT_MILLISECONDS = 3000;
const PROBE_AFTER_MILLISECONDS = 60_000;
let driveList = null;
/** The last answer from Drive: { ok, at, file, why }; null before the first. */
let driveLink = null;

/** Keeps the result of one Drive request, and logs it when the link changes (up, down, or another reason). */
function linkResult(ok, file, why = '') {
  const was = driveLink;
  driveLink = { ok, at: Date.now(), file, why };
  if (!was || was.ok !== ok || was.why !== why) {
    if (ok) console.info(`[WBS Drive] connected: ${file} came from Google Drive`);
    else console.warn(`[WBS Drive] FAILED: ${why} (${file}); the site's own copy is used`);
  }
}

/** True while the last answer from Drive is a failure less than a minute old: the site's own copy is used at once. */
const driveRests = () => !!driveLink && !driveLink.ok && Date.now() - driveLink.at < PROBE_AFTER_MILLISECONDS;

/** Why Google refused, in words: its own reason when the answer has one. */
async function refusalText(response) {
  let reason = '';
  try {
    const text = await response.text();
    try { reason = JSON.parse(text).error.message; } catch (_) { if (/automated queries|unusual traffic/i.test(text)) reason = 'Google took the request for automated traffic'; }
  } catch (_) { /* no body: the number alone */ }
  return `Google answered HTTP ${response.status}${reason ? `: ${String(reason).slice(0, 200)}` : ''}`;
}

/** Why a fetch to Drive failed, in words. */
const failText = (error) => (error && error.name === 'AbortError' ? `no answer in ${DRIVE_WAIT_MILLISECONDS / 1000} s` : `no connection (${(error && error.message) || error})`);

/** Asks Drive for one listed file's metadata: the link tested without downloading. */
async function probeDrive() {
  const list = await loadDriveList();
  const [relative, listed] = Object.entries(list.files)[0] || [];
  if (!listed) {
    linkResult(false, 'drive-files.json', list.why || 'no list of files on Drive');
    return;
  }
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), DRIVE_WAIT_MILLISECONDS);
  try {
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${listed.id}?fields=id,size&key=${list.key}`,
      { signal: stop.signal, credentials: 'omit', cache: 'no-store' });
    if (response.ok) linkResult(true, relative);
    else linkResult(false, relative, await refusalText(response));
  } catch (error) {
    linkResult(false, relative, failText(error));
  } finally {
    clearTimeout(timer);
  }
}

/** The list of files on Drive, read once per worker and again after a new version. Empty when there is none. */
async function loadDriveList() {
  if (!driveList) {
    driveList = fetch(new URL('./drive-files.json', self.registration.scope).href, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { why: `drive-files.json: HTTP ${response.status}` }))
      .catch((error) => ({ why: `drive-files.json: ${(error && error.message) || error}` }))
      .then((parsed) => (parsed && parsed.key && parsed.files ? parsed : { files: {}, why: (parsed && parsed.why) || 'drive-files.json has no key or files' }));
  }
  return driveList;
}

const MIME = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json',
  wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp',
  pdf: 'application/pdf', woff2: 'font/woff2', wav: 'audio/wav', mp3: 'audio/mpeg', html: 'text/html' };

const hexadecimal = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** One file from Drive, checked against its SHA-256; null when it is not on Drive or Drive fails. */
async function viaDrive(url) {
  const list = await loadDriveList();
  const relative = decodeURIComponent(url.pathname.slice(new URL('./', self.registration.scope).pathname.length));
  const listed = list.files[relative];
  if (!listed || driveRests()) return null;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), DRIVE_WAIT_MILLISECONDS);
  try {
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${listed.id}?alt=media&key=${list.key}`,
      { signal: stop.signal, credentials: 'omit' });
    clearTimeout(timer); // the wait is for the first answer; a big file may take longer to arrive
    if (!response.ok) {
      linkResult(false, relative, await refusalText(response));
      return null;
    }
    const body = await response.arrayBuffer();
    if (body.byteLength !== listed.size || hexadecimal(await crypto.subtle.digest('SHA-256', body)) !== listed.sha256) {
      linkResult(false, relative, 'the file from Drive is not the released one (size or SHA-256)');
      return null;
    }
    linkResult(true, relative);
    const type = MIME[relative.split('.').pop().toLowerCase()] || 'application/octet-stream';
    return new Response(body, { headers: { 'Content-Type': type, 'X-WBS-From': 'drive' } });
  } catch (error) {
    linkResult(false, relative, failText(error));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Fetches a file and stores it: from Drive when the list has it, else from the site. */
async function store(cache, address) {
  const href = new URL(address, self.registration.scope).href;
  const response = (await viaDrive(new URL(href))) || await fetch(new Request(href, { cache: 'reload' }));
  if (response.ok) await cache.put(href, response);
}

/** Where the page's files came from: the hashed files stored now, counted by source. */
async function source() {
  const cache = await caches.open(CACHE);
  let drive = 0, site = 0;
  for (const stored of await cache.keys()) {
    if (!isHashedAsset(new URL(stored.url))) continue;
    const response = await cache.match(stored);
    if (response && response.headers.get('X-WBS-From') === 'drive') drive++; else site++;
  }
  if (!driveLink || Date.now() - driveLink.at > PROBE_AFTER_MILLISECONDS) await probeDrive();
  return { drive, site, link: driveLink };
}

self.addEventListener('message', (event) => {
  if (event.data?.type === 'xtm-source?' && event.ports[0]) source().then((found) => event.ports[0].postMessage(found));
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then(async (opened) => {
        await Promise.all(SHELL.map((address) => store(opened, address).catch(() => {})));
        // Also store the page's own hashed script/stylesheet so the very next load works offline
        const page = await opened.match(new URL('./', self.registration.scope).href);
        if (page) {
          const html = await page.clone().text();
          // the source or href attribute of a tag, or a quoted address in an inline script: the main sheet, the tail, the critical sheet
          // and the themes are written by index.html xtmThemeCss from window.XTM_* (#45)
          const assets = [...html.matchAll(/"(\.\/assets\/[^"]+)"/g)].map((match) => match[1]);
          await Promise.all(assets.map((address) => store(opened, address).catch(() => {})));
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      // the Tap's answers stored by an older worker (up to 4 GB of /api/stream/flow bodies; audit 2026-12-20): gone
      .then(() => caches.open(CACHE))
      .then(async (cache) => Promise.all((await cache.keys()).filter((stored) => isTapCall(new URL(stored.url))).map((stored) => cache.delete(stored))))
      .then(() => self.clients.claim())
  );
});

// A call to the Tap, not a file of the site: /api/…, the rack paths /__…, and the media of MOS (Media Object Server
// protocol). The page served by the Tap (localhost:8467) has the Tap on its own origin, so without this the worker
// answered /api/stream/flow from its store: a stored stream that ended at once, so the page saw the Tap drop and come
// back, and the router flipped between its 4 channels and the full Tap (user and audit, 2026-12-20).
const isTapCall = (url) => /^\/(api|__|mos)\//.test(url.pathname) || url.pathname.includes('/api/');

const isHashedAsset = (url) => /\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.[a-z0-9]+$/.test(url.pathname);
// Only the app's own page (scope root or scope/index.html); any other page is left to the network.
const isPage = (request, url) => {
  const root = new URL('./', self.registration.scope).pathname;
  // the console in a language (/fr-CA, SUB MODULE - Rosetta.WBSps.ca/web/locales.ts) is the same page
  return url.pathname === root || url.pathname === root + 'index.html' || /^[a-z]{2,3}-[A-Za-z]{2}$/.test(url.pathname.slice(root.length));
};

async function notifyClients(message) {
  const all = await self.clients.matchAll({ type: 'window' });
  all.forEach((client) => client.postMessage(message));
}

/** Background compare: fetch the page fresh; if it differs from the stored copy, store it,
 *  pre-fetch the assets it references, drop assets no longer referenced, and notify. */
async function revalidatePage(request) {
  const cache = await caches.open(CACHE);
  const key = new URL('./', self.registration.scope).href;
  let fresh;
  try {
    fresh = await fetch(request.url, { cache: 'no-store' });
  } catch (_) {
    return; // offline: keep serving the stored copy
  }
  if (!fresh || !fresh.ok) return;
  const freshText = await fresh.clone().text();
  const stored = await cache.match(key);
  const storedText = stored ? await stored.text() : null;
  if (freshText === storedText) return; // unchanged

  const assets = [...freshText.matchAll(/"(\.\/assets\/[^"]+)"/g)].map((match) => new URL(match[1], key).href);
  driveList = null; // the new version has its own list
  await Promise.all(assets.map((address) => store(cache, address).catch(() => {})));
  for (const address of ['./meter-dsp.js', './meter-dsp.wasm', './meter-processor.js', './manifest.json']) {
    await store(cache, address).catch(() => {});
  }
  await cache.put(key, new Response(freshText, { headers: fresh.headers }));
  await cache.put(new URL('./index.html', key).href, new Response(freshText, { headers: fresh.headers }));

  // Remove hashed assets the new page no longer uses
  const keep = new Set(assets);
  for (const stored of await cache.keys()) {
    const address = new URL(stored.url);
    if (isHashedAsset(address) && !keep.has(stored.url)) await cache.delete(stored);
  }
  if (storedText !== null) notifyClients({ type: 'xtm-update-ready' });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return; // the browser checks the worker itself
  if (isTapCall(url) || (request.headers.get('accept') || '').includes('text/event-stream')) return; // the Tap, live: never from the store
  if (url.pathname.endsWith('/version.json')) return; // update check: always from the network
  if (url.pathname.endsWith('/drive-files.json')) return; // the list of files on Drive: always from the site
  if (url.pathname.includes('/samples/')) return; // the sample tracks: large, the browser's own cache keeps them

  // Page: serve stored copy at once, compare with the network in the background
  if (isPage(request, url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const key = new URL('./', self.registration.scope).href;
      const stored = await cache.match(key);
      if (stored) {
        event.waitUntil(revalidatePage(request));
        return stored;
      }
      // First visit: network, then store
      const response = await fetch(request);
      if (response.ok) {
        await cache.put(key, response.clone());
      }
      return response;
    })());
    return;
  }

  // Any other page on the site: network first, stored copy only when offline
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request)) || Response.error()));
    return;
  }

  // Everything else: cache first; on a miss, fetch and store.
  // Un-hashed files (wasm, worklet, icons) are also refreshed in the background.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request, { ignoreSearch: !isHashedAsset(url) });
    if (hit) {
      if (!isHashedAsset(url)) {
        event.waitUntil(fetch(request, { cache: 'no-store' }).then((response) => response.ok && cache.put(request, response)).catch(() => {}));
      }
      return hit;
    }
    const response = (await viaDrive(url)) || await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  })());
});
