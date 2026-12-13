/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The meter's AudioWorklet processor as inline code, and the URLs of its module file.
 *
 * Why: when meter-processor.js does not load, the engine loads this code from a blob. The processor sends each
 * 128-sample render quantum to the main thread (the lowest meter latency). A separate file, because it is only data.
 *
 * Used by: context.ts.
 */

/** The processor's code. It must stay the same as meter-processor.js. */
export const INLINE_WORKLET_CODE = `class WbsMeterProcessor extends AudioWorkletProcessor{constructor(){super();this.bufSize=128;this.bufL=new Float32Array(this.bufSize);this.bufR=new Float32Array(this.bufSize);this.idx=0;}process(inputs){const input=inputs[0];if(input&&input.length>0){const ch0=input[0];const ch1=input.length>1?input[1]:ch0;const len=ch0.length;for(let i=0;i<len;i++){this.bufL[this.idx]=ch0[i];this.bufR[this.idx]=ch1[i];this.idx++;if(this.idx>=this.bufSize){this.port.postMessage({ch0:this.bufL.slice(),ch1:this.bufR.slice()});this.idx=0;}}}return true;}}registerProcessor("wbs-meter-processor",WbsMeterProcessor);`;

/** The name with which the processor registers. Why: the graph makes the AudioWorkletNode with it. */
export const WORKLET_PROCESSOR_NAME = 'wbs-meter-processor';

/** The URLs of the module, tried in this order before the inline blob. Why: the page can be served from different folders. */
export const WORKLET_MODULE_URLS = ['./meter-processor.js', 'meter-processor.js', 'js/meter-processor.js'];
