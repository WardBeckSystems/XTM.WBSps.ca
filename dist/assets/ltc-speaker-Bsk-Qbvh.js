/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
var e=new class{ctx=null;node=null;playing=0;listeners=new Set;onChange(e){this.listeners.add(e)}emit(){this.listeners.forEach(e=>e())}offset(e){let t=this.ctx,n=t.getOutputTimestamp?.(),r=n?.contextTime??t.currentTime;return((n?.performanceTime?(performance.timeOrigin+n.performanceTime)/1e3:Date.now()/1e3)+e)%86400-r}async play(e,t,n,r=0){if(!this.ctx){this.ctx=new AudioContext({latencyHint:`interactive`});let e=URL.createObjectURL(new Blob([`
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
`],{type:`text/javascript`}));await this.ctx.audioWorklet.addModule(e),URL.revokeObjectURL(e),this.node=new AudioWorkletNode(this.ctx,`wbs-ltc-out`,{numberOfInputs:0,outputChannelCount:[2]}),this.node.connect(this.ctx.destination)}await this.ctx.resume(),this.node.port.postMessage({on:!0,pps:r,num:t.num,den:t.den,drop:t.drop,off:this.offset(n),level:r?.5:.1}),this.playing=e,this.emit()}retune(e,t){this.playing&&this.node&&this.node.port.postMessage({num:e.num,den:e.den,drop:e.drop,off:this.offset(t)})}stop(){this.node?.port.postMessage({on:!1}),this.ctx?.suspend(),this.playing=0,this.emit()}};export{e as t};