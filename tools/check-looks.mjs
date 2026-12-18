#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The looks test (#150): a look changes colours and lettering, never where a control is.
 *
 * Why: a rule in css/themes/<look>.css can move a rack key in one look only, and nothing in CI saw it. A person who
 * changes the look must find every key where it was.
 *
 * What it does:
 *  - Serves a built XTM on a random port and opens it in its own headless Chrome: one fresh, separate profile for each
 *    look, at 1600 × 1000. No request leaves this server (the page's Content-Security-Policy and the DevTools block list):
 *    the Audio Tap on :8467 is never reached, read or written. It clicks nothing.
 *  - In each look it loads each view by its address (#view/look), a fresh page each time, and waits until the layout rests: the code and the
 *    fonts loaded, the page idle, the stage shown, and every control in one place for 500 ms. There is no fixed wait.
 *  - Then it runs the CHECKS (below) that ask for that view and look. Each measures in the page and judges afterwards.
 *  - A finding that tools/check-looks.allow.json names (with its reason) is allowed. Any other finding fails the test.
 *
 * The check 'controls' compares every control (button, select, input, link, role=button / slider / switch, tab stop)
 * with the same control in wbs-ca: moved or resized more than 4 px, or shown in only one of the two. A control is known
 * by its module, its element type and its name (id, else aria-label, title, text, with each number read as '#'; a ring's BACK / NEXT without the pick beside it), then by
 * its count among those of the same name.
 *
 * The check 'warning': LOSS OF SIGNAL on the loudness scope is at least 4.5 : 1 in every look (#155, tools/check-looks-warning.mjs).
 *
 * The check 'refit': the side menus fit again, and nothing moves. Run it with --reduced-motion too.
 *
 * To add a check: put an object in CHECKS (a check in its own file can be imported and added there):
 *   { id, looks, views,   which to open: each a list of names, or 'all'
 *     measure,            a page expression (string) that gives JSON. LOOKS_PAGE is at hand in it: controls(),
 *                         shown(el), contrast(colourA, colourB)
 *     judge(at, o) }      at(look, view) is what measure gave; returns findings { look, view, control, what, text }.
 *                         'controls' gives what: 'moved' | 'resized' | 'missing' | 'extra', and px
 *
 * tools/check-looks.allow.json: a list of { check, look, view, control, what, px, reason }. `reason` is required; each
 * other part left out matches all. look, view and what: one name or a list; control: a regular expression; px: the
 * most a control may be off. An entry of a look alone (APK) still opens that look only for the checks that need it.
 *
 * Reads:   the build (--dir), src/app/lower-unit-switcher.ts (STAGES: the views), tools/check-looks.allow.json
 * Writes:  nothing (a temporary Chrome profile, removed); with --json FILE all findings, the allowed ones too;
 *          with --shots DIR a picture of each view in each look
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
 * Related: tools/check-themes.mjs (the CSS rules of the looks), tools/module-test.mjs, tools/theme-css-plugin.mjs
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

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
/** The look that the others are compared with. */
export const REFERENCE = 'wbs-ca';
/** Every look of the XTM (one list: the build's). */
export const LOOKS = Object.keys(THEMES);
/** How far a control may be from its place in wbs-ca, px. Why 4: the audit's line; lettering differs by a px or two. */
const TOLERANCE = 4;
const SIZE = { width: 1600, height: 1000 };
/** The layout rests when no control moved for REST_MS and REST_LOOKS looks at it; a view that does not in SETTLE_MAX fails (90 s: a busy machine needed more than 30 s for one theme file). */
const REST_MS = 500, REST_LOOKS = 5, SETTLE_MAX = 90000;

/** The views with a stage, read from the switcher's STAGES. m4000, meinberg2: in a private repo, not in every build. */
export const VIEWS = (() => {
  const src = readFileSync(join(ROOT, 'src/app/lower-unit-switcher.ts'), 'utf8');
  const block = src.match(/const STAGES[^=]*= \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const l = [...block.matchAll(/^\s+(\w+): \{ ids: \['(\w+)'/gm)].map((m) => [m[1], m[2]]);
  if (!l.length) throw new Error('no STAGES in src/app/lower-unit-switcher.ts');
  return Object.fromEntries(l.filter(([v]) => v !== 'm4000' && v !== 'meinberg2'));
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
      const k=where+' | '+e.tagName.toLowerCase()+' '+name.replace(/^(BACK|NEXT): .*/,'$1'),n=seen[k]=(seen[k]||0)+1,r=this.shown(drum||e);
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
      const ref = new Map(at(REFERENCE, view).map(([k, ...r]) => [k, r]));
      for (const look of looks) {
        if (look === REFERENCE || !at(look, view)) continue;
        const own = new Map(at(look, view).map(([k, ...r]) => [k, r]));
        for (const [control, [x, y, w, h]] of own) {
          const r = ref.get(control);
          if (!r) { out.push({ look, view, control, what: 'extra', text: `not in ${REFERENCE}` }); continue; }
          const move = Math.max(Math.abs(x - r[0]), Math.abs(y - r[1])), size = Math.max(Math.abs(w - r[2]), Math.abs(h - r[3]));
          if (move > TOLERANCE) out.push({ look, view, control, what: 'moved', px: move, text: `${x - r[0]}, ${y - r[1]} px (at ${x}, ${y}; ${REFERENCE} ${r[0]}, ${r[1]})` });
          if (size > TOLERANCE) out.push({ look, view, control, what: 'resized', px: size, text: `${w} × ${h} (${REFERENCE} ${r[2]} × ${r[3]})` });
        }
        for (const control of ref.keys()) if (!own.has(control)) out.push({ look, view, control, what: 'missing', text: `shown in ${REFERENCE}` });
      }
    }
    return out;
  },
};

/**
 * The side menus fit their names again and again, and nothing moves.
 * Why: with reduced motion each second fit read the old sizes and left MONITORING over its key's edge (#150: a 0.01 ms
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
    .map(([control, px]) => ({ look, view, control, what: 'refit', px, text: `moved ${px} px when the menus fitted again` })))),
};

/** The checks that run. Add yours here. */
export const CHECKS = [controls, warning, refit];

const names = (want, all) => (want === 'all' ? all : want);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };

/**
 * Serves the build. The policy on each answer keeps the page (and its workers) on this server: no Tap, no internet.
 * `api(url, method)` answers /api/… as a Tap does (check-module-pcb.mjs): a value is sent as JSON, undefined is a 404.
 */
export function serve(dir, api) {
  const policy = "default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'";
  const s = createServer((q, a) => {
    const url = new URL(q.url, 'http://x');
    if (api && url.pathname.startsWith('/api/')) {
      const v = api(url, q.method);
      a.writeHead(v === undefined ? 404 : 200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return a.end(v === undefined ? '' : JSON.stringify(v));
    }
    const f = resolve(dir, `.${decodeURIComponent(url.pathname)}`.replace(/\/$/, '/index.html'));
    const ok = q.method === 'GET' && f.startsWith(dir + sep) && existsSync(f) && statSync(f).isFile();
    a.writeHead(ok ? 200 : 404, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'content-security-policy': policy });
    a.end(ok ? readFileSync(f) : '');
  });
  return new Promise((r) => { s.listen(0, '127.0.0.1', () => r(s)); });
}

// The Audio Tap on this machine is live: its ports (the Tap, Ember+, NMOS, ST 2138, RPC) are shut in Chrome itself, for the
// pages and their workers (2026-12-17: pages of tests had POSTed to it).
export const NO_TAP = `--host-resolver-rules=${[8467, 9000, 9012, 9013, 9014, 9015, 9016, 9017].map((p) => `MAP *:${p} ~NOTFOUND`).join(',')}`;

/** The command of `bin` that ends when this process ends, also when this process is killed (setpriv of Linux). */
export const tied = (bin) => ((process.env.PATH ?? '').split(':').some((p) => existsSync(join(p, 'setpriv'))) ? ['setpriv', '--pdeathsig', 'KILL', bin] : [bin]);

/** Starts Chrome and gives { send(method, params, session), on(listener), close() }. */
export async function startChrome() {
  const profile = mkdtempSync(join(tmpdir(), 'xtm-looks-'));
  const bins = process.env.CHROME ? [process.env.CHROME] : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  const bin = bins.find((b) => b.includes('/') ? existsSync(b) : (process.env.PATH ?? '').split(':').some((p) => existsSync(join(p, b))));
  if (!bin) throw new Error('no Chrome or Chromium: set CHROME');
  const [cmd, ...pre] = tied(bin);
  const child = spawn(cmd, [...pre, NO_TAP, '--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling',
    '--force-device-scale-factor=1', `--window-size=${SIZE.width},${SIZE.height}`, `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const gone = new Promise((r) => { child.once('exit', r); });
  const close = async () => {
    child.kill();
    await Promise.race([gone, sleep(5000).then(() => child.kill('SIGKILL'))]);
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(s, () => { void close().finally(() => process.exit(2)); });
  try {
    const url = await new Promise((r, j) => {
      let t = '';
      child.stderr.on('data', (d) => { if (t === null) return; t += d; const m = t.match(/DevTools listening on (ws:\S+)/); if (m) { t = null; r(m[1]); } });
      void gone.then(() => j(new Error('Chrome did not start')));
      setTimeout(() => j(new Error('Chrome did not start in 30 s')), 30000).unref();
    });
    const ws = new WebSocket(url), wait = new Map(), listeners = [];
    let id = 0;
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data), p = wait.get(m.id);
      if (!p) { for (const l of listeners) l(m); return; }
      wait.delete(m.id);
      if (m.error) p.j(new Error(m.error.message)); else p.r(m.result);
    };
    ws.onclose = () => { for (const p of wait.values()) p.j(new Error('Chrome closed')); wait.clear(); };
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('no DevTools connection')); });
    return { close, on: (l) => listeners.push(l), send: (method, params = {}, sessionId) => new Promise((r, j) => { wait.set(++id, { r, j }); ws.send(JSON.stringify({ id, method, params, sessionId })); }) };
  } catch (e) { await close(); throw e; }
}

/** One look in its own profile: open(view) shows a view and waits until it rests; run(expression) reads the page. */
export async function openLook(chrome, base, look, reducedMotion, size = SIZE) {
  const { browserContextId } = await chrome.send('Target.createBrowserContext');
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId, ...size });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p) => chrome.send(m, p, sessionId);
  const loading = new Map(), errors = [];
  chrome.on((m) => {
    if (m.sessionId !== sessionId) return;
    // (a worker's script ends in the worker's own session, so it would count as loading for ever)
    if (m.method === 'Network.requestWillBeSent' && ['Document', 'Script', 'Stylesheet', 'Font', 'Image'].includes(m.params.type) && m.params.request.url.startsWith(base) && !/worker[^/]*\.js/i.test(m.params.request.url)) loading.set(m.params.requestId, m.params.request.url.slice(base.length));
    else if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') loading.delete(m.params.requestId);
    else if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).split('\n')[0]);
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Network.setBlockedURLs', { urls: ['*://localhost*', '*://[::1]*', '*:8467*', '*:9013*', '*:9014*', '*:9015*', '*:9016*', '*:9017*'] });
  await send('Emulation.setDeviceMetricsOverride', { ...size, screenWidth: size.width, screenHeight: size.height, deviceScaleFactor: 1, mobile: false });
  if (reducedMotion) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{const no=()=>Promise.reject(new DOMException('the looks test captures nothing','NotAllowedError'));navigator.mediaDevices.getUserMedia=no;navigator.mediaDevices.getDisplayMedia=no}catch{}` });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const open = async (view) => {
    const hash = `#${view}/${look}`;
    // a fresh page for each view: the views opened before do not slow it, or change it
    await send('Page.navigate', { url: 'about:blank' });
    loading.clear(); // after the old page is gone: a file it asked for at its end never finishes, and would count for ever
    await send('Page.navigate', { url: `${base}${hash}` });
    const t0 = Date.now();
    let last = '', since = t0, same = 0;
    for (;;) {
      // (each look at the layout waits for an idle page, after every idle task queued before it: racks are built in those.
      // 3 s: with 200 ms a busy machine was measured before its last modules were built)
      const now = await run(`(async()=>{await new Promise(r=>requestIdleCallback(r,{timeout:3000}));${LOOKS_PAGE}
        const s=document.getElementById(${JSON.stringify(VIEWS[view])});
        if(document.readyState!=='complete'||document.fonts.status!=='loaded'||!s||!s.childElementCount||!LOOKS_PAGE.shown(s)||s.classList.contains('view-waits'))return '';
        return JSON.stringify(LOOKS_PAGE.controls())})()`).catch(() => '');
      if (!now || now !== last || loading.size) { last = now; since = Date.now(); same = 0; }
      else if (++same >= REST_LOOKS && Date.now() - since >= REST_MS) break;
      if (Date.now() - t0 > SETTLE_MAX) throw new Error(!now ? 'the stage did not show' : `the layout did not rest in ${SETTLE_MAX / 1000} s${loading.size ? ` (still loading ${[...loading.values()].slice(0, 3).join(', ')})` : ''}`);
      await sleep(50);
    }
    if (!await run(`document.body.classList.contains('${look === 'mccurdy-light' ? 'theme-mccurdy' : `theme-${look}`}')`)) throw new Error(`the page does not wear ${look}`);
    return Date.now() - t0;
  };
  const shot = async (file) => { writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
  return { open, run, shot, errors, close: () => chrome.send('Target.disposeBrowserContext', { browserContextId }) };
}

const has = (want, v) => want === undefined || [want].flat().includes(v);
/** The first allow entry that covers a finding. */
export const allowedBy = (allow, f) => allow.find((a) => has(a.check, f.check) && has(a.look, f.look) && has(a.view, f.view) && has(a.what, f.what)
  && (a.control === undefined || new RegExp(a.control).test(f.control)) && (a.px === undefined || (f.px ?? 0) <= a.px));
/** An entry that allows all of a check in a look: the look is not opened for that check. */
const wholeLook = (allow, check, look) => allow.some((a) => has(a.check, check) && a.look !== undefined && has(a.look, look) && a.view === undefined && a.control === undefined && a.what === undefined && a.px === undefined);

async function main() {
  const { values: o } = parseArgs({ options: {
    dir: { type: 'string' }, views: { type: 'string' }, looks: { type: 'string' }, check: { type: 'string' }, jobs: { type: 'string', default: '3' }, json: { type: 'string' }, shots: { type: 'string' }, 'reduced-motion': { type: 'boolean' }, verbose: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  } });
  if (o.help || !o.dir) {
    console.log('usage: node tools/check-looks.mjs --dir BUILD [--views a,b] [--looks a,b] [--check id,…] [--jobs 3] [--json FILE] [--shots DIR] [--reduced-motion] [--verbose]');
    return o.help ? 0 : 2;
  }
  const dir = resolve(o.dir);
  if (!existsSync(join(dir, 'index.html'))) { console.error(`no index.html in ${dir}`); return 2; }
  const pick = (s, all, what) => {
    const l = s ? s.split(',') : all, wrong = l.filter((x) => !all.includes(x));
    if (wrong.length) throw new Error(`no such ${what}: ${wrong.join(', ')} (${all.join(', ')})`);
    return l;
  };
  const askedViews = pick(o.views, Object.keys(VIEWS), 'view');
  const askedLooks = [...new Set([REFERENCE, ...pick(o.looks, LOOKS, 'look')])];
  const ids = pick(o.check, CHECKS.map((c) => c.id), 'check');
  const allow = JSON.parse(readFileSync(join(ROOT, 'tools/check-looks.allow.json'), 'utf8'));
  const noReason = allow.filter((a) => !a.reason?.trim());
  if (noReason.length) throw new Error(`tools/check-looks.allow.json: no reason: ${JSON.stringify(noReason[0])}`);

  const checks = CHECKS.filter((c) => ids.includes(c.id)).map((c) => ({ ...c,
    looks: names(c.looks, LOOKS).filter((l) => askedLooks.includes(l) && !wholeLook(allow, c.id, l)),
    views: names(c.views, Object.keys(VIEWS)).filter((v) => askedViews.includes(v)),
    got: new Map() }));
  if (o.shots) mkdirSync(o.shots, { recursive: true });
  const failed = [], t0 = Date.now();
  const server = await serve(dir);
  const base = `http://127.0.0.1:${server.address().port}/`;
  let chrome;
  try {
    chrome = await startChrome();
    const todo = askedLooks.filter((l) => checks.some((c) => c.views.length && c.looks.includes(l)));
    const worker = async () => {
      for (let look; (look = todo.shift());) {
        const mine = checks.filter((c) => c.looks.includes(look));
        const views = askedViews.filter((v) => mine.some((c) => c.views.includes(v)));
        const page = await openLook(chrome, base, look, o['reduced-motion']), from = Date.now();
        for (const view of views) {
          try {
            const ms = await page.open(view);
            for (const c of mine) {
              if (!c.views.includes(view)) continue;
              const once = () => page.run(`(async()=>{${LOOKS_PAGE}return (${c.measure})})()`);
              let got = await once();
              // Two equal results, 700 ms apart: on a busy machine the pages of a bucket are hidden late, and one look
              // in that moment counted the modules of all its pages.
              if (c.id === 'controls') for (let i = 0; i < 8; i++) {
                await sleep(700);
                const again = await once();
                if (JSON.stringify(again) === JSON.stringify(got)) break;
                got = again;
              }
              c.got.set(`${look} ${view}`, got);
              if (o.verbose && !Array.isArray(got)) console.log(`  ${look} ${view} ${c.id} ${JSON.stringify(got)}`);
            }
            if (o.shots) await page.shot(join(o.shots, `${view}-${look}.png`));
            if (o.verbose) console.log(`  ${look} ${view} ${ms} ms`);
          } catch (e) { failed.push(`${look} ${view}: ${e.message}`); if (o.verbose) console.log(`  ${failed.at(-1)}`); }
        }
        for (const e of new Set(page.errors)) failed.push(`${look}: script error: ${e}`);
        await page.close();
        console.log(`  ${look}: ${views.length} views in ${Math.round((Date.now() - from) / 1000)} s`);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, +o.jobs || 1) }, worker));
  } finally { await chrome?.close(); server.close(); }

  const found = checks.flatMap((c) => c.judge((l, v) => c.got.get(`${l} ${v}`), c).map((f) => ({ check: c.id, ...f })));
  const used = new Set();
  for (const f of found) { const a = allowedBy(allow, f); if (a) { used.add(a); f.allowed = a.reason; } }
  if (o.json) writeFileSync(o.json, JSON.stringify(found, null, 1));
  const bad = found.filter((f) => !f.allowed);
  for (const c of checks) {
    if (!c.views.length) continue;
    const n = bad.filter((f) => f.check === c.id).length, ok = found.filter((f) => f.check === c.id).length - n;
    console.log(`${n ? '✘' : '✔'} ${c.id}: ${c.looks.length} looks × ${c.views.length} views, ${n} finding(s), ${ok} allowed`);
  }
  for (const f of bad.slice(0, 100)) console.error(`  ${f.look} #${f.view}  ${f.control}: ${f.what} ${f.text}`);
  if (bad.length > 100) console.error(`  … and ${bad.length - 100} more (--json FILE gives all)`);
  for (const f of failed) console.error(`✘ ${f}`);
  if (!o.views && !o.looks && !o.check) for (const a of allow) if (!used.has(a) && !checks.some((c) => [a.look].flat().some((l) => l && wholeLook([a], c.id, l)))) console.log(`  not needed any more in tools/check-looks.allow.json: ${JSON.stringify(a)}`);
  console.log(`${Math.round((Date.now() - t0) / 1000)} s`);
  if (bad.length) console.error('Put the control back in its place in css/themes/, or allow it with a reason in tools/check-looks.allow.json.');
  return bad.length || failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => { process.exitCode = c; }, (e) => { console.error(e.message); process.exitCode = 2; });
