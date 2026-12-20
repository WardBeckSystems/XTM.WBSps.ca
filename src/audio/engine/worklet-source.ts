/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The meter's AudioWorklet processor as inline code, and the URLs of its module file.
 *
 * Why: when meter-processor.js does not load, the engine loads this code from a blob. The processor collects blocks
 * of METER_BLOCK_FRAMES and transfers each block to the main thread (XTM (Ward-Beck XTM console) issue 80: one message for each 128-sample render
 * quantum was 375 messages each second). `{pause: true|false}` on its port stops and starts the messages.
 * A separate file, because it is only data.
 *
 * Used by: context.ts, graph.ts, meter-port.ts.
 */

/** The processor's code. It must stay the same as meter-processor.js. */
export const INLINE_WORKLET_CODE = `class WbsMeterProcessor extends AudioWorkletProcessor{constructor(options){super();const n=options&&options.processorOptions?Number(options.processorOptions.bufSize):0;this.bufSize=n>=128?Math.floor(n):1024;this.bufL=new Float32Array(this.bufSize);this.bufR=new Float32Array(this.bufSize);this.idx=0;this.paused=false;this.port.onmessage=(e)=>{if(e.data&&typeof e.data.pause==='boolean'){this.paused=e.data.pause;this.idx=0;}};}process(inputs){const input=inputs[0];if(this.paused||!input||input.length===0)return true;const ch0=input[0];const ch1=input.length>1?input[1]:ch0;const len=ch0.length;for(let i=0;i<len;i++){this.bufL[this.idx]=ch0[i];this.bufR[this.idx]=ch1[i];this.idx++;if(this.idx>=this.bufSize){this.port.postMessage({ch0:this.bufL,ch1:this.bufR},[this.bufL.buffer,this.bufR.buffer]);this.bufL=new Float32Array(this.bufSize);this.bufR=new Float32Array(this.bufSize);this.idx=0;}}return true;}}registerProcessor("wbs-meter-processor",WbsMeterProcessor);`;

/** The frames in each meter block (processorOptions.bufSize). Why: 1024 = about 47 messages each second at 48 kHz, the same block as an MXL (Media eXchange Layer) feed. */
export const METER_BLOCK_FRAMES = 1024;

/** The name with which the processor registers. Why: the graph makes the AudioWorkletNode with it. */
export const WORKLET_PROCESSOR_NAME = 'wbs-meter-processor';

/** The URLs of the module, tried in this order before the inline blob. Why: the page can be served from different folders. */
export const WORKLET_MODULE_URLS = ['./meter-processor.js', 'meter-processor.js', 'js/meter-processor.js'];
