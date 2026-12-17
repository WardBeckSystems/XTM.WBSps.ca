#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds the critical rules of the app's CSS and writes them to css/critical.json (#45).
 *
 * Why: the first paint waited for all of the app's CSS (278 kB main + 41 kB tail), most of it for views not on
 * screen. The build now writes a small critical sheet (tools/theme-css-plugin.mjs): the rules that style what is
 * outside the stages (the meter bridge, the loudness view, the footer, the drawer, the side bar, the banners). The
 * main sheet loads beside it and takes over when it is in; the stages wait for it (html.xtm-css-wait).
 * Which rules those are is found in a browser, not guessed: this tool loads the app in headless Chrome in every
 * theme, at three window sizes (normal, quadrants, narrow), before its code runs (the scripts blocked: what the
 * first paint may show), in each view and as the popped-out panels, and keeps
 * each rule whose selector (with its states taken off: :hover, :focus, ::before …) matches an element outside
 * CRITICAL_STAGES, or places a stage in the grid (PLACES).
 * The build takes those rules from the CSS of today, so a changed rule is never stale; a new or
 * renamed selector of the bridge is missing until this tool runs again (only until the main sheet is in).
 *
 * Function:
 *  1. Builds the XTM into a scratch folder (or uses --dir), serves it on a random port, blocks every other loopback
 *     address (the Tap is never reached: no clicks, no writes).
 *  2. Serves each part of css/xtm.css and css/xtm-tail.css (cssParts) at /__critical/<n>.css. In each page it parses
 *     each part (CSSStyleSheet) and tests each style rule against the page.
 *  3. Lines the browser's rules up with the postcss rules of the same text (the browser drops the ones it does not
 *     know), and writes their selector text as the build sees it.
 *
 * Reads:   css/xtm.css, css/xtm-tail.css and their parts; the built app (scratch build or --dir)
 * Writes:  css/critical.json (not with --check or --dry-run); a scratch build in the OS temp folder, removed after
 * Status:  active
 * Rerun:   safe; run it after a change to the meter bridge, the footer, the drawer or a theme's layout
 * Needs:   Node 22+, google-chrome (or CHROME=/path), the XTM's node_modules (vite, lightningcss, postcss)
 *
 * Usage:
 *     node tools/critical-css.mjs --help
 *     node tools/critical-css.mjs                # build, find, write css/critical.json
 *     node tools/critical-css.mjs --check        # exit 1 when a critical rule is not in css/critical.json
 *     node tools/critical-css.mjs --dir /tmp/b --quick --dry-run
 *
 * Tutorial:
 *     1. Change the bridge or the footer CSS, run this tool, commit css/critical.json with the change.
 *     2. --check in a test: it fails when a rule the bridge needs at the first paint is not critical.
 *     3. Look at the built page with the main sheet slow (DevTools throttling): the bridge must look the same before
 *        and after it is in; the stages show only after.
 *
 * Related: tools/theme-css-plugin.mjs (cssParts, CRITICAL, CRITICAL_STAGES, the build), index.html (xtmCssSplit),
 *          src/app/lazy-mount.ts (cssWait), tools/perf-launch.mjs (criticalCssKB), docs/PERFORMANCE.md
 */
import { spawn, execFileSync } from 'node:child_process';
import { NO_TAP, tied } from './check-looks.mjs';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { cssParts, styleRules, CRITICAL, CRITICAL_STAGES, THEMES } from './theme-css-plugin.mjs';

const HELP = `usage: critical-css.mjs [--dir BUILD] [--check] [--dry-run] [--quick] [--jobs N]
  --dir BUILD  use this build of the XTM (default: build into a scratch folder)
  --check      write nothing; exit 1 when a rule found critical is not in ${CRITICAL}
  --dry-run    write nothing; print what would be written
  --quick      only the loudness view in each theme at 1600x1000 (not the views, sizes and panels)
  --jobs N     pages at a time (default 4)`;

/** The selectors with their states taken off. Why: a rule for :hover of a footer key is critical as the key is. */
const STATES = String.raw`::?(?:hover|focus-visible|focus-within|focus|active|visited|link|any-link|target|checked|disabled|enabled|indeterminate|placeholder-shown|invalid|valid|required|optional|read-only|read-write|default|fullscreen|popover-open|open|modal|before|after|first-line|first-letter|placeholder|selection|marker|backdrop|-webkit-[a-z-]+|-moz-[a-z-]+|file-selector-button|part\([^)]*\)|slotted\([^)]*\))(?![\w-])`;

/**
 * The rules that place a stage in the grid of the meters (quad-a, quad-b, side-a). Why (#158): the side panels are
 * measured from those boxes, so a bucket without its place put the panels in the wrong place until the main sheet was
 * in, and they then jumped. All other rules of the stages wait for the main sheet, as the stages do.
 */
const PLACES = String.raw`\.meter-stack\s*>\s*\.(?:quad|side)-[ab](?![\w-])`;

/**
 * The test that runs in the page: for each part, each style rule in order: [selectorText, critical].
 * Why: in the page, so that the selectors are tested against the DOM as the app built it.
 */
const PAGE_TEST = (n, stages, states) => `(async () => {
  const DYN = new RegExp(${JSON.stringify(states)}, 'g');
  const PLACES = new RegExp(${JSON.stringify(PLACES)});
  const out = [];
  for (let i = 0; i < ${n}; i++) {
    const sh = new CSSStyleSheet();
    sh.replaceSync(await (await fetch('/__critical/' + i + '.css')).text());
    const rules = [];
    const test = (sel) => {
      const s = sel.replace(DYN, '').replace(/:not\\(\\s*\\)/g, '').replace(/([>+~]\\s*)(?=,|$)/g, '$1*').replace(/(^|,)\\s*(?=,|$)/g, '$1*');
      let els;
      try { els = document.querySelectorAll(s); } catch { return true; }
      if (els.length && PLACES.test(s)) return true;
      for (const el of els) if (!el.closest(${JSON.stringify(stages)})) return true;
      return false;
    };
    const walk = (list) => { for (const r of list) {
      if (r.type === 7) continue;
      if (r.selectorText !== undefined && r.style) rules.push([r.selectorText, test(r.selectorText)]);
      else if (r.cssRules) walk(r.cssRules);
    } };
    walk(sh.cssRules);
    out.push(rules);
  }
  return out;
})()`;

/** A selector without spaces, quotes and the second colon of a pseudo-element. Why: the browser and lightningcss write the same selector a little differently. */
const norm = (s) => s.replace(/\s+/g, '').replace(/["'\\]/g, '').replace(/::/g, ':').replace(/\(2n\+1\)/g, '(odd)').replace(/\(2n\)/g, '(even)').toLowerCase();

/** The views of the switcher. Why: each view sets classes on <html> that the bridge rules may read. */
function views(root) {
  const src = readFileSync(resolve(root, 'src/app/lower-unit-switcher.ts'), 'utf8');
  const m = src.match(/export type LowerUnitMode = ([^;]+);/);
  return m ? [...m[1].matchAll(/'([a-z0-9]+)'/g)].map((x) => x[1]) : ['loudness'];
}

/** The pages to test. Why: the bridge differs by theme, by window size (quadrants, narrow) and in a popped-out panel. */
function jobs(root, quick) {
  const themes = Object.keys(THEMES);
  const out = themes.map((t) => ({ url: `index.html#loudness/${t}`, size: [1600, 1000] }));
  // the page before its code runs (the HTML and the inline boot scripts): the first paint can come before it
  for (const t of themes) out.push({ url: `index.html#loudness/${t}`, size: [1600, 1000], noJs: true });
  if (quick) return out;
  for (const t of themes) out.push({ url: `index.html#loudness/${t}`, size: [700, 900], noJs: true });
  for (const t of themes) out.push({ url: `index.html#faders/${t}`, size: [2600, 1400] }, { url: `index.html#loudness/${t}`, size: [700, 900] });
  for (const v of views(root)) if (v !== 'loudness') out.push({ url: `index.html#${v}/wbs-ca`, size: [1600, 1000] });
  // SETTINGS open on a bar wide enough for the views in a row: the lit cog (.views-inline .settings-on) is only there
  out.push({ url: 'index.html#settings/wbs-ca', size: [2600, 1400], has: '.drawer-toggle-left.views-inline .btn-settings-cog.settings-on' });
  for (const p of ['M494.1', 'M7880.1', 'M7886.1']) out.push({ url: `index.html?panel=${p}#x/wbs-ca`, size: [1600, 1000] });
  out.push({ url: 'index.html?popout#coms/apk', size: [1600, 1000] });
  return out;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.woff2': 'font/woff2' };

/** Serves the build and the parts. Why: the parts are served from memory, so the build folder is not changed. */
function serve(dir, parts) {
  const srv = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const part = path.match(/^\/__critical\/(\d+)\.css$/);
    if (part) { res.writeHead(200, { 'content-type': 'text/css' }); res.end(parts[Number(part[1])].code); return; }
    const f = join(dir, path === '/' ? 'index.html' : path);
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

/** Runs the page test in each page, N at a time, each in its own browser context. Why: no page sees another's storage. */
async function runPages(base, list, n, test, par) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chrome = process.env.CHROME || ['google-chrome', 'chromium', 'chromium-browser'].find((b) => { try { execFileSync('which', [b], { stdio: 'ignore' }); return true; } catch { return false; } });
  const profile = mkdtempSync(join(tmpdir(), 'xtm-critical-'));
  const dp = 20000 + Math.floor(Math.random() * 20000);
  const [cmd, ...pre] = tied(chrome);
  const proc = spawn(cmd, [...pre, NO_TAP, '--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio', `--user-data-dir=${profile}`, `--remote-debugging-port=${dp}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let ver;
    for (let i = 0; i < 50 && !ver; i++) { await sleep(200); try { ver = await (await fetch(`http://127.0.0.1:${dp}/json/version`)).json(); } catch { /* starting */ } }
    if (!ver) throw new Error('Chrome did not start');
    const ws = new WebSocket(ver.webSocketDebuggerUrl);
    let id = 0;
    const wait = new Map();
    const on = new Map();
    const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; wait.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && wait.has(m.id)) { const p = wait.get(m.id); wait.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
      if (m.method === 'Fetch.requestPaused') on.get(m.sessionId)?.(m.params);
    };
    await new Promise((r) => { ws.onopen = r; });
    const port = new URL(base).port;
    const results = [];
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const job = list[next++];
        const { browserContextId } = await send('Target.createBrowserContext');
        const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
        const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
        // every loopback address but this server fails: the page never reaches the Tap
        on.set(s, (p) => {
          const u = new URL(p.request.url);
          const loop = (/^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(u.hostname) && u.port !== port) || (job.noJs && p.resourceType === 'Script');
          send(loop ? 'Fetch.failRequest' : 'Fetch.continueRequest', loop ? { requestId: p.requestId, errorReason: 'BlockedByClient' } : { requestId: p.requestId }, s).catch(() => {});
        });
        await send('Emulation.setDeviceMetricsOverride', { width: job.size[0], height: job.size[1], deviceScaleFactor: 1, mobile: false }, s);
        await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, s);
        await send('Page.navigate', { url: `${base}/${job.url}` }, s);
        await sleep(5000);
        const ev = await send('Runtime.evaluate', { expression: test, returnByValue: true, awaitPromise: true }, s);
        if (!Array.isArray(ev.result?.value)) throw new Error(`${job.url}: ${ev.exceptionDetails?.exception?.description ?? 'no answer'}`);
        if (job.has && !(await send('Runtime.evaluate', { expression: `!!document.querySelector(${JSON.stringify(job.has)})`, returnByValue: true }, s)).result.value) throw new Error(`${job.url} ${job.size.join('x')}: the page does not show ${job.has}`);
        results.push({ job, parts: ev.result.value });
        process.stderr.write(`  ${job.url} ${job.size.join('x')}${job.noJs ? ' (no code)' : ''}\n`);
        on.delete(s);
        await send('Target.closeTarget', { targetId });
        await send('Target.disposeBrowserContext', { browserContextId });
      }
    };
    await Promise.all(Array.from({ length: par }, worker));
    ws.close();
    return results;
  } finally {
    proc.kill('SIGTERM');
    await new Promise((r) => { proc.once('exit', r); setTimeout(r, 3000); });
    rmSync(profile, { recursive: true, force: true });
  }
}

async function main() {
  const { values: o } = parseArgs({ options: { dir: { type: 'string' }, check: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, quick: { type: 'boolean' }, jobs: { type: 'string', default: '4' }, help: { type: 'boolean', short: 'h' } } });
  if (o.help) { console.log(HELP); return 0; }
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const parts = cssParts(root);
  let dir = o.dir ? resolve(o.dir) : null;
  let scratch = null;
  if (!dir) {
    scratch = dir = mkdtempSync(join(tmpdir(), 'xtm-critical-build-'));
    execFileSync('npx', ['vite', 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { cwd: root, stdio: 'inherit' });
  }
  const srv = await serve(dir, parts);
  try {
    const list = jobs(root, o.quick);
    console.error(`critical-css: ${parts.length} parts, ${list.length} pages`);
    const results = await runPages(`http://127.0.0.1:${srv.address().port}`, list, list.length, PAGE_TEST(parts.length, CRITICAL_STAGES, STATES), Number(o.jobs));
    // line the browser's rules up with the build's (postcss) rules of each part
    const found = {};
    const unmatched = new Set();
    parts.forEach((part, i) => {
      const mine = styleRules(root, part.code).map((r) => r.selector);
      const hit = new Set();
      for (const { parts: pr } of results) {
        let k = 0;
        for (const [sel, crit] of pr[i]) {
          const want = norm(sel);
          let j = k;
          while (j < mine.length && norm(mine[j]) !== want) j++;
          if (j === mine.length) { unmatched.add(`${part.file}: ${sel}`); continue; }
          if (crit) hit.add(j);
          k = j + 1;
        }
      }
      if (hit.size) found[part.file] = [...new Set([...hit].sort((a, b) => a - b).map((j) => mine[j]))];
    });
    const count = Object.values(found).reduce((a, l) => a + l.length, 0);
    console.error(`critical-css: ${count} critical rules in ${Object.keys(found).length} parts`);
    // a rule the browser writes differently from lightningcss is not lined up: it can never be critical (norm())
    for (const u of unmatched) console.error(`  not lined up: ${u}`);
    const path = resolve(root, CRITICAL);
    if (o.check) {
      const have = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')).rules : {};
      const miss = Object.entries(found).flatMap(([f, l]) => l.filter((s) => !(have[f] ?? []).includes(s)).map((s) => `${f}: ${s}`));
      for (const m of miss) console.log(`not critical: ${m}`);
      console.log(miss.length ? `critical-css: ${miss.length} rules missing from ${CRITICAL}: run node tools/critical-css.mjs` : `critical-css: ${CRITICAL} is up to date`);
      return miss.length ? 1 : 0;
    }
    const json = JSON.stringify({ about: 'The rules of the first paint (#45): written by tools/critical-css.mjs, read by tools/theme-css-plugin.mjs. Do not edit by hand.', rules: found }, null, 1) + '\n';
    if (o['dry-run']) { console.log(json); return 0; }
    writeFileSync(path, json);
    console.log(`critical-css: wrote ${CRITICAL}`);
    return 0;
  } finally {
    srv.close();
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(await main());
