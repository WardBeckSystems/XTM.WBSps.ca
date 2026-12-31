/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
var e=new class{audioContext=null;node=null;playing=0;listeners=new Set;onChange(e){this.listeners.add(e)}emit(){this.listeners.forEach(e=>e())}offset(e){let t=this.audioContext,n=t.getOutputTimestamp?.(),r=n?.contextTime??t.currentTime;return((n?.performanceTime?(performance.timeOrigin+n.performanceTime)/1e3:Date.now()/1e3)+e)%86400-r}async play(e,t,n,r=0){if(!this.audioContext){this.audioContext=new AudioContext({latencyHint:`interactive`});let e=URL.createObjectURL(new Blob([`
class WbsLtcOut extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false; this.pps = 0; this.num = 25; this.den = 1; this.drop = false; this.off = 0; this.level = 0.1;
    this.frame = -1; this.bits = new Uint8Array(80); this.starts = new Uint8Array(80);
    this.port.onmessage = (messageEvent) => { Object.assign(this, messageEvent.data); this.frame = -1; };
  }
  nominal() { return Math.ceil(this.num / this.den); }
  label(frameCount) {
    const framesPerSecond = this.nominal();
    if (this.drop) {
      const droppedPerMinute = framesPerSecond / 15, framesPerTenMinutes = framesPerSecond * 600 - 9 * droppedPerMinute, framesPerMinute = framesPerSecond * 60 - droppedPerMinute;
      const tens = Math.floor(frameCount / framesPerTenMinutes), remainder = frameCount % framesPerTenMinutes;
      frameCount += 9 * droppedPerMinute * tens + (remainder < droppedPerMinute ? 0 : droppedPerMinute * Math.floor((remainder - droppedPerMinute) / framesPerMinute));
    }
    const seconds = Math.floor(frameCount / framesPerSecond);
    return [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60, frameCount % framesPerSecond];
  }
  build(frame) {
    this.frame = frame;
    const framesPerSecond = this.nominal();
    const group = framesPerSecond <= 30 ? 1 : framesPerSecond % 30 === 0 ? framesPerSecond / 30 : framesPerSecond / 25;
    let [hours, minutes, seconds, frames] = this.label(frame);
    const frameInGroup = frames % group; frames = Math.floor(frames / group);
    const bits = this.bits; bits.fill(0);
    const put = (first, bitCount, value) => { for (let bitIndex = 0; bitIndex < bitCount; bitIndex++) bits[first + bitIndex] = (value >> bitIndex) & 1; };
    put(0, 4, frames % 10); put(8, 2, Math.floor(frames / 10));
    put(16, 4, seconds % 10); put(24, 3, Math.floor(seconds / 10));
    put(32, 4, minutes % 10); put(40, 3, Math.floor(minutes / 10));
    put(48, 4, hours % 10); put(56, 2, Math.floor(hours / 10));
    bits[10] = this.drop ? 1 : 0;
    if (group > 1) { bits[27] = frameInGroup & 1; bits[43] = (frameInGroup & 2) ? 1 : 0; }
    [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1].forEach((value, bitIndex) => { bits[64 + bitIndex] = value; });
    const correction = framesPerSecond % 25 === 0 || group > 1 ? 59 : 27;
    bits[correction] = 0;
    let ones = 0; for (let bitIndex = 0; bitIndex < 80; bitIndex++) ones += bits[bitIndex];
    bits[correction] = ones % 2;
    let level = 0;
    for (let bitIndex = 0; bitIndex < 80; bitIndex++) { level ^= 1; this.starts[bitIndex] = level; if (bits[bitIndex]) level ^= 1; }
  }
  at(daySeconds) {
    const cells = daySeconds * this.num * 80 / this.den;
    const cell = Math.floor(cells), half = cells - cell >= 0.5;
    const frame = Math.floor(cell / 80), bit = cell % 80;
    if (frame !== this.frame) this.build(frame);
    return (this.starts[bit] ^ (half && this.bits[bit] ? 1 : 0)) ? this.level : -this.level;
  }
  process(_inputs, outputs) {
    const output = outputs[0];
    if (!output || !output.length) return true;
    const sampleCount = output[0].length;
    if (!this.on) { for (const channel of output) channel.fill(0); return true; }
    const firstTime = currentTime + this.off, sampleTime = 1 / sampleRate;
    if (this.pps) {
      // pulses: a 2 millisecond click on the leading edge of each pulse, on the second (and every tenth of it at 10 pulses per second)
      for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) {
        const time = firstTime + sampleIndex * sampleTime, phase = (((time * this.pps) % 1) + 1) % 1 / this.pps;
        const value = phase < 0.002 ? this.level * (1 - phase / 0.002) : 0;
        for (const channel of output) channel[sampleIndex] = value;
      }
      return true;
    }
    for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) {
      let sum = 0;
      for (let subSample = 0; subSample < 16; subSample++) {
        // 50 microseconds around the instant of the sample: the rise time of ST 12-1.
        const time = firstTime + sampleIndex * sampleTime + ((subSample + 0.5) / 16 - 0.5) * 0.00005;
        sum += this.at(((time % 86400) + 86400) % 86400);
      }
      const value = sum / 16;
      for (const channel of output) channel[sampleIndex] = value;
    }
    return true;
  }
}
registerProcessor('wbs-ltc-out', WbsLtcOut);
`],{type:`text/javascript`}));await this.audioContext.audioWorklet.addModule(e),URL.revokeObjectURL(e),this.node=new AudioWorkletNode(this.audioContext,`wbs-ltc-out`,{numberOfInputs:0,outputChannelCount:[2]}),this.node.connect(this.audioContext.destination)}await this.audioContext.resume(),this.node.port.postMessage({on:!0,pps:r,num:t.num,den:t.den,drop:t.drop,off:this.offset(n),level:r?.5:.1}),this.playing=e,this.emit()}retune(e,t){this.playing&&this.node&&this.node.port.postMessage({num:e.num,den:e.den,drop:e.drop,off:this.offset(t)})}stop(){this.node?.port.postMessage({on:!1}),this.audioContext?.suspend(),this.playing=0,this.emit()}};export{e as t};