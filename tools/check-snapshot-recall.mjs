#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-snapshot-recall.mjs: checks the RECALL and UNDO RECALL keys of src/views/snapshots-view.ts (XTM (Ward-Beck XTM console) issue 319).
 *
 *   one press     shows 'press again to confirm' and sends no POST request
 *   two presses   the second press within CONFIRM_MILLISECONDS recalls, with the page's own routes and buckets
 *   too late      a second press after that time only arms again
 *   another       a press of another snapshot's RECALL does not confirm the first
 *   undo          UNDO RECALL is off until the Tap has a recall to undo; then one press sends undo_recall
 *
 * Why: one slip on RECALL changed the whole console on air. Runs the view in jsdom with a Tap that is only a fetch
 * in this file. That the Tap sets every value back is tested in the Audio Tap (apps/snapshot).
 *
 * Usage: node tools/check-snapshot-recall.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="rack"></div></body>', { url: 'http://localhost:5173/#snapshots' });
for (const globalName of ['window', 'document', 'location', 'localStorage', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'MutationObserver']) globalThis[globalName] = dom.window[globalName];
// the poll stays off: this test sends each press itself
globalThis.IntersectionObserver = globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.requestAnimationFrame = () => 0;

const out = await build({ input: 'src/views/snapshots-view.ts', write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
const { SnapshotsView } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };

const snapshot = (number) => ({ number, name: `SHOW ${number}`, saved_at: 0, settings: 3, parts: [] });
let state = { snapshots: [snapshot(1), snapshot(2)], safe: { parts: [], paths: [] }, cues: [], cue: 0, recall: null, undo: null };
const posts = [];
globalThis.fetch = async (_address, options) => {
  if (options?.method === 'POST') {
    const body = JSON.parse(options.body);
    posts.push(body);
    if (body.action === 'recall') state = { ...state, undo: body.number };
    if (body.action === 'undo_recall') state = { ...state, undo: null };
  }
  return { ok: true, status: 200, json: async () => structuredClone(state) };
};
let now = 1_000_000;
Date.now = () => now;

const rack = document.getElementById('rack');
const view = new SnapshotsView(rack, { router: () => undefined, skip: () => false }).build();
/** Lets the answer of the Tap arrive. */
const settle = () => new Promise((done) => setTimeout(done, 0));
/** Gives a key of the rack. */
const key = (action) => rack.querySelector(`button[data-snap="${action}"]`);
/** Presses a key of the rack. */
const press = async (action) => { key(action).click(); await settle(); };
/** Gives the status line. */
const said = () => rack.querySelector('[role="status"]').textContent;

await view.ask();
check(key('undo')?.disabled === true, 'undo: UNDO RECALL is not off before a recall');

await press('recall:1');
check(posts.length === 0, `one press: ${posts.length} POST request sent`);
check(said() === 'press again to confirm', `one press: the status says '${said()}'`);

now += 3001;
await press('recall:1');
check(posts.length === 0, 'too late: a press after the confirm time recalled');

now += 100;
await press('recall:2');
check(posts.length === 0, 'another: RECALL of snapshot 2 confirmed snapshot 1');

await press('recall:2');
check(posts.length === 1 && posts[0].action === 'recall' && posts[0].number === 2, `two presses: sent ${JSON.stringify(posts)}`);
check(posts[0]?.page?.layout === 'snapshots', 'two presses: the recall does not carry the page as it is');

check(key('undo')?.disabled === false, 'undo: UNDO RECALL is off after a recall');
if (key('undo')) await press('undo');
check(posts.length === 2 && posts[1].action === 'undo_recall', `undo: one press sent ${JSON.stringify(posts.slice(1))}`);
check(key('undo')?.disabled === true, 'undo: UNDO RECALL is not off after the undo');

if (bad) process.exit(1);
console.log('check-snapshot-recall: RECALL takes two presses, UNDO RECALL one');
process.exit(0);
