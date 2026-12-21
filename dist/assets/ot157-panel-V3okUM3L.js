/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{t as e}from"./sine-Ch3Pmgen.js";import{l as t}from"./visible-loop-BxwTT-uT.js";import{a as n,c as r,d as i,i as a,n as o,o as s,s as c,t as l}from"./mccurdy-panel-parts-DgFfaCi5.js";var u=[[10,`×10`],[100,`×100`],[1e3,`×1K`]],d=90,f=2,p=20,m=[2,3,4,5,10,15,20],h=[-50,-40,-30,-20,-10,0,4,8,14,18],g=new Set([-50,-30,-20,-10,0,4,8,14,18]),_=1,v=-18,y=-20,b=20,x={left:96,top:318,width:40,height:96},S=`xtm.mccurdy.m446`,C=()=>{let e={range:1,dial:w(10),level:h.indexOf(0),trim:0};try{return{...e,...JSON.parse(localStorage.getItem(S)??`{}`)}}catch{return e}};function w(e){return Math.log(e/f)/Math.log(p/f)}var T=e=>f*(p/f)**+e,E=e=>T(e.dial)*u[e.range][0],D=e=>h[e.level]+e.trim,O=e=>e>=1e3?`${(e/1e3).toFixed(e>=1e4?1:2)} kHz`:`${Math.round(e)} Hz`,k=e=>`${e>0?`+`:e<0?`−`:``}${Math.abs(e).toFixed(+!Number.isInteger(e))} dBu`,A=class{context=null;sine=null;gain=null;analyser=null;samples=new Float32Array(1024);on=!1;set(t,n){if(this.on=t,t&&!this.context){try{this.context=new AudioContext({latencyHint:`interactive`})}catch{this.on=!1;return}this.gain=this.context.createGain(),this.gain.gain.value=0,this.analyser=this.context.createAnalyser(),this.analyser.fftSize=1024,this.gain.connect(this.analyser).connect(this.context.destination),this.sine=e(this.context,this.gain,E(n))}t&&this.context?.resume().catch(()=>{}),this.apply(n)}apply(e){if(!this.context||!this.sine||!this.gain)return;let t=this.context.currentTime;this.sine.frequency.setTargetAtTime(E(e),t,.01);let n=this.on?10**((D(e)+v)/20):0;this.gain.gain.setTargetAtTime(n,t,.015)}sentDbu(){if(!this.analyser||!this.on)return-1/0;this.analyser.getFloatTimeDomainData(this.samples);let e=0;for(let t of this.samples){let n=Math.abs(t);n>e&&(e=n)}return e>1e-6?20*Math.log10(e)-v:-1/0}},j=(e,t,n,r=9,i=`middle`)=>`<text x="${e}" y="${t}" text-anchor="${i}" font-size="${r}" class="mc-silk">${o(n)}</text>`,M=(e,t)=>`<g aria-hidden="true"><circle cx="${e}" cy="${t}" r="6" fill="#c9ccd0" stroke="#5c6065"/><path d="M${e-4} ${t}H${e+4}" stroke="#4a4d52" stroke-width="1.4"/></g>`;function N(){let e=u.map(([,e],t)=>{let[n,r]=c(80,74,34,a(t/(u.length-1),d));return j(n,r+3,e,9)}).join(``),t=m.map(e=>{let[t,n]=c(80,150,34,a(w(e)));return j(t,n+3.5,String(e),9)}).join(``),i=h.map((e,t)=>{if(!g.has(e))return``;let[n,r]=c(80,252,34,a(t/(h.length-1)));return j(n,r+3.5,e>0?`+${e}`:String(Math.abs(e)),8.5)}).join(``),o=[-20,-10,0,10,20].map(e=>{let t=P(e);return`<path d="M${x.left+2} ${t}H${x.left+11}" stroke="#222" stroke-width="1"/><text x="${x.left+14}" y="${t+2.6}" font-size="7" class="mc-meter-text">${e>0?`+${e}`:e}</text>`}).join(``);return`<svg class="mc-ot-face" viewBox="0 0 160 520" preserveAspectRatio="xMidYMid meet" role="group" aria-label="McCurdy OT157 front">
    ${n(`mc446`)}
    <defs><linearGradient id="mc446-glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9dcd6"/><stop offset="0.5" stop-color="#fbfbf7"/><stop offset="1" stop-color="#cfd2cc"/></linearGradient></defs>
    ${M(80,12)}
    ${e}
    ${r(`mc446`,`range`,`RANGE`,80,74,20,`white`)}
    ${t}
    ${r(`mc446`,`frequency`,`FREQUENCY`,80,150,21,`black`)}
    ${j(80,198,`FREQUENCY`,10)}
    <path d="M14 205H146" stroke="#f2f2ee" stroke-width="1.6"/>
    ${i}
    ${r(`mc446`,`level`,`OUTPUT LEVEL`,80,252,21,`white`)}
    ${j(80,300,`OUTPUT  LEVEL`,10)}
    ${r(`mc446`,`trim`,`TRIM`,46,334,12,`white`)}
    ${j(46,360,`TRIM`,9)}
    <g class="mc-ot-toggle" data-mc-toggle role="switch" tabindex="0" aria-label="ON / OFF" aria-checked="false" style="cursor:pointer">
      <rect x="22" y="364" width="48" height="58" fill="transparent"/>
      ${j(46,376,`ON`,8)}
      <circle cx="46" cy="393" r="8" fill="#b9bcc0" stroke="#55585c"/>
      <circle cx="46" cy="393" r="4.4" fill="#2a2b2e"/>
      <path class="mc-ot-bat" d="M46 393L46 381" stroke="#e6e7ea" stroke-width="3.4" stroke-linecap="round"/>
      ${j(46,418,`OFF`,8)}
    </g>
    <rect x="${x.left-3}" y="${x.top-3}" width="${x.width+6}" height="${x.height+6}" rx="3" fill="#2a2a2c" stroke="#6b6b6e"/>
    <rect x="${x.left}" y="${x.top}" width="${x.width}" height="${x.height}" rx="2" fill="url(#mc446-glass)"/>
    ${o}
    <path class="mc-ot-needle" data-mc-needle d="M${x.left+1} 0H${x.left+x.width-1}" stroke="#111" stroke-width="2.2" transform="translate(0 ${P(y)})"/>
    ${j(52,472,`OT157`,11)}
    ${s(110,468,36,`#ffffff`,`#111111`)}
    ${M(80,506)}
  </svg>`}function P(e){let t=(Math.max(y,Math.min(b,e))-y)/40;return Math.round((x.top+x.height-6-t*(x.height-12))*10)/10}function F(e){e.insertAdjacentHTML(`beforeend`,`<section class="wbs-mod mc-ot157" data-mc-model="M446" aria-label="M446 McCURDY OT157 multi-frequency oscillator" title="M446 McCURDY OT157: RANGE × FREQUENCY = 20 Hz … 20 kHz; OUTPUT LEVEL −50 … +18 dBu (0 dBu = −18 dBFS), TRIM ±1 dB; ON / OFF plays it on this computer">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="OT157">M446</span></div>
    <div class="mc-ot-well">${N()}</div>
    <div class="wbs-mod-does">OSCILLATOR</div>
  </section>`);let n=e.lastElementChild,r=C(),a=new A,o=()=>{try{localStorage.setItem(S,JSON.stringify(r))}catch{}},s=()=>{i(n,`range`,r.range/(u.length-1),u[r.range][1],d),i(n,`frequency`,r.dial,`${T(r.dial).toFixed(2)} (${O(E(r))})`),i(n,`level`,r.level/(h.length-1),k(h[r.level])),i(n,`trim`,(r.trim+_)/2,`${r.trim>=0?`+`:`−`}${Math.abs(r.trim).toFixed(2)} dB`);let e=n.querySelector(`[data-mc-toggle]`);e?.setAttribute(`aria-checked`,String(a.on)),e?.querySelector(`.mc-ot-bat`)?.setAttribute(`d`,a.on?`M46 393L46 381`:`M46 393L46 405`),n.title=`M446 McCURDY OT157: ${O(E(r))} at ${k(D(r))} (${(D(r)+v).toFixed(1)} dBFS), ${a.on?`ON, playing on this computer`:`OFF`}`},c=()=>{o(),a.apply(r),s()};l(n,e=>{if(e===`range`)return{steps:u.length,now:()=>r.range,turn:e=>{r.range=Math.round(e),c()}};if(e===`level`)return{steps:h.length,now:()=>r.level,turn:e=>{r.level=Math.round(e),c()}};if(e===`frequency`)return{now:()=>r.dial,turn:e=>{r.dial=Math.max(0,Math.min(1,e)),c()}};if(e===`trim`)return{now:()=>(r.trim+_)/2,turn:e=>{r.trim=Math.round((e*2-1)*_*20)/20,c()}}});let f=()=>{a.set(!a.on,r),s()};n.addEventListener(`click`,e=>{e.target.closest(`[data-mc-toggle]`)&&f()}),n.addEventListener(`keydown`,e=>{(e.key===`Enter`||e.key===` `)&&e.target.closest(`[data-mc-toggle]`)&&(e.preventDefault(),f())}),s();let p=n.querySelector(`[data-mc-needle]`),m=-22;t(n,()=>{let e=a.sentDbu();m+=((Number.isFinite(e)?e:-22)-m)*.25;let t=`translate(0 ${P(m)})`;p&&p.getAttribute(`transform`)!==t&&p.setAttribute(`transform`,t)})}export{F as mountOt157};