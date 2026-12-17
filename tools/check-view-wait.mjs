#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The waiting-bucket test: a view whose code is late says LOADING, and one whose code does not come says DID NOT LOAD with TRY AGAIN.
 *
 * Why: the code of a view loads on its first show. While it was late, or when it failed, the bucket was empty with no sign.
 *
 * What it does: it serves a built XTM on a random port and opens SPROCKETS in its own headless Chrome, in two looks
 * (one bucket, and the APK look with the view over two). The Audio Tap is blocked. It looks at the view four times:
 *  - free     the code comes at once           → no sign; where each module is
 *  - held     the code file is held back       → nothing for the first part of the second, then LOADING, on the screen;
 *             then the file is let go          → no sign, each module where it is when nothing is held back, no layout shift
 *  - refused  the code file fails              → DID NOT LOAD and a TRY AGAIN key that can be pressed; refused again: the same
 *             then the file comes              → TRY AGAIN brings the modules, once, at the same places, with no page load
 *
 * Reads:   the build (--dir)
 * Writes:  nothing (a temporary Chrome profile, removed); with --shots DIR a picture of each sign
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LOOKS = ['wbs-ca', 'apk'];
const SIZE = { width: 1600, height: 1000 };
/** The first sign may come after this long, ms (view-wait.ts WAIT_MS is 1000). */
const EARLY = 800, LATE = 3000;

const { values: o } = parseArgs({ options: { dir: { type: 'string' }, shots: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (o.help || !o.dir || !existsSync(join(o.dir, 'index.html'))) {
  console.log('usage: node tools/check-view-wait.mjs --dir BUILD [--shots DIR]');
  process.exit(o.help ? 0 : 2);
}
if (o.shots) mkdirSync(o.shots, { recursive: true });
/** The code file of SPROCKETS: the one that has the words of its face. */
const assets = join(resolve(o.dir), 'assets');
const chunk = readdirSync(assets).find((f) => { if (!f.endsWith('.js')) return false; const s = readFileSync(join(assets, f), 'utf8'); return s.includes('FULL-COAT') && s.includes('MAG WRITER'); });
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
  const send = (m, p) => chrome.send(m, p, sessionId);
  const p = { mode, held: [], asked: 0, askedAt: 0, loads: 0 };
  chrome.on((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Page.loadEventFired') p.loads++;
    if (m.method !== 'Fetch.requestPaused') return;
    const { requestId } = m.params;
    p.asked++; p.askedAt ||= Date.now();
    if (p.mode === 'hold') p.held.push(requestId);
    else (p.mode === 'fail' ? send('Fetch.failRequest', { requestId, errorReason: 'Failed' }) : send('Fetch.continueRequest', { requestId })).catch(() => {});
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Network.setBlockedURLs', { urls: ['*://localhost*', '*://[::1]*', '*:8467*', '*:9013*', '*:9014*', '*:9015*', '*:9016*', '*:9017*'] });
  await send('Fetch.enable', { patterns: [{ urlPattern: `*${chunk}*` }] });
  await send('Emulation.setDeviceMetricsOverride', { ...SIZE, screenWidth: SIZE.width, screenHeight: SIZE.height, deviceScaleFactor: 1, mobile: false });
  // The page loads itself again once when a code file fails (index.html, a page left open across a deploy): that is done here already.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{sessionStorage.setItem('xtm.reloadedForBuild',String(Date.now()))}catch{}
    window.__shift=0;new PerformanceObserver((l)=>{for(const e of l.getEntries())window.__shift+=e.value}).observe({type:'layout-shift',buffered:true});` });
  p.look = async () => {
    const r = await send('Runtime.evaluate', { expression: LOOK, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  /** Looks until `ok` is true of what shows, at most `ms`; gives the last look. */
  p.until = async (ok, ms = 30000) => { let s = null; for (const t = Date.now(); Date.now() - t < ms; await sleep(50)) { s = await p.look().catch(() => null); if (s && ok(s)) return s; } return s ?? Promise.reject(new Error('the page did not start')); };
  p.zero = () => send('Runtime.evaluate', { expression: 'window.__shift=0' });
  p.go = async () => { p.mode = 'pass'; for (const requestId of p.held.splice(0)) await send('Fetch.continueRequest', { requestId }); };
  p.press = async ({ x, y }) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  p.shot = async (name) => { if (o.shots) writeFileSync(join(o.shots, `${name}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
  p.close = () => chrome.send('Target.disposeBrowserContext', { browserContextId });
  await send('Page.navigate', { url: `${base}#sprockets/${look}` });
  return p;
}

/** Waits for the modules and the rest of the fit, and gives the look. */
async function settled(p) { await p.until((s) => s.mods > 0); await sleep(3000); return p.look(); }

/** Runs the cases in one look and gives their problems. */
async function runLook(chrome, base, look) {
  const bad = [];
  let p = await open(chrome, base, look, 'pass');
  const free = await settled(p);
  await p.close();
  if (free.signs || !free.mods) bad.push(`free: ${free.signs} sign(s) and ${free.mods} modules, want none and some`);
  const same = (what, s) => {
    if (s.signs) bad.push(`${what}: the sign "${s.say}" stays over the modules`);
    if (s.places !== free.places) bad.push(`${what}: the modules are not where they are when nothing is held back\n      ${s.places}\n      ${free.places}`);
  };

  p = await open(chrome, base, look, 'hold');
  while (!p.askedAt) await sleep(20);
  let s = await p.until((x) => x.signs > 0, LATE + 2000);
  const ms = Date.now() - p.askedAt;
  if (s.say !== 'LOADING' || s.signs !== 1 || !s.seen || s.key) bad.push(`held: the bucket says ${JSON.stringify(s.say)} (${s.signs} signs, ${s.seen ? 'seen' : 'not to be seen'}), want one LOADING with no key`);
  else if (ms < EARLY || ms > LATE) bad.push(`held: LOADING came after ${ms} ms, want ${EARLY} to ${LATE}`);
  await p.shot(`loading-${look}`);
  await p.zero(); await p.go();
  s = await settled(p);
  same('held, then let go', s);
  if (s.shift > 0.001) bad.push(`held, then let go: a layout shift of ${s.shift.toFixed(4)}, want none`);
  await p.close();

  p = await open(chrome, base, look, 'fail');
  const failed = async (what) => {
    s = await p.until((x) => x.key, 20000);
    if (s.say !== 'DID NOT LOAD' || s.signs !== 1 || !s.seen || s.key?.s !== 'TRY AGAIN') { bad.push(`${what}: the bucket says ${JSON.stringify(s.say)} with the key ${JSON.stringify(s.key?.s ?? null)}, want DID NOT LOAD and TRY AGAIN`); return false; }
    if (s.key.w < 24 || s.key.h < 24) bad.push(`${what}: the key is ${s.key.w} × ${s.key.h} px, want 24 or more`);
    return true;
  };
  if (await failed('refused')) {
    await p.shot(`did-not-load-${look}`);
    const asked = p.asked;
    await p.press(s.key);
    for (const t = Date.now(); p.asked === asked && Date.now() - t < 5000;) await sleep(50);
    if (p.asked === asked) bad.push('TRY AGAIN did not ask for the file again');
    await sleep(500);
    if (await failed('refused two times')) {
      p.mode = 'pass';
      await p.press(s.key);
      s = await settled(p);
      same('TRY AGAIN', s);
      if (p.loads !== 1) bad.push(`TRY AGAIN: the page was loaded ${p.loads} times, want 1`);
    }
  }
  await p.close();
  return bad;
}

const server = await serve(resolve(o.dir));
let chrome, failures = 0;
try {
  chrome = await startChrome();
  for (const look of LOOKS) {
    const bad = await runLook(chrome, `http://127.0.0.1:${server.address().port}/`, look).catch((e) => [e.message]);
    console.log(`${bad.length ? '✘' : '✔'} the waiting bucket (${look})${bad.map((b) => `\n    ${b}`).join('')}`);
    if (bad.length) failures++;
  }
} finally { await chrome?.close(); server.close(); }
process.exit(failures ? 1 : 0);
