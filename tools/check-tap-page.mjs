/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests the Tap page (tap.html, src/tap/, vite.tap.config.ts; XTM.WBSps.ca#48).
 *
 *   single file  `vite build --config vite.tap.config.ts` gives dist-tap/tap.html alone, under 1.5 MB, with no link to
 *                another file and no address of another origin to load
 *   racks        the page, run in jsdom as the Tap serves it (http://127.0.0.1:8467/tap), builds the TAP rack
 *                (TX-8, ABS-16, ARP, sound server, Profile) and the CBC (Canadian Broadcasting Corporation) rack (5 checks, 4 applications)
 *   own origin   every request of the page goes to its own origin (a stub Tap), but for one plain read of the latest Tap
 *                release from GitHub (src/core/tap-version.ts); no POST without a click
 *   checks       the check rules: OK, QUIET and FAULT from the Tap's answers
 *
 * Why: the issue's acceptance ("dist-tap/tap.html under ~1.5 MB, no external requests") must stay true when a face
 * gets a new import. Nothing here goes to the live Tap on :8467: fetch is a stub.
 * Usage: node tools/check-tap-page.mjs (npm run test:tap-page). Exit 1 on any fault.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build as viteBuild } from 'vite';
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import { mkdtempSync, readdirSync, readFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { faceFaults } from './check-module-cards.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** The size budget of the single file, in bytes (the issue: "under ~1.5 MB"). */
const BUDGET = 1.5 * 1024 * 1024;
const out = mkdtempSync(join(tmpdir(), 'tap-page-'));
await viteBuild({ configFile: join(ROOT, 'vite.tap.config.ts'), root: ROOT, logLevel: 'silent', build: { outDir: out } });
const html = readFileSync(join(out, 'tap.html'), 'utf8');

test('single file: tap.html alone, under 1.5 MB, nothing to load from another file or origin', () => {
  assert.deepEqual(readdirSync(out), ['tap.html']);
  const size = statSync(join(out, 'tap.html')).size;
  assert.ok(size < BUDGET, `tap.html is ${size} bytes, the budget is ${BUDGET}`);
  assert.doesNotMatch(html, /<script[^>]+\bsrc=/i, 'a script that loads a file');
  assert.doesNotMatch(html, /<link[^>]+rel="(stylesheet|modulepreload|preload)"/i, 'a link that loads a file');
  assert.doesNotMatch(html, /@import\b/, 'a CSS @import');
  assert.doesNotMatch(html, /url\(\s*['"]?(https?:)?\/\//i, 'a CSS url() to another origin');
  assert.doesNotMatch(html, /\b(src|href)="(https?:)?\/\//i, 'an element that loads from another origin');
});

/** The stub Tap: every request of the page, and the answers. */
const calls = [];
const TAP = 'http://127.0.0.1:8467';
/** The one request to another origin: the latest Tap release (user, 2026-12-23: "any version backwards is dead"). */
const LATEST_RELEASE = 'https://api.github.com/repos/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';
const answers = {
  '/api/status': { selected_source: 'tab', sources: [1, 2, 3] },
  '/api/aoip/multicast': { sap: { listening: true, sessions: [{ session_name: 'Desk 1', multicast_ip: '239.1.1.1', port: 5004 }] }, ptp: { listening: true, clocks: [], grandmasters: [] }, sip: { listening: false, error: 'bind refused' } },
  '/api/mxl': { domains: {}, flows: [] },
  '/api/aes67': { transmitters: [{ flow_id: 'wbs-flow-a', by_id: 1, name: 'REPEATER', running: true }] },
  '/api/profile': { profile: 'full', gates: { receive: true, transmit: true, announce: true, loopback_only: false }, test_mode: true },
  '/api/version': { tap_version: '26.12.12' },
  '/api/sound': { ok: true, connected: true, clients: 20, max_clients: 64, near_limit: false, other_taps: [] },
  '/api/cbc/status': { online: false, running: false, services: {}, patterns: { video: [], audio: [] }, flows: {}, stack: { state: 'idle', log: [] } },
};

test('racks: the page builds both racks; every request goes to its own origin, and none is a POST', async () => {
  const dom = new JSDOM(html.replace(/<script type="module">[\s\S]*<\/script>/, ''), { url: `${TAP}/tap`, pretendToBeVisual: true, runScripts: 'outside-only' });
  const domWindow = dom.window;
  // jsdom has no layout: every element is on screen, and the module scripts run as one classic script.
  domWindow.IntersectionObserver = class { constructor(callback) { this.fn = callback; } observe(element) { queueMicrotask(() => this.fn([{ target: element, isIntersecting: true }])); } unobserve() {} disconnect() {} };
  domWindow.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  domWindow.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  domWindow.fetch = (url, requestOptions = {}) => {
    const requestUrl = new URL(String(url), domWindow.location.href);
    calls.push([requestOptions.method ?? 'GET', requestUrl.origin, requestUrl.pathname]);
    const body = answers[requestUrl.pathname];
    return Promise.resolve(new domWindow.Response(JSON.stringify(body ?? {}), { status: body ? 200 : 404, headers: { 'Content-Type': 'application/json' } }));
  };
  // jsdom has no fetch classes: the page's fetch hook (src/core/local-network.ts) needs them.
  Object.assign(domWindow, { Request, Response, Headers });
  // A classic script has no import.meta (vite's preload helper reads import.meta.url): the page's own address stands in.
  const code = /<script type="module">([\s\S]*)<\/script>/.exec(html)[1].replace(/\bimport\.meta\b/g, `({ url: ${JSON.stringify(`${TAP}/tap`)} })`);
  // The page's timers keep running until the window closes: close it even when an assert fails.
  try {
  domWindow.eval(code);
  await new Promise((wake) => setTimeout(wake, 300));
  const models = (rack) => [...domWindow.document.querySelectorAll(`[data-tap-rack="${rack}"] .wbs-mod:not(.rack-blank)`)]
    .filter((moduleElement) => moduleElement.style.display !== 'none' && !moduleElement.matches('.rc-arp-ch-mod, .rc-arp-tracks-mod, .rc-bsset-body *'))
    .map((moduleElement) => moduleElement.querySelector('.wbs-mod-does')?.textContent.trim() || moduleElement.querySelector('.wbs-mod-top > span:last-child')?.textContent.trim());
  // METERS sACN: the universes and fixtures of the meters as DMX (Digital Multiplex lighting control) (SUB MODULE - Meter-sACN.WBSps.ca/web, user 2026-12-19)
  assert.deepEqual(models('tap'), ['AES67 TX', 'SET', 'ARP', 'SOUND SERVER', 'PROFILE', 'METERS sACN']);
  assert.equal(domWindow.document.querySelector('[data-tap-rack="tap"] .wr-rx8'), null, 'the Tap page has no RX-8 (XTM #148)');
  assert.deepEqual(models('cbc'), ['TAP API', 'SAP', 'PTP', 'SIP', 'MXL', 'TEST GENERATOR', 'FILE PLAYER', 'WEBRTC RECEIVER', 'MXL INFO']);
  // The numbers: X701 to X705 for the checks, X and the port for the applications; each face has its card in module.json.
  const faces = [...domWindow.document.querySelectorAll('[data-tap-rack="cbc"] .wbs-mod:not(.rack-blank)')].map((moduleElement) => ({
    view: 'tap', model: moduleElement.querySelector('.wbs-mod-top > span:last-child').textContent, foot: moduleElement.querySelector('.wbs-mod-does').textContent.trim(),
    words: [...moduleElement.querySelectorAll('button, a, b, span, [data-title]')].flatMap((element) => [element.dataset.title ?? '', element.textContent.trim()]),
  }));
  assert.deepEqual(faces.map((face) => face.model), ['X702', 'X703', 'X704', 'X705', 'X701', 'X9600', 'X9602', 'X9601', 'X9699']);
  const cards = JSON.parse(readFileSync(join(ROOT, 'module.json'), 'utf8')).modules.filter((card) => card.view === 'tap').map((card) => ({ ...card, repo: 'XTM' }));
  assert.deepEqual(faceFaults(cards, faces, []), [], 'a face without a card, or a guide with a word that is not on the face');
  assert.ok(calls.length > 5, `the faces read the Tap (${calls.length} requests)`);
  const elsewhere = calls.filter((call) => call[1] !== TAP && call[1] + call[2] !== LATEST_RELEASE);
  assert.deepEqual(elsewhere, [], 'a request to another origin');
  assert.deepEqual(calls.filter((call) => call[0] !== 'GET'), [], 'a POST without a click');
  // The checks drew from the stub: SAP (Session Announcement Protocol) heard one session (OK), PTP (Precision Time Protocol) heard no clock (QUIET), SIP is a fault (dot alarm).
  const lamp = (checkName, lampKey) => domWindow.document.querySelector(`[data-chk="${checkName}"] [data-tap-lamp="${lampKey}"]`).classList.contains('on');
  assert.equal(lamp('sap', 'ok'), true);
  assert.equal(lamp('ptp', 'quiet'), true);
  assert.ok(domWindow.document.querySelector('[data-chk="sip"] .dm-alarm'), 'SIP shows the dot alarm');
  } finally { domWindow.close(); }
});

test('checks: OK, QUIET and FAULT from the answers', async () => {
  const checksBuild = await build({ input: join(ROOT, 'src', 'tap', 'cbc-checks.ts'), write: false, output: { format: 'esm' }, logLevel: 'silent', platform: 'browser' });
  const dom = new JSDOM('<!doctype html><body></body>', { url: `${TAP}/tap` });
  for (const globalName of ['window', 'document', 'localStorage', 'location', 'Node', 'HTMLElement', 'Element', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) globalThis[globalName] = dom.window[globalName];
  const { checkResults } = await import(`data:text/javascript;base64,${Buffer.from(checksBuild.output[0].code).toString('base64')}`);
  const none = checkResults(null, null, null);
  assert.deepEqual(Object.values(none).map((result) => result.state), ['bad', 'bad', 'bad', 'bad', 'bad']);
  const results = checkResults(answers['/api/status'], answers['/api/aoip/multicast'], { domains: { a: {}, b: {} }, flows: [1] });
  assert.equal(results.tap.state, 'ok');
  assert.equal(results.tap.screen, '3 SOURCES');
  // A TAP of XTM (Ward-Beck XTM console) #42 answers ?fields=source_count,selected_source: the count without the list.
  assert.equal(checkResults({ selected_source: 'tab', source_count: 7116 }, null, null).tap.screen, '7116 SOURCES');
  assert.equal(results.sap.state, 'ok');
  assert.equal(results.ptp.state, 'warn');
  assert.equal(results.sip.state, 'bad');
  assert.equal(results.sip.screen, 'bind refused');
  assert.equal(results.mxl.screen, '2 DOMAINS 1 FLOWS');
});

test.after(() => rmSync(out, { recursive: true, force: true }));
