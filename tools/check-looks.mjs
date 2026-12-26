#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The looks test (#150): a look changes colours and lettering, never where a control is.
 *
 * Why: a rule in css/themes/<look>.css can move a rack key in one look only, and nothing in CI saw it. A person who
 * changes the look must find every key where it was.
 *
 * What it does:
 *  - Serves a built XTM (Ward-Beck XTM console) on a random port and opens it in its own headless Chrome: one fresh, separate profile for each
 *    look, at 1600 × 1000. No request leaves this server (the page's Content-Security-Policy and the DevTools block list):
 *    the Audio Tap on :8467 is never reached, read or written. It clicks nothing.
 *  - In each look it loads each view by its address (#view/look), a fresh page each time, and waits until the layout rests: the code and the
 *    fonts loaded, the page idle, the stage shown, and every control in one place for 500 milliseconds. There is no fixed wait.
 *  - Then it runs the CHECKS (below) that ask for that view and look. Each measures in the page and judges afterwards.
 *  - A finding that tools/check-looks.allow.json names (with its reason) is allowed. Any other finding is measured a
 *    second time, one page at a time, and fails the test when it is found again.
 *
 * The check 'controls' compares every control (button, select, input, link, role=button / slider / switch, tab stop)
 * with the same control in wbs-ca: moved or resized more than 4 pixels, or shown in only one of the two. A control is known
 * by its module, its element type and its name (id, else aria-label, title, text, with each number read as '#'; a ring's BACK / NEXT without the pick beside it), then by
 * its count among those of the same name.
 *
 * The check 'warning': LOSS OF SIGNAL on the loudness scope is at least 4.5 : 1 in every look (#155, tools/check-looks-warning.mjs).
 *
 * The check 'refit': the side menus fit again, and nothing moves. Run it with --reduced-motion too.
 *
 * To add a check: put an object in CHECKS (a check in its own file can be imported and added there):
 *   { id, looks, views,   which to open: each a list of names, or 'all'
 *     measure,            a page expression (string) that gives JSON (JavaScript Object Notation). LOOKS_PAGE is at hand in it: controls(),
 *                         shown(element), contrast(colourA, colourB)
 *     judge(at, o) }      at(look, view) is what measure gave; returns findings { look, view, control, what, text }.
 *                         'controls' gives what: 'moved' | 'resized' | 'missing' | 'extra', and `px` (pixels)
 *
 * tools/check-looks.allow.json: a list of `{ check, look, view, control, what, px, reason }`. `reason` is required; each
 * other part left out matches all. look, view and what: one name or a list; control: a regular expression; `px`: the
 * most a control may be off. An entry of a look alone (APK (APK.audio)) still opens that look only for the checks that need it.
 *
 * Reads:   the build (--dir), src/app/switcher/view-table.ts (STAGES: the views), tools/check-looks.allow.json
 * Writes:  nothing (a temporary Chrome profile, removed); with --json FILE all findings, the allowed ones too;
 *          with --shots FOLDER a picture of each view in each look
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     node tools/check-looks.mjs --dir /tmp/build                             # all views, all checks
 *     node tools/check-looks.mjs --dir /tmp/build --views faders,coms --looks wbs-uk
 *     node tools/check-looks.mjs --dir /tmp/build --check controls --json /tmp/looks.json
 *     node tools/check-looks.mjs --dir /tmp/build --check refit --reduced-motion   # as a person who asks for less motion
 *
 * Exit: 0 all in place, 1 a finding that is not allowed (or a view that failed), 2 a usage or start error.
 * Related: tools/check-themes.mjs (the CSS (Cascading Style Sheets) rules of the looks), tools/module-test.mjs, tools/theme-css-plugin.mjs
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { warning } from './check-looks-warning.mjs';
import { THEMES } from './theme-css-plugin.mjs';
import { createProofs, viewOwners } from './proofs.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
/** The look that the others are compared with. */
export const REFERENCE = 'wbs-ca';
/** Every look of the XTM (one list: the build's). */
export const LOOKS = Object.keys(THEMES);
/** How far a control may be from its place in wbs-ca, in pixels. Why 4: the audit's line; lettering differs by a pixel or two. */
const TOLERANCE = 4;
const SIZE = { width: 1600, height: 1000 };
/** The layout rests when no control moved for REST_MS and REST_LOOKS looks at it; a view that does not in SETTLE_MAX fails (90 s: a busy machine needed more than 30 s for one theme file). */
const REST_MILLISECONDS = 500, REST_LOOKS = 5, SETTLE_MAXIMUM_MILLISECONDS = 90000;

/** The views with a stage, read from the switcher's STAGES (src/app/switcher/view-table.ts). m4000, meinberg2: in a private repository, not in every build. */
export const VIEWS = (() => {
  const switcherSource = readFileSync(join(ROOT, 'src/app/switcher/view-table.ts'), 'utf8');
  const block = switcherSource.match(/const STAGES[^=]*= \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const stagePairs = [...block.matchAll(/^\s+(\w+): \{ ids: \['(\w+)'/gm)].map((stageMatch) => [stageMatch[1], stageMatch[2]]);
  if (!stagePairs.length) throw new Error('no STAGES in src/app/switcher/view-table.ts');
  // (meterpanel is left out of a window of one rack, as SIZE is: its panel is at the top already)
  return Object.fromEntries(stagePairs.filter(([viewName]) => !['m4000', 'meinberg2', 'meterpanel'].includes(viewName)));
})();

/** The PLACEMENT maps. A declared show offers only its own map, and HOCKEY is declared at the start: these open with no show declared. */
export const PLACEMENT_VIEWS = (() => {
  const switcherSource = readFileSync(join(ROOT, 'src/app/switcher/view-groups.ts'), 'utf8');
  const quoted = (pattern) => [...(switcherSource.match(pattern)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((quotedMatch) => quotedMatch[1]);
  const venues = quoted(/const VENUES[^=]*= \[(.*)\];/), sports = quoted(/const SPORT_COLUMNS[^=]*= \[(.*)\];/).filter((word) => word in VIEWS);
  if (!venues.length || !sports.length) throw new Error('no VENUES or SPORT_COLUMNS in src/app/switcher/view-groups.ts');
  return [...venues, ...sports, 'sports', 'places'];
})();

/** What a check's `measure` may call in the page. */
const LOOKS_PAGE = `window.LOOKS_PAGE??={
  shown(e){const r=e.getBoundingClientRect();return r.width>=2&&r.height>=2&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})?r:null},
  controls(){
    // at rest: an animation with an end is put at its end (the coffee cup shakes by itself each 7 s)
    for(const a of document.getAnimations())if(Number.isFinite(a.effect?.getComputedTiming().endTime))try{a.finish()}catch{}
    const one=s=>(s||'').replace(/\\s+/g,' ').trim().replace(/\\d+/g,'#').slice(0,60),seen={},out=[];
    for(const e of document.querySelectorAll('button,select,input,textarea,a[href],[role=button],[role=slider],[role=switch],[tabindex="0"]')){
      const mod=e.closest('.wbs-mod'),at=e.closest('[id$=Stage]');
      const where=(at?at.id:'page')+(mod?' '+one(mod.dataset.model||mod.querySelector('.wbs-mod-top')?.textContent):'');
      const name=e.id&&!e.closest('.blocklySvg,[class*=blockly]')?'#'+e.id:one(e.getAttribute('aria-label')||e.title||(e.tagName==='SELECT'?'':e.textContent)||e.placeholder||e.className.baseVal||String(e.className));
      // a carousel turns for ever (the footer's logo drum, logo-loop.ts): its keys are measured where the drum is, so the
      // layout can rest and every look compares the same place (2026-12-18, XTM#178: the drum kept every view from resting)
      const drum=e.closest('[aria-roledescription=carousel]');
      // names that say a state are one control: a placed strip is CH 3 until the placement has loaded and POS 3 after
      // (Faders web/placed.ts), in a CH PATH (channel path) the short name of the placed position, FAR …; a bank key says
      // whether its bank is on screen, which is painted late
      const k=where+' | '+e.tagName.toLowerCase()+' '+name.replace(/^(BACK|NEXT): .*/,'$1').replace(/^POS # source/,'CH # source').replace(/^[A-Z#][A-Z# ]{0,11} source, NO TAP/,'CH # source, NO TAP').replace(/^(CHANNELS #-#): (not )?on screen.*/,'$1'),n=seen[k]=(seen[k]||0)+1,r=this.shown(drum||e);
      if(r)out.push([k+(n>1?' ('+n+')':''),Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]);
    }
    return out},
  contrast(a,b){
    const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const lum=s=>{c.clearRect(0,0,1,1);c.fillStyle='#000';c.fillStyle=s;c.fillRect(0,0,1,1);
      const [r,g,b]=[...c.getImageData(0,0,1,1).data].map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
    const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)},
};`;

/** Every control where wbs-ca has it. */
const controls = {
  id: 'controls', looks: 'all', views: 'all',
  measure: 'LOOKS_PAGE.controls()',
  judge(at, { looks, views }) {
    const out = [];
    for (const view of views) {
      if (!at(REFERENCE, view)) continue; // the view already failed there: without it every control would be 'extra'
      const referencePlaces = new Map(at(REFERENCE, view).map(([controlKey, ...place]) => [controlKey, place]));
      for (const look of looks) {
        if (look === REFERENCE || !at(look, view)) continue;
        const own = new Map(at(look, view).map(([controlKey, ...place]) => [controlKey, place]));
        for (const [control, [left, top, width, height]] of own) {
          const referencePlace = referencePlaces.get(control);
          if (!referencePlace) { out.push({ look, view, control, what: 'extra', text: `not in ${REFERENCE}` }); continue; }
          const move = Math.max(Math.abs(left - referencePlace[0]), Math.abs(top - referencePlace[1])), size = Math.max(Math.abs(width - referencePlace[2]), Math.abs(height - referencePlace[3]));
          if (move > TOLERANCE) out.push({ look, view, control, what: 'moved', px: move, text: `${left - referencePlace[0]}, ${top - referencePlace[1]} px (at ${left}, ${top}; ${REFERENCE} ${referencePlace[0]}, ${referencePlace[1]})` });
          if (size > TOLERANCE) out.push({ look, view, control, what: 'resized', px: size, text: `${width} × ${height} (${REFERENCE} ${referencePlace[2]} × ${referencePlace[3]})` });
        }
        for (const control of referencePlaces.keys()) if (!own.has(control)) out.push({ look, view, control, what: 'missing', text: `shown in ${REFERENCE}` });
      }
    }
    return out;
  },
};

/**
 * The side menus fit their names again and again, and nothing moves.
 * Why: with reduced motion each second fit read the old sizes and left MONITORING over its key's edge (#150: a 0.01 millisecond
 * transition on every element, css/components/a11y.css). A new class on <html> and a resize make fitSideKeys fit again.
 */
const refit = {
  id: 'refit', looks: [REFERENCE], views: ['timing'],
  measure: `(async()=>{
    const at=()=>new Map(LOOKS_PAGE.controls().map(([k,...r])=>[k,r])),first=at(),moved={};
    for(let i=0;i<3;i++){
      document.documentElement.classList.toggle('looks-refit-'+i);dispatchEvent(new Event('resize'));
      await new Promise(r=>setTimeout(r,300));
      for(const [k,r] of at()){const a=first.get(k),d=a?Math.max(...r.map((v,n)=>Math.abs(v-a[n]))):0;if(d>1)moved[k]=Math.max(moved[k]||0,d)}
    }
    return moved})()`,
  judge: (at, { looks, views }) => looks.flatMap((look) => views.flatMap((view) => Object.entries(at(look, view) ?? {})
    .map(([control, pixels]) => ({ look, view, control, what: 'refit', px: pixels, text: `moved ${pixels} px when the menus fitted again` })))),
};

/** The checks that run. Add yours here. */
export const CHECKS = [controls, warning, refit];

const names = (want, all) => (want === 'all' ? all : want);
const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };

/**
 * Serves the build. The policy on each answer keeps the page (and its workers) on this server: no Tap, no internet.
 * `api(url, method)` answers /api/… as a Tap does (check-module-pcb.mjs): a value is sent as JSON, undefined is a 404.
 */
export function serve(buildDirectory, api) {
  const policy = "default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'";
  const server = createServer((request, answer) => {
    const url = new URL(request.url, 'http://x');
    if (api && url.pathname.startsWith('/api/')) {
      const answerValue = api(url, request.method);
      answer.writeHead(answerValue === undefined ? 404 : 200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return answer.end(answerValue === undefined ? '' : JSON.stringify(answerValue));
    }
    const filePath = resolve(buildDirectory, `.${decodeURIComponent(url.pathname)}`.replace(/\/$/, '/index.html'));
    const ok = request.method === 'GET' && filePath.startsWith(buildDirectory + sep) && existsSync(filePath) && statSync(filePath).isFile();
    answer.writeHead(ok ? 200 : 404, { 'content-type': TYPES[extname(filePath)] ?? 'application/octet-stream', 'content-security-policy': policy });
    answer.end(ok ? readFileSync(filePath) : '');
  });
  return new Promise((resolveServer) => { server.listen(0, '127.0.0.1', () => resolveServer(server)); });
}

// The Audio Tap on this machine is live: its ports (the Tap, Ember+, NMOS (Networked Media Open Specifications), ST 2138, RPC (Remote Procedure Call)) are shut in Chrome itself, for the
// pages and their workers (2026-12-17: pages of tests had POSTed to it).
export const NO_TAP = `--host-resolver-rules=${[8467, 9000, 9012, 9013, 9014, 9015, 9016, 9017].map((pathDirectory) => `MAP *:${pathDirectory} ~NOTFOUND`).join(',')}`;

/** The command of `bin` that ends when this process ends, also when this process is killed (setpriv of Linux). */
export const tied = (bin) => ((process.env.PATH ?? '').split(':').some((pathDirectory) => existsSync(join(pathDirectory, 'setpriv'))) ? ['setpriv', '--pdeathsig', 'KILL', bin] : [bin]);

/** Starts Chrome and gives { send(method, parameters, session), on(listener), close() }. */
export async function startChrome() {
  const profile = mkdtempSync(join(tmpdir(), 'xtm-looks-'));
  const bins = process.env.CHROME ? [process.env.CHROME] : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  const bin = bins.find((binaryName) => binaryName.includes('/') ? existsSync(binaryName) : (process.env.PATH ?? '').split(':').some((pathDirectory) => existsSync(join(pathDirectory, binaryName))));
  if (!bin) throw new Error('no Chrome or Chromium: set CHROME');
  const [command, ...commandPrefix] = tied(bin);
  const child = spawn(command, [...commandPrefix, NO_TAP, '--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling',
    '--force-device-scale-factor=1', `--window-size=${SIZE.width},${SIZE.height}`, `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const gone = new Promise((resolveExit) => { child.once('exit', resolveExit); });
  const close = async () => {
    child.kill();
    await Promise.race([gone, sleep(5000).then(() => child.kill('SIGKILL'))]);
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };
  for (const signalName of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signalName, () => { void close().finally(() => process.exit(2)); });
  try {
    const url = await new Promise((resolveUrl, reject) => {
      let stderrText = '';
      child.stderr.on('data', (chunk) => { if (stderrText === null) return; stderrText += chunk; const listeningMatch = stderrText.match(/DevTools listening on (ws:\S+)/); if (listeningMatch) { stderrText = null; resolveUrl(listeningMatch[1]); } });
      void gone.then(() => reject(new Error('Chrome did not start')));
      setTimeout(() => reject(new Error('Chrome did not start in 30 s')), 30000).unref();
    });
    const devtoolsSocket = new WebSocket(url), wait = new Map(), listeners = [];
    let commandId = 0;
    devtoolsSocket.onmessage = (messageEvent) => {
      const message = JSON.parse(messageEvent.data), pending = wait.get(message.id);
      if (!pending) { for (const listener of listeners) listener(message); return; }
      wait.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message)); else pending.resolve(message.result);
    };
    devtoolsSocket.onclose = () => { for (const pendingCommand of wait.values()) pendingCommand.reject(new Error('Chrome closed')); wait.clear(); };
    await new Promise((resolveOpen, rejectOpen) => { devtoolsSocket.onopen = resolveOpen; devtoolsSocket.onerror = () => rejectOpen(new Error('no DevTools connection')); });
    return { close, on: (listener) => listeners.push(listener), send: (method, parameters = {}, sessionId) => new Promise((resolveCommand, rejectCommand) => { wait.set(++commandId, { resolve: resolveCommand, reject: rejectCommand }); devtoolsSocket.send(JSON.stringify({ id: commandId, method, params: parameters, sessionId })); }) };
  } catch (startError) { await close(); throw startError; }
}

/** One look in its own profile: open(view) shows a view and waits until it rests; run(expression) reads the page. */
export async function openLook(chrome, base, look, reducedMotion, size = SIZE) {
  const { browserContextId } = await chrome.send('Target.createBrowserContext');
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId, ...size });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, parameters) => chrome.send(method, parameters, sessionId);
  const loading = new Map(), errors = [], requests = new Set();
  chrome.on((message) => {
    if (message.sessionId !== sessionId) return;
    // every file of the build that the page asked for: what the view depends on (tools/proofs.mjs)
    if (message.method === 'Network.requestWillBeSent' && message.params.request.url.startsWith(base)) requests.add(message.params.request.url.slice(base.length - 1));
    // (a worker's script ends in the worker's own session, so it would count as loading for ever)
    if (message.method === 'Network.requestWillBeSent' && ['Document', 'Script', 'Stylesheet', 'Font', 'Image'].includes(message.params.type) && message.params.request.url.startsWith(base) && !/worker[^/]*\.js/i.test(message.params.request.url)) loading.set(message.params.requestId, message.params.request.url.slice(base.length));
    else if (message.method === 'Network.loadingFinished' || message.method === 'Network.loadingFailed') loading.delete(message.params.requestId);
    else if (message.method === 'Runtime.exceptionThrown') errors.push((message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text).split('\n')[0]);
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Network.setBlockedURLs', { urls: ['*://localhost*', '*://[::1]*', '*:8467*', '*:9013*', '*:9014*', '*:9015*', '*:9016*', '*:9017*'] });
  await send('Emulation.setDeviceMetricsOverride', { ...size, screenWidth: size.width, screenHeight: size.height, deviceScaleFactor: 1, mobile: false });
  if (reducedMotion) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{const no=()=>Promise.reject(new DOMException('the looks test captures nothing','NotAllowedError'));navigator.mediaDevices.getUserMedia=no;navigator.mediaDevices.getDisplayMedia=no}catch{}` });
  // (localStorage lasts from view to view in one look: each load sets it for its own view. The top page only: an empty
  // frame of the page has the same storage and no view in its address, and would take the setting away again)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(window===top)if(${JSON.stringify(PLACEMENT_VIEWS)}.includes(location.hash.slice(1).split('/')[0]))localStorage.setItem('xtm.sports.v1','{"venue":"arena","games":{}}');else localStorage.removeItem('xtm.sports.v1')}catch{}` });
  const run = async (expression) => {
    const evaluation = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (evaluation.exceptionDetails) throw new Error(evaluation.exceptionDetails.exception?.description ?? evaluation.exceptionDetails.text);
    return evaluation.result.value;
  };
  const open = async (view) => {
    const hash = `#${view}/${look}`;
    // a fresh page for each view: the views opened before do not slow it, or change it
    await send('Page.navigate', { url: 'about:blank' });
    loading.clear(); // after the old page is gone: a file it asked for at its end never finishes, and would count for ever
    requests.clear();
    await send('Page.navigate', { url: `${base}${hash}` });
    const startedAt = Date.now();
    let last = '', since = startedAt, same = 0;
    for (;;) {
      // (each look at the layout waits for an idle page, after every idle task queued before it: racks are built in those.
      // 3 seconds: with 200 milliseconds a busy machine was measured before its last modules were built)
      const now = await run(`(async()=>{await new Promise(r=>requestIdleCallback(r,{timeout:3000}));${LOOKS_PAGE}
        const s=document.getElementById(${JSON.stringify(VIEWS[view])});
        if(document.readyState!=='complete'||document.fonts.status!=='loaded'||!s||!s.childElementCount||!LOOKS_PAGE.shown(s)||s.classList.contains('view-waits'))return '';
        return JSON.stringify(LOOKS_PAGE.controls())})()`).catch(() => '');
      if (!now || now !== last || loading.size) { last = now; since = Date.now(); same = 0; }
      else if (++same >= REST_LOOKS && Date.now() - since >= REST_MILLISECONDS) break;
      if (Date.now() - startedAt > SETTLE_MAXIMUM_MILLISECONDS) throw new Error(!now ? 'the stage did not show' : `the layout did not rest in ${SETTLE_MAXIMUM_MILLISECONDS / 1000} s${loading.size ? ` (still loading ${[...loading.values()].slice(0, 3).join(', ')})` : ''}`);
      await sleep(50);
    }
    if (!await run(`document.body.classList.contains('${look === 'mccurdy-light' ? 'theme-mccurdy' : `theme-${look}`}')`)) throw new Error(`the page does not wear ${look}`);
    return Date.now() - startedAt;
  };
  const shot = async (file) => { writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
  return { open, run, send, shot, errors, requests, close: () => chrome.send('Target.disposeBrowserContext', { browserContextId }) };
}

const has = (want, value) => want === undefined || [want].flat().includes(value);
/** The first allow entry that covers a finding. */
export const allowedBy = (allow, finding) => allow.find((entry) => has(entry.check, finding.check) && has(entry.look, finding.look) && has(entry.view, finding.view) && has(entry.what, finding.what)
  && (entry.control === undefined || new RegExp(entry.control).test(finding.control)) && (entry.px === undefined || (finding.px ?? 0) <= entry.px));
/** An entry that allows all of a check in a look: the look is not opened for that check. */
const wholeLook = (allow, check, look) => allow.some((entry) => has(entry.check, check) && entry.look !== undefined && has(entry.look, look) && entry.view === undefined && entry.control === undefined && entry.what === undefined && entry.px === undefined);

async function main() {
  const { values: options } = parseArgs({ options: {
    dir: { type: 'string' }, views: { type: 'string' }, looks: { type: 'string' }, check: { type: 'string' }, jobs: { type: 'string', default: '3' }, json: { type: 'string' }, shots: { type: 'string' }, 'reduced-motion': { type: 'boolean' }, verbose: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    proofs: { type: 'boolean' }, 'no-reuse': { type: 'boolean' }, 'write-results': { type: 'boolean' },
  } });
  if (options.help || !options.dir) {
    console.log('usage: node tools/check-looks.mjs --dir BUILD [--views a,b] [--looks a,b] [--check id,…] [--jobs 3] [--json FILE] [--shots DIR] [--reduced-motion] [--verbose] [--proofs] [--no-reuse] [--write-results]');
    return options.help ? 0 : 2;
  }
  const buildDirectory = resolve(options.dir);
  if (!existsSync(join(buildDirectory, 'index.html'))) { console.error(`no index.html in ${buildDirectory}`); return 2; }
  const pick = (commaList, all, what) => {
    const listed = commaList ? commaList.split(',') : all, wrong = listed.filter((name) => !all.includes(name));
    if (wrong.length) throw new Error(`no such ${what}: ${wrong.join(', ')} (${all.join(', ')})`);
    return listed;
  };
  const askedViews = pick(options.views, Object.keys(VIEWS), 'view');
  const askedLooks = [...new Set([REFERENCE, ...pick(options.looks, LOOKS, 'look')])];
  const ids = pick(options.check, CHECKS.map((check) => check.id), 'check');
  const allow = JSON.parse(readFileSync(join(ROOT, 'tools/check-looks.allow.json'), 'utf8'));
  const noReason = allow.filter((entry) => !entry.reason?.trim());
  if (noReason.length) throw new Error(`tools/check-looks.allow.json: no reason: ${JSON.stringify(noReason[0])}`);

  const checks = CHECKS.filter((check) => ids.includes(check.id)).map((chosenCheck) => ({ ...chosenCheck,
    looks: names(chosenCheck.looks, LOOKS).filter((look) => askedLooks.includes(look) && !wholeLook(allow, chosenCheck.id, look)),
    views: names(chosenCheck.views, Object.keys(VIEWS)).filter((view) => askedViews.includes(view)),
    got: new Map() }));
  if (options.shots) mkdirSync(options.shots, { recursive: true });
  const failed = [], startedAt = Date.now();
  // the proofs (tools/proofs.mjs): a view in a look whose files did not change since its last pass is not opened again
  const proofs = options.proofs || options['write-results'] ? createProofs({ root: ROOT, build: buildDirectory, reuse: !options['no-reuse'] && !options.shots, writeResults: !!options['write-results'] }) : null;
  const owners = proofs ? viewOwners(ROOT) : {};
  const settings = options['reduced-motion'] ? 'reduced-motion' : '';
  const unitOf = (check, look, view) => `look ${check.id} ${look} ${view}${settings ? ` ${settings}` : ''}`;
  const stale = new Set(), asked = new Map(), broken = new Set();
  for (const check of checks) for (const view of check.views) for (const look of check.looks) {
    // the reference is half of each comparison of `controls`: it has no unit of its own there
    if (check.id === 'controls' && look === REFERENCE) continue;
    const record = proofs?.lookup(owners[view] ?? '', unitOf(check, look, view), 'look', settings);
    if (record) proofs.reused(owners[view] ?? '', unitOf(check, look, view), record); else stale.add(`${check.id} ${look} ${view}`);
  }
  const needed = (check, look, view) => check.views.includes(view) && check.looks.includes(look) && (stale.has(`${check.id} ${look} ${view}`)
    || (check.id === 'controls' && look === REFERENCE && check.looks.some((other) => stale.has(`${check.id} ${other} ${view}`))));
  const server = await serve(buildDirectory);
  const base = `http://127.0.0.1:${server.address().port}/`;
  let chrome;
  const judge = () => checks.flatMap((check) => check.judge((look, view) => check.got.get(`${look} ${view}`), check).map((finding) => ({ check: check.id, ...finding })));
  try {
    const todo = askedLooks.filter((look) => checks.some((check) => check.views.some((view) => needed(check, look, view))));
    if (todo.length) chrome = await startChrome();
    // opens one look and measures `views` in it, each with the checks that `wants` it
    const measure = async (look, views, wants) => {
      const page = await openLook(chrome, base, look, options['reduced-motion']), from = Date.now();
      for (const view of views) {
        const errorsBefore = page.errors.length;
        try {
          const milliseconds = await page.open(view);
          for (const check of checks) {
            if (!wants(check, view)) continue;
            const once = () => page.run(`(async()=>{${LOOKS_PAGE}return (${check.measure})})()`);
            let got = await once();
            // Two equal results, 700 milliseconds apart: on a busy machine the pages of a bucket are hidden late, and one look
            // in that moment counted the modules of all its pages.
            if (check.id === 'controls') for (let attempt = 0; attempt < 8; attempt++) {
              await sleep(700);
              const again = await once();
              if (JSON.stringify(again) === JSON.stringify(got)) break;
              got = again;
            }
            check.got.set(`${look} ${view}`, got);
            if (options.verbose && !Array.isArray(got)) console.log(`  ${look} ${view} ${check.id} ${JSON.stringify(got)}`);
          }
          if (options.shots) await page.shot(join(options.shots, `${view}-${look}.png`));
          if (options.verbose) console.log(`  ${look} ${view} ${milliseconds} ms`);
        } catch (viewError) { broken.add(`${look} ${view}`); failed.push(`${look} ${view}: ${viewError.message}`); if (options.verbose) console.log(`  ${failed.at(-1)}`); }
        if (page.errors.length > errorsBefore) broken.add(`${look} ${view}`);
        asked.set(`${look} ${view}`, new Set([...(asked.get(`${look} ${view}`) ?? []), ...page.requests]));
      }
      for (const scriptError of new Set(page.errors)) failed.push(`${look}: script error: ${scriptError}`);
      await page.close();
      return Math.round((Date.now() - from) / 1000);
    };
    const worker = async () => {
      for (let look; (look = todo.shift());) {
        const views = askedViews.filter((view) => checks.some((check) => needed(check, look, view)));
        const seconds = await measure(look, views, (check, view) => needed(check, look, view));
        console.log(`  ${look}: ${views.length} views in ${seconds} s`);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, +options.jobs || 1) }, worker));
    // A second look at what was found, one page at a time, before it fails. Why: on a busy machine a bucket is now and then
    // measured before it has hidden its other pages (hundreds of 'extra' controls that are not there the next time). A
    // control that a look really moves is found again.
    const suspects = judge().filter((finding) => !allowedBy(allow, finding));
    const again = new Map(); // look → the views to measure again; the reference too, as it is half of each comparison
    for (const { look, view } of suspects) for (const name of [REFERENCE, look]) again.set(name, (again.get(name) ?? new Set()).add(view));
    for (const [look, views] of again) {
      const wants = (check, view) => check.looks.includes(look) && suspects.some((finding) => finding.check === check.id && finding.view === view && (look === REFERENCE || finding.look === look));
      const seconds = await measure(look, [...views], wants);
      console.log(`  ${look}: ${views.size} views measured again in ${seconds} s`);
    }
  } finally { await chrome?.close(); server.close(); }

  const found = judge();
  const used = new Set();
  for (const finding of found) { const entry = allowedBy(allow, finding); if (entry) { used.add(entry); finding.allowed = entry.reason; } }
  if (options.json) writeFileSync(options.json, JSON.stringify(found, null, 1));
  const bad = found.filter((finding) => !finding.allowed);
  if (proofs) for (const unit of stale) {
    const [id, look, view] = unit.split(' '), check = checks.find((candidate) => candidate.id === id);
    const pages = [`${look} ${view}`, ...(id === 'controls' ? [`${REFERENCE} ${view}`] : [])];
    const findings = bad.filter((finding) => finding.check === id && finding.view === view && finding.look === look);
    const measured = pages.every((page) => asked.has(page));
    const passed = measured && !findings.length && !pages.some((page) => broken.has(page)) && check.got.has(`${look} ${view}`);
    const dependencies = measured ? proofs.dependenciesOfRequests(pages.flatMap((page) => [...asked.get(page)])) : null;
    proofs.record(owners[view] ?? '', unitOf(check, look, view), 'look', { status: passed ? 'pass' : 'fail', why: passed ? '' : findings[0] ? `${findings[0].control}: ${findings[0].what}` : 'the view did not load or had a script error', settings, dependencies });
  }
  for (const check of checks) {
    if (!check.views.length) continue;
    const badCount = bad.filter((finding) => finding.check === check.id).length, ok = found.filter((finding) => finding.check === check.id).length - badCount;
    console.log(`${badCount ? '✘' : '✔'} ${check.id}: ${check.looks.length} looks × ${check.views.length} views, ${badCount} finding(s), ${ok} allowed`);
  }
  for (const finding of bad.slice(0, 100)) console.error(`  ${finding.look} #${finding.view}  ${finding.control}: ${finding.what} ${finding.text}`);
  if (bad.length > 100) console.error(`  … and ${bad.length - 100} more (--json FILE gives all)`);
  for (const failure of failed) console.error(`✘ ${failure}`);
  if (proofs) console.log(proofs.summary());
  if (!proofs?.counts.reused && !options.views && !options.looks && !options.check) for (const entry of allow) if (!used.has(entry) && !checks.some((check) => [entry.look].flat().some((look) => look && wholeLook([entry], check.id, look)))) console.log(`  not needed any more in tools/check-looks.allow.json: ${JSON.stringify(entry)}`);
  console.log(`${Math.round((Date.now() - startedAt) / 1000)} s`);
  if (bad.length) console.error('Put the control back in its place in css/themes/, or allow it with a reason in tools/check-looks.allow.json.');
  return bad.length || failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((exitCode) => { process.exitCode = exitCode; }, (mainError) => { console.error(mainError.message); process.exitCode = 2; });
