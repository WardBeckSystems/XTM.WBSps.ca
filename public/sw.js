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
// SHA-256. A file in that list is fetched from Drive through the Drive API and checked; a slow, refused or wrong
// answer falls back to the site's own copy, so Drive cannot take the console down. A file stored from Drive carries
// the header X-WBS-From: drive; the page asks which (message xtm-source?) to light the gear's centre.
// The link itself (user, 2026-12-17: "indicate success and failure on the connection to remote cold storage"): every
// Drive answer is kept as the last result (ok, when, file, why it failed) and logged here once per change; the page asks
// with xtm-source? and, when the last result is over a minute old, the worker asks Drive for one file's metadata first.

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

const DRIVE_WAIT_MS = 3000;
const PROBE_AFTER_MS = 60_000;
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

/** Why a fetch to Drive failed, in words. */
const failText = (e) => (e && e.name === 'AbortError' ? `no answer in ${DRIVE_WAIT_MS / 1000} s` : `no connection (${(e && e.message) || e})`);

/** Asks Drive for one listed file's metadata: the link tested without downloading. */
async function probeDrive() {
  const list = await loadDriveList();
  const [rel, f] = Object.entries(list.files)[0] || [];
  if (!f) {
    linkResult(false, 'drive-files.json', list.why || 'no list of files on Drive');
    return;
  }
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), DRIVE_WAIT_MS);
  try {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}?fields=id,size&key=${list.key}`,
      { signal: stop.signal, credentials: 'omit', cache: 'no-store' });
    if (r.ok) linkResult(true, rel);
    else linkResult(false, rel, `Google answered HTTP ${r.status}`);
  } catch (e) {
    linkResult(false, rel, failText(e));
  } finally {
    clearTimeout(timer);
  }
}

/** The list of files on Drive, read once per worker and again after a new version. Empty when there is none. */
async function loadDriveList() {
  if (!driveList) {
    driveList = fetch(new URL('./drive-files.json', self.registration.scope).href, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { why: `drive-files.json: HTTP ${r.status}` }))
      .catch((e) => ({ why: `drive-files.json: ${(e && e.message) || e}` }))
      .then((j) => (j && j.key && j.files ? j : { files: {}, why: (j && j.why) || 'drive-files.json has no key or files' }));
  }
  return driveList;
}

const MIME = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json',
  wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp',
  pdf: 'application/pdf', woff2: 'font/woff2', wav: 'audio/wav', mp3: 'audio/mpeg', html: 'text/html' };

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** One file from Drive, checked against its SHA-256; null when it is not on Drive or Drive fails. */
async function viaDrive(url) {
  const list = await loadDriveList();
  const rel = decodeURIComponent(url.pathname.slice(new URL('./', self.registration.scope).pathname.length));
  const f = list.files[rel];
  if (!f) return null;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), DRIVE_WAIT_MS);
  try {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media&key=${list.key}`,
      { signal: stop.signal, credentials: 'omit' });
    clearTimeout(timer); // the wait is for the first answer; a big file may take longer to arrive
    if (!r.ok) {
      linkResult(false, rel, `Google answered HTTP ${r.status}`);
      return null;
    }
    const body = await r.arrayBuffer();
    if (body.byteLength !== f.size || hex(await crypto.subtle.digest('SHA-256', body)) !== f.sha256) {
      linkResult(false, rel, 'the file from Drive is not the released one (size or SHA-256)');
      return null;
    }
    linkResult(true, rel);
    const type = MIME[rel.split('.').pop().toLowerCase()] || 'application/octet-stream';
    return new Response(body, { headers: { 'Content-Type': type, 'X-WBS-From': 'drive' } });
  } catch (e) {
    linkResult(false, rel, failText(e));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Fetches a file and stores it: from Drive when the list has it, else from the site. */
async function store(cache, u) {
  const href = new URL(u, self.registration.scope).href;
  const res = (await viaDrive(new URL(href))) || await fetch(new Request(href, { cache: 'reload' }));
  if (res.ok) await cache.put(href, res);
}

/** Where the page's files came from: the hashed files stored now, counted by source. */
async function source() {
  const cache = await caches.open(CACHE);
  let drive = 0, site = 0;
  for (const r of await cache.keys()) {
    if (!isHashedAsset(new URL(r.url))) continue;
    const res = await cache.match(r);
    if (res && res.headers.get('X-WBS-From') === 'drive') drive++; else site++;
  }
  if (!driveLink || Date.now() - driveLink.at > PROBE_AFTER_MS) await probeDrive();
  return { drive, site, link: driveLink };
}

self.addEventListener('message', (event) => {
  if (event.data?.type === 'xtm-source?' && event.ports[0]) source().then((s) => event.ports[0].postMessage(s));
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then(async (c) => {
        await Promise.all(SHELL.map((u) => store(c, u).catch(() => {})));
        // Also store the page's own hashed script/stylesheet so the very next load works offline
        const page = await c.match(new URL('./', self.registration.scope).href);
        if (page) {
          const html = await page.clone().text();
          // a src= or href=, or a quoted address in an inline script: the main sheet, the tail, the critical sheet
          // and the themes are written by index.html xtmThemeCss from window.XTM_* (#45)
          const assets = [...html.matchAll(/"(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
          await Promise.all(assets.map((u) => store(c, u).catch(() => {})));
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      // the Tap's answers stored by an older worker (up to 4 GB of /api/stream/flow bodies; audit 2026-12-20): gone
      .then(() => caches.open(CACHE))
      .then(async (cache) => Promise.all((await cache.keys()).filter((r) => isTapCall(new URL(r.url))).map((r) => cache.delete(r))))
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
const isPage = (req, url) => {
  const root = new URL('./', self.registration.scope).pathname;
  // the console in a language (/fr-CA, Rosetta.WBSps.ca/web/locales.ts) is the same page
  return url.pathname === root || url.pathname === root + 'index.html' || /^[a-z]{2,3}-[A-Za-z]{2}$/.test(url.pathname.slice(root.length));
};

async function notifyClients(msg) {
  const all = await self.clients.matchAll({ type: 'window' });
  all.forEach((c) => c.postMessage(msg));
}

/** Background compare: fetch the page fresh; if it differs from the stored copy, store it,
 *  pre-fetch the assets it references, drop assets no longer referenced, and notify. */
async function revalidatePage(req) {
  const cache = await caches.open(CACHE);
  const key = new URL('./', self.registration.scope).href;
  let fresh;
  try {
    fresh = await fetch(req.url, { cache: 'no-store' });
  } catch (_) {
    return; // offline: keep serving the stored copy
  }
  if (!fresh || !fresh.ok) return;
  const freshText = await fresh.clone().text();
  const stored = await cache.match(key);
  const storedText = stored ? await stored.text() : null;
  if (freshText === storedText) return; // unchanged

  const assets = [...freshText.matchAll(/"(\.\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], key).href);
  driveList = null; // the new version has its own list
  await Promise.all(assets.map((u) => store(cache, u).catch(() => {})));
  for (const u of ['./meter-dsp.js', './meter-dsp.wasm', './meter-processor.js', './manifest.json']) {
    await store(cache, u).catch(() => {});
  }
  await cache.put(key, new Response(freshText, { headers: fresh.headers }));
  await cache.put(new URL('./index.html', key).href, new Response(freshText, { headers: fresh.headers }));

  // Remove hashed assets the new page no longer uses
  const keep = new Set(assets);
  for (const r of await cache.keys()) {
    const u = new URL(r.url);
    if (isHashedAsset(u) && !keep.has(r.url)) await cache.delete(r);
  }
  if (storedText !== null) notifyClients({ type: 'xtm-update-ready' });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return; // the browser checks the worker itself
  if (isTapCall(url) || (req.headers.get('accept') || '').includes('text/event-stream')) return; // the Tap, live: never from the store
  if (url.pathname.endsWith('/version.json')) return; // update check: always from the network
  if (url.pathname.endsWith('/drive-files.json')) return; // the list of files on Drive: always from the site

  // Page: serve stored copy at once, compare with the network in the background
  if (isPage(req, url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const key = new URL('./', self.registration.scope).href;
      const stored = await cache.match(key);
      if (stored) {
        event.waitUntil(revalidatePage(req));
        return stored;
      }
      // First visit: network, then store
      const res = await fetch(req);
      if (res.ok) {
        await cache.put(key, res.clone());
      }
      return res;
    })());
    return;
  }

  // Any other page on the site: network first, stored copy only when offline
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => (await caches.match(req)) || Response.error()));
    return;
  }

  // Everything else: cache first; on a miss, fetch and store.
  // Un-hashed files (wasm, worklet, icons) are also refreshed in the background.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: !isHashedAsset(url) });
    if (hit) {
      if (!isHashedAsset(url)) {
        event.waitUntil(fetch(req, { cache: 'no-store' }).then((r) => r.ok && cache.put(req, r)).catch(() => {}));
      }
      return hit;
    }
    const res = (await viaDrive(url)) || await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  })());
});
