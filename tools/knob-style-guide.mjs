#!/usr/bin/env node
// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
/**
 * knob-style-guide.mjs: photographs every kind of knob of the XTM (Ward-Beck XTM console), in every look, for docs/style-guide/.
 *
 * Purpose: the knob catalogue of the style guide shows what the app really draws, not a second drawing of it.
 * Function: builds nothing itself; serves a built folder, opens each view of every module-test.json in headless Chrome,
 *   finds the knobs, keeps one of each kind (same classes, parts and cap colours), photographs it in each look.
 * Reads:    --serve FOLDER (a `vite build` output), the module repositories' test/module-test.json
 * Writes:   docs/style-guide/knobs.json, knobs/*.webp and settings/*.webp; then run tools/build-style-guide.mjs for the page
 * Status:   active
 * Rerun:    safe: replaces its own output
 * Needs:    Node 22+, google-chrome or chromium (or CHROME=/path), python3
 * Usage:    node tools/knob-style-guide.mjs --serve /tmp/build [--inventory]
 * The Audio Tap is never reached: its ports are shut in Chrome itself and blocked in the page.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readPage } from './page-parts.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = join(ROOT, 'docs', 'style-guide');
const { values: options } = parseArgs({ options: { serve: { type: 'string' }, inventory: { type: 'boolean' } } });
if (!options.serve) { console.error('give --serve FOLDER (a vite build output)'); process.exit(2); }

const TAP_PORTS = [8467, 9000, 9012, 9013, 9014, 9015, 9016, 9017];
const HOME_LOOK = 'wbs-dark';
const LOOKS = [...readPage(ROOT).match(/id="selectConsoleBackground"[\s\S]*?<\/select>/)[0].matchAll(/value="([a-z-]+)"/g)].map((found) => found[1]);

/** Every view that a module repository tests, and the Settings page. */
function viewsToVisit() {
  const views = new Set(['settings', 'monitoring', 'loudness']);
  const walk = (folder, depth) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (!entry.isDirectory() || ['node_modules', 'dist', 'target', '.git'].includes(entry.name)) continue;
      const file = join(folder, entry.name, 'test', 'module-test.json');
      if (existsSync(file)) for (const view of JSON.parse(readFileSync(file, 'utf-8')).views ?? []) views.add(view.view);
      if (depth > 0) walk(join(folder, entry.name), depth - 1);
    }
  };
  walk(ROOT, 1);
  return [...views].sort();
}

const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
const randomPort = () => 20000 + Math.floor(Math.random() * 20000);
const profile = mkdtempSync(join(tmpdir(), 'knobs-profile-'));
const serverPort = randomPort(), debugPort = randomPort();
const children = [
  spawn('python3', ['-m', 'http.server', String(serverPort), '-b', '127.0.0.1', '-d', resolve(options.serve)], { stdio: 'ignore' }),
  spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--mute-audio', `--host-resolver-rules=${TAP_PORTS.map((port) => `MAP *:${port} ~NOTFOUND`).join(',')}`,
    '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], { stdio: 'ignore' }),
];
const stop = () => { for (const child of children) child.kill('SIGTERM'); };
process.on('exit', stop);

let target;
for (let attempt = 0; attempt < 60 && !target; attempt++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((entry) => entry.type === 'page'); } catch { /* starting */ }
}
const socket = new WebSocket(target.webSocketDebuggerUrl);
let requestNumber = 0; const pending = {};
const send = (method, params = {}) => new Promise((done, failed) => { const number = ++requestNumber; pending[number] = { done, failed }; socket.send(JSON.stringify({ id: number, method, params })); });
socket.onmessage = (event) => { const reply = JSON.parse(event.data); if (pending[reply.id]) (reply.error ? pending[reply.id].failed(new Error(reply.error.message)) : pending[reply.id].done(reply.result)); };
await new Promise((opened) => { socket.onopen = opened; });
await send('Page.enable');
await send('Network.enable');
await send('Network.setBlockedURLs', { urls: TAP_PORTS.map((port) => `*:${port}*`) });
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 2, mobile: false });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;

/** Loads a view in a look (a new document each time, so nothing is left from the view before). */
let visit = 0;
async function open(view, look) {
  await send('Page.navigate', { url: `http://127.0.0.1:${serverPort}/index.html?visit=${++visit}#${view}/${look}` });
  await sleep(2600);
}

/** In the page: each knob that shows, with its kind (its classes, parts and fills), its module and its box. */
const FIND = `(() => {
  const STATE = /^(active|lit|ir-idle|held|dragging|on|off|is-.*|ir-live|rc-pod-dim)$/;
  const classesOf = (element) => (element.getAttribute('class') || '').split(/\\s+/).filter((name) => name && !STATE.test(name));
  const all = [...document.querySelectorAll('[class*="knob"], .wr-elma, .ir-pknob, [role="slider"][class*="dial"], [class*="trimmer"], [data-bw-level], .wr-hp-wheel, .sd-wheel, .lg-wheel')];
  const knobs = all.filter((element) => !all.some((other) => other !== element && other.contains(element)));
  return knobs.map((element) => {
    const box = element.getBoundingClientRect();
    const shown = box.width >= 12 && box.width <= 220 && box.height >= 12 && box.height <= 220 && box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight && getComputedStyle(element).visibility !== 'hidden';
    if (!shown) return null;
    const inside = [element, ...element.querySelectorAll('*')].filter((part) => getComputedStyle(part).display !== 'none');
    const parts = [...new Set(inside.flatMap(classesOf))].filter((name) => /knob|elma|wing|cap|barrel|skirt|mc|uk|flute|fader|dial|trim|ptr/.test(name)).sort();
    const fills = [...new Set(inside.map((part) => part.getAttribute('fill')).filter((fill) => /^url\\(#(ir-cap|wr-cap)/.test(fill || '')))].sort();
    const host = element.closest('.wbs-mod');
    const model = host?.querySelector('.wbs-mod-top span:last-child')?.textContent?.trim() ?? '';
    return { kind: [element.tagName.toLowerCase(), classesOf(element).filter((name) => !/^(set-|sg-|mf-|trm-)/.test(name)).sort().join('.'), parts.join(' '), fills.join(' ')].join('|'),
      model, label: element.getAttribute('aria-label') || '', box: [box.x, box.y, box.width, box.height].map(Math.round) };
  }).filter(Boolean);
})()`;

const kinds = new Map();
for (const view of viewsToVisit()) {
  await open(view, HOME_LOOK);
  const knobs = (await evaluate(FIND)) ?? [];
  knobs.forEach((knob) => {
    const known = kinds.get(knob.kind);
    if (known) { known.count++; known.views.add(view); known.models.add(knob.model); return; }
    kinds.set(knob.kind, { kind: knob.kind, view, place: knobs.filter((other) => other.kind === knob.kind).indexOf(knob), label: knob.label, count: 1, views: new Set([view]), models: new Set([knob.model]) });
  });
}
const found = [...kinds.values()].map((entry, number) => ({ ...entry, number: number + 1, views: [...entry.views], models: [...entry.models].filter(Boolean) }));
console.log(`${found.length} kinds of knob in ${viewsToVisit().length} views`);

if (options.inventory) {
  for (const entry of found) console.log(entry.number, entry.view, entry.count, entry.models.slice(0, 4).join(','), entry.kind.slice(0, 150));
} else {
  rmSync(join(OUTPUT, 'knobs'), { recursive: true, force: true });
  mkdirSync(join(OUTPUT, 'knobs'), { recursive: true });
  mkdirSync(join(OUTPUT, 'settings'), { recursive: true });
  const byView = Map.groupBy(found, (entry) => entry.view);
  for (const look of LOOKS) {
    for (const [view, entries] of byView) {
      await open(view, look);
      const knobs = (await evaluate(FIND)) ?? [];
      for (const entry of entries) {
        // the same kind by name; a look that draws the knob another way changes the kind, so fall back to the model and the label
        const knob = knobs.filter((candidate) => candidate.kind === entry.kind)[entry.place]
          ?? knobs.find((candidate) => candidate.label === entry.label && entry.models.includes(candidate.model));
        if (!knob) continue;
        const [left, top, width, height] = knob.box, margin = Math.round(Math.max(width, height) * 0.35);
        const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 85, clip: { x: Math.max(0, left - margin), y: Math.max(0, top - margin), width: width + 2 * margin, height: height + 2 * margin, scale: 1 } });
        writeFileSync(join(OUTPUT, 'knobs', `${entry.number}-${look}.webp`), Buffer.from(data, 'base64'));
      }
    }
    await open('settings', look);
    const page = await send('Page.captureScreenshot', { format: 'webp', quality: 75, clip: { x: 0, y: 0, width: 1600, height: 530, scale: 0.6 } });
    writeFileSync(join(OUTPUT, 'settings', `${look}.webp`), Buffer.from(page.data, 'base64'));
    console.log(`look ${look} done`);
  }
  writeFileSync(join(OUTPUT, 'knobs.json'), JSON.stringify({ looks: LOOKS, knobs: found }, null, 1));
}
socket.close(); stop(); rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
process.exit(0);
