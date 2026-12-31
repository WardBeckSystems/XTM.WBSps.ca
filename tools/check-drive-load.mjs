#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-drive-load.mjs: a real browser loads a built console whose files are listed on Google Drive, and Google Drive is a
 * stand-in that answers well, refuses, gives a wrong file, is blocked, or gives no answer (XTM (Ward-Beck XTM console)
 * issue 308).
 *
 *   good      the service worker takes the listed files from Drive, checks each SHA-256 (Secure Hash Algorithm), and the
 *             gear says GOOGLE DRIVE
 *   refused   Google answers HTTP (HyperText Transfer Protocol) 403 with its reason, as it does for an API (Application
 *             Programming Interface) key that this address may not use
 *   wrong     Drive gives a file of the right size with other bytes
 *   blocked   the network has no way to googleapis.com
 *   slow      Drive gives no answer
 * In the last four the console must still load, every file from the site's own copy, and the gear and SETTINGS must say
 * why in plain words.
 *
 * How: the build is served from this computer. The list drive-files.json is made here: every file of assets/. Chrome's
 * own request interception answers each request to www.googleapis.com, also those of the service worker. No request
 * leaves this computer, and the Audio Tap's ports are shut (tools/no-tap.mjs).
 *
 * Two limits. The page at 127.0.0.1 is no public address, where src/app/google-link.ts shows no lamp (a public name on
 * http goes to https before anything loads). So the check asks the service worker as the page does, and gives its answer
 * to the page's own function (window.testGoogleLink) to read the lamp, the gear and the line of SETTINGS. And it does not
 * prove that the real Google Drive answers a visitor: that needs the real key and a real network.
 *
 * Usage: npx vite build --outDir FOLDER && node tools/check-drive-load.mjs --dir FOLDER [--only good,refused]
 *        Exit 1 on any fault.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { startChrome } from './check-looks.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, only: { type: 'string' } } });
if (!options.dir) { console.error('give --dir FOLDER (a build)'); process.exit(2); }
const BUILD = resolve(options.dir);
const MODES = ['good', 'refused', 'wrong', 'blocked', 'slow'].filter((mode) => !options.only || options.only.split(',').includes(mode));
const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
let faults = 0;
/** Prints a fault and counts it. */
const check = (passed, what) => { if (!passed) { console.log(`FAIL ${what}`); faults++; } };

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png' };
/** The list that the deploy writes (deploylib/drive.py): here every file of assets/, with a stand-in key. */
const listed = Object.fromEntries(readdirSync(join(BUILD, 'assets')).filter((name) => statSync(join(BUILD, 'assets', name)).isFile()).map((name) => {
  const content = readFileSync(join(BUILD, 'assets', name));
  return [`assets/${name}`, { id: `stand-in-${Buffer.from(name).toString('hex')}`, size: content.length, sha256: createHash('sha256').update(content).digest('hex') }];
}));
const pathOfIdentity = new Map(Object.entries(listed).map(([path, entry]) => [entry.id, path]));
const driveList = JSON.stringify({ version: 'check', folder: 'releases/check', key: 'stand-in-key', files: listed });

/** Serves the build, with the list in place of the build's own. No request is stored by the browser. */
const server = createServer((request, answer) => {
  const url = new URL(request.url, 'http://x');
  if (url.pathname === '/drive-files.json') { answer.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return answer.end(driveList); }
  const filePath = resolve(BUILD, `.${decodeURIComponent(url.pathname)}`.replace(/\/$/, '/index.html'));
  const found = request.method === 'GET' && filePath.startsWith(BUILD + sep) && existsSync(filePath) && statSync(filePath).isFile();
  answer.writeHead(found ? 200 : 404, { 'content-type': TYPES[extname(filePath)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  answer.end(found ? readFileSync(filePath) : '');
});
await new Promise((listening) => { server.listen(0, '127.0.0.1', listening); });
const base = `http://127.0.0.1:${server.address().port}/`;
const chrome = await startChrome();

/** What the stand-in for Google Drive did in the mode that runs now. */
let mode = MODES[0], asked = { download: 0, metadata: 0 };
const CORS = [{ name: 'access-control-allow-origin', value: '*' }];
const REFUSAL = JSON.stringify({ error: { code: 403, message: 'Requests from referer <empty> are blocked.', status: 'PERMISSION_DENIED' } });

/** Answers one request to www.googleapis.com as the mode says. */
async function answerDrive(parameters, session) {
  const url = new URL(parameters.request.url), identity = url.pathname.split('/').pop(), path = pathOfIdentity.get(identity);
  const download = url.searchParams.get('alt') === 'media';
  asked[download ? 'download' : 'metadata']++;
  const fulfil = (responseCode, body, type) => chrome.send('Fetch.fulfillRequest', { requestId: parameters.requestId, responseCode, responseHeaders: [...CORS, { name: 'content-type', value: type }], body: Buffer.from(body).toString('base64') }, session);
  if (mode === 'blocked') return chrome.send('Fetch.failRequest', { requestId: parameters.requestId, errorReason: 'BlockedByClient' }, session);
  if (mode === 'slow') { await sleep(6000); return chrome.send('Fetch.failRequest', { requestId: parameters.requestId, errorReason: 'TimedOut' }, session).catch(() => {}); }
  if (mode === 'refused' || !path) return fulfil(mode === 'refused' ? 403 : 404, REFUSAL, 'application/json');
  if (!download) return fulfil(200, JSON.stringify({ id: identity, size: String(listed[path].size) }), 'application/json');
  const content = Buffer.from(readFileSync(join(BUILD, path)));
  if (mode === 'wrong') content[content.length - 1] ^= 1; // the right size, other bytes
  return fulfil(200, content, 'application/octet-stream');
}

// Every page and worker that starts waits until its requests to Google are caught here, then runs.
chrome.on((message) => {
  if (message.method === 'Target.attachedToTarget') {
    const session = message.params.sessionId;
    void (async () => {
      await chrome.send('Fetch.enable', { patterns: [{ urlPattern: 'https://www.googleapis.com/*' }] }, session).catch(() => {});
      await chrome.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, session).catch(() => {});
      await chrome.send('Runtime.runIfWaitingForDebugger', {}, session).catch(() => {});
    })();
  }
  if (message.method === 'Fetch.requestPaused') void answerDrive(message.params, message.sessionId).catch(() => {});
});
await chrome.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });

/** Opens the console in a browser of its own, two visits, and gives what the page and its service worker say. */
async function visit() {
  const { browserContextId } = await chrome.send('Target.createBrowserContext');
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, parameters) => chrome.send(method, parameters, sessionId);
  const run = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const until = async (expression, seconds) => { for (const start = Date.now(); Date.now() - start < seconds * 1000; await sleep(200)) if (await run(expression).catch(() => false)) return true; return false; };
  await send('Page.enable');
  const drawn = `!!document.getElementById('btnOpenSettings') && !!document.querySelector('.build-stamp')?.textContent`;
  await send('Page.navigate', { url: `${base}#loudness/wbs-ca` });
  const first = await until(`${drawn} && !!navigator.serviceWorker?.controller`, 60);
  await sleep(mode === 'slow' ? 5000 : 1500); // the worker stores the files of the page
  await send('Page.reload');
  const second = await until(`${drawn} && !!navigator.serviceWorker?.controller`, 60);
  await sleep(mode === 'slow' ? 4000 : 1000);
  const said = await run(`(async () => {
    const source = await new Promise((answered) => {
      const channel = new MessageChannel(), timer = setTimeout(() => answered(null), 10000);
      channel.port1.onmessage = (messageEvent) => { clearTimeout(timer); answered(messageEvent.data); };
      navigator.serviceWorker.controller.postMessage({ type: 'xtm-source?' }, [channel.port2]);
    });
    // as check() of src/app/google-link.ts: the last answer of the connection decides
    const link = source?.link;
    window.testGoogleLink(link ? link.ok : !!source && source.drive > 0, link && !link.ok ? link.why : '');
    return { source, lamp: [...document.body.classList].filter((name) => name.startsWith('from-')).join(' '), gear: document.getElementById('btnOpenSettings')?.title ?? '',
      scripts: performance.getEntriesByType('resource').filter((entry) => /\\/assets\\/.*\\.js$/.test(entry.name)).length };
  })()`).catch((failure) => ({ failure: String(failure) }));
  // the line of SETTINGS, under the version
  await run(`location.hash = '#settings/wbs-ca'`);
  const line = await until(`!!document.querySelector('.set-source')?.textContent`, 20) ? await run(`document.querySelector('.set-source').textContent`) : '';
  await chrome.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
  return { first, second, ...said, line };
}

/** What each mode must give: the reason in the words of the service worker, and the words of SETTINGS. */
const WANTED = {
  refused: { why: /HTTP 403: Requests from referer/, line: /GOOGLE DRIVE REFUSED: HTTP 403: Requests from referer/ },
  wrong: { why: /not the released one/, line: /GOOGLE DRIVE FAILED: the file from Drive is not the released one/ },
  blocked: { why: /no connection/, line: /GOOGLE DRIVE FAILED: no connection/ },
  slow: { why: /no answer in 3 s|no connection/, line: /GOOGLE DRIVE FAILED: no (answer in 3 s|connection)/ },
};

try {
  for (mode of MODES) {
    asked = { download: 0, metadata: 0 };
    const seen = await visit(), { source } = seen;
    check(seen.first && seen.second, `${mode}: the console did not load on both visits (${JSON.stringify({ first: seen.first, second: seen.second })})`);
    check(!!source && !seen.failure, `${mode}: the service worker did not answer (${seen.failure ?? 'no answer'})`);
    check(seen.scripts > 0, `${mode}: the page loaded no script of assets/`);
    if (!source) continue;
    if (mode === 'good') {
      check(source.drive > 0 && source.link?.ok === true, `good: no file came from Drive: ${JSON.stringify(source)}`);
      check(seen.lamp === 'from-google' && /served from Google Drive/.test(seen.gear), `good: the gear does not say Google Drive: ${seen.lamp}, ${seen.gear}`);
      check(seen.line === 'FILES: FROM GOOGLE DRIVE', `good: SETTINGS says "${seen.line}"`);
      check(asked.download > 0, 'good: no download was asked of Drive');
    } else {
      check(source.drive === 0 && source.site > 0, `${mode}: files are counted as from Drive: ${JSON.stringify(source)}`);
      check(source.link?.ok === false && WANTED[mode].why.test(source.link.why), `${mode}: the reason is not right: ${JSON.stringify(source.link)}`);
      check(seen.lamp === 'from-site' && /served from the site \(backup\): Google Drive failed/.test(seen.gear), `${mode}: the gear does not say the site: ${seen.lamp}, ${seen.gear}`);
      check(WANTED[mode].line.test(seen.line), `${mode}: SETTINGS says "${seen.line}"`);
    }
    console.log(`${mode}: ${source.drive} files from Drive, ${source.site} from the site; Drive was asked for ${asked.download} downloads and ${asked.metadata} tests; SETTINGS: ${seen.line}`);
  }
} finally {
  await chrome.close();
  server.close();
}
console.log(faults ? `drive load: ${faults} fault(s)` : `drive load: passed (${MODES.join(', ')}; ${Object.keys(listed).length} files listed)`);
process.exit(faults ? 1 : 0);
