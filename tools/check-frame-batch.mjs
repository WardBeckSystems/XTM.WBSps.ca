#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-frame-batch.mjs: checks the read and write queues of src/app/frame-batch.ts (#40).
 *
 *   order     in one frame, all the reads run before all the writes, whatever the order they were queued in
 *   one       any number of jobs ask for one frame only
 *   nested    a write queued by a read runs in the same frame; a read queued by a write waits for the next frame
 *   fault     a job that throws does not stop the other jobs
 *
 * Why: the fitters use these queues so that the page is laid out one time a frame. If the order breaks, each fit
 * forces a layout again. Runs the file in Node with a fake requestAnimationFrame (no browser).
 *
 * Usage: node tools/check-frame-batch.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';

// The fake frame: requestAnimationFrame keeps the callback; tick() runs the frame.
const frames = [];
globalThis.requestAnimationFrame = (callback) => { frames.push(callback); return frames.length; };
/** Runs the frames asked for until now. */
const tick = () => { const now = frames.splice(0); now.forEach((callback) => callback(0)); return now.length; };
const errors = [];
console.error = (...messageParts) => errors.push(messageParts);

const out = await build({ input: 'src/app/frame-batch.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { measure, mutate } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } else console.log(`ok   ${what}`); };

// order + one
const log = [];
mutate(() => log.push('w1'));
measure(() => log.push('r1'));
mutate(() => log.push('w2'));
measure(() => log.push('r2'));
check(frames.length === 1, `one: 4 jobs ask for 1 frame (asked ${frames.length})`);
tick();
check(log.join() === 'r1,r2,w1,w2', `order: reads then writes (ran ${log.join()})`);

// nested
log.length = 0;
measure(() => { log.push('r'); mutate(() => { log.push('w'); measure(() => log.push('r-next')); }); });
check(tick() === 1 && log.join() === 'r,w', `nested: the read's write runs in the same frame (ran ${log.join()})`);
check(frames.length === 1, `nested: the write's read asks for the next frame (${frames.length} asked)`);
tick();
check(log.join() === 'r,w,r-next', `nested: the write's read runs in the next frame (ran ${log.join()})`);
check(frames.length === 0, `nested: an empty queue asks for no frame (${frames.length} asked)`);

// fault
log.length = 0;
measure(() => { throw new Error('test'); });
measure(() => log.push('r'));
mutate(() => log.push('w'));
tick();
check(log.join() === 'r,w' && errors.length === 1, `fault: the other jobs run, the error is logged (ran ${log.join()}, ${errors.length} logged)`);

console.log(bad ? `check-frame-batch: ${bad} fault(s)` : 'check-frame-batch: PASS');
process.exit(bad ? 1 : 0);
