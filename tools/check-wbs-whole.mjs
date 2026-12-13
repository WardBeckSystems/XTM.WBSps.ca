#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-wbs-whole.mjs: checks that the whole-console .WBS file keeps one copy of the LOGIC programs (issue #89).
 *
 *   TAP on    the export leaves `xtm.logic.programs` out of the browser section (logic.json in tap.files holds it)
 *   TAP off   the export keeps the browser copy (it is then the only copy)
 *   import    with logic.json from the TAP: the key is not written, the old copy of this browser is removed
 *   import    TAP failed: nothing is removed
 *
 * Why: src/config/config-whole.ts had both copies in the file (367 KB each). Runs config-whole.ts with stub storage.
 *
 * Usage: node tools/check-wbs-whole.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';

/** Makes a stub Storage from a plain object. Why: config-whole.ts reads localStorage and sessionStorage. */
function store(init = {}) {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}
globalThis.location ??= { protocol: 'http:', hostname: 'localhost', port: '5173', origin: 'http://localhost:5173' };
globalThis.sessionStorage = store();
globalThis.localStorage = store({ 'xtm.logic.programs': '[{"id":"a","mode":"off"}]', 'xtm.theme': 'mxl' });

const out = await build({ input: 'src/config/config-whole.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const W = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
const has = (b) => Object.values(b).some((g) => 'xtm.logic.programs' in g);
const tap = { files: { 'logic.json': { programs: [] } } };

check(!has(W.browserSettings(tap)), 'TAP on: the browser copy of the LOGIC programs is in the file');
check(has(W.browserSettings(null)), 'TAP off: the browser copy of the LOGIC programs is not in the file');
check(has(W.browserSettings({ files: {} })), 'TAP without logic.json: the browser copy is not in the file');

const set = [], removed = [];
W.restoreBrowser({ selectors: { 'xtm.logic.programs': [], 'xtm.x': 1 } }, (k) => set.push(k), tap, (k) => removed.push(k));
check(!set.includes('xtm.logic.programs') && set.includes('xtm.x'), `import with logic.json wrote ${set.join(', ')}`);
check(removed.includes('xtm.logic.programs'), 'import with logic.json kept the old browser copy');
const removed2 = [];
W.restoreBrowser({}, () => {}, null, (k) => removed2.push(k));
check(!removed2.length, 'import, TAP failed: the browser copy was removed');

console.log(bad ? `${bad} fault(s)` : 'whole .WBS: one copy of the LOGIC programs');
process.exit(bad ? 1 : 0);
