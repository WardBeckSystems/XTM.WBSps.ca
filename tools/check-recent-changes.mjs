#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-recent-changes.mjs: checks the list of recent changes (src/app/recent-changes.ts, XTM (Ward-Beck XTM
 * console) issue 328).
 *
 *   one press      the key shows the list, with a time on each line; a second press and Escape take it away
 *   ten            only the last ten stay, newest first (memory not allowed; check-recent-changes-kept.mjs has the rest)
 *   both sources   a route of this window stands between the changes of the Tap
 *   older          a change that the Tap dropped after 5 minutes stays; one that went back to its start goes
 *   no Tap         the list says that the Tap does not answer, and keeps what it has
 *
 * Why: the operator could not check what they already did. Runs the module in jsdom with a Tap that is only a fetch in
 * this file.
 *
 * Usage: node tools/check-recent-changes.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><button id="btnRecentChanges" aria-expanded="false">CHANGES</button></body>', { url: 'http://localhost:5173/' });
for (const globalName of ['window', 'document', 'location', 'sessionStorage', 'HTMLElement', 'HTMLInputElement']) globalThis[globalName] = dom.window[globalName];
globalThis.addEventListener = dom.window.addEventListener.bind(dom.window);

let log = [];
let silent = false;
window.fetch = async () => {
  if (silent) throw new TypeError('no answer');
  return { ok: true, status: 200, json: async () => structuredClone({ rev: 0, changes: log }) };
};
Object.defineProperty(globalThis, 'fetch', { get: () => window.fetch });
let now = 10_000_000;
Date.now = () => now;
// The reads on a timer are not part of this check: each case reads when it wants to.
globalThis.setInterval = () => 0;

const out = await build({ input: 'src/app/recent-changes.ts', write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
const { wireRecentChanges, noteChange, readTapLog, recentChanges } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
/** Lets the answers of the Tap arrive. */
const settle = () => new Promise((done) => setTimeout(done, 20));
const key = document.getElementById('btnRecentChanges');
/** The list on screen, when it shows. */
const shown = () => { const panel = document.getElementById('recentChanges'); return panel && !panel.hidden ? panel : null; };
/** The lines on screen. */
const lines = () => [...(shown()?.querySelectorAll('li') ?? [])].map((line) => line.textContent);
/** A change of the log of the Tap. */
const change = (rev, label, at) => ({ rev, path: `eq/${rev}/gain`, label, old: 0, new: rev, at, who: 'tap', undone: false });

wireRecentChanges();
await settle();
key.click();
await settle();
check(shown() && key.getAttribute('aria-expanded') === 'true', 'one press shows the list');
check(shown()?.textContent.includes('No change yet.'), 'an empty list says so');
key.click();
check(!shown(), 'a second press takes the list away');

log = Array.from({ length: 12 }, (_, index) => change(index + 1, `EQ ${index + 1} · GAIN`, now - 12_000 + index * 1000));
key.click();
await settle();
check(lines().length === 10, `ten lines, not ${lines().length}`);
check(/^\d\d:\d\d:\d\dEQ 12 · GAIN: 0 → 12tap$/.test(lines()[0] ?? ''), `the newest first, with its time: "${lines()[0]}"`);
check(lines()[9]?.includes('EQ 3 · GAIN'), 'the oldest of the ten is the third');

now += 1000;
noteChange('ROUTE · Speakers', 'OFF', 'Soundcard In');
check(lines()[0]?.includes('ROUTE · Speakers: OFF → Soundcard In') && lines()[0].endsWith('THIS WINDOW') && lines().length === 10, `a route of this window is the newest line: "${lines()[0]}"`);

// Six minutes later the Tap has dropped its changes: they stay in the list.
now += 6 * 60 * 1000;
log = [];
await readTapLog();
check(recentChanges().length === 10 && recentChanges()[1].label === 'EQ 12 · GAIN', 'a change that the Tap dropped stays');

// A young change that left the log (the value went back) goes.
log = [change(20, 'FADERS 1 · LEVEL', now)];
await readTapLog();
check(recentChanges()[0].label === 'FADERS 1 · LEVEL', 'a new change of the Tap is read');
log = [];
await readTapLog();
check(recentChanges()[0].label === 'ROUTE · Speakers', 'a young change that left the log goes');

document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
check(!shown() && key.getAttribute('aria-expanded') === 'false', 'Escape takes the list away');

silent = true;
key.click();
await settle();
check(shown()?.textContent.includes('The Tap does not answer') && lines().length > 0, 'no Tap: the list says so and keeps its lines');
document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
check(!shown(), 'a press elsewhere takes the list away');

console.log(bad ? `${bad} fault(s)` : 'check-recent-changes: all passed');
process.exit(bad ? 1 : 0);
