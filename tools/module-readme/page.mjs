/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The pictures of the module READMEs, and what each face says about its controls, from a built XTM (Ward-Beck XTM console) in headless Chrome.
 *
 * Why one Chrome for all repositories: a start takes seconds, and each view gets a fresh page in it anyway. The Audio Tap is
 * shut in Chrome itself before the first page (../no-tap.mjs), so each run gives the same picture and no sound of this machine is in it. A face that
 * is empty without a Tap gets the simulated answers of its repository's test/module-test.json (`mock`, see
 * ../module-test.mjs). It clicks nothing.
 *
 * The sizes are the same in each repository: front-*.png is 1000 pixels high, bucket.png and pcb.png are 1900 wide. pngquant
 * (when it is there) makes them small, then they are at most approximately 300 kilobytes.
 *
 * Used by: ../module-readme.mjs (`--shots`).
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { NO_TAP, TAP_PORTS } from '../no-tap.mjs';

export const FRONT_HIGH = 1000;
const WIDE = 1900, HIGH = 1050;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** In the page: finds the modules and what they say. `.wbs-mod-top` ends with the model number; a face without one has its name at the foot. */
const FINDER = `
const shows = (el) => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 4 && getComputedStyle(el).visibility !== 'hidden';
const tidy = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
const modelOf = (m) => tidy(m.querySelector(':scope > :is(.wbs-mod-top, .dv-m498-top) > span:last-child:not(:first-child)')?.textContent);
const doesOf = (m) => tidy(m.querySelector('.wbs-mod-does')?.dataset.does || m.querySelector('.wbs-mod-does, :scope > .dbfs-foot > span')?.textContent);
const mods = (st) => [...st.querySelectorAll('.wbs-mod:not(.rack-blank, .rack-gap, .ir-pcb), .dv-m498:not(.rack-blank), .dbfs-frame, .wr-grid th:has(> .dv-m498-top)')].filter(shows);
/** What the face says of each control: its name, its kind, its setting and its range. */
const controls = (mod) => {
  const out = [];
  for (const e of mod.querySelectorAll('button, select, input, [role=button], [role=slider], [role=switch], [data-ir-key]')) {
    if (!shows(e)) continue;
    const label = tidy((e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent).split('\\n')[0]).slice(0, 110);
    const d = e.dataset, slider = e.getAttribute('role') === 'slider' || e.type === 'range';
    const n = (a, b) => { const v = a ?? b; return v === undefined || v === null || v === '' || Number.isNaN(+v) ? undefined : +v; };
    out.push({ label, kind: slider ? 'knob' : e.matches('select') ? 'list' : d.irKind === 'push' || e.matches('button, [role=button], [role=switch]') ? 'key' : d.irKind || 'control', key: d.irKey, min: n(d.irMin, slider ? e.getAttribute('aria-valuemin') : null), max: n(d.irMax, slider ? e.getAttribute('aria-valuemax') : null), step: n(d.irStep, null), unit: d.irUnit });
  }
  return out;
};`;

/** Starts a server of the build and a Chrome with the ports of the Tap `shut`. Gives { origin, open, evaluate, shot, close }. */
export async function startPage(build, shut = NO_TAP) {
  const root = resolve(build);
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(root + sep) || !existsSync(file)) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(readFileSync(file));
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const bin = process.env.CHROME || ['google-chrome', 'chromium', 'chromium-browser'].find((browser) => spawnSync('which', [browser]).status === 0);
  if (!bin) throw new Error('no Chrome found (set CHROME=/path/to/chrome)');
  const profile = mkdtempSync(join(tmpdir(), 'module-readme-chrome-'));
  const chrome = spawn(bin, [shut, '--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--mute-audio', `--user-data-dir=${profile}`, '--remote-debugging-port=0', `--window-size=${WIDE},${HIGH}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok, no) => {
    let errorText = '';
    chrome.stderr.setEncoding('utf8').on('data', (chunk) => { errorText += chunk; const match = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(errorText); if (match) ok(match[1]); });
    setTimeout(() => no(new Error('Chrome did not start')), 60_000).unref();
  });
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((target) => target.type === 'page');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => { socket.onopen = resolve; });
  let id = 0, hook = null;
  const pending = new Map();
  socket.onmessage = (event) => { const message = JSON.parse(event.data), waiting = pending.get(message.id); if (!waiting) return; pending.delete(message.id); if (message.error) waiting.no(new Error(message.error.message)); else waiting.ok(message.result); };
  const send = (method, params = {}) => new Promise((ok, no) => { pending.set(++id, { ok, no }); socket.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: TAP_PORTS.map((tapPort) => `*:${tapPort}*`) });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression: `(async () => { ${FINDER} ${expression} })()`, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const size = (scale, high = HIGH) => send('Emulation.setDeviceMetricsOverride', { width: WIDE, height: high, deviceScaleFactor: scale, mobile: false });
  return {
    origin, evaluate, send, size,
    /** Opens #view/wbs-ca as a bucket in its own window (?popout) on a fresh page, its storage empty, and waits until its stage shows. `mock`: { path: answer } of the Tap. */
    async open(view, { mock, stage, tab, board, whole } = {}) {
      if (hook) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: hook });
      const expression = `try { localStorage.clear(); } catch {}
        // the page waits for the answer about the microphone: this Chrome has none, and that is no fault to show
        if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
        const mock = ${JSON.stringify(mock ?? {})}; const f0 = window.fetch.bind(window);
        const there = Object.keys(mock).length > 0; if (there) delete window.EventSource; // with answers: plain polls, not the one stream
        window.fetch = (i, o) => { const u = String(typeof i === 'string' || i instanceof URL ? i : i.url); const tap = /^https?:\\/\\/(localhost|127\\.0\\.0\\.1):8467\\//.test(u);
          if (tap) { const q = new URL(u), k = q.searchParams.get('module'); let a = mock[q.pathname]; if (k && a?.params) a = { ...a, params: a.params.filter((p) => p.module === k) }; return a !== undefined && (!o?.method || o.method === 'GET') ? Promise.resolve(new Response(JSON.stringify(a), { headers: { 'Content-Type': 'application/json' } })) : there ? Promise.resolve(new Response('{}', { status: 404 })) : Promise.reject(new TypeError('Failed to fetch')); }
          return f0(i, o); };`;
      hook = (await send('Page.addScriptToEvaluateOnNewDocument', { source: expression })).identifier;
      await size(1);
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url: `${origin}/${whole ? '' : '?popout'}#${view}${tab > 1 ? `-${tab}` : ''}/wbs-ca${board ? `/${board}` : ''}` });
      for (let attempt = 0; attempt < 60; attempt++) {
        await sleep(500);
        if (await evaluate(`return shows(document.getElementById(${JSON.stringify(stage)})) && ${whole ? 'true' : `mods(document.getElementById(${JSON.stringify(stage)})).length > 0`};`).catch(() => false)) break;
      }
      await sleep(2500);
      await evaluate(`await document.fonts.ready; document.activeElement?.blur?.();
        const s = document.createElement('style'); s.textContent = '#wbsConsentBanner, .pg-fix-backdrop, .toast, [role=tooltip] { display: none !important }'; document.head.append(s);`);
    },
    /** Writes the box { x, y, w, h } (CSS (Cascading Style Sheets) pixels of the page) to `file`, `scale` device pixels for one. */
    async shot(file, box) {
      const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: box.y, width: box.w, height: box.h, scale: 1 }, captureBeyondViewport: false });
      writeFileSync(file, Buffer.from(data, 'base64'));
      if (spawnSync('which', ['pngquant']).status === 0) {
        for (const colours of [256, 128, 64]) {
          spawnSync('pngquant', ['--force', '--strip', '--speed', '1', '--output', `${file}.q`, String(colours), file]);
          if (!existsSync(`${file}.q`)) break;
          const small = readFileSync(`${file}.q`);
          if (small.length < 300_000 || colours === 64) { writeFileSync(file, small); rmSync(`${file}.q`); break; }
          rmSync(`${file}.q`);
        }
      }
    },
    async close() { socket.close(); chrome.kill(); server.close(); await sleep(500); try { execFileSync('rm', ['-rf', profile]); } catch { /* a temporary folder */ } },
  };
}
