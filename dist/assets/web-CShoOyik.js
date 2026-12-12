/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{_n as e,en as t,wn as n}from"./gooseneck-G7FfB1bQ.js";import{a as r,i,n as a,r as o}from"./main-DTnbrdNe.js";var s=`
class WbsLtcOut extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false; this.num = 25; this.den = 1; this.drop = false; this.off = 0; this.level = 0.1;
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
`,c=new class{ctx=null;node=null;playing=0;listeners=new Set;onChange(e){this.listeners.add(e)}emit(){this.listeners.forEach(e=>e())}offset(e){let t=this.ctx,n=t.getOutputTimestamp?.(),r=n?.contextTime??t.currentTime;return((n?.performanceTime?(performance.timeOrigin+n.performanceTime)/1e3:Date.now()/1e3)+e)%86400-r}async play(e,t,n){if(!this.ctx){this.ctx=new AudioContext({latencyHint:`interactive`});let e=URL.createObjectURL(new Blob([s],{type:`text/javascript`}));await this.ctx.audioWorklet.addModule(e),URL.revokeObjectURL(e),this.node=new AudioWorkletNode(this.ctx,`wbs-ltc-out`,{numberOfInputs:0,outputChannelCount:[2]}),this.node.connect(this.ctx.destination)}await this.ctx.resume(),this.node.port.postMessage({on:!0,num:t.num,den:t.den,drop:t.drop,off:this.offset(n),level:.1}),this.playing=e,this.emit()}retune(e,t){this.playing&&this.node&&this.node.port.postMessage({num:e.num,den:e.den,drop:e.drop,off:this.offset(t)})}stop(){this.node?.port.postMessage({on:!1}),this.ctx?.suspend(),this.playing=0,this.emit()}},l=e=>String(e??``).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),u=e=>String(e).padStart(2,`0`),d={utc:`UTC`,computer:`COMP`,offset:`OFFS`,tai:`TAI`},f={utc:`green`,computer:`blue`,offset:`yellow`,tai:`green`},p=[{id:`PWR1`,kind:`pwr`,model:`AD10`},{id:`PWR2`,kind:`pwr`,model:`AD10`},{id:`PWR3`,kind:`pwr`,model:`DC20`},{id:`PWR4`,kind:`pwr`,model:`DC20`},{id:`CLK1`,kind:`clk`,model:`GXL`,span:2},{id:`SCU`,kind:`scu`,model:`RSC`},{id:`CLK2`,kind:`clk`,model:`TCR`,span:2},{id:`CPU`,kind:`cpu`,model:`CPU`,span:2},{id:`MRI1`,kind:`mri`,model:`MRI`},{id:`MRI2`,kind:`mri`,model:`VSI`},...[`ESI1`,`ESI2`,`IO1`,`IO2`,`IO3`,`IO4`,`IO5`,`IO6`].map((e,t)=>({id:e,kind:`tcg`,model:`LTC`,n:t+1}))],m=`xtm.m4000`,h=[...a.map(e=>({rate:e.key,ref:`utc`})),{rate:`25`,ref:`computer`}];function g(){try{let e=JSON.parse(localStorage.getItem(m)||`{}`);return{tcg:h.map((t,n)=>{let r=e.tcg?.[n];return r&&a.some(e=>e.key===r.rate)&&o.includes(r.ref)?{rate:r.rate,ref:r.ref}:{...t}}),sel:Math.min(8,Math.max(0,+e.sel||0))}}catch{return{tcg:h.map(e=>({...e})),sel:0}}}var _=e=>a.find(t=>t.key===e.rate),v=e=>((Date.now()/1e3+e)%86400+86400)%86400,y=e=>e.rate===`100`&&e.ref===`utc`,b=e=>y(e)||r.active(e.rate,e.ref),x=[`JAN`,`FEB`,`MAR`,`APR`,`MAY`,`JUN`,`JUL`,`AUG`,`SEP`,`OCT`,`NOV`,`DEC`],S=(e,t,n=`green`)=>`<i class="ims-led ims-led-${n} ${e}${t?` lit`:``}"></i>`,C=e=>`<span class="ims-bnc" title="${l(e)}"><i></i><small>${l(e)}</small></span>`,w=`<i class="ims-screw"></i>`,T=class{el;s=g();armed=0;armedAt=0;page=`status`;painted=new Map;constructor(e){this.el=e}build(){return r.onChange(()=>this.render()),r.watch(this.el),c.onChange(()=>this.render()),this.render(),this.el.addEventListener(`click`,e=>this.click(e)),t(e=>this.apiOf(e)),e(this.el,()=>this.paint()),this}save(){try{localStorage.setItem(m,JSON.stringify(this.s))}catch{}}render(){this.el.innerHTML=`<div class="wbs-bay ims-bay"><section class="wbs-mod ims-chassis" data-rack-units="10" style="--rack-units:10" aria-label="IMS LANTIME M4000">
      ${this.front()}
      <div class="ims-slots">${p.map(e=>this.slot(e)).join(``)}</div>
    </section></div>`,this.painted.clear(),this.paint()}front(){let e=r.online,t=r.state,n=(e,t,n,r=``)=>`<button type="button" class="ims-fkey${r}" data-ims-front="${e}" title="${l(`${t}: ${n}`)}" aria-label="${l(t)}">${t}</button>`;return`<div class="ims-front">
      <span class="ims-ear">${w}${w}</span>
      <div class="ims-face ims-face-logo"><span class="ims-logo">MEINBERG</span></div>
      <div class="ims-face ims-face-ctl">
        <div class="ims-lcd" aria-label="display">${[0,1,2,3].map(e=>`<span class="dm-name ims-lcd-line" data-ims-lcd="${e}" style="--dm-cols:16"></span>`).join(``)}</div>
        <div class="ims-pad">
          ${n(`f1`,`F1`,`the status page`)}${n(`up`,`▲`,`the selected TCG: the next rate`,` ims-arrow`)}${n(`ok`,`OK`,`the selected TCG: RUN on / off`)}
          ${n(`left`,`◀`,`the TCG before`,` ims-arrow`)}<span></span>${n(`right`,`▶`,`the next TCG`,` ims-arrow`)}
          ${n(`f2`,`F2`,`the selected TCG's page`)}${n(`down`,`▼`,`the selected TCG: the rate before`,` ims-arrow`)}${n(`esc`,`ESC`,`back to the status page`)}
        </div>
        <ul class="ims-status">
          <li>${S(``,!!t?.ntp.synchronized)}Ref. Time</li>
          <li>${S(``,e&&this.s.tcg.some(b))}Time Service</li>
          <li>${S(``,e)}Network</li>
          <li>${S(``,!e,`red`)}Alarm</li>
        </ul>
      </div>
      <div class="ims-face ims-face-model"><b>LANTIME M4000</b><span><i>IMS</i> Intelligent Modular Synchronization</span></div>
      <span class="ims-ear">${w}${w}</span>
    </div>`}slot(e){let t=r.state,n=r.online,i=e.span??1,a=``;if(e.kind===`pwr`)a=`<div class="ims-row">${S(``,n)}<small>POWER</small></div>
        <div class="ims-warn">⚠</div>
        <div class="ims-spec">${e.model===`AD10`?`U<sub>N</sub> 100-240 V~<br>100-200 V=<br>50 W`:`U<sub>N</sub> 24-48 V=<br>U<sub>R</sub> 20-60 V=<br>50 W`}</div>
        <span class="ims-mstb">${`<i></i>`.repeat(5)}</span>`;else if(e.id===`CLK1`){let e=!!t?.ntp.synchronized,r=!!t?.ntp.pps;a=`<div class="ims-leds4">${S(``,n&&!e,`red`)}${S(``,e)}${S(``,r)}${S(``,n)}</div>
        <div class="ims-leds4-legend"><span>FAIL</span><span>NTP</span><span>PPS</span><span>INIT</span></div>
        <div class="ims-scr"><span class="dm-name" data-ims-clk1 style="--dm-cols:8"></span></div>
        <div class="ims-sma" title="ANT"><i></i><small>ANT</small></div>
        <span class="ims-dsub"></span><small class="ims-cap">COM</small>`}else if(e.id===`CLK2`){let e=t?.reader;a=`<div class="ims-leds4">${S(``,!!e?.locked)}${S(``,!!e?.parity_ok)}${S(``,!!e&&!e.locked&&n,`red`)}${S(``,n)}</div>
        <div class="ims-leds4-legend"><span>LOCK</span><span>PAR</span><span>FAIL</span><span>INIT</span></div>
        <div class="ims-scr"><span class="dm-name" data-ims-clk2 style="--dm-cols:8"></span></div>
        ${C(`TC IN`)}${C(`DCLS`)}`}else if(e.kind===`scu`){let e=!!t?.ntp.synchronized,n=!e&&!!t?.reader?.locked;a=`<div class="ims-scu"><div>${S(``,e)}<small>CLK1</small></div><div>${S(``,n)}<small>CLK2</small></div></div>`}else a=e.kind===`cpu`?`<div class="ims-leds4">${S(``,n)}${S(``,n)}${S(``,n)}${S(``,!n,`red`)}</div>
        <div class="ims-leds4-legend"><span>RUN</span><span>LAN</span><span>NTP</span><span>ERR</span></div>
        <div class="ims-port ims-rj45"></div><small class="ims-cap">LAN0</small>
        <div class="ims-port ims-sfp"></div><small class="ims-cap">LAN1 SFP</small>
        <div class="ims-port ims-usb"></div><small class="ims-cap">USB</small>
        <div class="ims-port ims-rj45"></div><small class="ims-cap">CONSOLE</small>`:e.model===`MRI`?`${S(``,!!t?.ntp.pps)}<small class="ims-cap">PPS</small>${C(`10 MHz`)}${C(`PPS`)}${C(`DCLS`)}${C(`AM`)}`:e.model===`VSI`?`${S(``,!!t?.reader2?.locked)}<small class="ims-cap">LTC</small>${C(`BB`)}${C(`LTC`)}${C(`WCLK`)}`:this.tcgBody(e);let o=e.n&&e.n===this.s.sel?` ims-sel`:``;return`<div class="ims-slot ims-${e.kind}${o}" style="grid-column:span ${i}" data-ims-slot="${e.id}"${e.n?` data-ims-tcg="${e.n}"`:``} title="${l(this.slotTitle(e))}">
      ${w}<div class="ims-model">${l(e.n?`TCG ${e.n}`:e.model)}</div>${a}${w}
      <div class="ims-strip">${e.id}</div>
    </div>`}slotTitle(e){if(e.n){let t=this.s.tcg[e.n-1];return`TCG ${e.n} (${e.id}): LTC ${_(t).name} ${d[t.ref]}, wbs-ltc-${t.rate}-${t.ref}`}return{PWR1:`IMS-PWR-AD10 power supply`,PWR2:`IMS-PWR-AD10 power supply`,PWR3:`IMS-PWR-DC20 power supply`,PWR4:`IMS-PWR-DC20 power supply`,CLK1:`CLK1 GXL reference clock: the NTP-disciplined UTC`,SCU:`RSC reference signal changeover: which clock leads`,CLK2:`CLK2 TCR time code receiver: TC-R's reader`,CPU:`CPU module`,MRI1:`MRI multi-reference input`,MRI2:`VSI video sync input: black burst, LTC, word clock`}[e.id]??e.id}tcgBody(e){let t=e.n,n=this.s.tcg[t-1],i=r.online,a=b(n),o=c.playing===t,s=this.armed===t,u=(e,n,r,i=``)=>`<button type="button" class="ims-dkey${i}" data-ims-key="${e}" data-ims-n="${t}" title="${l(`TCG ${t} ${n}: ${r}`)}" aria-label="${l(`TCG ${t} ${n}`)}">${n}</button>`,d=i?y(n)?`TC100 UTC always runs: the house timecode`:`RUN: the timecode and its transmitter`:`Start the Ward-Beck Audio Tap: it makes the timecode`;return`<div class="ims-row">${S(``,a)}${S(``,n.ref!==`utc`||!!r.state?.ntp.synchronized)}${S(``,o||s,`yellow`)}</div>
      <div class="ims-scr ims-tcg-scr">
        <span class="dm-name" data-ims-tc="${t}:0" style="--dm-cols:6"></span>
        <span class="dm-name" data-ims-tc="${t}:1" style="--dm-cols:6"></span>
        <span class="dm-name" data-ims-tc="${t}:2" style="--dm-cols:6"></span>
        <span class="dm-name" data-ims-tc="${t}:3" style="--dm-cols:6"></span>
      </div>
      <div class="ims-diamond">
        <span></span>${u(`up`,`▲`,`the next rate`)}<span></span>
        ${u(`left`,`◀`,`the reference before (UTC, COMPUTER, OFFSET)`)}<button type="button" class="ims-dkey ims-run${a?` lit`:``}" data-ims-key="run" data-ims-n="${t}" aria-pressed="${a}"${!i||y(n)?` disabled`:``} title="${l(d)}" aria-label="TCG ${t} RUN">RUN</button>${u(`right`,`▶`,`the next reference`)}
        <span></span>${u(`down`,`▼`,`the rate before`)}<span></span>
      </div>
      <button type="button" class="ims-spk${o?` lit`:``}${s?` armed`:``}" data-ims-key="spk" data-ims-n="${t}" aria-pressed="${o}" title="${l(o?`SPK: TCG ${t}'s LTC is playing on this computer's speakers; press to stop`:`SPK: TCG ${t}'s LTC out of this computer's speakers. LTC is a loud, harsh buzz: turn the speakers down first; press twice`)}">SPK</button>
      ${C(`LTC OUT`)}`}click(e){let t=e.target,n=t.closest(`[data-ims-front]`);if(n){this.front_key(n.dataset.imsFront);return}let r=t.closest(`[data-ims-key]`);if(r&&!r.disabled){this.tcg_key(+r.dataset.imsN,r.dataset.imsKey);return}let i=t.closest(`[data-ims-tcg]`);i&&(this.s.sel=+i.dataset.imsTcg,this.page=`tcg`,this.save(),this.render())}step(e,t){let n=this.s.tcg[e-1];if(t===`up`||t===`down`){let e=a.findIndex(e=>e.key===n.rate);n.rate=a[(e+(t===`up`?1:-1)+a.length)%a.length].key}else{let e=o.indexOf(n.ref);n.ref=o[(e+(t===`right`?1:-1)+o.length)%o.length]}this.save(),c.playing===e&&c.retune(_(n),r.shift(n.rate,n.ref))}tcg_key(e,t){let n=this.s.tcg[e-1];if(this.s.sel=e,this.page!==`warn`&&(this.page=`tcg`),t===`run`)r.setActive(n.rate,n.ref,!r.active(n.rate,n.ref));else if(t===`spk`){this.spk(e);return}else this.step(e,t);this.save(),this.render()}spk(e){if(c.playing===e)c.stop(),this.armed=0,this.page=`tcg`;else if(this.armed===e&&performance.now()-this.armedAt<6e3){let t=this.s.tcg[e-1];this.armed=0,this.page=`tcg`,c.play(e,_(t),r.shift(t.rate,t.ref))}else this.armed=e,this.armedAt=performance.now(),this.page=`warn`,this.render(),setTimeout(()=>{this.armed===e&&performance.now()-this.armedAt>=5900&&(this.armed=0,this.page===`warn`&&(this.page=`tcg`),this.render())},6e3)}front_key(e){let t=this.s.sel;if(e===`f1`||e===`esc`)this.page=`status`,e===`esc`&&(this.s.sel=0),this.armed=0;else if(e===`f2`)this.page=t?`tcg`:`status`;else if(e===`left`||e===`right`)this.s.sel=((t||(e===`right`?0:1))+(e===`right`?1:-1)+7)%8+1,this.page=`tcg`;else if(!t)this.s.sel=1,this.page=`tcg`;else if(e===`up`||e===`down`)this.step(t,e),this.page=`tcg`;else if(e===`ok`){let e=this.s.tcg[t-1];r.online&&!y(e)&&r.setActive(e.rate,e.ref,!r.active(e.rate,e.ref)),this.page=`tcg`}this.save(),this.render()}lcd(){let e=r.state,t=new Date;if(this.page===`warn`)return[`LTC TO SPEAKERS`,`LOUD HARSH BUZZ`,`TURN VOLUME DOWN`,`SPK AGAIN: TCG ${this.armed}`];let n=this.s.sel;if(this.page===`tcg`&&n){let e=this.s.tcg[n-1],t=_(e);return[`TCG ${n}  ${p.find(e=>e.n===n).id}`,`${t.name} ${d[e.ref]}`,`RUN ${b(e)?`ON`:r.online?`OFF`:`NO TAP`}${c.playing===n?` SPK`:``}`,i(t,v(r.shift(e.rate,e.ref)))]}let a=t.getUTCFullYear();return[r.online?`REF: CLK1 ${e?.ntp.synchronized?`SYNC`:`FREE`}`:`REF: NO TAP`,`NTP: ${e?.ntp.synchronized?`SYNC`:`NOT SYNC`}${e?.ntp.pps?` PPS`:``}`,`${u(t.getUTCDate())} ${x[t.getUTCMonth()]} ${a}|${a-1967}`,`UTC ${u(t.getUTCHours())}:${u(t.getUTCMinutes())}:${u(t.getUTCSeconds())}`]}put(e,t,r,i){if(!e)return;let a=`${t}|${i}`;this.painted.get(e)!==a&&(this.painted.set(e,a),n(e,t,r,i))}paint(){let e=e=>this.el.querySelector(e);this.page===`warn`&&performance.now()-this.armedAt>6e3&&(this.page=`tcg`);let t=Math.floor(performance.now()/400)%2==0;this.lcd().forEach((n,r)=>this.put(e(`[data-ims-lcd="${r}"]`),this.page===`warn`&&!t?``:n,16,this.page===`warn`?`yellow`:`blue`));let n=v(0);this.put(e(`[data-ims-clk1]`),r.online?(e=>`${u(Math.floor(e/3600))}:${u(Math.floor(e/60)%60)}:${u(Math.floor(e)%60)}`)(n):`NO TAP`,8,`green`);let a=r.state?.reader;this.put(e(`[data-ims-clk2]`),a?.locked&&a.tc?a.tc.slice(0,8):`NO LOCK`,8,a?.locked?`green`:`red`),this.s.tcg.forEach((t,n)=>{let a=n+1,o=_(t),s=f[t.ref],l=b(t)||c.playing===a?i(o,v(r.shift(t.rate,t.ref))):`--:--:--:--`,u=o.name.replace(` DF`,`D`);this.put(e(`[data-ims-tc="${a}:0"]`),u,6,s),this.put(e(`[data-ims-tc="${a}:1"]`),d[t.ref],6,s),this.put(e(`[data-ims-tc="${a}:2"]`),l.slice(0,5),6,s),this.put(e(`[data-ims-tc="${a}:3"]`),l.slice(6),6,s)});let o=this.el.querySelector(`.ims-spk.armed`);o&&o.classList.toggle(`blink`,t)}apiOf(e){if(!this.el.contains(e))return null;let t=e.closest(`[data-ims-key="run"]`);if(!t)return null;let n=+t.dataset.imsN,r=this.s.tcg[n-1];return{module:`TCG ${n} LTC generator`,does:`LTC ${_(r).name} ${d[r.ref]} on wbs-ltc-${r.rate}-${r.ref}`,control:`RUN`,value:b(r)?`ON`:`OFF`,range:`on / off`,method:`POST`,path:`/api/ltc`,body:{key:r.rate,ref:r.ref,active:!b(r)},read:`/api/ltc → .rates[key=${r.rate}].gens[ref=${r.ref}].active`}}};export{T as ImsView};