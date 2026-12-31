/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-browser-stores.mjs: tests the list of what the browser keeps for the XTM (Ward-Beck XTM console), and the ONLY
 * HERE column of the MEMORY module (WardBeckSystems/WBSps.ca-Site-building-tools#141).
 *
 *   list     each database that the code opens is in src/config/browser-stores.ts, and so is the cache of public/sw.js
 *   column   in headless Chrome: right sizes, a sound that the Tap has does not count, nothing is made, text stays text
 *
 * Reads:   the tracked source files of the XTM and its submodules
 * Writes:  a temporary folder, which it removes
 * Rerun:   safe
 * Needs:   Node 22+, node_modules, Chrome. The ports of the Audio Tap are shut in it (tools/no-tap.mjs)
 * Usage:   node tools/check-browser-stores.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';
import { startChrome } from './check-looks.mjs';
import { TAP_PORTS } from './no-tap.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Bundles a source file of the page. */
const bundle = async (input, format = 'esm') => (await build({ input, cwd: ROOT, write: false, output: { format, name: 'face' }, logLevel: 'silent' })).output[0].code;
const { BROWSER_STORES } = await import(`data:text/javascript;base64,${Buffer.from(await bundle('src/config/browser-stores.ts')).toString('base64')}`);
const listed = (kind) => BROWSER_STORES.filter((store) => store.kind === kind).flatMap((store) => store.names);

/** Gives the names of the databases that a source text opens. A name that it cannot tell reads as `?`. */
function openedDatabases(text) {
  return [...text.matchAll(/indexedDB\s*\.\s*open\(\s*(?:(['"`])([^'"`]+)\1|(\w+))/g)].map(([, , name, constant]) =>
    name ?? text.match(new RegExp(`\\b${constant}\\s*=\\s*['"]([^'"]+)['"]`))?.[1] ?? '?');
}

test('the search finds a database by its name and by its constant', () => {
  assert.deepEqual(openedDatabases(`indexedDB.open('one', 1); const STORE = "two"; indexedDB.open(STORE); indexedDB.open(other)`), ['one', 'two', '?']);
});

test('each database and cache that the code opens is in the list', () => {
  const files = execFileSync('git', ['-C', ROOT, 'ls-files', '--recurse-submodules', '-z', '*.ts', '*.js', '*.html'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0')
    .filter((file) => file && !/(^|\/)(dist|vendor|node_modules|test|tests)\//.test(file) && file !== 'src/config/browser-store-sizes.ts');
  const found = files.flatMap((file) => { try { return openedDatabases(readFileSync(join(ROOT, file), 'utf8')).map((name) => [file, name]); } catch { return []; } });
  assert.ok(found.length >= 3, 'the submodules are there');
  assert.deepEqual(found.filter(([, name]) => !listed('database').includes(name)), [], 'add it to src/config/browser-stores.ts');
  assert.deepEqual(listed('files'), [readFileSync(join(ROOT, 'public/sw.js'), 'utf8').match(/const CACHE = '([^']+)'/)[1]]);
});

test('each store says what it holds, and settings have one last entry for every other key', () => {
  for (const { title, holds, names } of BROWSER_STORES) assert.ok(title && holds && names.length, title);
  assert.equal(BROWSER_STORES.filter(({ kind }) => kind === 'settings').at(-1).names[0], '');
});

let server, chrome, folder, send;
async function read(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}
before(async () => {
  folder = mkdtempSync(join(tmpdir(), 'xtm-browser-stores-'));
  const code = await bundle('src/app/browser-stores-face.ts', 'iife');
  server = createServer((request, answer) => answer.writeHead(200, { 'content-type': request.url === '/face.js' ? 'text/javascript' : 'text/html' }).end(request.url === '/face.js' ? code : '<!doctype html><meta charset="utf-8"><div id="column" style="height:100px"></div>'));
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  chrome = await startChrome();
  const { targetId } = await chrome.send('Target.createTarget', { url: `http://127.0.0.1:${server.address().port}/` });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  send = (method, parameters) => chrome.send(method, parameters, sessionId);
  for (const end = Date.now() + 20000; Date.now() < end && !await read(`!!document.getElementById('column')`);) await new Promise((wake) => setTimeout(wake, 50));
});
after(async () => {
  await chrome?.close();
  server?.close();
  if (folder) rmSync(folder, { recursive: true, force: true });
});

/** Draws the column anew, and gives its lines and its sentence. */
const draw = () => read(`(async () => {
  document.getElementById('column').replaceChildren();
  if (!window.face) await new Promise((done, failed) => { const script = document.createElement('script'); script.src = '/face.js'; script.onload = done; script.onerror = failed; document.head.append(script); });
  face.onlyHereFace(document.getElementById('column'));
  const says = document.querySelector('.set-says');
  for (let turn = 0; turn < 200 && !says.textContent; turn++) await new Promise((wake) => setTimeout(wake, 25));
  return { says: says.textContent, lines: [...document.querySelectorAll('.set-stores li')].map((line) => [line.children[0].textContent, line.children[1].textContent, line.title]) };
})()`);

test('no name of this computer leads to the Audio Tap', async () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]', hostname()]) {
    assert.equal(await read(`fetch('http://${host}:${TAP_PORTS[0]}/api/version', { mode: 'no-cors' }).then(() => true, () => false)`), false, host);
  }
});

test('an empty browser has nothing to lose, and looking makes no database', async () => {
  assert.deepEqual(await draw(), { says: 'nothing is kept only here', lines: [] });
  assert.deepEqual(await read('indexedDB.databases()'), []);
});

test('the column gives the size of what is only here, the largest first', async () => {
  await read(`(async () => {
    const make = (name, store, records) => new Promise((done, failed) => { const request = indexedDB.open(name, 1); request.onupgradeneeded = () => request.result.createObjectStore(store, { keyPath: 'identifier' }); request.onerror = failed;
      request.onsuccess = () => { const change = request.result.transaction(store, 'readwrite'); records.forEach((record) => change.objectStore(store).put(record)); change.oncomplete = () => { request.result.close(); done(); }; }; });
    await make('wbs-carousel', 'carts', [{ identifier: 'alone', name: 'A', file: new Blob([new Uint8Array(3e6)]) }, { identifier: 'kept', name: 'K', file: new Blob([new Uint8Array(9e6)]) }]);
    await make('wbs-automation-takes', 'takes', [{ identifier: 'take', points: new Float32Array(5000) }]);
    localStorage.setItem('xtm.carousel.kept.v1', '{"kept":{}}');
    localStorage.setItem('xtm.performers.v1', 'x'.repeat(100));
    localStorage.setItem('xtm.<img src=x onerror=window.hacked=1>', 'x'.repeat(600000));
  })()`);
  const { says, lines } = await draw();
  assert.deepEqual(lines.map(([title, size]) => [title, size]), [['CAROUSEL SOUNDS *', '3.0 MB'], ['PAGE SETTINGS *', '1.2 MB'], ['AUTOMATION TAKES *', '20 KB'], ['PERFORMERS AND CREW', '234 B'], ['CAROUSEL LISTS', '62 B']]);
  assert.match(says, /lost when this browser clears its data/);
  assert.match(lines[1][2], /Too large for the \.WBS file: xtm\.<img/);
  assert.equal(await read(`document.querySelectorAll('#column img').length + (window.hacked ?? 0)`), 0, 'a key is text');
});
