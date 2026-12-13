/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{ht as e}from"./pg-fader-D21Hy5WN.js";import{f as t}from"./dot-name-EdC1gGBD.js";import{a as n,c as r,d as i,f as a,l as o,m as s,o as c,s as l,u}from"./main-mJa3nHUP.js";var d=e=>String(e??``).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]);function f(t=0){let n=l(c.state,t),r=n?.source??``,i=new Set(c.state?.rates.flatMap(e=>e.gens.filter(e=>e.active).map(e=>e.flow_id))??[]);c.state?.skotel?.active&&i.add(c.state.skotel.flow_id);let a=e.flows,o=new Set(c.state?.rates.flatMap(e=>e.gens.map(e=>e.flow_id))??[]);c.state?.skotel&&o.add(c.state.skotel.flow_id);for(let e of a)e.id.startsWith(`wbs-ltc-`)&&!o.has(e.id)&&i.add(e.id);let s=(e,t)=>`<option value="${d(e)}"${e===r?` selected`:``}>${d(t)}</option>`,u=a.filter(e=>i.has(e.id)).map(e=>s(e.id,e.label)).join(``),f=a.filter(e=>!e.id.startsWith(`wbs-ltc-`)).map(e=>s(e.id,`${e.label} (${e.channels})`)).join(``),p=r&&!a.some(e=>e.id===r)?s(r,n?.label||r):``,m=c.online&&!n,h=c.online?m?` disabled title="This Ward-Beck Audio Tap has no TC-R: install the new one (linux/install.sh)"`:``:` disabled title="Start the Ward-Beck Audio Tap: it reads the timecode"`;return`<select class="ltc-rx" data-ltc-rx="${t}" aria-label="TC-R receiver ${t+1}"${h}>
    ${!c.online||m?`<option value="">${c.online?`UPDATE TAP`:`no TAP`}</option>`:``}${p}${u?`<optgroup label="LTC (started)">${u}</optgroup>`:``}${f?`<optgroup label="AUDIO">${f}</optgroup>`:``}</select>`}var p=(e,t,n)=>`<span class="tcr-lamp"><i class="ir-led ir-led-green" data-tcr-lamp="${e}" title="${n}"></i><b>${t}</b></span>`,m=e=>{let t=4+e%16*7,n=4+Math.floor(e/16)*7;return`M${t-2.3} ${n}a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0`};function h(){return`<svg class="tcr-bits" viewBox="0 0 113 36" role="img" aria-label="the 80 bits of the word read">${[`off`,`on`,`sync`,`sync on`].map(e=>`<path class="${e}" d=""/>`).join(``)}</svg>`}function g(e,t){if(!e||e.dataset.bits===t)return;e.dataset.bits=t;let n=[``,``,``,``];for(let e=0;e<80;e++)n[(e>=64?2:0)+ +(t[e]===`1`)]+=m(e);e.querySelectorAll(`path`).forEach((e,t)=>e.setAttribute(`d`,n[t]))}var _=[null,null],v=!1;function y(){v=!v}var b=0;function x(){return`<section class="wbs-mod ltc-mod tcr-mod" aria-label="TC-R Timecode Reader" title="TC-R: reads SMPTE LTC from any flow and shows the bits of each word">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-tcr-hold data-hold="600" tabindex="0" role="button" title="HOLD: THE CIRCUIT WEEDS (the raw audio)" aria-label="TC-R circuit weeds">TC-R</span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RECEIVER</div>${f()}</div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">TIMECODE</div>${o(`data-tcr="tc"`)}
      <div class="tcr-lamps">${p(`lock`,`LOCK`,`a word read in the last quarter second`)}${p(`drop`,`DF`,`drop frame (bit 10)`)}${p(`colour`,`CF`,`colour frame (bit 11)`)}${p(`parity`,`PAR`,`an even number of zeros: the phase correction bit right`)}</div></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RECEIVER 2</div>${f(1)}${o(`data-tcr="tc2"`)}
      <div class="tcr-lamps">${p(`lock2`,`LOCK`,`receiver 2: a word read in the last quarter second`)}</div>
      <div class="ltc-legend">OFFSET  2 - 1</div><span class="dm-name" data-tcr="off" style="--dm-cols:8" title="receiver 2 less receiver 1, frames at receiver 1's rate"></span><span class="dm-name" data-tcr="offms" style="--dm-cols:9" title="the same in milliseconds"></span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RATE</div><span class="dm-name" data-tcr="rate" style="--dm-cols:8"></span>
      <div class="ltc-legend">USER BITS</div><span class="dm-name" data-tcr="user" style="--dm-cols:8"></span></div>
    ${v?`<div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">AUDIO</div>
      <svg class="tcr-scope" viewBox="0 0 480 100" preserveAspectRatio="none" role="img" aria-label="the raw PCM: the last 480 samples"><line x1="0" y1="50" x2="480" y2="50" class="axis"/><polyline data-tcr-scope points=""/></svg>
      <div class="tcr-level" title="level: RMS bar, peak tick (−60 … 0 dBFS)"><i class="tcr-rms" data-tcr-rms></i><i class="tcr-pk" data-tcr-pk></i></div>
      <div class="tcr-scale"><span>-60</span><span>-40</span><span>-20</span><span>-6</span><span>0</span></div></div>`:``}
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">BITS</div>${h()}</div>
    <div class="wbs-mod-grp tcr-grp"><button type="button" class="wbs-key tcr-pop" data-tcr-pop title="TC-R in its own window: a big dot-matrix screen that scales (the address /tcr)">POP OUT</button>
      <button type="button" class="wbs-key tcr-pop" data-tcr-pop="tcrc" title="TCRC, the compare, in its own window: both timecodes, the difference between them, their levels (the address /tcrc)">TCRC</button></div>
    <div class="wbs-mod-does">Timecode Reader</div>
  </section>`}var S=[`tc`,`tc2`];function C(e,t){let n=l(c.state,t),a=!!n?.locked,o=u.find(e=>e.name===n?.rate);if(a&&o&&n?.tc){let e=i(o,n.tc),r=performance.now(),a=_[t],s=a&&a.rate===o?a.sec+(r-a.at)/1e3:NaN;Math.abs(s-e)<2*o.den/o.num||(_[t]={rate:o,sec:e,at:r})}else _[t]=null,r(e.querySelector(`[data-tcr="${S[t]}"]`),n?.tc?s(n.tc,parseFloat(n.rate??``)||0,!!n.drop):`--:--:--:--`,`red`)}function w(e){let r=c.state?.reader,i=!!r?.locked;C(e,0),C(e,1);let a=n(c.state?.compare),o=c.state?.compare?.locked?`green`:`red`;t(e.querySelector(`[data-tcr="off"]`),c.online&&!c.state?.reader2?`OLD TAP`:a.f,8,c.online&&!c.state?.reader2?`yellow`:o),t(e.querySelector(`[data-tcr="offms"]`),a.ms||`-`,9,o);let s=c.online&&!r;t(e.querySelector(`[data-tcr="rate"]`),s?`OLD TAP`:r?.rate??(r?.source?`NO LTC`:`-`),8,s?`yellow`:`green`),t(e.querySelector(`[data-tcr="user"]`),r?.user??`--------`,8,`green`);let l={lock:i,lock2:!!c.state?.reader2?.locked,drop:i&&!!r?.drop,colour:i&&!!r?.colour,parity:i&&!!r?.parity_ok};e.querySelectorAll(`[data-tcr-lamp]`).forEach(e=>e.classList.toggle(`lit`,l[e.dataset.tcrLamp]));let u=e=>`${Math.max(0,Math.min(100,((e??-120)+60)/60*100)).toFixed(1)}%`;e.querySelector(`[data-tcr-rms]`)?.style.setProperty(`width`,u(r?.rms_dbfs)),e.querySelector(`[data-tcr-pk]`)?.style.setProperty(`left`,u(r?.peak_dbfs));let d=performance.now();if(i&&d-b<1e3&&e.querySelector(`.tcr-bits`)?.hasAttribute(`data-bits`))return;b=d;let f=r?.scope??[];e.querySelector(`[data-tcr-scope]`)?.setAttribute(`points`,f.map((e,t)=>`${t},${(50-e*48).toFixed(1)}`).join(` `)),g(e.querySelector(`.tcr-bits`),i?r?.bits??``:``)}function T(e){_.forEach((t,n)=>{if(!t)return;let i=t.sec+(performance.now()-t.at)/1e3;r(e.querySelector(`[data-tcr="${S[n]}"]`),a(t.rate,(i%86400+86400)%86400),`green`)})}var E=`
class WbsLtcOut extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false; this.pps = 0; this.num = 25; this.den = 1; this.drop = false; this.off = 0; this.level = 0.1;
    this.frame = -1; this.bits = new Uint8Array(80); this.starts = new Uint8Array(80);
    this.port.onmessage = (e) => { Object.assign(this, e.data); this.frame = -1; };
  }
  nominal() { return Math.ceil(this.num / this.den); }
  label(n) {
    const fps = this.nominal();
    if (this.drop) {
      const d = fps / 15, per10 = fps * 600 - 9 * d, per1 = fps * 60 - d;
      const tens = Math.floor(n / per10), rem = n % per10;
      n += 9 * d * tens + (rem < d ? 0 : d * Math.floor((rem - d) / per1));
    }
    const s = Math.floor(n / fps);
    return [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60, n % fps];
  }
  build(frame) {
    this.frame = frame;
    const fps = this.nominal();
    const g = fps <= 30 ? 1 : fps % 30 === 0 ? fps / 30 : fps / 25;
    let [h, m, s, f] = this.label(frame);
    const sub = f % g; f = Math.floor(f / g);
    const b = this.bits; b.fill(0);
    const put = (at, n, v) => { for (let i = 0; i < n; i++) b[at + i] = (v >> i) & 1; };
    put(0, 4, f % 10); put(8, 2, Math.floor(f / 10));
    put(16, 4, s % 10); put(24, 3, Math.floor(s / 10));
    put(32, 4, m % 10); put(40, 3, Math.floor(m / 10));
    put(48, 4, h % 10); put(56, 2, Math.floor(h / 10));
    b[10] = this.drop ? 1 : 0;
    if (g > 1) { b[27] = sub & 1; b[43] = (sub & 2) ? 1 : 0; }
    [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1].forEach((v, i) => { b[64 + i] = v; });
    const corr = fps % 25 === 0 || g > 1 ? 59 : 27;
    b[corr] = 0;
    let ones = 0; for (let i = 0; i < 80; i++) ones += b[i];
    b[corr] = ones % 2;
    let lvl = 0;
    for (let i = 0; i < 80; i++) { lvl ^= 1; this.starts[i] = lvl; if (b[i]) lvl ^= 1; }
  }
  at(daySec) {
    const cells = daySec * this.num * 80 / this.den;
    const cell = Math.floor(cells), half = cells - cell >= 0.5;
    const frame = Math.floor(cell / 80), bit = cell % 80;
    if (frame !== this.frame) this.build(frame);
    return (this.starts[bit] ^ (half && this.bits[bit] ? 1 : 0)) ? this.level : -this.level;
  }
  process(_in, outputs) {
    const out = outputs[0];
    if (!out || !out.length) return true;
    const n = out[0].length;
    if (!this.on) { for (const ch of out) ch.fill(0); return true; }
    const t0 = currentTime + this.off, dt = 1 / sampleRate;
    if (this.pps) {
      // pulses: a 2 ms click on the leading edge of each pulse, on the second (and every tenth of it at 10 PPS)
      for (let i = 0; i < n; i++) {
        const t = t0 + i * dt, ph = (((t * this.pps) % 1) + 1) % 1 / this.pps;
        const v = ph < 0.002 ? this.level * (1 - ph / 0.002) : 0;
        for (const ch of out) ch[i] = v;
      }
      return true;
    }
    for (let i = 0; i < n; i++) {
      let acc = 0;
      for (let k = 0; k < 4; k++) {
        const t = t0 + (i + k / 4) * dt;
        acc += this.at(((t % 86400) + 86400) % 86400);
      }
      const v = acc / 4;
      for (const ch of out) ch[i] = v;
    }
    return true;
  }
}
registerProcessor('wbs-ltc-out', WbsLtcOut);
`,D=new class{ctx=null;node=null;playing=0;listeners=new Set;onChange(e){this.listeners.add(e)}emit(){this.listeners.forEach(e=>e())}offset(e){let t=this.ctx,n=t.getOutputTimestamp?.(),r=n?.contextTime??t.currentTime;return((n?.performanceTime?(performance.timeOrigin+n.performanceTime)/1e3:Date.now()/1e3)+e)%86400-r}async play(e,t,n,r=0){if(!this.ctx){this.ctx=new AudioContext({latencyHint:`interactive`});let e=URL.createObjectURL(new Blob([E],{type:`text/javascript`}));await this.ctx.audioWorklet.addModule(e),URL.revokeObjectURL(e),this.node=new AudioWorkletNode(this.ctx,`wbs-ltc-out`,{numberOfInputs:0,outputChannelCount:[2]}),this.node.connect(this.ctx.destination)}await this.ctx.resume(),this.node.port.postMessage({on:!0,pps:r,num:t.num,den:t.den,drop:t.drop,off:this.offset(n),level:r?.5:.1}),this.playing=e,this.emit()}retune(e,t){this.playing&&this.node&&this.node.port.postMessage({num:e.num,den:e.den,drop:e.drop,off:this.offset(t)})}stop(){this.node?.port.postMessage({on:!1}),this.ctx?.suspend(),this.playing=0,this.emit()}};export{x as a,T as i,w as n,y as o,f as r,D as t};