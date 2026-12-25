#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-rewindle-undo.mjs: checks Control+Z of src/app/rewindle.ts (XTM (Ward-Beck XTM console) issue 322).
 *
 *   plain value    one press undoes it, and the line on screen names it and both values
 *   on-air value   the first press sends no ARM and names it; the second press sends ARM
 *   held key       a repeating key is not the second press
 *   too late       a second press after 5 seconds only names it again
 *   newer change   a second press does not arm a change that was not named
 *   refusals       the reason is on screen: nothing to undo, value changed again, no answer
 *
 * Why: one key press could move an on-air fader in a view that did not show, and a refusal went to the developer
 * console. Runs the module in jsdom with a Tap that is only a fetch in this file.
 *
 * Usage: node tools/check-rewindle-undo.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost:5173/' });
for (const globalName of ['window', 'document', 'location', 'sessionStorage', 'HTMLElement', 'HTMLInputElement']) globalThis[globalName] = dom.window[globalName];
globalThis.addEventListener = dom.window.addEventListener.bind(dom.window);

let changes = [];
let refusal = null;
let silent = false;
const posts = [];
const answer = (status, body) => ({ ok: status === 200, status, json: async () => structuredClone(body) });
window.fetch = async (address, options) => {
  if (silent) throw new TypeError('no answer');
  if (options?.method !== 'POST') return answer(200, { rev: 0, changes });
  const body = JSON.parse(options.body);
  posts.push(body);
  const change = changes.find((logged) => logged.rev === body.rev) ?? changes.at(-1);
  if (refusal) return answer(409, { error: refusal });
  if (change.path.startsWith('faders/') && !body.arm) return answer(409, { error: `${change.label} can take signal off air: send "arm": true (as LOGIC needs ARM)` });
  change.undone = true;
  return answer(200, { ok: true });
};
// The module calls fetch by its global name; it wraps window.fetch.
Object.defineProperty(globalThis, 'fetch', { get: () => window.fetch });
let now = 1_000_000;
Date.now = () => now;

const out = await build({ input: 'src/app/rewindle.ts', write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
const { clientName } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
/** Lets the answers of the Tap arrive. */
const settle = () => new Promise((done) => setTimeout(done, 20));
/** Presses Control+Z (more: other fields of the key event). */
const press = async (more = {}) => { window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true, ...more })); await settle(); };
/** Gives the words of the line on screen. */
const said = () => document.querySelector('.rewindle-line')?.textContent ?? '';
/** Makes a change of this window. */
const change = (rev, path, label, old, value) => ({ rev, path, label, old, new: value, at: now, who: clientName(), undone: false });
/** Starts a case with this log. */
const start = (...log) => { changes = log; refusal = null; silent = false; posts.length = 0; now += 60_000; };
await settle();

start(change(1, 'eq/1/gain', 'EQ 1 · GAIN', 0, 3));
await press();
check(posts.length === 1 && posts[0].rev === 1 && !posts[0].arm, 'plain value: one POST request, with no ARM');
check(said() === 'UNDONE · EQ 1 · GAIN: 3 → 0', `plain value: the line says "${said()}"`);

await press();
check(posts.length === 1 && said().startsWith('NOTHING TO UNDO'), `nothing to undo: the line says "${said()}"`);

start(change(2, 'faders/3/level', 'FADERS 3 · LEVEL', -12, -6));
await press();
check(posts.length === 1 && !posts[0].arm && !changes[0].undone, 'on air: the first press does not set the value');
check(said().startsWith('ON AIR · FADERS 3 · LEVEL: -6 → -12') && said().includes('again'), `on air: the line says "${said()}"`);
await press({ repeat: true });
check(posts.length === 1 && !changes[0].undone, 'held key: a repeat is not the second press');
await press();
check(posts[1]?.arm === true && changes[0].undone, 'on air: the second press sends ARM');
check(said() === 'UNDONE · FADERS 3 · LEVEL: -6 → -12', `on air: after the second press the line says "${said()}"`);

start(change(3, 'faders/3/level', 'FADERS 3 · LEVEL', -12, -6));
await press();
now += 6000;
await press();
check(posts.length === 2 && !posts[1].arm && !changes[0].undone, 'too late: a second press after 5 seconds only names it again');

start(change(4, 'faders/3/level', 'FADERS 3 · LEVEL', -12, -6));
await press();
changes.push(change(5, 'faders/4/level', 'FADERS 4 · LEVEL', -20, -3));
await press();
check(posts[1]?.rev === 5 && !posts[1].arm, 'newer change: a press does not arm a change that was not named');

start(change(6, 'eq/1/gain', 'EQ 1 · GAIN', 0, 3));
refusal = 'EQ 1 · GAIN changed again after change 6';
await press();
check(said() === `NOT UNDONE · EQ 1 · GAIN: ${refusal}`, `changed again: the line says "${said()}"`);

silent = true;
await press();
check(said() === 'NOT UNDONE: the Tap does not answer', `no answer: the line says "${said()}"`);

console.log(bad ? `${bad} fault(s)` : 'check-rewindle-undo: all passed');
process.exit(bad ? 1 : 0);
