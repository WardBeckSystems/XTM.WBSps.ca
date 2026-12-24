/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{at as e}from"./ams81-BOkEcVmR.js";import{p as t}from"./dot-name-CctsMMI-.js";import{c as n,d as r,f as i,h as a,l as o,o as s,p as c,s as l,u}from"./main-BnaG64ex.js";var d=`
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
      for (let subSample = 0; subSample < 4; subSample++) {
        const time = firstTime + (sampleIndex + subSample / 4) * sampleTime;
        sum += this.at(((time % 86400) + 86400) % 86400);
      }
      const value = sum / 4;
      for (const channel of output) channel[sampleIndex] = value;
    }
    return true;
  }
}
registerProcessor('wbs-ltc-out', WbsLtcOut);
`,f=new class{audioContext=null;node=null;playing=0;listeners=new Set;onChange(e){this.listeners.add(e)}emit(){this.listeners.forEach(e=>e())}offset(e){let t=this.audioContext,n=t.getOutputTimestamp?.(),r=n?.contextTime??t.currentTime;return((n?.performanceTime?(performance.timeOrigin+n.performanceTime)/1e3:Date.now()/1e3)+e)%86400-r}async play(e,t,n,r=0){if(!this.audioContext){this.audioContext=new AudioContext({latencyHint:`interactive`});let e=URL.createObjectURL(new Blob([d],{type:`text/javascript`}));await this.audioContext.audioWorklet.addModule(e),URL.revokeObjectURL(e),this.node=new AudioWorkletNode(this.audioContext,`wbs-ltc-out`,{numberOfInputs:0,outputChannelCount:[2]}),this.node.connect(this.audioContext.destination)}await this.audioContext.resume(),this.node.port.postMessage({on:!0,pps:r,num:t.num,den:t.den,drop:t.drop,off:this.offset(n),level:r?.5:.1}),this.playing=e,this.emit()}retune(e,t){this.playing&&this.node&&this.node.port.postMessage({num:e.num,den:e.den,drop:e.drop,off:this.offset(t)})}stop(){this.node?.port.postMessage({on:!1}),this.audioContext?.suspend(),this.playing=0,this.emit()}},p=e=>String(e??``).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]);function m(t=0){let r=n(l.state,t),i=r?.source??``,a=new Set(l.state?.rates.flatMap(e=>e.gens.filter(e=>e.active).map(e=>e.flow_id))??[]);for(let e of[l.state?.skotel,l.state?.skotel2])e?.active&&a.add(e.flow_id);let o=e.flows,s=new Set(l.state?.rates.flatMap(e=>e.gens.map(e=>e.flow_id))??[]);for(let e of[l.state?.skotel,l.state?.skotel2])e&&s.add(e.flow_id);for(let e of o)e.id.startsWith(`wbs-ltc-`)&&!s.has(e.id)&&a.add(e.id);let c=(e,t)=>`<option value="${p(e)}"${e===i?` selected`:``}>${p(t)}</option>`,u=o.filter(e=>a.has(e.id)).map(e=>c(e.id,e.label)).join(``),d=o.filter(e=>!e.id.startsWith(`wbs-ltc-`)).map(e=>c(e.id,`${e.label} (${e.channels})`)).join(``),f=i&&!o.some(e=>e.id===i)?c(i,r?.label||i):``,m=l.online&&!r,h=l.online?m?` disabled title="This Ward-Beck Audio Tap has no M752R: install the new one (linux/install.sh)"`:``:` disabled title="Start the Ward-Beck Audio Tap: it reads the timecode"`;return`<select class="ltc-rx" data-ltc-rx="${t}" aria-label="M752R receiver ${t+1}"${h}>
    ${!l.online||m?`<option value="">${l.online?`UPDATE TAP`:`no TAP`}</option>`:``}${f}${u?`<optgroup label="LTC (started)">${u}</optgroup>`:``}${d?`<optgroup label="AUDIO">${d}</optgroup>`:``}</select>`}var h=(e,t,n)=>`<span class="tcr-lamp"><i class="ir-led ir-led-green" data-tcr-lamp="${e}" title="${n}"></i><b>${t}</b></span>`,g=e=>{let t=4+e%16*7,n=4+Math.floor(e/16)*7;return`M${t-2.3} ${n}a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0`};function _(){return`<svg class="tcr-bits" viewBox="0 0 113 36" role="img" aria-label="the 80 bits of the word read">${[`off`,`on`,`sync`,`sync on`].map(e=>`<path class="${e}" d=""/>`).join(``)}</svg>`}function v(e,t){if(!e||e.dataset.bits===t)return;e.dataset.bits=t;let n=[``,``,``,``];for(let e=0;e<80;e++)n[(e>=64?2:0)+ +(t[e]===`1`)]+=g(e);e.querySelectorAll(`path`).forEach((e,t)=>e.setAttribute(`d`,n[t]))}var y=[null,null,null,null,null,null],b=()=>({parts:()=>({circuit:`<div class="tcr-mod tcr-weeds"><div class="ir-deep-graph"><b>AUDIO</b><em>THE LAST 480 SAMPLES</em></div>
      <svg class="tcr-scope" viewBox="0 0 480 100" preserveAspectRatio="none" role="img" aria-label="the raw PCM: the last 480 samples"><line x1="0" y1="50" x2="480" y2="50" class="axis"/><polyline data-tcr-scope points=""/></svg>
      <div class="tcr-level" title="level: RMS bar, peak tick (−60 … 0 dBFS)"><i class="tcr-rms" data-tcr-rms></i><i class="tcr-pk" data-tcr-pk></i></div>
      <div class="tcr-scale"><span>-60</span><span>-40</span><span>-20</span><span>-6</span><span>0</span></div></div>`}),paint:S}),x=0;function S(e){let t=l.state?.reader,n=e=>`${Math.max(0,Math.min(100,((e??-120)+60)/60*100)).toFixed(1)}%`;e.querySelector(`[data-tcr-rms]`)?.style.setProperty(`width`,n(t?.rms_dbfs)),e.querySelector(`[data-tcr-pk]`)?.style.setProperty(`left`,n(t?.peak_dbfs));let r=e.querySelector(`[data-tcr-scope]`),i=performance.now();!r||i-x<1e3&&r.getAttribute(`points`)||(x=i,r.setAttribute(`points`,(t?.scope??[]).map((e,t)=>`${t},${(50-e*48).toFixed(1)}`).join(` `)))}var C=0;function w(){return`<section class="wbs-mod ltc-mod tcr-mod" aria-label="M752R Timecode Reader" title="M752R: reads SMPTE LTC from any flow and shows the bits of each word">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752R</span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RECEIVER</div>${m()}</div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">TIMECODE</div>${u(`data-tcr-screen="0"`)}
      <div class="tcr-lamps">${h(`lock`,`LOCK`,`a word read in the last quarter second`)}${h(`drop`,`DF`,`drop frame (bit 10)`)}${h(`colour`,`CF`,`colour frame (bit 11)`)}${h(`parity`,`PAR`,`an even number of zeros: the phase correction bit right`)}</div></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RECEIVER 2</div>${m(1)}${u(`data-tcr-screen="1"`)}
      <div class="tcr-lamps">${h(`lock2`,`LOCK`,`receiver 2: a word read in the last quarter second`)}</div>
      <div class="ltc-legend">OFFSET  2 - 1</div><span class="dm-name" data-tcr="off" style="--dm-cols:8" title="receiver 2 less receiver 1, frames at receiver 1's rate"></span><span class="dm-name" data-tcr="offms" style="--dm-cols:9" title="the same in milliseconds"></span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RATE</div><span class="dm-name" data-tcr="rate" style="--dm-cols:8"></span>
      <div class="ltc-legend">USER BITS</div><span class="dm-name" data-tcr="user" style="--dm-cols:8"></span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">BITS</div>${_()}</div>
    <div class="wbs-mod-grp tcr-grp tcr-pops"><button type="button" class="wbs-key tcr-pop" data-tcr-pop title="M752R in its own window: a big dot-matrix screen that scales (the address /tcr)">POP OUT</button>
      <button type="button" class="wbs-key tcr-pop" data-tcr-pop="tcrc" title="TCRC, the compare, in its own window: both timecodes, the difference between them, their levels (the address /tcrc)">TCRC</button></div>
    <div class="wbs-mod-does">Timecode Reader</div>
  </section>`}function T(e,t){let s=n(l.state,t),c=!!s?.locked,u=r.find(e=>e.name===s?.rate);if(c&&u&&s?.tc){let e=i(u,s.tc),n=performance.now(),r=y[t],a=r&&r.rate===u?r.seconds+(n-r.at)/1e3:NaN;Math.abs(a-e)<2*u.den/u.num||(y[t]={rate:u,seconds:e,at:n})}else y[t]=null,o(e.querySelector(`[data-tcr-screen="${t}"]`),s?.tc?a(s.tc,parseFloat(s.rate??``)||0,!!s.drop):`--:--:--:--`,`red`)}function E(e){let n=l.state?.reader,r=!!n?.locked;T(e,0),T(e,1);let i=s(l.state?.compare),a=l.state?.compare?.locked?`green`:`red`;t(e.querySelector(`[data-tcr="off"]`),l.online&&!l.state?.reader2?`OLD TAP`:i.f,8,l.online&&!l.state?.reader2?`yellow`:a),t(e.querySelector(`[data-tcr="offms"]`),i.ms||`-`,9,a);let o=l.online&&!n;t(e.querySelector(`[data-tcr="rate"]`),o?`OLD TAP`:n?.rate??(n?.source?`NO LTC`:`-`),8,o?`yellow`:`green`),t(e.querySelector(`[data-tcr="user"]`),n?.user??`--------`,8,`green`);let c={lock:r,lock2:!!l.state?.reader2?.locked,drop:r&&!!n?.drop,colour:r&&!!n?.colour,parity:r&&!!n?.parity_ok};e.querySelectorAll(`[data-tcr-lamp]`).forEach(e=>e.classList.toggle(`lit`,c[e.dataset.tcrLamp]));let u=performance.now();r&&u-C<1e3&&e.querySelector(`.tcr-bits`)?.hasAttribute(`data-bits`)||(C=u,v(e.querySelector(`.tcr-bits`),r?n?.bits??``:``))}function D(e){y.forEach((t,n)=>{if(!t)return;let r=t.seconds+(performance.now()-t.at)/1e3;o(e.querySelector(`[data-tcr-screen="${n}"]`),c(t.rate,(r%86400+86400)%86400),`green`)})}function O(e){let t=e-1;return`<section class="wbs-mod ltc-mod tcr-mod" data-tcr-single="${e}" aria-label="M752R Timecode Reader ${t}" title="M752R: reads SMPTE LTC from any flow">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752R</span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RECEIVER</div>${m(e)}</div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">TIMECODE</div>${u(`data-tcr-screen="${e}"`)}
      <div class="tcr-lamps">${h(`lock`,`LOCK`,`a word read in the last quarter second`)}${h(`drop`,`DF`,`drop frame (bit 10)`)}${h(`colour`,`CF`,`colour frame (bit 11)`)}${h(`parity`,`PAR`,`an even number of zeros: the phase correction bit right`)}</div></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RATE</div><span class="dm-name" data-tcr="rate" style="--dm-cols:8"></span>
      <div class="ltc-legend">USER BITS</div><span class="dm-name" data-tcr="user" style="--dm-cols:8"></span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">BITS</div>${_()}</div>
    <div class="wbs-mod-does">Timecode Reader ${t}</div>
  </section>`}function k(e){e.querySelectorAll(`[data-tcr-single]`).forEach(e=>{let r=Number(e.dataset.tcrSingle),i=n(l.state,r),a=!!i?.locked;T(e,r);let o=l.online&&!i;t(e.querySelector(`[data-tcr="rate"]`),o?`OLD TAP`:i?.rate??(i?.source?`NO LTC`:`-`),8,o?`yellow`:`green`),t(e.querySelector(`[data-tcr="user"]`),i?.user??`--------`,8,`green`);let s={lock:a,drop:a&&!!i?.drop,colour:a&&!!i?.colour,parity:a&&!!i?.parity_ok};e.querySelectorAll(`[data-tcr-lamp]`).forEach(e=>e.classList.toggle(`lit`,s[e.dataset.tcrLamp])),v(e.querySelector(`.tcr-bits`),a?i?.bits??``:``)})}export{O as a,f as c,D as i,E as n,b as o,m as r,w as s,k as t};