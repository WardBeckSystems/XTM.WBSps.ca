/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{S as e,d as t,i as n,n as r}from"./api-hover-FUQq_hA4.js";import{a as i,i as a,n as o,o as s,r as c,s as l}from"./main-Dxzn0-wV.js";var u=`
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
`,d=new class{ctx=null;node=null;playing=0;listeners=new Set;onChange(e){this.listeners.add(e)}emit(){this.listeners.forEach(e=>e())}offset(e){let t=this.ctx,n=t.getOutputTimestamp?.(),r=n?.contextTime??t.currentTime;return((n?.performanceTime?(performance.timeOrigin+n.performanceTime)/1e3:Date.now()/1e3)+e)%86400-r}async play(e,t,n,r=0){if(!this.ctx){this.ctx=new AudioContext({latencyHint:`interactive`});let e=URL.createObjectURL(new Blob([u],{type:`text/javascript`}));await this.ctx.audioWorklet.addModule(e),URL.revokeObjectURL(e),this.node=new AudioWorkletNode(this.ctx,`wbs-ltc-out`,{numberOfInputs:0,outputChannelCount:[2]}),this.node.connect(this.ctx.destination)}await this.ctx.resume(),this.node.port.postMessage({on:!0,pps:r,num:t.num,den:t.den,drop:t.drop,off:this.offset(n),level:r?.5:.1}),this.playing=e,this.emit()}retune(e,t){this.playing&&this.node&&this.node.port.postMessage({num:e.num,den:e.den,drop:e.drop,off:this.offset(t)})}stop(){this.node?.port.postMessage({on:!1}),this.ctx?.suspend(),this.playing=0,this.emit()}},f=e=>String(e??``).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),p=e=>String(e).padStart(2,`0`),m={utc:`UTC`,computer:`COMP`,offset:`OFFS`,tai:`TAI`},h={utc:`green`,computer:`blue`,offset:`yellow`,tai:`green`},g=[...[1,2,3,4].map(e=>({id:`PWR${e}`,kind:`pwr`,model:`PTP-RX`,n:-e})),{id:`CLK1`,kind:`clk`,model:`NRC 1`,span:2},{id:`SCU`,kind:`scu`,model:`RSC`},{id:`CLK2`,kind:`clk`,model:`NRC 2`,span:2},{id:`CPU`,kind:`cpu`,model:`CPU`,span:2},{id:`MRI1`,kind:`mri`,model:`MRI`},{id:`MRI2`,kind:`mri`,model:`VSI`},...[`ESI1`,`ESI2`,`IO1`,`IO2`,`IO3`,`IO4`,`IO5`,`IO6`].map((e,t)=>({id:e,kind:`tcg`,model:`LTC`,n:t+1}))],_=`xtm.m4000`,v=[...c.map(e=>({rate:e.key,ref:`utc`})),{rate:`25`,ref:`computer`}];function y(){try{let e=JSON.parse(localStorage.getItem(_)||`{}`);return{tcg:v.map((t,n)=>{let r=e.tcg?.[n];return r&&c.some(e=>e.key===r.rate)&&a.includes(r.ref)?{rate:r.rate,ref:r.ref}:{...t}}),sel:Math.min(8,Math.max(0,+e.sel||0))}}catch{return{tcg:v.map(e=>({...e})),sel:0}}}var b=e=>c.find(t=>t.key===e.rate),x=e=>((Date.now()/1e3+e)%86400+86400)%86400,S=e=>e.rate===`100`&&e.ref===`utc`,C=e=>S(e)||l.active(e.rate,e.ref),w=[[101,`1PPS`],[110,`10PPS`]],T=[`JAN`,`FEB`,`MAR`,`APR`,`MAY`,`JUN`,`JUL`,`AUG`,`SEP`,`OCT`,`NOV`,`DEC`],E=(e,t,n=`green`)=>`<i class="ims-led ims-led-${n} ${e}${t?` lit`:``}"></i>`,D=e=>`<span class="ims-bnc" title="${f(e)}"><i></i><small>${f(e)}</small></span>`,O=`<i class="ims-screw"></i>`,k=`http://localhost:8467`,A=[`time.nrc.ca`,`time.chu.nrc.ca`],j=e=>{let t=/^\s*([+\-−]?)\s*([\d.]+)\s*(ns|us|µs|ms|s)?\s*$/.exec(String(e??``));if(!t)return`-`;let n=+t[2]*{ns:1e-6,us:.001,µs:.001,ms:1,s:1e3}[t[3]??`ms`];return`${t[1]===`-`||t[1]===`−`?`-`:`+`}${n.toFixed(3)}`},M=e=>typeof e==`number`?`${e<0?`-`:`+`}${Math.min(99999,Math.abs(e)/1e3).toFixed(+(Math.abs(e)<1e5))}`:`-`,N=e=>`${e.interface||``} · ${e.network} · ${e.domain} · ${e.clock_identity}`,P=class{el;s=y();armed=0;armedAt=0;page=`status`;painted=new Map;ntp=null;ptp=null;seen=new Map;fixEl=null;constructor(e){this.el=e}async pollNtp(){try{let e=await fetch(`${k}/api/ntp`,{cache:`no-store`});this.ntp=e.ok?await e.json():null}catch{this.ntp=null}this.render()}async pollPtp(){let e=JSON.stringify(this.clocks().map(e=>[N(e),e.gone,e.is_grandmaster,e.ptp_offset?.ptp_minus_ntp_ns]));try{let e=await fetch(`${k}/api/aoip/multicast`,{cache:`no-store`});this.ptp=e.ok?(await e.json())?.ptp??{}:null}catch{this.ptp=null}let t=new Set;for(let e of this.ptp?.clocks??[]){let n=N(e);t.add(n),this.seen.set(n,e)}for(let[e,n]of this.seen)t.has(e)||this.seen.set(e,{...n,gone:!0});JSON.stringify(this.clocks().map(e=>[N(e),e.gone,e.is_grandmaster,e.ptp_offset?.ptp_minus_ntp_ns]))!==e&&this.render()}clocks(){return[...this.seen.values()].sort((e,t)=>N(e).localeCompare(N(t),void 0,{numeric:!0}))}nrc(e){let t=A[e],n=(this.ntp?.nrc_servers??[]).find(e=>e.name===t);return{name:t,probe:this.ntp?.probes?.[t],primary:!!n?.primary}}build(){return l.onChange(()=>this.render()),l.watch(this.el),new n(1e4,()=>void this.pollNtp()).watch(this.el),new n(2e3,()=>void this.pollPtp()).watch(this.el),d.onChange(()=>this.render()),this.el.addEventListener(`change`,e=>{let t=e.target.closest(`select[data-ltc-rx]`);t&&l.setReader(t.value,+t.dataset.ltcRx)}),this.render(),this.el.addEventListener(`click`,e=>this.click(e)),r(e=>this.apiOf(e)),t(this.el,()=>this.paint()),this}save(){try{localStorage.setItem(_,JSON.stringify(this.s))}catch{}}render(){this.el.innerHTML=`<div class="wbs-bay ims-bay"><section class="wbs-mod ims-chassis" data-rack-units="10" style="--rack-units:10" aria-label="IMS LANTIME M4000">
      ${this.front()}
      <div class="ims-slots">${g.map(e=>this.slot(e)).join(``)}</div>
    </section></div>`,this.painted.clear(),this.paint()}front(){let e=l.online,t=l.state,n=(e,t,n,r=``)=>`<button type="button" class="ims-fkey${r}" data-ims-front="${e}" title="${f(`${t}: ${n}`)}" aria-label="${f(t)}">${t}</button>`;return`<div class="ims-front">
      <span class="ims-ear">${O}${O}</span>
      <div class="ims-face ims-face-logo"><span class="ims-logo">MEINBERG</span></div>
      <div class="ims-face ims-face-ctl">
        <div class="ims-lcd" aria-label="display">${[0,1,2,3].map(e=>`<span class="dm-name ims-lcd-line" data-ims-lcd="${e}" style="--dm-cols:16"></span>`).join(``)}</div>
        <div class="ims-pad">
          ${n(`f1`,`F1`,`the status page`)}${n(`up`,`▲`,`the selected TCG: the next rate`,` ims-arrow`)}${n(`ok`,`OK`,`the selected TCG: RUN on / off`)}
          ${n(`left`,`◀`,`the TCG before`,` ims-arrow`)}<span></span>${n(`right`,`▶`,`the next TCG`,` ims-arrow`)}
          ${n(`f2`,`F2`,`the selected TCG's page`)}${n(`down`,`▼`,`the selected TCG: the rate before`,` ims-arrow`)}${n(`esc`,`ESC`,`back to the status page`)}
        </div>
        <ul class="ims-status">
          <li>${E(``,!!t?.ntp.synchronized&&!!this.ntp?.nrc_primary)}Ref. Time</li>
          <li>${E(``,e&&this.s.tcg.some(C))}Time Service</li>
          <li>${E(``,e)}Network</li>
          <li>${E(``,!e||!!this.ntp&&!this.ntp.nrc_primary,`red`)}Alarm</li>
        </ul>
      </div>
      <div class="ims-face ims-face-model"><b>LANTIME M4000</b><span><i>IMS</i> Intelligent Modular Synchronization</span></div>
      <span class="ims-ear">${O}${O}</span>
    </div>`}slot(e){let t=l.state,n=l.online,r=e.span??1,i=``;if(e.kind===`pwr`)i=this.ptpBody(-e.n-1);else if(e.kind===`clk`){let t=e.id===`CLK1`?0:1,r=this.nrc(t),a=r.probe,o=a?.state===`standby`;i=`<div class="ims-leds4">${E(``,r.primary)}${E(``,o)}${E(``,n&&!!this.ntp&&!o&&!!a,`red`)}${E(``,!!this.ntp?.synchronized)}</div>
        <div class="ims-leds4-legend"><span>PRIM</span><span>ANS</span><span>FAIL</span><span>SYNC</span></div>
        <div class="ims-scr ims-clk-scr">${[0,1,2,3,4].map(e=>`<span class="dm-name" data-ims-clk="${t}:${e}" style="--dm-cols:10"></span>`).join(``)}</div>
        <div class="ims-clk-legend">STATE · OFFSET ms · DELAY ms · STRATUM · RECEIVED</div>
        <div class="ims-port ims-rj45"></div><small class="ims-cap">NTP</small>`}else if(e.kind===`scu`){let e=this.nrc(0).primary,t=this.nrc(1).primary,n=!!this.ntp&&!e&&!t;i=`<div class="ims-scu-lamps"><div>${E(``,e)}<small>CLK1</small></div><div>${E(``,t)}<small>CLK2</small></div><div>${E(``,n,`red`)}<small>ALARM</small></div></div>
        ${n&&this.ntp?.fix?`<button type="button" class="ims-spk ims-fix" data-ims-fix title="${f(this.ntp.fix.title)}: the command that makes the clock follow the NRC">FIX</button>`:``}`}else if(e.kind===`cpu`){let e=t?.reader,r=t?.reader2;i=`<div class="ims-leds4">${E(``,n)}${E(``,!!e?.locked)}${E(``,!!r?.locked)}${E(``,!n,`red`)}</div>
        <div class="ims-leds4-legend"><span>RUN</span><span>LTC A</span><span>LTC B</span><span>ERR</span></div>
        <div class="ims-watch"><small>LTC A</small>${o(0)}<div class="ims-scr"><span class="dm-name" data-ims-rx="0" style="--dm-cols:11"></span></div></div>
        <div class="ims-watch"><small>LTC B</small>${o(1)}<div class="ims-scr"><span class="dm-name" data-ims-rx="1" style="--dm-cols:11"></span></div></div>
        <div class="ims-watch"><small>B − A</small><div class="ims-scr"><span class="dm-name" data-ims-cmp="f" style="--dm-cols:11"></span><span class="dm-name" data-ims-cmp="ms" style="--dm-cols:11"></span></div></div>
        <div class="ims-port ims-rj45"></div><small class="ims-cap">LAN0</small>`}else i=e.model===`MRI`?`${E(``,!!t?.ntp.pps)}<small class="ims-cap">PPS</small>${D(`10 MHz`)}${D(`PPS`)}${D(`DCLS`)}${D(`AM`)}
        ${w.map(([e,t])=>this.spkKey(e,t,`${t} out of this computer's speakers: a click on every pulse, on the UTC second`)).join(``)}`:e.model===`VSI`?`${E(``,!!t?.reader2?.locked)}<small class="ims-cap">LTC</small>${D(`BB`)}${D(`LTC`)}${D(`WCLK`)}`:this.tcgBody(e);let a=e.kind===`tcg`?e.n:0,s=a&&a===this.s.sel?` ims-sel`:``;return`<div class="ims-slot ims-${e.kind}${s}" style="grid-column:span ${r}" data-ims-slot="${e.id}"${a?` data-ims-tcg="${a}"`:``} title="${f(this.slotTitle(e))}">
      ${O}<div class="ims-model">${f(a?b(this.s.tcg[a-1]).model:e.model)}</div>${i}${O}
      <div class="ims-strip">${e.id}</div>
    </div>`}slotTitle(e){if(e.kind===`pwr`){let t=this.clocks()[-e.n-1];return t?`PTP-RX ${-e.n}: clock ${t.clock_identity} on PTPv${t.version??2} domain ${t.domain}${t.interface?`, port ${t.interface}`:``}`:`PTP-RX ${-e.n}: no PTP clock heard for it`}if(e.kind===`clk`){let t=e.id===`CLK1`?0:1;return`${e.id} NRC ${t+1}: ${A[t]} (National Research Council Canada), the TAP's own NTP query${this.nrc(t).primary?`; the primary: the clock follows it`:``}`}if(e.kind===`cpu`)return`CPU: the clock watcher, TC-R's two receivers (LTC A, LTC B) compared`;if(e.n){let t=this.s.tcg[e.n-1];return`TCG ${e.n} (${e.id}): LTC ${b(t).name} ${m[t.ref]}, wbs-ltc-${t.rate}-${t.ref}`}return{PWR1:`IMS-PWR-AD10 power supply`,PWR2:`IMS-PWR-AD10 power supply`,PWR3:`IMS-PWR-DC20 power supply`,PWR4:`IMS-PWR-DC20 power supply`,SCU:`RSC reference signal changeover: which NRC clock leads`,CPU:`CPU module`,MRI1:`MRI multi-reference input`,MRI2:`VSI video sync input: black burst, LTC, word clock`}[e.id]??e.id}ptpBody(e){let t=this.clocks()[e],n=!!t&&!t.gone&&t.online!==!1;return`<div class="ims-row">${E(``,!!t?.is_grandmaster&&n)}<small>GM</small>${E(``,n)}<small>RX</small></div>
      <div class="ims-scr">${[0,1,2,3,4].map(t=>`<span class="dm-name" data-ims-ptp="${e}:${t}" style="--dm-cols:6"></span>`).join(``)}</div>
      <div class="ims-spec">ID · ID<br>DOMAIN<br>CLASS<br>PTP−NTP µs</div>
      ${D(`PTP`)}`}showFix(){let e=this.ntp?.fix;if(!e)return;this.fixEl?.remove();let t=document.createElement(`div`);t.className=`pg-fix-backdrop`,t.innerHTML=`<div class="pg-fix" role="dialog" aria-modal="true" aria-labelledby="imsFixTitle">
        <div class="pg-fix-kicker">LANTIME M4000 · NTP</div>
        <h3 id="imsFixTitle">${f(e.title)}</h3>
        <p class="pg-fix-why">${f(e.why)}</p>
        ${(e.options??[]).map((e,t)=>`<div class="pg-fix-opt"><div class="pg-fix-opt-head"><b>${f(e.label)}</b>${e.note?`<span>${f(e.note)}</span>`:``}</div>
          <div class="pg-fix-cmd"><code>${f(e.command)}</code><button type="button" data-fix-copy="${t}">Copy</button></div></div>`).join(``)}
        <p class="pg-fix-how">Paste it into a terminal and press Enter (it asks for your password). CLK1 or CLK2 lights PRIMARY once the clock follows the NRC.</p>
        <div class="pg-fix-actions"><button type="button" data-fix-dismiss>Not now</button></div>
      </div>`,t.addEventListener(`click`,n=>{let r=n.target,i=r.closest(`[data-fix-copy]`);i?navigator.clipboard?.writeText(e.options[+i.dataset.fixCopy]?.command??``).then(()=>{i.textContent=`Copied`,setTimeout(()=>i.textContent=`Copy`,1500)}):(r.closest(`[data-fix-dismiss]`)||r===t)&&(t.remove(),this.fixEl=null)}),document.body.appendChild(t),this.fixEl=t}tcgBody(e){let t=e.n,n=this.s.tcg[t-1],r=l.online,i=C(n),a=d.playing===t,o=this.armed===t,s=(e,n,r,i=``)=>`<button type="button" class="ims-dkey${i}" data-ims-key="${e}" data-ims-n="${t}" title="${f(`TCG ${t} ${n}: ${r}`)}" aria-label="${f(`TCG ${t} ${n}`)}">${n}</button>`,c=r?S(n)?`TC100 UTC always runs: the house timecode`:`RUN: the timecode and its transmitter`:`Start the Ward-Beck Audio Tap: it makes the timecode`;return`<div class="ims-row">${E(``,i)}${E(``,n.ref!==`utc`||!!l.state?.ntp.synchronized)}${E(``,a||o,`yellow`)}</div>
      <div class="ims-scr ims-tcg-scr">
        <span class="dm-name" data-ims-tc="${t}:0" style="--dm-cols:6"></span>
        <span class="dm-name" data-ims-tc="${t}:1" style="--dm-cols:6"></span>
        <span class="dm-name" data-ims-tc="${t}:2" style="--dm-cols:6"></span>
        <span class="dm-name" data-ims-tc="${t}:3" style="--dm-cols:6"></span>
      </div>
      <div class="ims-diamond">
        <span></span>${s(`up`,`▲`,`the next rate`)}<span></span>
        ${s(`left`,`◀`,`the reference before (UTC, COMPUTER, OFFSET)`)}<button type="button" class="ims-dkey ims-run${i?` lit`:``}" data-ims-key="run" data-ims-n="${t}" aria-pressed="${i}"${!r||S(n)?` disabled`:``} title="${f(c)}" aria-label="TCG ${t} RUN">RUN</button>${s(`right`,`▶`,`the next reference`)}
        <span></span>${s(`down`,`▼`,`the rate before`)}<span></span>
      </div>
      ${this.spkKey(t,`SPK`,`TCG ${t}'s LTC out of this computer's speakers. LTC is a loud, harsh buzz`)}
      ${D(`LTC OUT`)}`}spkKey(e,t,n){let r=d.playing===e,i=this.armed===e;return`<button type="button" class="ims-spk${r?` lit`:``}${i?` armed`:``}" data-ims-key="spk" data-ims-n="${e}" aria-pressed="${r}" title="${f(r?`${t}: playing on this computer's speakers; press to stop`:`${t}: ${n}. Turn the speakers down first; press twice`)}">${t}</button>`}click(e){let t=e.target;if(t.closest(`[data-ims-fix]`)){this.showFix();return}let n=t.closest(`[data-ims-front]`);if(n){this.front_key(n.dataset.imsFront);return}let r=t.closest(`[data-ims-key]`);if(r&&!r.disabled){this.tcg_key(+r.dataset.imsN,r.dataset.imsKey);return}let i=t.closest(`[data-ims-tcg]`);i&&(this.s.sel=+i.dataset.imsTcg,this.page=`tcg`,this.save(),this.render())}step(e,t){let n=this.s.tcg[e-1];if(t===`up`||t===`down`){let e=c.findIndex(e=>e.key===n.rate);n.rate=c[(e+(t===`up`?1:-1)+c.length)%c.length].key}else{let e=a.indexOf(n.ref);n.ref=a[(e+(t===`right`?1:-1)+a.length)%a.length]}this.save(),d.playing===e&&d.retune(b(n),l.shift(n.rate,n.ref))}tcg_key(e,t){if(t===`spk`&&e>100){this.spk(e);return}let n=this.s.tcg[e-1];if(this.s.sel=e,this.page!==`warn`&&(this.page=`tcg`),t===`run`)l.setActive(n.rate,n.ref,!l.active(n.rate,n.ref));else if(t===`spk`){this.spk(e);return}else this.step(e,t);this.save(),this.render()}spk(e){if(d.playing===e)d.stop(),this.armed=0,this.page=`tcg`;else if(this.armed===e&&performance.now()-this.armedAt<6e3){if(this.armed=0,this.page=e>100?`status`:`tcg`,e>100){d.play(e,c[0],0,e-100);return}let t=this.s.tcg[e-1];d.play(e,b(t),l.shift(t.rate,t.ref))}else this.armed=e,this.armedAt=performance.now(),this.page=`warn`,this.render(),setTimeout(()=>{this.armed===e&&performance.now()-this.armedAt>=5900&&(this.armed=0,this.page===`warn`&&(this.page=`tcg`),this.render())},6e3)}front_key(e){let t=this.s.sel;if(e===`f1`||e===`esc`)this.page=`status`,e===`esc`&&(this.s.sel=0),this.armed=0;else if(e===`f2`)this.page=t?`tcg`:`status`;else if(e===`left`||e===`right`)this.s.sel=((t||(e===`right`?0:1))+(e===`right`?1:-1)+7)%8+1,this.page=`tcg`;else if(!t)this.s.sel=1,this.page=`tcg`;else if(e===`up`||e===`down`)this.step(t,e),this.page=`tcg`;else if(e===`ok`){let e=this.s.tcg[t-1];l.online&&!S(e)&&l.setActive(e.rate,e.ref,!l.active(e.rate,e.ref)),this.page=`tcg`}this.save(),this.render()}lcd(){let e=l.state,t=new Date;if(this.page===`warn`)return this.armed>100?[`${this.armed-100}PPS TO SPEAKERS`,`SHARP CLICKS`,`TURN VOLUME DOWN`,`${this.armed-100}PPS AGAIN: PLAY`]:[`LTC TO SPEAKERS`,`LOUD HARSH BUZZ`,`TURN VOLUME DOWN`,`SPK AGAIN: TCG ${this.armed}`];let n=this.s.sel;if(this.page===`tcg`&&n){let e=this.s.tcg[n-1],t=b(e);return[`${t.model} TCG ${n} ${g.find(e=>e.kind===`tcg`&&e.n===n).id}`,`${t.name} ${m[e.ref]}`,`RUN ${C(e)?`ON`:l.online?`OFF`:`NO TAP`}${d.playing===n?` SPK`:``}`,s(t,x(l.shift(e.rate,e.ref)))]}let r=t.getUTCFullYear();return[l.online?this.nrc(0).primary?`REF: NRC 1 CLK1`:this.nrc(1).primary?`REF: NRC 2 CLK2`:this.ntp?`REF: NOT NRC`:`REF: ...`:`REF: NO TAP`,`NTP: ${e?.ntp.synchronized?`${j(this.ntp?.status?.offset)} MS`:`NOT SYNC`}`,`${p(t.getUTCDate())} ${T[t.getUTCMonth()]} ${r}|${r-1967}`,`UTC ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}:${p(t.getUTCSeconds())}`]}put(t,n,r,i){if(!t)return;let a=`${n}|${i}`;this.painted.get(t)!==a&&(this.painted.set(t,a),e(t,n,r,i))}paint(){let e=e=>this.el.querySelector(e);this.page===`warn`&&performance.now()-this.armedAt>6e3&&(this.page=`tcg`);let t=Math.floor(performance.now()/400)%2==0;this.lcd().forEach((n,r)=>this.put(e(`[data-ims-lcd="${r}"]`),this.page===`warn`&&!t?``:n,16,`black`));let n=e=>new Date(e*1e3).toISOString().slice(11,19);[0,1].forEach(t=>{let r=this.nrc(t),i=r.probe;(this.ntp?i?i.state===`standby`?[r.primary?`PRIMARY`:`STANDBY`,j(i.offset),j(i.delay).replace(`+`,``),`STRATUM ${i.stratum??`-`}`,i.t?n(i.t):`-`]:[String(i.state).toUpperCase(),i.address??``,``,``,``]:[r.primary?`PRIMARY`:`ASKING`,``,``,``,``]:[`NO TAP`,``,``,``,``]).forEach((n,i)=>this.put(e(`[data-ims-clk="${t}:${i}"]`),n,10,r.primary?`green`:`red`))}),this.clocks().slice(0,4).forEach((t,n)=>{let r=String(t.clock_identity??``).replace(/-/g,``);[r.slice(0,6),r.slice(-6),`D ${t.domain??`-`}`,`CL ${t.clock_class??`-`}`,M(t.ptp_offset?.ptp_minus_ntp_ns)].forEach((r,i)=>this.put(e(`[data-ims-ptp="${n}:${i}"]`),t.gone?i?``:`GONE`:r,6,t.gone?`red`:`green`))});for(let t=this.clocks().length;t<4;t++)[0,1,2,3,4].forEach(n=>this.put(e(`[data-ims-ptp="${t}:${n}"]`),n?``:this.ptp?`NO PTP`:`NO TAP`,6,`red`));[l.state?.reader,l.state?.reader2].forEach((t,n)=>this.put(e(`[data-ims-rx="${n}"]`),t?.locked&&t.tc?t.tc:t?.source?`NO LOCK`:`PICK ONE`,11,t?.locked?`green`:`red`));let r=i(l.state?.compare);this.put(e(`[data-ims-cmp="f"]`),r.f,11,l.state?.compare?.locked?`green`:`red`),this.put(e(`[data-ims-cmp="ms"]`),r.ms,11,`green`),this.s.tcg.forEach((t,n)=>{let r=n+1,i=b(t),a=h[t.ref],o=C(t)||d.playing===r?s(i,x(l.shift(t.rate,t.ref))):`--:--:--:--`,c=i.name.replace(` DF`,`D`);this.put(e(`[data-ims-tc="${r}:0"]`),c,6,a),this.put(e(`[data-ims-tc="${r}:1"]`),m[t.ref],6,a),this.put(e(`[data-ims-tc="${r}:2"]`),o.slice(0,5),6,a),this.put(e(`[data-ims-tc="${r}:3"]`),o.slice(6),6,a)}),this.el.querySelectorAll(`.ims-spk.armed`).forEach(e=>e.classList.toggle(`blink`,t))}apiOf(e){if(!this.el.contains(e))return null;let t=e.closest(`[data-ims-key="run"]`);if(!t)return null;let n=+t.dataset.imsN,r=this.s.tcg[n-1];return{module:`TCG ${n} LTC generator`,does:`LTC ${b(r).name} ${m[r.ref]} on wbs-ltc-${r.rate}-${r.ref}`,control:`RUN`,value:C(r)?`ON`:`OFF`,range:`on / off`,method:`POST`,path:`/api/ltc`,body:{key:r.rate,ref:r.ref,active:!C(r)},read:`/api/ltc → .rates[key=${r.rate}].gens[ref=${r.ref}].active`}}};export{P as ImsView};