#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The waiting-bucket test: a view whose code is late says LOADING, and one whose code does not come says `DID NOT LOAD` with `TRY AGAIN`.
 *
 * Why: the code of a view loads on its first show. While it was late, or when it failed, the bucket was empty with no sign.
 *
 * What it does: it serves a built XTM (Ward-Beck XTM console) on a random port and opens SPROCKETS in its own headless Chrome, in two looks
 * (one bucket, and the APK (APK.audio) look with the view over two). The Audio Tap is blocked. It looks at the view four times:
 *  - free     the code comes at once           → no sign; where each module is
 *  - held     the code file is held back       → nothing for the first part of the second, then LOADING, on the screen;
 *             then the file is let go          → no sign, each module where it is when nothing is held back, no layout shift
 *  - refused  the code file fails              → `DID NOT LOAD` and a `TRY AGAIN` key that can be pressed; refused again: the same
 *             then the file comes              → TRY AGAIN brings the modules, once, at the same places, with no page load
 *
 * Reads:   the build (--dir)
 * Writes:  nothing (a temporary Chrome profile, removed); with --shots FOLDER a picture of each sign
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     npm run test:view-wait -- --dir /tmp/build
 *
 * Exit: 0 all good, 1 a case failed, 2 a usage or start error.
 * Related: tools/check-looks.mjs (its server and its Chrome), src/app/view-wait.ts, src/app/lazy-mount.ts
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { serve, startChrome } from './check-looks.mjs';

const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
const LOOKS = ['wbs-ca', 'apk'];
const SIZE = { width: 1600, height: 1000 };
/** The first sign may come after this long, in milliseconds (view-wait.ts `WAIT_MS` is 1000). */
const EARLY = 800, LATE = 3000;

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, shots: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || !options.dir || !existsSync(join(options.dir, 'index.html'))) {
  console.log('usage: node tools/check-view-wait.mjs --dir BUILD [--shots DIR]');
  process.exit(options.help ? 0 : 2);
}
if (options.shots) mkdirSync(options.shots, { recursive: true });
/** The code file of SPROCKETS: the one that has the words of its face. */
const assets = join(resolve(options.dir), 'assets');
const chunk = readdirSync(assets).find((fileName) => { if (!fileName.endsWith('.js')) return false; const fileText = readFileSync(join(assets, fileName), 'utf8'); return fileText.includes('FULL-COAT') && fileText.includes('MAG WRITER'); });
if (!chunk) { console.error('check-view-wait: no code file of SPROCKETS in the build'); process.exit(2); }

/** What the view shows now: the sign, its key, the modules and where they are. */
const LOOK = `(()=>{
  const st=document.getElementById('sprocketsStage'),box=(e)=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round).join()};
  const sign=st.querySelector('.view-wait'),key=sign?.querySelector('button'),on=(e)=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!t&&e.contains(t)};
  const k=key?.getBoundingClientRect(),mods=[...st.querySelectorAll('.wbs-mod')];
  return {signs:document.querySelectorAll('.view-wait').length,say:sign?.querySelector('.dm-name')?.dataset.dm??'',seen:!!sign&&on(sign),
    key:key&&on(key)?{x:k.x+k.width/2,y:k.y+k.height/2,w:k.width,h:k.height,s:key.textContent}:null,mods:mods.length,places:[box(st),...mods.map(box)].join(' | '),shift:window.__shift};
})()`;

/** Opens SPROCKETS with its code file let through ('pass'), held back ('hold') or refused ('fail'). */
async function open(chrome, base, look, mode) {
  const { browserContextId } = await chrome.send('Target.createBrowserContext');
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId, ...SIZE });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, parameters) => chrome.send(method, parameters, sessionId);
  const page = { mode, held: [], asked: 0, loads: 0 };
  chrome.on((message) => {
    if (message.sessionId !== sessionId) return;
    if (message.method === 'Page.loadEventFired') page.loads++;
    if (message.method !== 'Fetch.requestPaused') return;
    const { requestId } = message.params;
    page.asked++;
    if (page.mode === 'hold') page.held.push(requestId);
    else (page.mode === 'fail' ? send('Fetch.failRequest', { requestId, errorReason: 'Failed' }) : send('Fetch.continueRequest', { requestId })).catch(() => {});
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Network.setBlockedURLs', { urls: ['*://localhost*', '*://[::1]*', '*:8467*', '*:9013*', '*:9014*', '*:9015*', '*:9016*', '*:9017*'] });
  await send('Fetch.enable', { patterns: [{ urlPattern: `*${chunk}*` }] });
  await send('Emulation.setDeviceMetricsOverride', { ...SIZE, screenWidth: SIZE.width, screenHeight: SIZE.height, deviceScaleFactor: 1, mobile: false });
  // The page loads itself again once when a code file fails (index.html, a page left open across a deploy): that is done here already.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{sessionStorage.setItem('xtm.reloadedForBuild',String(Date.now()))}catch{}
    performance.setResourceTimingBufferSize(5000);
    new MutationObserver((records,observer)=>{if(document.querySelector('.view-wait')){window.__saidAt=performance.now();observer.disconnect()}}).observe(document,{childList:true,subtree:true});
    window.__shift=0;new PerformanceObserver((l)=>{for(const e of l.getEntries())window.__shift+=e.value}).observe({type:'layout-shift',buffered:true});` });
  page.look = async () => {
    const evaluation = await send('Runtime.evaluate', { expression: LOOK, returnByValue: true });
    if (evaluation.exceptionDetails) throw new Error(evaluation.exceptionDetails.exception?.description ?? evaluation.exceptionDetails.text);
    return evaluation.result.value;
  };
  /** Looks until `ok` is true of what shows, at most `ms`; gives the last look. */
  page.until = async (ok, milliseconds = 30000) => { let state = null; for (const startedAt = Date.now(); Date.now() - startedAt < milliseconds; await sleep(50)) { state = await page.look().catch(() => null); if (state && ok(state)) return state; } return state ?? Promise.reject(new Error('the page did not start')); };
  /**
   * Gives the milliseconds from the request of the code file to the first sign, both on the page's own clock, or null when
   * one of the two is not there. The entry of the request is there only after the file is in.
   * Why: the time at which this test hears of a request is later than the request by as long as the machine is busy, so a
   * wait that began there read short (565 and 754 milliseconds for a wait of 1000).
   */
  page.waited = async () => (await send('Runtime.evaluate', { expression: `(()=>{const asked=performance.getEntriesByType('resource').find((entry)=>entry.name.includes(${JSON.stringify(chunk)}));return asked&&window.__saidAt?Math.round(window.__saidAt-asked.startTime):null})()`, returnByValue: true })).result.value;
  page.zero = () => send('Runtime.evaluate', { expression: 'window.__shift=0' });
  page.go = async () => { page.mode = 'pass'; for (const requestId of page.held.splice(0)) await send('Fetch.continueRequest', { requestId }); };
  page.press = async ({ x: horizontalPosition, y: verticalPosition }) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: horizontalPosition, y: verticalPosition, button: 'left', clickCount: 1 }); };
  page.shot = async (name) => { if (options.shots) writeFileSync(join(options.shots, `${name}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
  page.close = () => chrome.send('Target.disposeBrowserContext', { browserContextId });
  await send('Page.navigate', { url: `${base}#sprockets/${look}` });
  return page;
}

/** Waits for the modules and the rest of the fit, and gives the look. */
async function settled(page) { await page.until((state) => state.mods > 0); await sleep(3000); return page.look(); }

/** Runs the cases in one look and gives their problems. */
async function runLook(chrome, base, look) {
  const bad = [];
  let page = await open(chrome, base, look, 'pass');
  const free = await settled(page);
  await page.close();
  if (free.signs || !free.mods) bad.push(`free: ${free.signs} sign(s) and ${free.mods} modules, want none and some`);
  const same = (what, state) => {
    if (state.signs) bad.push(`${what}: the sign "${state.say}" stays over the modules`);
    if (state.places !== free.places) bad.push(`${what}: the modules are not where they are when nothing is held back\n      ${state.places}\n      ${free.places}`);
  };

  page = await open(chrome, base, look, 'hold');
  while (!page.asked) await sleep(20);
  let state = await page.until((candidate) => candidate.signs > 0, LATE + 2000);
  if (state.say !== 'LOADING' || state.signs !== 1 || !state.seen || state.key) bad.push(`held: the bucket says ${JSON.stringify(state.say)} (${state.signs} signs, ${state.seen ? 'seen' : 'not to be seen'}), want one LOADING with no key`);
  await page.shot(`loading-${look}`);
  await page.zero(); await page.go();
  state = await settled(page);
  const waited = await page.waited();
  if (waited === null || waited < EARLY || waited > LATE) bad.push(`held: LOADING came after ${waited ?? 'an unread number of'} ms, want ${EARLY} to ${LATE}`);
  same('held, then let go', state);
  if (state.shift > 0.001) bad.push(`held, then let go: a layout shift of ${state.shift.toFixed(4)}, want none`);
  await page.close();

  page = await open(chrome, base, look, 'fail');
  const failed = async (what) => {
    state = await page.until((candidate) => candidate.key, 20000);
    if (state.say !== 'DID NOT LOAD' || state.signs !== 1 || !state.seen || state.key?.s !== 'TRY AGAIN') { bad.push(`${what}: the bucket says ${JSON.stringify(state.say)} with the key ${JSON.stringify(state.key?.s ?? null)}, want DID NOT LOAD and TRY AGAIN`); return false; }
    if (state.key.w < 24 || state.key.h < 24) bad.push(`${what}: the key is ${state.key.w} × ${state.key.h} px, want 24 or more`);
    return true;
  };
  if (await failed('refused')) {
    await page.shot(`did-not-load-${look}`);
    const asked = page.asked;
    await page.press(state.key);
    for (const startedAt = Date.now(); page.asked === asked && Date.now() - startedAt < 5000;) await sleep(50);
    if (page.asked === asked) bad.push('TRY AGAIN did not ask for the file again');
    await sleep(500);
    if (await failed('refused two times')) {
      page.mode = 'pass';
      await page.press(state.key);
      state = await settled(page);
      same('TRY AGAIN', state);
      if (page.loads !== 1) bad.push(`TRY AGAIN: the page was loaded ${page.loads} times, want 1`);
    }
  }
  await page.close();
  return bad;
}

const server = await serve(resolve(options.dir));
let chrome, failures = 0;
try {
  chrome = await startChrome();
  for (const look of LOOKS) {
    const bad = await runLook(chrome, `http://127.0.0.1:${server.address().port}/`, look).catch((lookError) => [lookError.message]);
    console.log(`${bad.length ? '✘' : '✔'} the waiting bucket (${look})${bad.map((fault) => `\n    ${fault}`).join('')}`);
    if (bad.length) failures++;
  }
} finally { await chrome?.close(); server.close(); }
process.exit(failures ? 1 : 0);
