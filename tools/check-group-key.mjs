#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The group key test (#314): one press on a footer group's key, from another group, shows that group's view with its
 * list open; a press again steps on.
 *
 * Why: looking inside a group must not cost the current screen without showing where else the key can go.
 * A fresh profile: from LOUDNESS, INPUTS pressed once and again, then a press elsewhere, then DOCUMENTATION, then CLOCKS (its tabs arrive after its first show).
 *
 * Reads:   the build (--dir), in its own headless Chrome (tools/check-looks.mjs), the Audio Tap never reached
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     npm run test:group-key -- --dir /tmp/build
 *
 * Exit: 0 all good, 1 a case failed, 2 a usage or start error.
 * Related: src/app/lower-unit-switcher.ts (the group keys), tools/check-monitoring-key.mjs
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { openLook, serve, startChrome } from './check-looks.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || !options.dir || !existsSync(join(options.dir, 'index.html'))) {
  console.log('usage: node tools/check-group-key.mjs --dir BUILD');
  process.exit(options.help ? 0 : 2);
}
const wait = (milliseconds) => `new Promise((done)=>setTimeout(done,${milliseconds}))`;
/** Presses `selector`, waits for the rack, gives the address, the groups whose list is on screen and that list's views. */
const press = (selector) => `(async()=>{document.querySelector(${JSON.stringify(selector)}).click();await ${wait(3000)};
  const open=[...document.querySelectorAll('#footerViewMenu .fv-group')].filter((group)=>group.querySelector('.fv-group-list').getClientRects().length);
  return {address:location.hash,open:open.map((group)=>group.dataset.group),listed:open.flatMap((group)=>[...group.querySelectorAll('.fv-group-list [data-view]')].filter((key)=>key.getClientRects().length).map((key)=>key.dataset.view))}})()`;
const groupKey = (name) => `.fv-group[data-group="${name}"] .fv-group-btn`;
const server = await serve(resolve(options.dir));
let chrome, failed = 0;
const check = (name, ok, got) => {
  if (!ok) failed++;
  console.log(`${ok ? '✔' : '✘'} ${name}: ${JSON.stringify(got)}`);
};
try {
  chrome = await startChrome();
  const page = await openLook(chrome, `http://127.0.0.1:${server.address().port}/`, 'wbs-dark', false, { width: 1920, height: 1080 });
  await page.open('loudness');
  const first = await page.run(press(groupKey('INPUTS')));
  check('one press on INPUTS from LOUDNESS: its view, its list open, RECEIVERS in it',
    !first.address.startsWith('#loudness') && first.open.join() === 'INPUTS' && first.listed.includes('receivers'), first);
  const again = await page.run(press(groupKey('INPUTS')));
  check('INPUTS again: the next view or tab, the list still open', again.address !== first.address && again.open.join() === 'INPUTS', again);
  const away = await page.run(press('body'));
  check('a press elsewhere: the list shut', !away.open.length, away);
  const documentation = await page.run(press(groupKey('DOCUMENTATION')));
  check('one press on DOCUMENTATION: the REFERENCE, its list open',
    documentation.address.startsWith('#reference') && documentation.open.join() === 'DOCUMENTATION', documentation);
  await page.run(press('body'));
  const clocks = await page.run(press(groupKey('CLOCKS')));
  check('one press on CLOCKS: its view, its list open and still open once the view is laid out',
    clocks.address.startsWith('#clocks') && clocks.open.join() === 'CLOCKS', clocks);
  await page.close();
} finally { await chrome?.close(); server.close(); }
process.exitCode = failed ? 1 : 0;
