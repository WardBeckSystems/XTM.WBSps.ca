#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-built-console.mjs: what only a real browser can tell of a built console.
 *
 *   no Tap    a page of this Chrome cannot reach the Audio Tap: tried first, on a page that holds no console
 *   trimmer   the FINE trimmers of the M425 take a pointer 24 pixels high and at least 20 wide at 1600 x 1000 (the edge of the module
 *             cuts one side), and take no place from a control beside them
 *
 * Why: jsdom has no layout and no second tab. No request leaves this computer, and the Tap's ports are shut
 * (tools/no-tap.mjs).
 *
 * Usage: npx vite build --outDir FOLDER && node tools/check-built-console.mjs --dir FOLDER   Exit 1 on any fault.
 */
import { parseArgs } from 'node:util';
import { serve, startChrome } from './check-looks.mjs';
import { TAP_PORTS } from './no-tap.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' } } });
if (!options.dir) { console.error('give --dir FOLDER (a build)'); process.exit(2); }
const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
let faults = 0;
/** Prints a fault and counts it. */
const check = (passed, what) => { if (!passed) { console.log(`FAIL ${what}`); faults++; } };

const server = await serve(options.dir);
const base = `http://127.0.0.1:${server.address().port}/`;
const chrome = await startChrome();

/** Opens a tab. `context`: tabs of one context share their storage, as two tabs of one browser. */
async function openTab(context) {
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId: context });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, parameters) => chrome.send(method, parameters, sessionId);
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Network.setBlockedURLs', { urls: TAP_PORTS.map((port) => `*:${port}*`) });
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  const run = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  return {
    run,
    /** Opens an address of the build. */
    open: (address) => send('Page.navigate', { url: base + address }),
    /** Waits until the expression is true. */
    async until(expression, what) {
      for (const start = Date.now(); Date.now() - start < 60_000; await sleep(100)) if (await run(expression).catch(() => false)) return true;
      check(false, `${what}: not seen in a minute`);
      return false;
    },
  };
}

/** A page with no console cannot reach the Tap. Gives false when it can: then nothing else is opened. */
async function tapIsShut(context) {
  const tab = await openTab(context);
  await tab.open('no-such-page');
  await sleep(500);
  const reached = await tab.run(`Promise.all(['127.0.0.1', 'localhost', '[::1]'].map((host) => fetch('http://' + host + ':8467/api/version', { mode: 'no-cors' }).then(() => host, () => null))).then((hosts) => hosts.filter(Boolean))`);
  check(!reached.length, `no Tap: a page reached port 8467 by ${reached.join(', ')}`);
  return !reached.length;
}

/** The pointer's target of the trimmers. */
async function trimmers(context) {
  const tab = await openTab(context);
  await tab.open('#trim/wbs-ca');
  if (!await tab.until(`document.querySelectorAll('.ir-trimmer').length > 1 && [...document.querySelectorAll('.ir-trimmer')].every((knob) => knob.getBoundingClientRect().width > 0)`, 'trimmer: the M425')) return;
  await tab.until(`!document.querySelector('.pg-fix-backdrop')`, 'trimmer: a page with no prompt over it');
  await sleep(1500);
  const seen = await tab.run(`(() => {
    const at = (left, top) => document.elementFromPoint(left, top);
    const middle = (element) => { const box = element.getBoundingClientRect(); return { left: box.left + box.width / 2, top: box.top + box.height / 2, width: box.width, height: box.height }; };
    const targets = [...document.querySelectorAll('.ir-trimmer')].map((knob) => {
      const { left, top, width } = middle(knob);
      const reach = (right, down) => { let steps = 0; while (steps < 60 && at(left + right * steps / 2, top + down * steps / 2)?.closest('.ir-trimmer') === knob) steps++; return (steps - 1) / 2; };
      return { width, across: reach(-1, 0) + reach(1, 0), high: reach(0, -1) + reach(0, 1), own: Math.min(reach(-1, 0), reach(1, 0)) };
    });
    const faces = [...new Set([...document.querySelectorAll('.ir-trimmer')].map((knob) => knob.closest('.wbs-mod')))];
    // each other control still has its own middle and the four points half way to its edges
    const lost = faces.flatMap((face) => [...face.querySelectorAll('.ir-knob:not(.ir-trimmer), button')]).filter((control) => control.checkVisibility() && control.getBoundingClientRect().width > 4).flatMap((control) => {
      const { left, top, width, height } = middle(control);
      return [[0, 0], [-0.25, 0], [0.25, 0], [0, -0.25], [0, 0.25]].filter(([right, down]) => at(left + right * width, top + down * height)?.closest('.ir-trimmer')).map(() => control.title || control.ariaLabel || control.className);
    });
    return { targets, lost };
  })()`);
  check(seen.targets.every(({ width, across, high, own }) => across >= 20 && high >= 23 && own > width / 2), `trimmer: a target is less than 20 by 23 pixels: ${JSON.stringify(seen.targets.slice(0, 2))}`);
  check(!seen.lost.length, `trimmer: it takes the place of ${seen.lost.join(', ')}`);
  console.log(`trimmer: ${seen.targets.length} trimmers, drawn ${seen.targets[0].width.toFixed(1)} pixels wide, taken ${Math.min(...seen.targets.map(({ across }) => across))} wide and ${Math.min(...seen.targets.map(({ high }) => high))} high`);
}

try {
  const { browserContextId } = await chrome.send('Target.createBrowserContext');
  if (await tapIsShut(browserContextId)) {
    await trimmers(browserContextId);
  }
} finally { await chrome.close(); server.close(); }
console.log(faults ? `built console: ${faults} fault(s)` : 'built console: passed');
process.exit(faults ? 1 : 0);
