#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MONITORING key test (#159): one click on the footer's MONITORING opens the first view of its list, CINEMA.
 *
 * Why: without a last view the key opens the first view of its group, and CINEMA is first (user, 2026-12-25: "cinema
 * should be the first in the monitoring"; before that the key opened the view of its own name).
 * Two fresh profiles: the bottom right bucket shows another view, and it already shows the MONITORING view.
 *
 * Reads:   the build (--dir), in its own headless Chrome (tools/check-looks.mjs), the Audio Tap never reached
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     npm run test:monitoring-key -- --dir /tmp/build
 *
 * Exit: 0 all good, 1 a case failed, 2 a usage or start error.
 * Related: src/app/lower-unit-switcher.ts (GROUPS), tools/check-looks.mjs
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { openLook, serve, startChrome } from './check-looks.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || !options.dir || !existsSync(join(options.dir, 'index.html'))) {
  console.log('usage: node tools/check-monitoring-key.mjs --dir BUILD');
  process.exit(options.help ? 0 : 2);
}
const wait = (milliseconds) => `new Promise((r)=>setTimeout(r,${milliseconds}))`;
const server = await serve(resolve(options.dir));
let chrome, failed = 0;
try {
  chrome = await startChrome();
  for (const under of ['ifb', 'monitoring']) {
    const page = await openLook(chrome, `http://127.0.0.1:${server.address().port}/`, 'wbs-dark', false, { width: 2560, height: 1440 }); // two buckets
    let was = '', is = '';
    try {
      await page.open('timing');
      was = await page.run(`(async()=>{location.hash='#timing+b=${under}/wbs-dark';await ${wait(2500)};return location.hash})()`);
      is = await page.run(`(async()=>{document.querySelector('.fv-group[data-group="MONITORING"] .fv-group-btn').click();await ${wait(2500)};return location.hash})()`);
    } catch (pageError) { is = pageError.message; }
    const ok = was.includes(`b=${under}`) && /^#cinema\b/.test(is);
    if (!ok) failed++;
    console.log(`${ok ? '✔' : '✘'} ${was || '(no address)'}, then MONITORING: ${is}${ok ? '' : ', want #cinema…'}`);
    await page.close();
  }
} finally { await chrome?.close(); server.close(); }
process.exitCode = failed ? 1 : 0;
