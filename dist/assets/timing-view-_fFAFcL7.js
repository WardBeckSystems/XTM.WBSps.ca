/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{nn as e}from"./pg-fader-F8w-e_8S.js";import{s as t}from"./dot-name-EdC1gGBD.js";import{i as n,n as r}from"./tap-base-BcqIn-s3.js";var i=e=>{let t=Math.abs(e),n=e<0?`−`:`+`;return t<1e3?`${n}${t.toFixed(0)} ns`:t<1e6?`${n}${(t/1e3).toFixed(2)} µs`:t<1e9?`${n}${(t/1e6).toFixed(3)} ms`:`${n}${(t/1e9).toFixed(3)} s`};function a(e,t,n){if(!e)return;let r=devicePixelRatio,a=e.width=Math.max(120,Math.round(e.clientWidth*r)),o=e.height=Math.round(64*r),s=e.getContext(`2d`);if(!s)return;let c=getComputedStyle(e),l=c.getPropertyValue(`--tm-c`).trim()||c.getPropertyValue(`--pg-clock`).trim()||`#b45309`,u=c.getPropertyValue(`--pg-lane-line`).trim()||`#8c897b`,d=c.getPropertyValue(`--pg-sub`).trim()||`#8c897b`,f=n?t.reduce((e,t)=>e+t.v,0)/t.length:0,p=t.map(e=>e.v-f),m=p.map(Math.abs).sort((e,t)=>e-t),h=m[Math.min(m.length-1,Math.floor(m.length*.95))]||1,g=1;for(;g<h;)g*=g.toString()[0]===`2`?2.5:2;let _=Array(21).fill(0);for(let e of p)_[Math.max(0,Math.min(20,Math.round(e/g*10)+10))]++;let v=Math.max(..._),y=o-11*r-2*r,b=a/21;s.clearRect(0,0,a,o),s.fillStyle=l,_.forEach((e,t)=>{if(!e)return;let n=Math.max(r,e/v*(y-2*r));s.fillRect(t*b+r,y-n,b-2*r,n)}),s.strokeStyle=u,s.lineWidth=r,s.beginPath(),s.moveTo(0,y+.5),s.lineTo(a,y+.5),s.stroke(),s.setLineDash([3*r,3*r]),s.beginPath(),s.moveTo(a/2,0),s.lineTo(a/2,y),s.stroke(),s.setLineDash([]),s.fillStyle=d,s.font=`${9*r}px monospace`,s.textBaseline=`bottom`;let x=e=>i(e).replace(/(\.\d*?)0+ /,`$1 `).replace(`. `,` `);s.textAlign=`left`,s.fillText(x(-g),0,o),s.textAlign=`center`,s.fillText(n?`mean`:`0`,a/2,o),s.textAlign=`right`,s.fillText(x(g),a,o)}function o(e,t){if(!e)return;let n=e.width=Math.max(120,Math.round(e.clientWidth*devicePixelRatio)),r=e.height=Math.round(54*devicePixelRatio),i=e.getContext(`2d`);if(!i)return;let a=getComputedStyle(e),o=a.getPropertyValue(`--tm-c`).trim()||a.getPropertyValue(`--pg-clock`).trim()||`#b45309`,s=a.getPropertyValue(`--pg-lane-line`).trim()||`#8c897b`,c=Math.min(...t.map(e=>e.v)),l=Math.max(...t.map(e=>e.v));l-c<1&&(--c,l+=1);let u=(l-c)*.1;c-=u,l+=u;let d=t[0].t,f=Math.max(t[t.length-1].t,d+1),p=e=>(e-d)/(f-d)*(n-2)+1,m=e=>r-2-(e-c)/(l-c)*(r-4);i.clearRect(0,0,n,r),c<0&&l>0&&(i.strokeStyle=s,i.lineWidth=1,i.setLineDash([3,3]),i.beginPath(),i.moveTo(0,m(0)),i.lineTo(n,m(0)),i.stroke(),i.setLineDash([])),i.strokeStyle=o,i.lineWidth=1.5*devicePixelRatio,i.beginPath(),t.forEach((e,t)=>t?i.lineTo(p(e.t),m(e.v)):i.moveTo(p(e.t),m(e.v))),i.stroke()}var s=8,c=(e,n=s)=>t(String(e??`-`).replace(/[—–]/g,`-`).replace(/µ/g,`u`),n,`tm-dm`),l=15,u=``,d={ns:1e-9,us:1e-6,µs:1e-6,ms:.001,s:1,ppm:1},f=(e,t)=>{let n=/^\s*([+\-−]?)\s*([\d.]+)\s*(ns|us|µs|ms|s|ppm)?\s*$/.exec(String(e??``));if(!n)return e==null||e===``?`-`:String(e);let r=+n[2]*(d[n[3]??t]??1)/d[t],i=t===`ms`?3:t===`s`?1:3;return`${n[1]===`−`?`-`:n[1]}${r.toFixed(i)}`},p=e=>S(e).replace(/ (ms|s|ppm)$/,` <i class="tm-unit">$1</i>`),m={"data-rack-break":`page`,"data-rack-group":`ptp`,"data-rack-group-name":`PTP`},h=Object.entries(m).map(([e,t])=>`${e}="${t}"`).join(` `),g=n(),_=2e3,v=1e4,y=300,b=/[0-9A-F]{2}(?:-[0-9A-F]{2}){7}/i,x=`https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest`,S=e=>String(e??``).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),C={_DFLT:0,_ALT1:1,_ALT2:2,_ALT3:3},w=e=>e.version===1?C[e.domain]??e.domain:e.domain,T=e=>`${e.version===1?`PTPv1`:`PTPv2`} domain ${w(e)}`,E=e=>e.interface||``,D=e=>new Date(e*1e3).toLocaleTimeString([],{hour12:!1}),O=class t{el;unwatch=null;online=!1;ptp=null;seenClocks=new Map;fixEl=null;fixDismissed=new Set;opts={ntp:!0,events:!0};ntp=null;ntpAt=0;offsets=new Map;hues=new Map;constructor(e){this.el=e}shade(e){let t=String(e??``).toUpperCase();if(!t)return``;let n=this.hues.get(t);return n===void 0&&(n=Math.round((this.hues.size*137.508+18)%360),this.hues.set(t,n)),` style="--tm-hue:${n}"`}learnShades(e){[...new Set(e.map(e=>String(e??``).toUpperCase()).filter(Boolean))].sort().forEach(e=>this.shade(e))}build(){let t=(e,t,n)=>`<section class="wbs-mod tm-mod ${e}"${e===`tm-mod-events`?` ${h}`:``}><div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">${t}</div>${n}</section>`;return this.el.innerHTML=`
      <div class="wbs-bay tm-timing">
        <!-- Only modules (docs/MODULE-CONTRACT.md): an NTP-RX per server and the NTP CHANGEOVER, then a rack of their own (user, 2026-12-08: "split ptp and
             NTP into 2 racks"): a PTP-RX per clock (its PTP − NTP at its foot) and the event log.
             No PTP table: every clock is its PTP-RX (user, 2026-12-07: "seems to all be there in the PTP-RX") -->
        <span id="tmStatus" hidden></span>
        <div class="tm-rx-set" id="tmNtpRx"></div>
        <div class="tm-rx-set" id="tmNtp"></div>
        <div class="tm-rx-set" id="tmRx"></div>
        ${t(`tm-mod-events`,`EVENTS`,`<div id="tmEvents"></div>`)}
      </div>`,this.el.addEventListener(`click`,e=>{let t=e.target;t.closest(`[data-fix-open]`)&&this.syncFix(!0),t.closest(`[data-ntp-fix]`)&&this.ntp?.fix&&this.showFix(this.ntp.fix,`ntp`,this.ntp.nrc?`This closes by itself once timesyncd polls every 45 s.`:`This closes by itself once the clock takes its time from the NRC.`)}),this.unwatch=e(this.el,_,()=>this.poll()),this}destroy(){this.unwatch?.(),this.unwatch=null,this.closeFix()}fixKey(e){return`${e.title}|${(e.options??[]).map(e=>e.command).join(`|`)}`}closeFix(){this.fixEl?.remove(),this.fixEl=null}syncFix(e=!1){if(this.fixEl?.dataset.src===`ntp`){this.ntp?.fix||this.closeFix();return}let t=this.online?this.ptp?.fix:null;if(!t)return this.closeFix();this.fixEl?.dataset.key===this.fixKey(t)||!e&&this.fixDismissed.has(this.fixKey(t))||this.showFix(t,`ptp`,`This closes by itself once the TAP can hear the clocks.`)}showFix(e,t,n){let r=this.fixKey(e);this.closeFix();let i=document.createElement(`div`);i.className=`pg-fix-backdrop`,i.dataset.key=r,i.dataset.src=t,i.innerHTML=`
      <div class="pg-fix" role="dialog" aria-modal="true" aria-labelledby="tmFixTitle">
        <div class="pg-fix-kicker">Timing · ${t.toUpperCase()}</div>
        <h3 id="tmFixTitle">${S(e.title)}</h3>
        <p class="pg-fix-why">${S(e.why)}</p>
        ${(e.options??[]).map((e,t)=>`
          <div class="pg-fix-opt">
            <div class="pg-fix-opt-head"><b>${S(e.label)}</b>${e.note?`<span>${S(e.note)}</span>`:``}</div>
            <div class="pg-fix-cmd"><code>${S(e.command)}</code><button type="button" data-fix-copy="${t}">Copy</button></div>
          </div>`).join(``)}
        <p class="pg-fix-how">Paste it into a terminal and press Enter (it asks for your password).
          ${S(n)}</p>
        <div class="pg-fix-actions"><button type="button" data-fix-dismiss>Not now</button></div>
      </div>`,i.addEventListener(`click`,t=>{let n=t.target,a=n.closest(`[data-fix-copy]`);if(a){let t=e.options[Number(a.dataset.fixCopy)]?.command??``;navigator.clipboard?.writeText(t).then(()=>{a.textContent=`Copied`,setTimeout(()=>a.textContent=`Copy`,1500)})}else(n.closest(`[data-fix-dismiss]`)||n===i)&&(this.fixDismissed.add(r),this.closeFix())}),document.body.appendChild(i),this.fixEl=i}async poll(){try{let e=await fetch(`${g}/api/aoip/multicast`,{cache:`no-store`});if(!e.ok)throw Error(String(e.status));this.ptp=(await e.json())?.ptp??{},this.online=!0}catch{this.online=!1,this.ptp=this.ptp??{}}if(this.online&&this.opts.ntp&&performance.now()-this.ntpAt>v){this.ntpAt=performance.now();try{let e=await fetch(`${g}/api/ntp`,{cache:`no-store`});this.ntp=e.ok?await e.json():null}catch{this.ntp=null}}this.recordOffsets(),this.draw(),this.drawEvents(),this.drawNtp(),this.el.offsetParent&&this.syncFix()}static clockKey(e){return`${E(e)} · ${e.network} · ${T(e)} · ${e.clock_identity}`}recordOffsets(){let e=Date.now()/1e3;for(let n of this.ptp?.clocks??[]){let r=n.ptp_offset?.ptp_minus_ntp_ns;if(typeof r!=`number`)continue;let i=t.clockKey(n),a=this.offsets.get(i)??[];a.push({t:e,v:r}),a.length>y&&a.shift(),this.offsets.set(i,a)}}offsetHtml(e,n){let r=this.offsets.get(t.clockKey(e));if(e.gone||!r||r.length<2)return``;let a=e.ptp_offset??{};return`
          <div class="tm-rx-off" title="PTP − NTP: this clock's time minus this machine's NTP clock, plus a few µs of network delay${a.utc_offset_applied?``:`
TAI→UTC offset not announced: the figure includes it`}">
            <div class="tm-rx-off-val">${c(i(r[r.length-1].v))}${a.spread_ns==null?``:c(`± ${i(a.spread_ns).slice(1)}`)}</div>
            <canvas class="tm-off-plot" data-off-plot="${n}" height="54"></canvas>
            <canvas class="tm-off-hist" data-off-hist="${n}" height="64" title="How often each offset came up (the last 10 minutes): 0 in the middle, − left, + right${a.ptp_timescale===!1?`
This clock is not on the PTP timescale: offsets about its own mean`:``}"></canvas>
          </div>`}drawEvents(){let e=this.el.querySelector(`#tmEvents`);if(!e)return;let t=this.ptp?.events??[];e.innerHTML=!this.opts.events||!t.length?``:`
      <div class="tm-head">PTP EVENTS</div>
      <div class="tm-events">${t.slice(-60).reverse().map(e=>`
        <div class="tm-ev tm-ev-${S(e.kind)} tm-shade"${this.shade(e.identity??b.exec(String(e.text??``))?.[0])}><span class="tm-ev-t">${D(e.t)}</span><b>${S(e.kind)}</b> ${S(e.text)}</div>`).join(``)}
      </div>`}static ntpServers(e){let t=e?.servers??{},n=[],r=(e,t)=>(Array.isArray(e)?e:[]).forEach(e=>{n.some(t=>t.name===e)||n.push({name:e,role:t(n.length)})});for(let e of[`system`,`link`,`runtime`,`sources`])r(t[e],e=>`NTP ${e+1}`);return r(t.fallback,()=>`FALLBACK`),n}static ntpInUse(e){return String(e?.status?.server_name??``)}drawNtp(){let e=this.el.querySelector(`#tmNtp`);if(!e)return;let n=this.ntp;if(this.drawNtpRx(n),!this.opts.ntp||!n){e.innerHTML=``;return}let r=(e,t,n=``)=>`<div class="tm-rx-row"${n?` title="${S(n)}"`:``}><span>${p(e)}</span>${c(t,l)}</div>`,i=t.ntpInUse(n),a=t.ntpServers(n);e.innerHTML=`
      <section class="wbs-mod tm-rx tm-ntp" ${u} title="NTP changeover: the servers in the order the clock falls back through, the one it is on lit">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>NTP</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp tm-rx-heard${n.synchronized?` on`:``}"><i></i>SYNC</span>
            <span class="tm-rx-lamp${n.nrc?` on`:``}" title="Time from the NRC (National Research Council Canada)"><i></i>NRC</span>
          </div>
          <div class="tm-rx-id">${c(n.daemon??`—`,l)}</div>
          <div class="tm-co">${a.map(e=>`
            <div class="tm-co-row${e.name===i?` on`:``}" title="${S(`${e.role}: ${e.name}${e.name===i?` (in use)`:``}`)}"><i></i><span>${S(e.role)}</span>${c(e.name,l)}</div>`).join(``)}
          </div>
          ${r(`poll min s`,f(n.poll_min,`s`))}${r(`poll max s`,f(n.poll_max,`s`))}${r(`root dist. max s`,f(n.root_distance_max,`s`))}
          ${r(`zone`,n.timezone)}
          ${(n.config??[]).map(e=>r(`file`,String(e.file??``).split(`/`).pop(),`${e.file}\n${(e.lines??[]).join(`
`)||`(defaults: nothing set)`}`)).join(``)}
          ${n.fix?`<button type="button" class="wbs-key tm-ntp-fix" data-ntp-fix title="${S(n.fix.title)}">${n.nrc?`POLL 45 s`:`USE NRC`}</button>`:``}
        </div>
        <div class="wbs-mod-does">CHANGEOVER</div>
      </section>`}drawNtpRx(e){let n=this.el.querySelector(`#tmNtpRx`);if(!n)return;if(!e){n.innerHTML=``;return}let r=e.status??{},i=(e.receipts??[])[0]??{},a=t.ntpInUse(e),o=(e,t)=>`<div class="tm-rx-row"><span>${p(e)}</span>${c(t,l)}</div>`,s=e=>f(e,`ms`),d=e=>e?e.state===`standby`?`${o(`state`,`standby`)}${o(`address`,e.address)}${o(`stratum`,e.stratum)}${o(`offset ms`,s(e.offset))}${o(`delay ms`,s(e.delay))}${o(`root dist. ms`,s(e.root_distance))}${o(`leap`,e.leap)}${o(`ref id`,e.refid)}${o(`received`,e.t?D(e.t):`—`)}`:`${o(`state`,e.state)}${e.address?o(`address`,e.address):``}`:o(`state`,`standby`),m=t.ntpServers(e);!m.some(e=>e.name===a)&&(a||r.server)&&(m=[{name:a||r.server,role:`IN USE`},...m]);let h=e=>e.name===(a||r.server);n.innerHTML=m.map(t=>{let n=h(t);return`
      <section class="wbs-mod tm-rx tm-rx-ntp${n?``:` tm-standby`}" ${u}${t===m[0]?` data-rack-group="ntp" data-rack-group-name="NTP"`:``} title="${S(`NTP-RX: ${t.name} (${t.role})${n?`, the server this machine takes its time from`:`, standing by`}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>NTP-RX</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp tm-rx-heard${n&&e.synchronized?` on`:``}"><i></i>IN USE</span>
          </div>
          <div class="tm-rx-id">${c(t.name,l)}</div>
          ${n?`${(r.server??i.server)===t.name?``:o(`address`,r.server??i.server)}${o(`stratum`,r.stratum??i.stratum)}${o(`offset ms`,s(r.offset??i.offset))}${o(`delay ms`,s(r.delay??i.delay))}
          ${o(`jitter ms`,s(r.jitter??i.jitter))}${o(`poll s`,f(r.poll_interval??i.poll,`s`))}${o(`root dist. ms`,s(r.root_distance))}
          ${o(`frequency ppm`,f(r.frequency,`ppm`))}${o(`leap`,r.leap)}
          ${o(`received`,i.t?i.first?`earlier`:D(i.t):`—`)}`:d(e.probes?.[t.name])}
        </div>
        <div class="wbs-mod-does">${S(t.role)}</div>
      </section>`}).join(``)}draw(){let e=this.el.querySelector(`#tmStatus`);if(!e)return;let n=this.ptp||{},i=(e,t)=>e.localeCompare(t,void 0,{numeric:!0,sensitivity:`base`}),a=(e,t,n)=>{let r=new Set;for(let i of t){let t=n(i);r.add(t),e.set(t,i)}return[...e].map(([e,t])=>r.has(e)?t:{...t,gone:!0})},o=t.clockKey,s=a(this.seenClocks,n.clocks??[],o);this.learnShades(s.map(e=>e.clock_identity));let c=this.online&&n.listening&&!s.length,l=this.online&&n.listening?c?`off`:`on`:`err`,u=n.mode===`passive`?`MQTT · ${n.source||`apk-ptp`}`:n.mode===`apk-ptp`?`apk-ptp`:`224.0.1.129`,d=!r()&&(!this.online||n.mode===`passive`),f=this.online?n.listening?c?``:`${u} · ${s.length} clock${s.length===1?``:`s`}${n.error?` · ${n.error}`:``}`:n.error||`PTP listener not running`:`TAP offline`,p=s.slice().sort((e,t)=>i(o(e),o(t)));e.innerHTML=`<span class="pg-chip pg-chip-${l}"><i></i>PTP</span><span class="pg-iface">${S(f)}${d?`${f?` · `:``}<a href="${x}" target="_blank" rel="noopener">${this.online?`update`:`download`} the Ward-Beck Audio Tap</a> to hear PTP clocks`:``}</span>${n.fix&&this.online?`<button type="button" class="pg-fix-open" data-fix-open>Fix…</button>`:``}`,this.drawRx(p)}drawRx(e){let n=this.el.querySelector(`#tmRx`);if(!n)return;let r=(e,t,n=!1)=>`<div class="tm-rx-row"><span>${e}</span>${c(t)}</div>`,i=this.el.querySelector(`.tm-mod-events`);for(let[t,n]of Object.entries(m))e.length?i?.removeAttribute(t):i?.setAttribute(t,n);n.innerHTML=e.map((e,t)=>{let n=String(e.clock_identity??``),i=!e.gone&&e.online!==!1;return`
      <section class="wbs-mod tm-rx tm-shade${i?``:` tm-gone`}"${t?``:` ${h}`}${this.shade(n)} title="${S(`PTP-RX: clock ${n}${e.vendor?` (${e.vendor})`:``} on ${T(e)}${E(e)?`, port ${E(e)}`:``}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>PTP-RX</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp${e.is_grandmaster&&i?` on`:``}"><i></i>GM</span>
            <span class="tm-rx-lamp tm-rx-heard${i?` on`:``}"><i></i>HEARD</span>
          </div>
          <div class="tm-rx-id">${c(n.slice(0,11),11)}${c(n.slice(12),11)}</div>
          ${r(`vendor`,e.vendor||`—`)}${r(`PTP`,T(e))}${r(`network`,e.network)}${r(`port`,E(e)||`—`,!0)}
          ${r(`P1 / P2`,`${e.priority1??`—`} / ${e.priority2??`—`}`)}${r(`class`,e.clock_class??`—`)}${r(`accuracy`,e.clock_accuracy||`—`)}
          ${r(`source`,e.time_source||`—`)}${r(`health`,e.sync_health||`—`)}
          ${r(`seen`,e.gone?`gone`:e.last_seen_text||(e.age_s==null?`—`:`${Math.round(e.age_s)} s ago`))}
          ${this.offsetHtml(e,t)}
        </div>
        <div class="wbs-mod-does">PTP-RX</div>
      </section>`}).join(``),e.forEach((e,r)=>{let i=this.offsets.get(t.clockKey(e));!i||i.length<2||(o(n.querySelector(`[data-off-plot="${r}"]`),i),a(n.querySelector(`[data-off-hist="${r}"]`),i,e.ptp_offset?.ptp_timescale===!1))})}};export{O as TimingView};