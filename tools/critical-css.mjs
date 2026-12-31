#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds the critical rules of the app's CSS (Cascading Style Sheets) and writes them to css/critical.json (#45).
 *
 * Why: the first paint waited for all of the app's CSS (278 kilobytes main + 41 kilobytes tail), most of it for views not on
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
 *  1. Builds the XTM (Ward-Beck XTM console) into a scratch folder (or uses --dir), serves it on a random port, blocks every other loopback
 *     address (the Tap is never reached: no clicks, no writes).
 *  2. Serves each part of css/xtm.css and css/xtm-tail.css (cssParts) at /__critical/<n>.css. In each page it parses
 *     each part (CSSStyleSheet) and tests each style rule against the page.
 *  3. Lines the browser's rules up with the postcss rules of the same text (the browser drops the ones it does not
 *     know), and writes their selector text as the build sees it.
 *
 * Reads:   css/xtm.css, css/xtm-tail.css and their parts; the built app (scratch build or --dir)
 * Writes:  css/critical.json (not with --check or --dry-run); a scratch build in the OS temporary folder, removed after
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
import { tied } from './check-looks.mjs';
import { NO_TAP } from './no-tap.mjs';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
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
 * Why: in the page, so that the selectors are tested against the DOM (Document Object Model) as the app built it.
 */
const PAGE_TEST = (name, stages, states) => `(async () => {
  const DYN = new RegExp(${JSON.stringify(states)}, 'g');
  const PLACES = new RegExp(${JSON.stringify(PLACES)});
  const out = [];
  for (let i = 0; i < ${name}; i++) {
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
const normalise = (text) => text.replace(/\s+/g, '').replace(/["'\\]/g, '').replace(/::/g, ':').replace(/\(2n\+1\)/g, '(odd)').replace(/\(2n\)/g, '(even)').toLowerCase();

/** The views of the switcher. Why: each view sets classes on <html> that the bridge rules may read. */
function views(root) {
  const source = readFileSync(resolve(root, 'src/app/switcher/view-table.ts'), 'utf8');
  const match = source.match(/export type LowerUnitMode = ([^;]+);/);
  return match ? [...match[1].matchAll(/'([a-z0-9]+)'/g)].map((found) => found[1]) : ['loudness'];
}

/** The pages to test. Why: the bridge differs by theme, by window size (quadrants, narrow) and in a popped-out panel. */
function jobs(root, quick) {
  const themes = Object.keys(THEMES);
  const out = themes.map((theme) => ({ url: `index.html#loudness/${theme}`, size: [1600, 1000] }));
  // the page before its code runs (the HTML (HyperText Markup Language) and the inline boot scripts): the first paint can come before it
  for (const theme of themes) out.push({ url: `index.html#loudness/${theme}`, size: [1600, 1000], noJs: true });
  if (quick) return out;
  for (const theme of themes) out.push({ url: `index.html#loudness/${theme}`, size: [700, 900], noJs: true });
  for (const theme of themes) out.push({ url: `index.html#faders/${theme}`, size: [2600, 1400] }, { url: `index.html#loudness/${theme}`, size: [700, 900] });
  for (const view of views(root)) if (view !== 'loudness') out.push({ url: `index.html#${view}/wbs-ca`, size: [1600, 1000] });
  // SETTINGS open on a bar wide enough for the views in a row: the lit cog (.views-inline .settings-on) is only there
  out.push({ url: 'index.html#settings/wbs-ca', size: [2600, 1400], has: '.drawer-toggle-left.views-inline .btn-settings-cog.settings-on' });
  for (const part of ['M494.1', 'M7880.1', 'M7886.1']) out.push({ url: `index.html?panel=${part}#x/wbs-ca`, size: [1600, 1000] });
  out.push({ url: 'index.html?popout#coms/apk', size: [1600, 1000] });
  return out;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.woff2': 'font/woff2' };

/** Serves the build and the parts. Why: the parts are served from memory, so the build folder is not changed. */
function serve(directory, parts) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const part = path.match(/^\/__critical\/(\d+)\.css$/);
    if (part) { response.writeHead(200, { 'content-type': 'text/css' }); response.end(parts[Number(part[1])].code); return; }
    const file = join(directory, path === '/' ? 'index.html' : path);
    // the separator: a sibling folder whose name only starts with the build folder's name is outside it
    if (!file.startsWith(directory + sep) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** Runs the page test in each page, N at a time, each in its own browser context. Why: no page sees another's storage. */
async function runPages(base, list, count, test, par) {
  const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  const chrome = process.env.CHROME || ['google-chrome', 'chromium', 'chromium-browser'].find((browser) => { try { execFileSync('which', [browser], { stdio: 'ignore' }); return true; } catch { return false; } });
  const profile = mkdtempSync(join(tmpdir(), 'xtm-critical-'));
  const dp = 20000 + Math.floor(Math.random() * 20000);
  const [command, ...leading] = tied(chrome);
  const child = spawn(command, [...leading, NO_TAP, '--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio', `--user-data-dir=${profile}`, `--remote-debugging-port=${dp}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let version;
    for (let attempt = 0; attempt < 50 && !version; attempt++) { await sleep(200); try { version = await (await fetch(`http://127.0.0.1:${dp}/json/version`)).json(); } catch { /* starting */ } }
    if (!version) throw new Error('Chrome did not start');
    const socket = new WebSocket(version.webSocketDebuggerUrl);
    let id = 0;
    const wait = new Map();
    const on = new Map();
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const messageId = ++id; wait.set(messageId, { res: resolve, rej: reject }); socket.send(JSON.stringify({ id: messageId, method, params, sessionId })); });
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id && wait.has(message.id)) { const pending = wait.get(message.id); wait.delete(message.id); message.error ? pending.rej(new Error(message.error.message)) : pending.res(message.result); return; }
      if (message.method === 'Fetch.requestPaused') on.get(message.sessionId)?.(message.params);
    };
    await new Promise((resolve) => { socket.onopen = resolve; });
    const port = new URL(base).port;
    const results = [];
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const job = list[next++];
        const { browserContextId } = await send('Target.createBrowserContext');
        const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
        const { sessionId: sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
        // every loopback address but this server fails: the page never reaches the Tap
        on.set(sessionId, (request) => {
          const address = new URL(request.request.url);
          const loop = (/^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(address.hostname) && address.port !== port) || (job.noJs && request.resourceType === 'Script');
          send(loop ? 'Fetch.failRequest' : 'Fetch.continueRequest', loop ? { requestId: request.requestId, errorReason: 'BlockedByClient' } : { requestId: request.requestId }, sessionId).catch(() => {});
        });
        await send('Emulation.setDeviceMetricsOverride', { width: job.size[0], height: job.size[1], deviceScaleFactor: 1, mobile: false }, sessionId);
        await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, sessionId);
        await send('Page.navigate', { url: `${base}/${job.url}` }, sessionId);
        await sleep(5000);
        const evaluation = await send('Runtime.evaluate', { expression: test, returnByValue: true, awaitPromise: true }, sessionId);
        if (!Array.isArray(evaluation.result?.value)) throw new Error(`${job.url}: ${evaluation.exceptionDetails?.exception?.description ?? 'no answer'}`);
        if (job.has && !(await send('Runtime.evaluate', { expression: `!!document.querySelector(${JSON.stringify(job.has)})`, returnByValue: true }, sessionId)).result.value) throw new Error(`${job.url} ${job.size.join('x')}: the page does not show ${job.has}`);
        results.push({ job, parts: evaluation.result.value });
        process.stderr.write(`  ${job.url} ${job.size.join('x')}${job.noJs ? ' (no code)' : ''}\n`);
        on.delete(sessionId);
        await send('Target.closeTarget', { targetId });
        await send('Target.disposeBrowserContext', { browserContextId });
      }
    };
    await Promise.all(Array.from({ length: par }, worker));
    socket.close();
    return results;
  } finally {
    child.kill('SIGTERM');
    await new Promise((resolve) => { child.once('exit', resolve); setTimeout(resolve, 3000); });
    rmSync(profile, { recursive: true, force: true });
  }
}

async function main() {
  const { values: options } = parseArgs({ options: { dir: { type: 'string' }, check: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, quick: { type: 'boolean' }, jobs: { type: 'string', default: '4' }, help: { type: 'boolean', short: 'h' } } });
  if (options.help) { console.log(HELP); return 0; }
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const parts = cssParts(root);
  let directory = options.dir ? resolve(options.dir) : null;
  let scratch = null;
  if (!directory) {
    scratch = directory = mkdtempSync(join(tmpdir(), 'xtm-critical-build-'));
    execFileSync('npx', ['vite', 'build', '--outDir', directory, '--emptyOutDir', '--logLevel', 'error'], { cwd: root, stdio: 'inherit' });
  }
  const server = await serve(directory, parts);
  try {
    const list = jobs(root, options.quick);
    console.error(`critical-css: ${parts.length} parts, ${list.length} pages`);
    const results = await runPages(`http://127.0.0.1:${server.address().port}`, list, list.length, PAGE_TEST(parts.length, CRITICAL_STAGES, STATES), Number(options.jobs));
    // line the browser's rules up with the build's (postcss) rules of each part
    const found = {};
    const unmatched = new Set();
    parts.forEach((part, index) => {
      const mine = styleRules(root, part.code).map((resolve) => resolve.selector);
      const hit = new Set();
      for (const { parts: pr } of results) {
        let cursor = 0;
        for (const [selector, crit] of pr[index]) {
          const want = normalise(selector);
          let next = cursor;
          while (next < mine.length && normalise(mine[next]) !== want) next++;
          if (next === mine.length) { unmatched.add(`${part.file}: ${selector}`); continue; }
          if (crit) hit.add(next);
          cursor = next + 1;
        }
      }
      if (hit.size) found[part.file] = [...new Set([...hit].sort((first, second) => first - second).map((next) => mine[next]))];
    });
    const count = Object.values(found).reduce((total, list) => total + list.length, 0);
    console.error(`critical-css: ${count} critical rules in ${Object.keys(found).length} parts`);
    // a rule the browser writes differently from lightningcss is not lined up: it can never be critical (normalised())
    for (const rule of unmatched) console.error(`  not lined up: ${rule}`);
    const path = resolve(root, CRITICAL);
    if (options.check) {
      const have = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')).rules : {};
      const miss = Object.entries(found).flatMap(([sheet, list]) => list.filter((selector) => !(have[sheet] ?? []).includes(selector)).map((selector) => `${sheet}: ${selector}`));
      for (const selector of miss) console.log(`not critical: ${selector}`);
      console.log(miss.length ? `critical-css: ${miss.length} rules missing from ${CRITICAL}: run node tools/critical-css.mjs` : `critical-css: ${CRITICAL} is up to date`);
      return miss.length ? 1 : 0;
    }
    const json = JSON.stringify({ about: 'The rules of the first paint (#45): written by tools/critical-css.mjs, read by tools/theme-css-plugin.mjs. Do not edit by hand.', rules: found }, null, 1) + '\n';
    if (options['dry-run']) { console.log(json); return 0; }
    writeFileSync(path, json);
    console.log(`critical-css: wrote ${CRITICAL}`);
    return 0;
  } finally {
    server.close();
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(await main());
