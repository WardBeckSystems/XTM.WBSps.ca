#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-copy-flash.mjs: checks that a copy key returns to its drawn label after the tick or cross (#93).
 *
 *   one     one copy: ✓ at once, then 'ID' again (not 'MXL ID', MXL (Media eXchange Layer))
 *   fail    a failed copy: ✕, then 'ID' again
 *   double  two quick clicks: the label is still 'ID' after the last timer, and only one timer is pending
 *
 * Why: before #93 the transmitter ID key came back as 'MXL ID' and grew wider. Runs src/views/copy-flash.ts in jsdom.
 *
 * Usage: node tools/check-copy-flash.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;

const out = await build({ input: 'src/views/copy-flash.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { flashCopyResult } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
/** Waits the given milliseconds. */
const wait = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
/** Makes a new ID key like the transmitter card draws. */
const key = () => { const button = document.createElement('button'); button.textContent = 'ID'; return button; };

const firstKey = key();
flashCopyResult(firstKey, true, 30);
check(firstKey.textContent === '✓', `one: tick at once (is ${firstKey.textContent})`);
await wait(60);
check(firstKey.textContent === 'ID', `one: back to ID (is ${firstKey.textContent})`);

const secondKey = key();
flashCopyResult(secondKey, false, 30);
check(secondKey.textContent === '✕', `fail: cross at once (is ${secondKey.textContent})`);
await wait(60);
check(secondKey.textContent === 'ID', `fail: back to ID (is ${secondKey.textContent})`);

const thirdKey = key();
flashCopyResult(thirdKey, true, 40);
await wait(20);
flashCopyResult(thirdKey, true, 40);
await wait(30); // The first timer would end here; it was cleared.
check(thirdKey.textContent === '✓', `double: first timer cleared, still ✓ (is ${thirdKey.textContent})`);
await wait(40);
check(thirdKey.textContent === 'ID', `double: back to ID, not ✓ (is ${thirdKey.textContent})`);
check(thirdKey.dataset.copyTimer === undefined, 'double: no timer pending at the end');

console.log(bad ? `${bad} fault(s)` : 'copy-flash: all checks pass');
process.exit(bad ? 1 : 0);
