/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Ward-Beck Systems meter processor (AudioWorklet).
 *
 * Why: the meters need the samples after the HPF. The processor collects them into blocks of `bufSize` frames
 * (processorOptions.bufSize, default 1024 = about 47 messages each second at 48 kHz) and transfers each block to the
 * main thread (no copy). A message for each 128-sample render quantum was 375 messages each second, more than a busy
 * main thread can take (XTM#80). `{pause: true}` on the port stops the messages (an MXL feed meters, or the page is
 * hidden); `{pause: false}` starts them again.
 * It must stay the same as INLINE_WORKLET_CODE in src/audio/engine/worklet-source.ts (tools/check-meter-worklet.mjs).
 */
class WbsMeterProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const n = options && options.processorOptions ? Number(options.processorOptions.bufSize) : 0;
    this.bufSize = n >= 128 ? Math.floor(n) : 1024;
    this.bufL = new Float32Array(this.bufSize);
    this.bufR = new Float32Array(this.bufSize);
    this.idx = 0;
    this.paused = false;
    this.port.onmessage = (e) => {
      if (e.data && typeof e.data.pause === 'boolean') {
        this.paused = e.data.pause;
        this.idx = 0; // a part block from before the pause is old audio: drop it
      }
    };
  }

  process(inputs) {
    const input = inputs[0];
    if (this.paused || !input || input.length === 0) return true;
    const ch0 = input[0];
    const ch1 = input.length > 1 ? input[1] : ch0;
    const len = ch0.length;
    for (let i = 0; i < len; i++) {
      this.bufL[this.idx] = ch0[i];
      this.bufR[this.idx] = ch1[i];
      this.idx++;
      if (this.idx >= this.bufSize) {
        // Transfer the block (its buffers move to the main thread), then start a new pair.
        this.port.postMessage({ ch0: this.bufL, ch1: this.bufR }, [this.bufL.buffer, this.bufR.buffer]);
        this.bufL = new Float32Array(this.bufSize);
        this.bufR = new Float32Array(this.bufSize);
        this.idx = 0;
      }
    }
    return true;
  }
}

registerProcessor('wbs-meter-processor', WbsMeterProcessor);
