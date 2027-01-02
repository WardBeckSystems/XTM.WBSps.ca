#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The test of the X728 SCALER face (XTM.WBSps.ca#281): every key and knob is on its module, and the RATE and SCAN rings and the
 * presets say and send the frame rate.
 *
 * Why: X728 is on the second tab of the CONDITIONING bay, so the module test and its golden snapshot never measure it.
 * A third ring once pushed the crop size knobs, the presets and STORE off the module, and every check passed.
 *
 * What it does: it serves a built XTM (Ward-Beck XTM console) on a random port, opens CONDITIONING in the MXL (Media
 * eXchange Layer) look in its own headless Chrome, and answers the scaler's requests with a stand-in inside the page.
 * The Audio Tap is blocked. It looks at a Tap that has the rate setting and at an older one that has none.
 *
 * Reads:   the build (--dir)
 * Writes:  nothing (a temporary Chrome profile, removed)
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     npm run test:scaler-face -- --dir /tmp/build
 *
 * Exit: 0 all good, 1 a case failed, 2 a usage or start error.
 * Related: tools/check-looks.mjs (its server and its Chrome), SUB MODULE - MXL-Video.WBSps.ca/CONDITIONING/web/scaler.ts
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { serve, startChrome } from './check-looks.mjs';

const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
const SIZES = [{ width: 1600, height: 1000 }, { width: 1900, height: 1050 }];
/** Keys and knobs of one SCALER: ENGAGE, BACK and NEXT of four rings, four knobs, six presets and STORE. */
const CONTROLS = 20;

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || !options.dir || !existsSync(join(options.dir, 'index.html'))) {
  console.log('usage: node tools/check-scaler-face.mjs --dir BUILD');
  process.exit(options.help ? 0 : 2);
}

/**
 * Runs in the loaded page: the scaler's route, with preset 1 at 50 pictures a second. It goes over the page's own fetch,
 * which holds requests while no Tap answers (src/core/local-network.ts).
 */
function standIn(hasRate) {
  const rate = (value) => (hasRate ? { rate: value } : {});
  const scan = (value) => (hasRate ? { scan: value } : {});
  const unit = () => ({ input: 'camera', engaged: false, ratio: '16:9', raster: 'source', ...rate('source'), ...scan('source'), left: 0, top: 0, width: 1920, height: 1080,
    source: { width: 1920, height: 1080, label: 'CAMERA' }, output_width: 1920, output_height: 1080, running: false, latency_milliseconds: null, fault: '' });
  const reply = { units: [unit(), unit()], presets: [{ ratio: '16:9', raster: 'source', ...rate('50/1'), ...scan('source') }, null, null, null, null, null],
    sources: [{ flow_id: 'camera', label: 'CAMERA', width: 1920, height: 1080 }], ratios: [], rasters: [] };
  window.scalerPosts = [];
  const pageFetch = window.fetch.bind(window);
  window.fetch = (address, request) => {
    if (!String(address).includes('/api/conditioning/scaler')) return pageFetch(address, request);
    if (request?.method !== 'POST') return Promise.resolve(new Response(JSON.stringify(reply)));
    const body = JSON.parse(request.body);
    window.scalerPosts.push(body);
    if (!hasRate) return Promise.resolve(new Response(JSON.stringify({ error: 'unknown field rate' }), { status: 400 }));
    Object.assign(reply.units[Number(body.unit.slice(2)) - 1], body.set);
    return Promise.resolve(new Response(JSON.stringify(reply)));
  };
}

/** What the first SCALER shows. */
function look() {
  const modules = [...document.querySelectorAll('.xv-cond [aria-label^="X728"]')];
  const outside = [];
  for (const scaler of modules) {
    const box = scaler.getBoundingClientRect();
    for (const control of scaler.querySelectorAll('.xv-face button, .xv-face input')) {
      const place = (control.closest('.xv-knob') ?? control).getBoundingClientRect();
      if (!place.width || place.left < box.left - 1 || place.right > box.right + 1 || place.top < box.top - 1 || place.bottom > box.bottom + 1) outside.push(control.textContent || control.dataset.scK);
    }
  }
  const first = modules[0];
  const preset = first?.querySelector('[data-sc-preset="1"]');
  return { modules: modules.length, controls: modules.map((scaler) => scaler.querySelectorAll('.xv-face button, .xv-face input').length), outside,
    rate: first?.querySelector('[data-step="sc0-rate"] .dm-sr')?.textContent ?? null, title: preset?.title ?? null, lit: preset?.classList.contains('active') ?? null,
    alarm: first?.querySelector('[data-sc-screen="0"] [role="alert"]')?.textContent ?? '', posts: window.scalerPosts };
}

/** Opens the bay's tab with the SCALERs, runs the case and gives its problems. */
async function runCase(chrome, address, size, hasRate) {
  const problems = [];
  const name = `${size.width} x ${size.height}, ${hasRate ? 'a Tap with rate' : 'an older Tap'}`;
  const { browserContextId } = await chrome.send('Target.createBrowserContext');
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, parameters) => chrome.send(method, parameters, sessionId);
  const run = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  const state = () => run(`(${look})()`);
  const until = async (expression) => {
    for (const startedAt = Date.now(); Date.now() - startedAt < 30000; await sleep(100)) if (await run(expression)) return true;
    return false;
  };
  const press = async (selector) => { await run(`document.querySelector(${JSON.stringify(`.xv-cond ${selector}`)}).click()`); await sleep(500); };
  const expect = (what, seen, wanted) => { if (JSON.stringify(seen) !== JSON.stringify(wanted)) problems.push(`${name}: ${what} is ${JSON.stringify(seen)}, want ${JSON.stringify(wanted)}`); };
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Network.setBlockedURLs', { urls: ['*://localhost*', '*://[::1]*', '*:8467*'] });
  await send('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: address });
  const tab = '[data-view="vbconditioning"][data-page="1"]';
  if (!await until(`!!document.querySelector('${tab}')`)) return [`${name}: CONDITIONING has no second tab`];
  await run(`(${standIn})(${hasRate}); document.querySelector('${tab}').click()`);
  if (!await until(`document.querySelector('.xv-cond [aria-label="X728 SCALER 1"]')?.getBoundingClientRect().width > 0 && !!document.querySelector('.xv-cond [data-step="sc0-rate"] [data-sc-pick]')`)) return [`${name}: X728 SCALER does not show`];
  await sleep(1500);

  let seen = await state();
  expect('the number of SCALER modules', seen.modules, 2);
  expect('the keys and knobs of each', seen.controls, [CONTROLS, CONTROLS]);
  expect('the list of keys and knobs off their module', seen.outside, []);
  expect('the RATE screen', seen.rate, 'AS INPUT');
  expect('the title of preset 1', seen.title, `preset 1: 16:9 at source${hasRate ? ', rate 50, scan AS INPUT' : ''}`);
  // an older Tap gives no rate: the preset is the one in use
  expect('preset 1 lit', seen.lit, !hasRate);

  await press('[data-step="sc0-rate"] [data-step-dir="-1"]');
  seen = await state();
  expect('the request of BACK', seen.posts.at(-1), { unit: 'sc1', set: { rate: '60/1' } });
  expect('the RATE screen after BACK', seen.rate, hasRate ? '60' : 'AS INPUT');
  expect('the refusal on the screen', seen.alarm, hasRate ? '' : 'unknown field rate');
  if (hasRate) {
    await press('[data-step="sc0-rate"] [data-step-dir="-1"]');
    await press('[data-step="sc0-rate"] [data-step-dir="-1"]');
    seen = await state();
    expect('the request of the third BACK', seen.posts.at(-1), { unit: 'sc1', set: { rate: '50/1' } });
    expect('preset 1 lit at its rate', seen.lit, true);
  }
  if (hasRate) {
    await press('[data-step="sc0-scan"] [data-step-dir="-1"]');
    seen = await state();
    expect('the request of BACK on the SCAN ring', seen.posts.at(-1), { unit: 'sc1', set: { scan: 'interlaced' } });
  }
  await chrome.send('Target.disposeBrowserContext', { browserContextId });
  return problems;
}

const server = await serve(options.dir);
const chrome = await startChrome();
const problems = [];
try {
  for (const size of SIZES) {
    for (const hasRate of [true, false]) problems.push(...await runCase(chrome, `http://127.0.0.1:${server.address().port}/#vbconditioning/mxl`, size, hasRate));
  }
} finally {
  await chrome.close();
  server.close();
}
for (const problem of problems) console.log(`FAIL ${problem}`);
console.log(problems.length ? `check-scaler-face: ${problems.length} problem(s)` : 'check-scaler-face: all good');
process.exit(problems.length ? 1 : 0);
