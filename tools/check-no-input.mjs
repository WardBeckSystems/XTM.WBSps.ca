#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The missing-input test (#162): with no source the meters are at rest and the page says why. A tone plays only when asked for.
 *
 * Why: the meters showed an internal tone as if it were the signal, in four cases. Each case is tested here:
 *  - no-device   the system has no audio input            → NO INPUT
 *  - refused     the microphone is refused                → `MIC BLOCKED`
 *  - cancelled   the share window is closed with no pick  → NO INPUT
 *  - failed      a picked device does not open            → NO INPUT
 *
 * What it does: it serves a built XTM (Ward-Beck XTM console) on a random port and opens it in its own headless Chrome, a fresh profile for each
 * case. The browser's capture functions are replaced in the page. No request leaves this server: the Audio Tap on :8467 is never
 * reached, read or written. Before any press it wants no capture question and the audio notice; it presses CONNECT AUDIO.
 * After the first click and 10 s it wants: no oscillator made, all the meter levels at rest, the words and
 * the TONE key to be seen. Then it presses TONE (or `TEST GEN`, `INPUT 4`) and wants the tone on the meters and the words gone.
 * In Ward-Beck.com and MXL (Media eXchange Layer) the words are on the screen of the meter; in the other looks they are beside the key.
 *
 * Reads:   the build (--dir)
 * Writes:  nothing (a temporary Chrome profile, removed); with --shots FOLDER a picture of each case
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     npm run test:no-input -- --dir /tmp/build
 *
 * Exit: 0 all good, 1 a case failed, 2 a usage or start error.
 * Related: tools/check-looks.mjs (its server and its Chrome), src/views/no-input.ts
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { serve, startChrome } from './check-looks.mjs';

const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));

/** The cases: the look, the devices, what each capture does, what starts the source, the words, and the key that starts the tone. */
const CASES = [
  { id: 'no-device', look: 'wbs-ca', devices: [], say: 'NO INPUT', tone: 'TONE' },
  { id: 'refused', look: 'mxl', devices: ['a'], microphoneError: 'NotAllowedError', say: 'MIC BLOCKED', tone: 'TONE' },
  { id: 'cancelled', look: 'wbs-dark', devices: ['a'], microphoneError: 'NotAllowedError', before: "xtmModel.mode='D';xtmModel.d.src=1", say: 'NO INPUT', tone: 'TEST GEN' },
  { id: 'failed', look: 'mccurdy-light', devices: ['a', 'b'], bad: 'b', say: 'NO INPUT', tone: 'TEST GEN',
    after: "(()=>{const s=document.getElementById('selectDevice');if(![...s.options].some(o=>o.value==='b'))s.add(new Option('Line b','b'));s.value='b';s.dispatchEvent(new Event('change'))})()" },
  { id: 'no-device, APK', look: 'apk', devices: [], say: 'NO INPUT', tone: 'TONE' },
];

/** Runs before the page's own code: the capture functions of the case, and the count of the oscillators. */
const stub = (testCase) => `(()=>{
  const c=${JSON.stringify(testCase)},no=(n)=>Promise.reject(new DOMException('the test: '+n,n)),md=navigator.mediaDevices;
  window.__osc=0;const osc=BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator=function(){window.__osc++;return osc.call(this)};
  md.enumerateDevices=async()=>c.devices.map((d)=>({kind:'audioinput',deviceId:d,groupId:d,label:'Line '+d}));
  window.__asked=0;window.__wantAudioNotice=true; // the audio notice shows in this headless test (src/app/audio-notice.ts)
  md.getDisplayMedia=()=>{window.__asked++;return no('NotAllowedError')};
  md.getUserMedia=(q)=>{window.__asked++;
    if(c.microphoneError)return no(c.microphoneError);
    const want=JSON.stringify(q?.audio?.deviceId??'');
    if(!c.devices.length)return no('NotFoundError');
    if(c.bad&&(window.__failed||want.includes('"'+c.bad+'"'))){window.__failed=true;return no('NotReadableError')} // the device takes the audio system with it
    return Promise.resolve(new AudioContext().createMediaStreamDestination().stream); // an open input with no sound
  };
  navigator.permissions.query=async()=>({state:'prompt',onchange:null});
})()`;

/** What the page shows now: the oscillators made, the levels, the words that can be seen, the TONE key. */
const LOOK = `(()=>{
  const seen=(e)=>{const r=e?.getBoundingClientRect();return !!r&&r.width>2&&r.height>2&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})};
  const key=document.querySelector('.no-input-key'),r=key?.getBoundingClientRect(),vfd=document.getElementById('xvfd_group'),dm=document.querySelector('.no-input .dm-name');
  const top=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),l=xtmAudio.getLevels();
  return {osc:__osc,peak:Math.max(...l.vuDb,...l.ppmDb,...(l.dbfs??[])),source:xtmAudio.sourceType,
    say:[seen(dm)?dm.dataset.dm??dm.textContent:'',seen(vfd)?(vfd.getAttribute('data-text')??'').trim():''].filter(Boolean),
    key:seen(key)&&top===key?{x:r.x+r.width/2,y:r.y+r.height/2,w:Math.round(r.width),h:Math.round(r.height)}:null};
})()`;

/** Runs one case and gives its problems. */
/** A case's name in the progress lines: one word (tools/deploy-tui.py splits on spaces). */
const caseLabel = (testCase) => `${testCase.id.replace(/\W+/g, '-')}@${testCase.look}`;
/** Tells the step a case is on (user, 2026-12-20: "and no-input … expand it for the next deploy"): tools/deploy-tui.py shows it beside the case. */
const step = (testCase, text) => console.log(`· step ${caseLabel(testCase)} ${text}`);

async function runCase(chrome, base, testCase, shots) {
  const { browserContextId } = await chrome.send('Target.createBrowserContext');
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId, width: 1600, height: 1000 });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, parameters) => chrome.send(method, parameters, sessionId);
  const run = async (expression) => {
    const evaluation = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (evaluation.exceptionDetails) throw new Error(evaluation.exceptionDetails.exception?.description ?? evaluation.exceptionDetails.text);
    return evaluation.result.value;
  };
  const until = async (expression, milliseconds) => { for (const startedAt = Date.now(); Date.now() - startedAt < milliseconds; await sleep(100)) if (await run(expression).catch(() => false)) return true; return false; };
  const click = async (horizontalPosition, verticalPosition) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: horizontalPosition, y: verticalPosition, button: 'left', clickCount: 1 }); };
  const bad = [];
  try {
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
    await send('Network.setBypassServiceWorker', { bypass: true });
    await send('Network.setBlockedURLs', { urls: ['*://localhost*', '*://[::1]*', '*:8467*'] });
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, screenWidth: 1600, screenHeight: 1000, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: stub(testCase) });
    step(testCase, 'loading the page');
    await send('Page.navigate', { url: `${base}#timing/${testCase.look}` });
    if (!await until("!!window.xtmCtx&&document.readyState==='complete'&&!!document.querySelector('#visualizerStage svg')", 30000)) throw new Error('the page did not start');
    step(testCase, 'the hunt for a source (4 s)');
    await sleep(4000); // (the hunt for a source starts after 3 s)
    if (testCase.before) await run(testCase.before);
    // the audio notice (src/app/audio-notice.ts): nothing asked for capture before it is answered; CONNECT AUDIO is the
    // user's yes, and that press may ask
    const asked = await run('__asked');
    if (asked) bad.push(`${asked} capture question(s) before the audio notice was answered, want 0`);
    const go = await run(`(()=>{const b=document.querySelector('#wbsAudioNotice [data-an=go]');if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    if (!go) bad.push('no audio notice with CONNECT AUDIO');
    else { await click(go.x, go.y); await sleep(300); }
    // the first click: on a place with no control
    const at = await run(`(()=>{for(let y=innerHeight-20;y>20;y-=10)for(let x=20;x<innerWidth;x+=40){const e=document.elementFromPoint(x,y);if(e&&!e.closest('button,a,input,select,[role],[tabindex],[data-btn],[class*=consent],[class*=banner],#auxDrawer,#settingsStage,footer,nav'))return {x,y}}})()`);
    await click(at.x, at.y);
    if (testCase.after) { await until("xtmAudio.sourceType==='mic'", 5000); await run(testCase.after); }
    step(testCase, `no source: the meters at rest, the words "${testCase.say}" (10 s)`);
    await sleep(10000);
    const before = await run(LOOK);
    if (shots) writeFileSync(join(shots, `${testCase.id.replace(/\W+/g, '-')}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    if (before.osc) bad.push(`${before.osc} oscillator(s) made, want 0`);
    if (before.source !== 'none') bad.push(`the source is "${before.source}", want none`);
    if (before.peak > -60) bad.push(`a meter shows ${before.peak.toFixed(1)} dB, want it at rest`);
    // (the screen of the meter shows `MIC BLOCKED` in two steps)
    if (before.say.length !== 1 || !testCase.say.includes(before.say[0])) bad.push(`the page says ${JSON.stringify(before.say)}, want one "${testCase.say}"`);
    if (!before.key) bad.push('no TONE key to be seen');
    else if (before.key.w < 24 || before.key.h < 24) bad.push(`the TONE key is ${before.key.w} × ${before.key.h} px, want 24 or more`);
    if (testCase.tone === 'TONE') { if (before.key) await click(before.key.x, before.key.y); } else await run("window.xtmView.onButtonPressed('INPUT_4')");
    step(testCase, `pressed ${testCase.tone}: the tone on the meters (2.5 s)`);
    await sleep(2500);
    const after = await run(LOOK);
    if (!(after.peak > -40)) bad.push(`after ${testCase.tone} the meters show ${after.peak} dB, want the tone`);
    if (after.say.some((word) => testCase.say.includes(word)) || after.key) bad.push(`after ${testCase.tone} the page still says ${JSON.stringify(after.say)}`);
    return bad;
  } finally { await chrome.send('Target.disposeBrowserContext', { browserContextId }); }
}

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, shots: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || !options.dir || !existsSync(join(options.dir, 'index.html'))) {
  console.log('usage: node tools/check-no-input.mjs --dir BUILD [--shots DIR]');
  process.exit(options.help ? 0 : 2);
}
if (options.shots) mkdirSync(options.shots, { recursive: true });
const server = await serve(resolve(options.dir));
let chrome, failed = 0;
try {
  chrome = await startChrome();
  // the progress, a line each (tools/deploy-tui.py): the cases first, then each as it opens and as it ends
  console.log(`· todo ${CASES.map(caseLabel).join(' ')}`);
  let finished = 0;
  for (const testCase of CASES) {
    console.log(`· open ${caseLabel(testCase)}`);
    const startedAt = Date.now();
    const bad = await runCase(chrome, `http://127.0.0.1:${server.address().port}/`, testCase, options.shots).catch((caseError) => [caseError.message]);
    finished++;
    console.log(`· done ${finished}/${CASES.length} ${caseLabel(testCase)} ${bad.length ? 'fail' : 'ok'} ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
    console.log(`${bad.length ? '✘' : '✔'} ${testCase.id} (${testCase.look})${bad.map((fault) => `\n    ${fault}`).join('')}`);
    if (bad.length) failed++;
  }
} finally { await chrome?.close(); server.close(); }
process.exitCode = failed ? 1 : 0;
