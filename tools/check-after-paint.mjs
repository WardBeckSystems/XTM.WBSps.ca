#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-after-paint.mjs: checks src/app/after-paint.ts and the poll of src/modules/visible-loop.ts (#75).
 *
 *   paint     afterPaint(callback) does not run the callback in the frame (the requestAnimationFrame): it runs in a task after it
 *   cancel    a cancel before the frame or before the task: the callback never runs
 *   pending   inputPending() follows navigator.scheduling.isInputPending, and is false without it
 *   skip      a ShownTimer tick is skipped while input waits; the next tick runs
 *   pause     pauseFrames(true) stops each ShownFrames loop and pauseFrames(false) brings it back; the timers go on and
 *             onShown hears nothing (DARK, issue 448)
 *
 * Why: a click's switch must run after the click's frame is painted (interaction to next paint: the user waited 289 milliseconds of presentation
 * delay). If afterPaint ran in the frame, the switch would hold the paint again. Runs the files in Node with a fake
 * requestAnimationFrame, setTimeout and setInterval (no browser).
 *
 * Usage: node tools/check-after-paint.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';

// The fake browser: requestAnimationFrame keeps the frame; setTimeout and setInterval keep their tasks.
const frames = [], tasks = [], intervals = new Map();
let pending = false;
globalThis.requestAnimationFrame = (callback) => { frames.push(callback); return frames.length; };
globalThis.cancelAnimationFrame = (id) => { if (frames[id - 1]) frames[id - 1] = null; };
globalThis.window = globalThis;
globalThis.setTimeout = (callback) => { tasks.push(callback); return tasks.length; };
globalThis.setInterval = (callback) => { intervals.set(intervals.size + 1, callback); return intervals.size; };
globalThis.clearInterval = (id) => intervals.delete(id);
Object.defineProperty(globalThis, 'navigator', { value: { scheduling: { isInputPending: () => pending } }, configurable: true });
// visible-loop watches elements with an IntersectionObserver: the fake one says "shown" at once
globalThis.document = { hidden: false, addEventListener() {} };
globalThis.addEventListener = () => {};
globalThis.IntersectionObserver = class { constructor(callback) { this.cb = callback; } observe(element) { this.cb([{ target: element, isIntersecting: true }]); } unobserve() {} };

/** Runs the frames asked for until now (cleared one by one, so that ids stay). */
const frame = () => { const now = frames.splice(0); now.forEach((callback) => callback && callback(0)); };
/** Runs the tasks queued until now. */
const task = () => { const now = tasks.splice(0); now.forEach((callback) => callback()); };

/** Builds one TypeScript file to an ECMAScript module and imports it. */
const load = async (input) => {
  const out = await build({ input, write: false, output: { format: 'esm' }, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);
};
const { afterPaint, inputPending } = await load('src/app/after-paint.ts');

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } else console.log(`ok   ${what}`); };

// paint
let ran = 0;
afterPaint(() => ran++);
check(ran === 0 && frames.length === 1, 'paint: nothing runs in the click (one frame asked)');
frame();
check(ran === 0 && tasks.length === 1, `paint: nothing runs in the frame (ran ${ran}); a task is queued after it`);
task();
check(ran === 1, `paint: the task after the frame runs fn (ran ${ran})`);

// cancel
ran = 0;
afterPaint(() => ran++)();
frame(); task();
check(ran === 0, `cancel: before the frame, fn never runs (ran ${ran})`);
const cancel = afterPaint(() => ran++);
frame(); cancel(); task();
check(ran === 0, `cancel: after the frame, before the task, fn never runs (ran ${ran})`);

// pending
pending = true;
check(inputPending() === true, 'pending: true while isInputPending says so');
pending = false;
check(inputPending() === false, 'pending: false when no input waits');

// skip
const { ShownTimer, ShownFrames, onShown, pauseFrames, framesPaused } = await load('src/modules/visible-loop.ts');
let polls = 0;
new ShownTimer(500, () => polls++).watch({});
check(polls === 1, `skip: the poll runs at once when shown (ran ${polls})`);
const tick = [...intervals.values()].at(-1);
pending = true; tick();
check(polls === 1, `skip: a tick while a click waits is skipped (ran ${polls})`);
pending = false; tick();
check(polls === 2, `skip: the next tick runs (ran ${polls})`);

// pause
let drawn = 0;
const shownCalls = [];
const box = {};
frames.length = 0;
new ShownFrames(() => drawn++).watch(box);
onShown(box, (on) => shownCalls.push(on));
frame();
check(drawn === 1, `pause: a frame loop draws while its element shows (drew ${drawn})`);
pauseFrames(true);
frame(); frame();
check(framesPaused() && drawn === 1, `pause: no frame is drawn while paused (drew ${drawn})`);
const pollsBefore = polls;
tick();
check(polls === pollsBefore + 1, 'pause: the timers go on');
pauseFrames(false);
frame(); frame();
check(drawn === 3, `pause: the loop returns (drew ${drawn})`);
check(shownCalls.join() === 'true', `pause: onShown heard nothing of the pause (${shownCalls.join()})`);

console.log(bad ? `check-after-paint: ${bad} fault(s)` : 'check-after-paint: PASS');
process.exit(bad ? 1 : 0);
