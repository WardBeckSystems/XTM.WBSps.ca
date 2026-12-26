#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-page.mjs: one headless page of a build for tools/module-test.mjs: serves the folder, opens the address, waits,
 * runs a script in the page, takes a picture, and says which files of the build the page asked for (for the test proofs).
 * The Audio Tap of this computer is never reached (tools/check-looks.mjs NO_TAP, and its ports blocked in the page).
 *
 * Usage: node tools/module-page.mjs <address> --serve <folder> [--size WxH] [--wait <milliseconds>] [--block PATTERN]... --eval JS --out FILE.png
 * Prints: `eval: <JSON>` and `requests: <JSON list of paths>`
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { startChrome } from './check-looks.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
const { values: options, positionals } = parseArgs({ allowPositionals: true, options: { serve: { type: 'string' }, size: { type: 'string', default: '1600x1000' }, wait: { type: 'string', default: '7000' }, block: { type: 'string', multiple: true }, eval: { type: 'string' }, out: { type: 'string' } } });
const folder = resolve(options.serve), [width, height] = options.size.split('x').map(Number);

const server = createServer((request, answer) => {
  const path = resolve(folder, `.${decodeURIComponent(new URL(request.url, 'http://x').pathname)}`.replace(/\/$/, '/index.html'));
  const found = path.startsWith(folder + sep) && existsSync(path) && statSync(path).isFile();
  // the page and its workers may call this server only: never the Audio Tap, whatever port or address it has
  answer.writeHead(found ? 200 : 404, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'content-security-policy': "default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'" });
  answer.end(found ? readFileSync(path) : '');
});
await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
const base = `http://127.0.0.1:${server.address().port}/`;
let chrome, status = 0;
try {
  chrome = await startChrome();
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, parameters) => chrome.send(method, parameters, sessionId);
  const requests = new Set();
  chrome.on((message) => { if (message.method === 'Network.requestWillBeSent' && message.params.request.url.startsWith(base)) requests.add(message.params.request.url.slice(base.length - 1)); });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.enable'); await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Network.setBlockedURLs', { urls: [8467, 9000, 9012, 9013, 9014, 9015, 9016, 9017].map((port) => `*:${port}*`).concat(options.block ?? []) });
  await send('Page.navigate', { url: `${base}${positionals[0]}` });
  await sleep(Number(options.wait));
  const evaluation = await send('Runtime.evaluate', { expression: options.eval, returnByValue: true, awaitPromise: true });
  console.log('eval:', JSON.stringify(evaluation.result?.value ?? evaluation.exceptionDetails?.text ?? null));
  console.log('requests:', JSON.stringify([...requests].sort()));
  await sleep(300);
  writeFileSync(options.out, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
} catch (failure) { console.error(failure.message); status = 1; } finally { await chrome?.close(); server.close(); }
process.exit(status);
