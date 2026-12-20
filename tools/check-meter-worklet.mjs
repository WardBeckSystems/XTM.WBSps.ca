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
import virtualMachine from 'node:vm';
import { INLINE_WORKLET_CODE, METER_BLOCK_FRAMES } from '../src/audio/engine/worklet-source.ts';

const FILE_CODE = readFileSync(new URL('../public/meter-processor.js', import.meta.url), 'utf8');

/**
 * Makes one processor from `code` with `options`, and gives it with the list of the messages it posted.
 *
 * Why: the same harness runs both copies of the code.
 */
function load(code, options) {
  const posted = [];
  let ProcessorClass = null;
  class AudioWorkletProcessor {
    constructor() {
      this.port = { onmessage: null, postMessage: (data, transfer) => posted.push({ data, transfer: transfer || [] }) };
    }
  }
  virtualMachine.runInNewContext(code, { AudioWorkletProcessor, Float32Array, Math, Number, registerProcessor: (_name, processorClass) => { ProcessorClass = processorClass; } });
  const processor = new ProcessorClass(options);
  return { processor, posted, send: (data) => processor.port.onmessage({ data }) };
}

/** Runs `quanta` render quanta of a stereo ramp through `processor`. Why: a ramp shows a lost or moved sample. */
function run(processor, quanta, start = 0) {
  let sampleValue = start;
  for (let quantum = 0; quantum < quanta; quantum++) {
    const left = new Float32Array(128), right = new Float32Array(128);
    for (let sampleIndex = 0; sampleIndex < 128; sampleIndex++, sampleValue++) { left[sampleIndex] = sampleValue; right[sampleIndex] = -sampleValue; }
    assert.equal(processor.process([[left, right]]), true);
  }
  return sampleValue;
}

const options = { processorOptions: { bufSize: METER_BLOCK_FRAMES } };

for (const [name, code] of [['public/meter-processor.js', FILE_CODE], ['INLINE_WORKLET_CODE', INLINE_WORKLET_CODE]]) {
  test(`${name}: max. 50 messages each second at 48 kHz, each block transferred and in order`, () => {
    const { processor, posted } = load(code, options);
    run(processor, 375); // 375 × 128 = 48000 frames
    assert.ok(posted.length <= 50 && posted.length >= 40, `${posted.length} messages`);
    let sampleValue = 0;
    for (const { data, transfer } of posted) {
      assert.equal(data.ch0.length, METER_BLOCK_FRAMES);
      // The transfer list comes from the virtual machine's realm: compare each item, not the array.
      assert.equal(transfer.length, 2, 'the block is transferred, not copied');
      assert.equal(transfer[0], data.ch0.buffer);
      assert.equal(transfer[1], data.ch1.buffer);
      for (let sampleIndex = 0; sampleIndex < data.ch0.length; sampleIndex++, sampleValue++) {
        assert.equal(data.ch0[sampleIndex], sampleValue);
        assert.equal(data.ch1[sampleIndex], -sampleValue);
      }
    }
    // Each block has its own buffers: a transferred buffer is not written again.
    assert.notEqual(posted[0].data.ch0.buffer, posted[1].data.ch0.buffer);
  });

  test(`${name}: {pause: true} stops the messages, {pause: false} starts them again`, () => {
    const { processor, posted, send } = load(code, options);
    run(processor, 4); // a part block (512 frames)
    send({ pause: true });
    run(processor, 375);
    assert.equal(posted.length, 0, 'a paused processor posts nothing');
    send({ pause: false });
    const start = run(processor, 8, 1000);
    assert.equal(posted.length, 1);
    assert.equal(posted[0].data.ch0[0], 1000, 'the part block from before the pause is dropped');
    assert.equal(start, 1000 + 1024);
  });

  test(`${name}: no options gives 1024 frames; a size below 128 is not used`, () => {
    for (const processorOptions of [undefined, {}, { processorOptions: { bufSize: 16 } }]) {
      const { processor, posted } = load(code, processorOptions);
      run(processor, 8);
      assert.equal(posted.length, 1);
      assert.equal(posted[0].data.ch0.length, 1024);
    }
  });
}

test('the two copies post the same blocks', () => {
  const fromFile = load(FILE_CODE, { processorOptions: { bufSize: 2048 } });
  const inline = load(INLINE_WORKLET_CODE, { processorOptions: { bufSize: 2048 } });
  run(fromFile.processor, 100);
  run(inline.processor, 100);
  assert.equal(fromFile.posted.length, inline.posted.length);
  fromFile.posted.forEach((message, messageIndex) => assert.deepEqual(Array.from(message.data.ch0), Array.from(inline.posted[messageIndex].data.ch0)));
});
