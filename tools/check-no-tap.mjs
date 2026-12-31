#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-no-tap.mjs: no page that a tool opens reaches the Audio Tap of this computer (tools/no-tap.mjs).
 *
 *   tools     each tool that starts a headless Chrome gives it NO_TAP, and has no rule of its own
 *   rule      NO_TAP shuts each port of the Tap
 *   browser   a stand-in server on a free port gets no request from a page and its worker: GET and POST, a beacon, an
 *             event stream and a WebSocket, by 127.0.0.1, localhost and [::1]. The same page without the rule reaches
 *             it, so the page does ask.
 *
 * Why: a list of blocked addresses let the requests of workers and of [::1] through. The Tap itself is never asked here.
 *
 * Usage: node tools/check-no-tap.mjs   Exit 1 on any fault. Needs Chrome or Chromium ($CHROME names another).
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startChrome } from './check-looks.mjs';
import { startPage } from './module-readme/page.mjs';
import { NO_TAP, shutPorts, TAP_PORTS } from './no-tap.mjs';

const TOOLS = resolve(fileURLToPath(import.meta.url), '..');
let faults = 0;
/** Prints a fault and counts it. */
const check = (passed, what) => { if (!passed) { console.log(`FAIL ${what}`); faults++; } };
const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));

const own = ['no-tap.mjs', 'check-no-tap.mjs'];
let starters = 0;
for (const name of readdirSync(TOOLS, { recursive: true }).filter((file) => /\.(mjs|js|cjs|py|sh)$/.test(file) && !own.includes(file))) {
  const source = readFileSync(join(TOOLS, name), 'utf8');
  check(!source.includes('--host-resolver-rules'), `tools/${name} has a rule of its own: use tools/no-tap.mjs`);
  for (const start of source.matchAll(/\[[^\n]*['"]--headless/g)) {
    starters++;
    // the list of arguments that names --headless also names the rule
    check(/\bNO_TAP\b|\bshut\b/.test(start[0]), `tools/${name} starts a Chrome without NO_TAP`);
  }
}
check(starters >= 6, `only ${starters} tools that start a Chrome were found`);
check([8467, 9000, 9012, 9013, 9014, 9015, 9016, 9017].every((port) => NO_TAP.includes(`MAP *:${port} ~NOTFOUND`)) && TAP_PORTS.includes(8467), `NO_TAP does not shut each port: ${NO_TAP}`);

/** What the stand-in server was asked. */
const asked = new Set();
const answer = (request, response) => { asked.add(`${request.method} ${request.url}`); response.writeHead(200, { 'access-control-allow-origin': '*' }); response.end('{}'); };
const doubles = [createServer(answer), createServer(answer)];
for (const server of doubles) server.on('upgrade', (request, socket) => { asked.add(`SOCKET ${request.url}`); socket.destroy(); });
await new Promise((listening) => { doubles[0].listen(0, '127.0.0.1', listening); });
const { port } = doubles[0].address();
await new Promise((listening) => { doubles[1].listen(port, '::1', listening); });

const HOSTS = { four: '127.0.0.1', name: 'localhost', six: '[::1]' };
/** Asks the stand-in server in each way; runs in the page and in the worker. */
const asks = (place) => `for (const [word, host] of Object.entries(${JSON.stringify(HOSTS)})) {
  const at = (way) => host + ':${port}/${place}/' + word + '/' + way;
  fetch('http://' + at('get')).catch(() => {});
  fetch('http://' + at('post'), { method: 'POST', body: '{}' }).catch(() => {});
  if (self.navigator.sendBeacon) navigator.sendBeacon('http://' + at('beacon'), '{}');
  if (self.EventSource) new EventSource('http://' + at('stream'));
  try { new WebSocket('ws://' + at('socket')); } catch {}
}`;
const folder = mkdtempSync(join(tmpdir(), 'xtm-no-tap-'));
writeFileSync(join(folder, 'worker.js'), asks('worker'));
writeFileSync(join(folder, 'index.html'), `<!doctype html><title>asks</title><script>${asks('page')}\nnew Worker('/worker.js');</script>`);

/** The ways that the asks of one run must take without the rule: 5 of the page and 4 or more of the worker, for each name. */
const WAYS = Object.keys(HOSTS).flatMap((word) => [`GET /page/${word}/get`, `POST /page/${word}/post`, `POST /page/${word}/beacon`, `GET /page/${word}/stream`, `SOCKET /page/${word}/socket`,
  `GET /worker/${word}/get`, `POST /worker/${word}/post`, `SOCKET /worker/${word}/socket`]);

/** How long the page may ask: until each way was seen, at most 30 seconds; with the rule, twice the time that took without it. */
let patience = 30_000;
/** Waits until each way was seen, or the patience ends. */
async function watch() {
  const start = Date.now();
  while (Date.now() - start < patience && !WAYS.every((way) => asked.has(way))) await sleep(100);
  return Date.now() - start;
}

/** Waits until the page has loaded, at most 30 seconds: on a busy computer that takes longer than the asks. */
async function loaded(titled) {
  for (const start = Date.now(); Date.now() - start < 30_000; await sleep(100)) if (await titled()) return true;
  return false;
}

/** Opens the page in the Chrome of module-readme (its server and its Chrome), then gives what was asked. */
async function askWith(shut) {
  asked.clear();
  const page = await startPage(folder, shut);
  try {
    await page.send('Page.navigate', { url: `${page.origin}/index.html` });
    const load = await loaded(async () => await page.evaluate('return document.title;').catch(() => '') === 'asks');
    const took = await watch();
    if (patience === 30_000) patience = Math.max(4000, 2 * took);
    check(load, 'module-readme/page.mjs: the page did not load');
  } finally { await page.close(); }
  return [...asked];
}

/** The same in the Chrome that the other tools share (check-looks.mjs startChrome). */
async function askShared(shut) {
  asked.clear();
  const page = await startPage(folder, shut), chrome = await startChrome(shut);
  try {
    await chrome.send('Target.createTarget', { url: `${page.origin}/index.html` });
    const load = await loaded(async () => (await chrome.send('Target.getTargets')).targetInfos.some((target) => target.title === 'asks'));
    await watch();
    check(load, 'check-looks.mjs: the page did not load');
  } finally { await chrome.close(); await page.close(); }
  return [...asked];
}

try {
  const open = await askWith('--no-default-browser-check'); // any argument that shuts nothing
  const unseen = WAYS.filter((way) => !open.includes(way));
  check(!unseen.length, `without the rule the page did not ask: ${unseen.join(', ')}`);
  for (const [name, ask] of [['module-readme/page.mjs', askWith], ['check-looks.mjs', askShared]]) {
    const through = await ask(shutPorts([port]));
    check(!through.length, `${name}: ${through.length} requests came through: ${through.join(', ')}`);
  }
} finally {
  for (const server of doubles) { server.closeAllConnections(); server.close(); }
  rmSync(folder, { recursive: true, force: true });
}
console.log(faults ? `no Tap: ${faults} fault(s)` : `no Tap: passed (${starters} tools, ${WAYS.length} ways)`);
process.exit(faults ? 1 : 0);
