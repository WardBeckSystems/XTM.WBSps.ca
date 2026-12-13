/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests the meter's AudioWorklet processor: public/meter-processor.js and INLINE_WORKLET_CODE (issue #80).
 *
 * Why: the processor posted each 128-sample render quantum (375 messages each second) as two copies. This test
 * fails when one second at 48 kHz gives more than 50 messages, when a block is copied and not transferred, when a
 * paused processor posts, when samples are lost or out of order, or when the two copies of the code act differently.
 *
 * How: each copy runs in a node:vm context with a fake AudioWorkletProcessor and a fake port.
 *
 * Usage: node tools/check-meter-worklet.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { INLINE_WORKLET_CODE, METER_BLOCK_FRAMES } from '../src/audio/engine/worklet-source.ts';

const FILE_CODE = readFileSync(new URL('../public/meter-processor.js', import.meta.url), 'utf8');

/**
 * Makes one processor from `code` with `options`, and gives it with the list of the messages it posted.
 *
 * Why: the same harness runs both copies of the code.
 */
function load(code, options) {
  const posted = [];
  let Cls = null;
  class AudioWorkletProcessor {
    constructor() {
      this.port = { onmessage: null, postMessage: (data, transfer) => posted.push({ data, transfer: transfer || [] }) };
    }
  }
  vm.runInNewContext(code, { AudioWorkletProcessor, Float32Array, Math, Number, registerProcessor: (_n, c) => { Cls = c; } });
  const proc = new Cls(options);
  return { proc, posted, send: (data) => proc.port.onmessage({ data }) };
}

/** Runs `quanta` render quanta of a stereo ramp through `proc`. Why: a ramp shows a lost or moved sample. */
function run(proc, quanta, start = 0) {
  let n = start;
  for (let q = 0; q < quanta; q++) {
    const l = new Float32Array(128), r = new Float32Array(128);
    for (let i = 0; i < 128; i++, n++) { l[i] = n; r[i] = -n; }
    assert.equal(proc.process([[l, r]]), true);
  }
  return n;
}

const opts = { processorOptions: { bufSize: METER_BLOCK_FRAMES } };

for (const [name, code] of [['public/meter-processor.js', FILE_CODE], ['INLINE_WORKLET_CODE', INLINE_WORKLET_CODE]]) {
  test(`${name}: max. 50 messages each second at 48 kHz, each block transferred and in order`, () => {
    const { proc, posted } = load(code, opts);
    run(proc, 375); // 375 × 128 = 48000 frames
    assert.ok(posted.length <= 50 && posted.length >= 40, `${posted.length} messages`);
    let n = 0;
    for (const { data, transfer } of posted) {
      assert.equal(data.ch0.length, METER_BLOCK_FRAMES);
      // The transfer list comes from the vm's realm: compare each item, not the array.
      assert.equal(transfer.length, 2, 'the block is transferred, not copied');
      assert.equal(transfer[0], data.ch0.buffer);
      assert.equal(transfer[1], data.ch1.buffer);
      for (let i = 0; i < data.ch0.length; i++, n++) {
        assert.equal(data.ch0[i], n);
        assert.equal(data.ch1[i], -n);
      }
    }
    // Each block has its own buffers: a transferred buffer is not written again.
    assert.notEqual(posted[0].data.ch0.buffer, posted[1].data.ch0.buffer);
  });

  test(`${name}: {pause: true} stops the messages, {pause: false} starts them again`, () => {
    const { proc, posted, send } = load(code, opts);
    run(proc, 4); // a part block (512 frames)
    send({ pause: true });
    run(proc, 375);
    assert.equal(posted.length, 0, 'a paused processor posts nothing');
    send({ pause: false });
    const start = run(proc, 8, 1000);
    assert.equal(posted.length, 1);
    assert.equal(posted[0].data.ch0[0], 1000, 'the part block from before the pause is dropped');
    assert.equal(start, 1000 + 1024);
  });

  test(`${name}: no options gives 1024 frames; a size below 128 is not used`, () => {
    for (const o of [undefined, {}, { processorOptions: { bufSize: 16 } }]) {
      const { proc, posted } = load(code, o);
      run(proc, 8);
      assert.equal(posted.length, 1);
      assert.equal(posted[0].data.ch0.length, 1024);
    }
  });
}

test('the two copies post the same blocks', () => {
  const a = load(FILE_CODE, { processorOptions: { bufSize: 2048 } });
  const b = load(INLINE_WORKLET_CODE, { processorOptions: { bufSize: 2048 } });
  run(a.proc, 100);
  run(b.proc, 100);
  assert.equal(a.posted.length, b.posted.length);
  a.posted.forEach((m, i) => assert.deepEqual(Array.from(m.data.ch0), Array.from(b.posted[i].data.ch0)));
});
