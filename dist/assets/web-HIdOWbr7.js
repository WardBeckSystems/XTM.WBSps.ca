/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{At as e,Mt as t,Nt as n,ht as r,kt as i,vt as a}from"./looks-CVd6UJNd.js";import{l as o,r as s}from"./visible-loop-DzxmXXIc.js";import{a as c}from"./main-D4Fv4ja1.js";import{t as l}from"./timer-DKAQ3b6g.js";import{U57Face as u}from"./web-X9xx_1aN.js";import{v as d,y as f}from"./lower-unit-switcher-h8zcyDSX.js";var p=[`local`,`UTC`,`America/Toronto`,`America/New_York`,`America/Chicago`,`America/Denver`,`America/Los_Angeles`,`America/Halifax`,`America/St_Johns`,`America/Sao_Paulo`,`Europe/London`,`Europe/Paris`,`Europe/Berlin`,`Europe/Moscow`,`Africa/Johannesburg`,`Asia/Dubai`,`Asia/Kolkata`,`Asia/Singapore`,`Asia/Hong_Kong`,`Asia/Shanghai`,`Asia/Tokyo`,`Australia/Sydney`],m=e=>e===`local`?`LOCAL`:e===`UTC`?`UTC`:(e.split(`/`).pop()??e).replace(/_/g,` `).toUpperCase(),h=e=>`xtm.clock.${e}.zone`;function g(e,t=`local`){try{let t=localStorage.getItem(h(e));if(t&&p.includes(t))return t}catch{}return t}function ee(e,t=`local`){let n=p[(p.indexOf(g(e,t))+1)%p.length];try{localStorage.setItem(h(e),n)}catch{}return te.delete(n),n}var te=new Map;function ne(e,t){let n=te.get(e);if(n&&t-n.at<3e4)return n;let r=e===`local`?void 0:e,i=-new Date(t).getTimezoneOffset()*6e4,a=``;try{let e=new Intl.DateTimeFormat(`en-US`,{timeZone:r,hourCycle:`h23`,year:`numeric`,month:`numeric`,day:`numeric`,hour:`numeric`,minute:`numeric`,second:`numeric`,timeZoneName:`short`}).formatToParts(new Date(t)),n=t=>+(e.find(e=>e.type===t)?.value??0);r&&(i=Date.UTC(n(`year`),n(`month`)-1,n(`day`),n(`hour`),n(`minute`),n(`second`))-(t-t%1e3)),a=e.find(e=>e.type===`timeZoneName`)?.value??``}catch{}let o={ms:i,at:t,name:(a||(r??`LOCAL`)).replace(/^GMT$/,`UTC`).toUpperCase()};return te.set(e,o),o}function re(e,t=Date.now()){let n=ne(e,t),r=((t+n.ms)%864e5+864e5)%864e5;return{h:Math.floor(r/36e5),m:Math.floor(r/6e4)%60,s:Math.floor(r/1e3)%60,ms:r%1e3,name:n.name}}var ie=[!1,!0,!1,!1,!1,!0],ae=e=>`stc-leads:${e}`,_=new Set;function v(e){try{let t=JSON.parse(localStorage.getItem(ae(e))||`{}`),n=Array.isArray(t.dips)&&t.dips.length===6?t.dips.map(Boolean):[...ie],r=Number.isInteger(t.glow)&&t.glow>=0&&t.glow<=4?t.glow:3;return{src:typeof t.src==`string`?t.src:``,black:!!t.black,dips:n,shift:Number.isFinite(t.shift)?t.shift:0,setting:!!t.setting,glow:r}}catch{return{src:``,black:!1,dips:[...ie],shift:0,setting:!1,glow:3}}}function y(e,t){try{localStorage.setItem(ae(e),JSON.stringify(t))}catch{}}function b(){return c.state?.rates.flatMap(e=>e.gens.filter(e=>e.active).map(t=>({id:t.flow_id,label:t.label||`${e.name} ${t.ref.toUpperCase()}`,shift:t.shift_s,ref:t.ref,rate:e.name})))??[]}var oe={utc:`#7cc4ff`,computer:`#7dffb0`,offset:`#ffc46b`,tai:`#c49bff`,internal:`#eef6ff`},se=new Map,ce=3e4;function x(e,t=Date.now()){let n=v(e);if(!n.src||!n.black||n.dips[3]){se.delete(e);return}let r=b().find(e=>e.id===n.src);if(r)return se.set(e,{s:r,at:t}),r;let i=se.get(e);if(!c.state&&i&&i.s.id===n.src&&t-i.at<ce)return i.s}function le(e){return{colour:oe[x(e)?.ref??`internal`]??oe.internal,level:v(e).glow/4}}function ue(e){let t=Math.round(e.shift/60),n=Math.abs(t);return`UTC${t<0?`−`:`+`}${String(Math.floor(n/60)).padStart(2,`0`)}:${String(n%60).padStart(2,`0`)}`}function de(e,t){let n=x(e),r=v(e);return n?[n.label,`${n.rate} · ${ue(n)}`]:[m(t),`${r.dips[3]?`RUN ON SECONDARY`:`INTERNAL`} · ${re(t).name}${r.shift?` ${r.shift>0?`+`:`−`}${Math.abs(r.shift)} MIN`:``}`]}function fe(e,t,n,r,i=-2,a=11){let o=a*(r.length*1.25+.6);return`<g class="stc-tape" transform="translate(${e} ${t}) rotate(${i})" pointer-events="none">
    <path d="M${-n/2},${-o/2} l${n*.25},1 l${n*.25},-1.2 l${n*.25},1 l${n*.25},-0.8 l1.5,${o*.3} l-1.2,${o*.4} l1,${o*.3} l${-n*.25},-0.9 l${-n*.25},1.2 l${-n*.25},-1 l${-n*.25},0.8 l-1.2,${-o*.35} l1.4,${-o*.3} z" fill="#e8dfc4" opacity="0.94"/>
    ${r.map((e,t)=>`<text y="${(t-(r.length-1)/2)*a*1.25}" font-size="${a}">${pe(e)}</text>`).join(``)}
  </g>`}var pe=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]);function me(e,t=Date.now()){let n=x(e,t);return n?((t+n.shift*1e3)%864e5+864e5)%864e5:null}function S(e,t,n=Date.now()){let r=x(e,n),i=me(e,n);return i===null||!r?re(t,n):{h:Math.floor(i/36e5),m:Math.floor(i/6e4)%60,s:Math.floor(i/1e3)%60,ms:i%1e3,name:r.rate}}function he(e){let t=v(e),n=[``,...b().map(e=>e.id)],r=n[(n.indexOf(x(e)?.id??``)+1)%n.length];t.src=r,t.black=!!r,t.dips[3]=!1,y(e,t)}var ge=e=>x(e)?.label??`COMPUTER`,_e=e=>v(e).shift*6e4,ve=e=>v(e).dips[4],ye=e=>v(e).dips[5],be=e=>_.has(e);function xe(e){let t=e.closest(`[data-stc-post]`),n=e.closest(`[data-stc]`)?.dataset.stc;if(!n)return!1;let r=e.closest(`[data-stc-dip]`),i=e.closest(`[data-stc-btn]`),a=e.closest(`[data-stc-glow]`);if(r||i||a){let e=v(n);return a?e.glow=(e.glow+1)%5:r?e.dips[+r.dataset.stcDip]=!e.dips[+r.dataset.stcDip]:i.dataset.stcBtn===`set`?e.setting=!e.setting:e.setting&&(e.shift+=i.dataset.stcBtn===`cw`?1:-1),y(n,e),!0}if(t){let e=v(n);if(t.dataset.stcPost===`black`)e.black=!e.black;else{let t=b(),n=t.findIndex(t=>t.id===e.src);e.src=e.src&&n<0?``:t[n+1]?.id??``}return y(n,e),!0}return e.closest(`[data-stc-flip]`)?(_.has(n)?_.delete(n):_.add(n),!0):!1}var C=(e,t,n=1)=>`<use href="#stcRScrew" transform="translate(${e} ${t}) scale(${n})"/>`;function Se(e,t,n){let r=n?`#d8261f`:`#151617`,i=n?`#ff5a4f`:`#4a4d50`;return`<g class="stc-rear-plug" pointer-events="none">
    <path d="M${e},${t+6} C${e},${t+40} ${e+(n?-18:18)},${t+60} ${e+(n?-30:30)},${t+105}" fill="none" stroke="${r}" stroke-width="4.5" stroke-linecap="round"/>
    <rect x="${e-5}" y="${t-5}" width="10" height="15" rx="2.5" fill="${r}" stroke="${i}" stroke-width="0.8"/>
    <rect x="${e-3}" y="${t-4}" width="2" height="12" rx="1" fill="${i}" opacity="0.7"/>
  </g>`}function Ce(e,t=``){let n=v(e),r=b().find(e=>e.id===n.src),i=!!r&&n.black,a=n.dips[3]?`RUN ON SECONDARY: INTERNAL`:n.src?r?n.black?`LTC IN: ${r.label}`:`${r.label}: NO GROUND`:`LEAD IN, GENERATOR STOPPED`:`NO LTC: RUNS ON INTERNAL`,o=`<g transform="translate(590 144) skewY(2)">
      <polygon points="0,-2 88,-2 88,2 0,2" fill="#7d725b"/>
      <rect width="88" height="44" fill="#23221f" stroke="#3d3b35" stroke-width="0.8"/>
      ${C(9,22,.8)}${C(79,22,.8)}
      <g transform="translate(24 6)" data-stc-post="red" role="button" tabindex="0" aria-label="red terminal: LTC in" class="stc-post">
        <title>RED: the LTC lead. Touch: the next LTC generator that runs; after the last, out</title>
        <rect width="21" height="32" rx="2" fill="url(#stcRRed)"/><rect x="4" y="4" width="13" height="6" fill="#520b09"/>
        <rect x="3" y="9" width="15" height="5" rx="1" fill="#ff584d"/><circle cx="10.5" cy="23" r="3" fill="#291210" stroke="#a8130e" stroke-width="0.8"/></g>
      <g transform="translate(50 6)" data-stc-post="black" role="button" tabindex="0" aria-label="black terminal: ground" class="stc-post">
        <title>BLACK: the ground. Touch: in or out</title>
        <rect width="21" height="32" rx="2" fill="url(#stcRBlk)"/><rect x="4" y="4" width="13" height="6" fill="#0d0e0f"/>
        <rect x="3" y="9" width="15" height="5" rx="1" fill="#46494a"/><circle cx="10.5" cy="23" r="3" fill="#0d0e0f" stroke="#525557" stroke-width="0.8"/></g>
      ${n.src?Se(34.5,29,!0):``}${n.black?Se(60.5,29,!1):``}
    </g>
    ${r?fe(560,245,120,[r.label,`${r.rate} · ${ue(r)}`],-4,9):``}`,s=`<g transform="translate(520 186)" data-stc-glow role="button" tabindex="0" class="stc-rear-trim"><title>GLOW: ${n.glow?`${n.glow} of 4`:`off`}. Touch: the next step</title>
      <circle r="6" fill="#0a0b0c" stroke="#3c3f42"/><circle r="4.2" fill="url(#stcRHead)"/>
      <rect x="-3.6" y="-0.7" width="7.2" height="1.4" fill="#1a1b1c" transform="rotate(${-135+n.glow/4*270})"/>
      <text y="-9" class="stc-rear-say" text-anchor="middle" font-size="5.5">GLOW</text></g>`,c=`<g transform="translate(0 155)">
    <polygon points="65,87 738,94 700,466 84,458" fill="url(#stcRPanel)"/>
    <use href="#stcRKey" transform="translate(124 389)"/><use href="#stcRKey" transform="translate(665 396)"/>
    ${C(80,179)}${C(718,185)}${C(92,427)}${C(686,434)}${C(184,435)}${C(373,428)}
    <circle cx="489" cy="240" r="3" fill="#4d3d2c" stroke="#141517" stroke-width="0.6"/><circle cx="536" cy="241" r="3" fill="#594632" stroke="#141517" stroke-width="0.6"/><circle cx="614" cy="242" r="2.2" fill="#0e0f10"/>
    <g transform="translate(263 344)" class="stc-rear-t">
      <rect width="46" height="19" rx="1" fill="#182b6e" stroke="#a8b0c7" stroke-width="0.6"/>
      <text x="23" y="9.5" font-size="6.8" font-weight="bold" fill="#fff" text-anchor="middle" letter-spacing="0.8">LEITCH</text>
      <rect x="2" y="11.5" width="42" height="6" fill="#d9dee8"/>
      <text x="23" y="16.2" font-family="Courier New, monospace" font-size="5.5" font-weight="bold" fill="#111" text-anchor="middle">A92 0590</text>
      <g transform="translate(2 22)">
        <rect width="84" height="66" fill="#16181a" stroke="#d4d7d9"/>
        <path d="M0,22H84M0,39H84M0,54H84M36,0V54M60,0V54" stroke="#d4d7d9" stroke-width="0.8"/>
        <g font-size="5.5" fill="#fff" text-anchor="middle"><text x="18" y="9" font-weight="bold">LINE</text><text x="18" y="16" font-weight="bold">VOLTAGE</text>
          <text x="48" y="13">115V</text><text x="72" y="13">230V</text><text x="18" y="33">50Hz</text><text x="18" y="49">60Hz</text>
          <text x="42" y="62.5" font-size="5.2" font-weight="bold">SEE MANUAL</text></g>
        <circle cx="48" cy="30.5" r="4" fill="#d9c6a0"/><circle cx="72" cy="30.5" r="4" fill="#d9c6a0"/><circle cx="48" cy="46.5" r="4" fill="#e6cfa0"/><circle cx="72" cy="46.5" r="4" fill="#d9c6a0"/>
      </g>
    </g>
    <g transform="translate(390 342)" class="stc-rear-t" fill="#e6e8eb" font-weight="bold">
      <g font-size="5.5" text-anchor="middle"><text x="18" y="4">CW</text><text x="48" y="4">CCW</text><text x="77" y="1" font-size="5.2">MANUAL</text><text x="77" y="6.5" font-size="5.2">SET</text></g>
      <path d="M11,9 A8,8 0 0,1 25,9M55,9 A8,8 0 0,0 41,9" fill="none" stroke="#e6e8eb" stroke-width="0.9"/>
      <polygon points="26,10 23,6 22,10"/><polygon points="40,10 43,6 44,10"/>
      ${[`cw`,`ccw`,`set`].map((e,t)=>`<rect x="${[9,39,68][t]}" y="13" width="18" height="16" rx="1.5" class="stc-rear-btn${e===`set`&&n.setting?` lit`:``}" data-stc-btn="${e}" role="button" tabindex="0"><title>${e===`set`?`MANUAL SET: lit while setting`:`${e.toUpperCase()}: a minute ${e===`cw`?`on`:`back`} (while MANUAL SET is lit)`}</title></rect>`).join(``)}
      ${n.shift?`<text x="48" y="40" font-size="5" text-anchor="middle" fill="#ffd34d">${n.shift>0?`+`:`−`}${Math.abs(n.shift)} MIN</text>`:``}
      <g transform="translate(96 36)" font-size="4.6">
        <g text-anchor="end"><text x="-4" y="5">PRIMARY REF - TIME CODE</text><text x="-4" y="10.2">TIME CODE FORMAT - SMPTE</text><text x="-4" y="15.4">SECONDARY REF - INTERNAL</text><text x="-4" y="20.6">NORMAL</text><text x="-4" y="25.8">NORMAL</text><text x="-4" y="31">STEP SECONDS</text></g>
        <rect width="13" height="33" rx="0.5" fill="#b81d18" stroke="#5e0d0a" stroke-width="0.6"/>
        <g transform="translate(2 2)">${n.dips.map((e,t)=>`<g data-stc-dip="${t}" class="stc-rear-dip" role="button" tabindex="0"><title>DIP ${t+1}: touch to switch</title><rect x="-1" y="${t*5-.9}" width="11" height="5" fill="transparent"/><rect y="${t*5}" width="9" height="3.2" fill="#470a08"/><rect x="${e?5:.5}" y="${t*5+.4}" width="3.5" height="2.4" fill="#f0f1f2"/></g>`).join(``)}</g>
        <g><text x="17" y="5">EBU</text><text x="17" y="10.2">LINE</text><text x="17" y="15.4">USE OFFSET</text><text x="17" y="20.6">RUN ON SECONDARY</text><text x="17" y="25.8">SWEEP SECONDS</text><text x="17" y="31">WARM GLOW</text></g>
      </g>
      <g transform="translate(0 74)" text-anchor="middle"><text x="24" y="10" font-size="11.5" fill="#fff" letter-spacing="1.2">LEITCH</text>
        <text x="24" y="20" font-size="4.8" font-weight="normal" fill="#d4d7d9">MADE IN USA</text>
        <text x="98" y="6" font-size="5" font-weight="normal" fill="#d4d7d9">115/230 VAC ±10%</text><text x="98" y="12.5" font-size="5" font-weight="normal" fill="#d4d7d9">50/60 Hz</text>
        <text x="166" y="21" font-size="5.2" fill="#d4d7d9">ADC 5100 SERIES</text></g>
    </g>
  </g>`,l=e.replace(/\W/g,``);return`<svg class="stc-rear" viewBox="60 0 700 625" role="img" aria-label="the back of the clock: the LTC terminals" data-stc-flip="${e}">
    <title>The back: touch the case to turn the clock around</title>
    <defs>
      <linearGradient id="stcRTop" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#606366"/><stop offset="50%" stop-color="#4e5154"/><stop offset="100%" stop-color="#434648"/></linearGradient>
      <linearGradient id="stcRLip" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#292c2e"/><stop offset="100%" stop-color="#191b1c"/></linearGradient>
      <linearGradient id="stcRBack" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#101213"/><stop offset="25%" stop-color="#202224"/><stop offset="75%" stop-color="#1a1c1e"/><stop offset="100%" stop-color="#0b0c0d"/></linearGradient>
      <linearGradient id="stcRFloor" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0d0e0f"/><stop offset="100%" stop-color="#25282a"/></linearGradient>
      <linearGradient id="stcRPanel" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#282b2d"/><stop offset="50%" stop-color="#202224"/><stop offset="100%" stop-color="#17191a"/></linearGradient>
      <radialGradient id="stcRHead" cx="40%" cy="40%" r="60%"><stop offset="0%" stop-color="#fff"/><stop offset="55%" stop-color="#b5b7ba"/><stop offset="100%" stop-color="#4a4c4f"/></radialGradient>
      <linearGradient id="stcRRed" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ff3b30"/><stop offset="100%" stop-color="#c41914"/></linearGradient>
      <linearGradient id="stcRBlk" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#383a3b"/><stop offset="100%" stop-color="#121314"/></linearGradient>
      <g id="stcRScrew"><circle r="4.8" fill="#0d0e0f" opacity="0.7"/><circle r="4.2" fill="url(#stcRHead)" stroke="#333" stroke-width="0.5"/>
        <g transform="rotate(20)"><rect x="-2.4" y="-0.7" width="4.8" height="1.4" fill="#1a1b1c"/><rect x="-0.7" y="-2.4" width="1.4" height="4.8" fill="#1a1b1c"/></g></g>
      <g id="stcRKey"><circle r="9" fill="#0a0b0c"/><rect x="-4" y="-16" width="8" height="12" rx="4" fill="#0a0b0c"/></g>
    </defs>
    <g transform="translate(0 -100)">
      <polygon points="108,103 704,113 730,152 93,144" fill="url(#stcRTop)"/>
      <line x1="93" y1="144" x2="730" y2="152" stroke="#7d8185" stroke-width="1.2"/>
      <polygon points="93,144 730,152 726,204 97,199" fill="url(#stcRLip)"/>
      <circle cx="651" cy="190" r="4.8" fill="#0a0b0c" stroke="#3c3f42"/>${s}
      ${C(277,162)}${C(549,167)}${C(714,193)}${C(106,185,.75)}
      <polygon points="103,200 721,205 712,331 112,326" fill="url(#stcRBack)"/>
      <polygon points="97,199 103,200 112,326 105,342" fill="#090a0b"/><polygon points="721,205 726,204 714,352 708,331" fill="#090a0b"/>
      <polygon points="112,326 708,331 714,352 105,342" fill="url(#stcRFloor)"/>
    </g>
    ${c}
    <g transform="translate(0 -100)">
      <polygon points="112,326 708,331 714,352 105,342" fill="url(#stcRFloor)" opacity="0"/>
      <circle cx="560" cy="300" r="3.2" class="stc-rear-lamp${i?` lit`:``}"/>
      <text x="570" y="301" class="stc-rear-say" dominant-baseline="central">${a}</text>
      ${o}
    </g>
  </svg>`.replace(/\bstcR([A-Z]\w*)/g,`stcR$1${l}`)}var w=`m752c-l`,we=[`abcdef`,`bc`,`abged`,`abgcd`,`fgbc`,`afgcd`,`afgedc`,`abc`,`abcdefg`,`abcdfg`];function Te(e,t){let n=2.6,r=10.6,i={a:[e+1.6,-13,8.8,n],b:[e+12-n,-11.4,n,r],c:[e+12-n,.8,n,r],d:[e+1.6,10.4,8.8,n],e:[e,.8,n,r],f:[e,-11.4,n,r],g:[e+1.6,0-n/2,8.8,n]};return`<g data-stc-dig="${t}">${Object.entries(i).map(([e,[t,n,r,i]])=>`<rect data-seg="${e}" x="${t.toFixed(1)}" y="${n.toFixed(1)}" width="${r.toFixed(1)}" height="${i.toFixed(1)}" rx="1.2"/>`).join(``)}</g>`}var Ee=[-52,-37,-14,1,24,39],De=[-19,19];function Oe(){let e=Array.from({length:60},(e,t)=>{let n=t*6*Math.PI/180,r=t%5==0,i=r?77:83,a=Math.sin(n),o=-Math.cos(n);return`<line data-stc-bar="${t}" x1="${(i*a).toFixed(2)}" y1="${(i*o).toFixed(2)}" x2="${(95*a).toFixed(2)}" y2="${(95*o).toFixed(2)}" stroke-width="${r?5.6:3.4}"/>`}).join(``),t=De.map(e=>`<circle cx="${e}" cy="-6" r="1.9"/><circle cx="${e}" cy="6" r="1.9"/>`).join(``);return`<section class="wbs-mod stc-mod stc-led" data-rack-units="3" style="--rack-units:3" data-stc="${w}" aria-label="M752C-L LED studio clock" title="M752C-L: the LED studio clock, the time of day in its zone (touch the zone to change it)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="5300CD">M752C-L</span></div>
    <div class="stc-face"><svg viewBox="-105 -105 210 210" role="img" aria-label="LED studio clock">
      <defs><filter id="stcLedGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <circle r="104" class="stc-led-glass"/>
      <g class="stc-bars" filter="url(#stcLedGlow)">${e}</g>
      <text class="stc-zone" y="-33" role="button" tabindex="0" data-stc-zone="${w}"></text>
      <rect class="stc-digit-box" x="-62" y="-20" width="124" height="40" rx="6"/>
      <g class="stc-digits" filter="url(#stcLedGlow)">${Ee.map((e,t)=>Te(e,t)).join(``)}<g class="stc-colons">${t}</g></g>
    </svg></div>
    <div class="wbs-mod-does">LED Studio Clock · LTC · ANC</div>
  </section>`}var ke=new WeakMap;function Ae(e,t=Date.now()){e.querySelectorAll(`.stc-led svg`).forEach(e=>{let n=S(w,g(w),t),r=[n.h,n.m,n.s].map(e=>String(e).padStart(2,`0`)).join(``),i=ke.get(e);if(i&&i.s===n.s&&i.d===r&&i.zone===n.name)return;ke.set(e,{s:n.s,d:r,zone:n.name}),e.querySelectorAll(`[data-stc-bar]`).forEach(e=>{let t=+e.dataset.stcBar;e.setAttribute(`class`,t===n.s?`stc-bar stc-now`:t<n.s?`stc-bar stc-past`:`stc-bar`)}),e.querySelectorAll(`[data-stc-dig]`).forEach(e=>{let t=we[+r[+e.dataset.stcDig]];e.querySelectorAll(`rect`).forEach(e=>e.setAttribute(`class`,t.includes(e.dataset.seg)?`stc-on`:``))});let a=e.querySelector(`.stc-zone`);a&&a.textContent!==n.name&&(a.textContent=n.name)})}var je=new Map;function Me(e){let t=JSON.stringify(e),n=je.get(t)??je.set(t,je.size+1).get(t),r=`stcRim${n}`,i=`stcFace${n}`,a=`<defs><radialGradient id="${i}" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#f7f7f5"/><stop offset="82%" stop-color="#e8e8e4"/><stop offset="100%" stop-color="#d5d6d1"/></radialGradient><radialGradient id="${r}" r="50%"><stop offset="0%" stop-color="#fff" stop-opacity="0"/><stop offset="78%" stop-color="#d8f0ff" stop-opacity="0.14"/><stop offset="100%" stop-color="#9fd4f5" stop-opacity="0.34"/></radialGradient></defs><circle r="${e.face}" fill="url(#${i})"/><circle r="${e.face}" fill="url(#${r})" class="stc-rim"/>`,o=Array.from({length:60},(t,n)=>{let r=n*6*Math.PI/180,i=n%5==0,a=i?e.tick-e.face*.11:e.tick-e.face*.05;return`<line x1="${(a*Math.sin(r)).toFixed(2)}" y1="${(-a*Math.cos(r)).toFixed(2)}" x2="${(e.tick*Math.sin(r)).toFixed(2)}" y2="${(-e.tick*Math.cos(r)).toFixed(2)}" stroke-width="${(i?e.w*1.6:e.w*.7).toFixed(2)}"/>`}).join(``),s=(e,t,n,r)=>Array.from({length:12},(i,a)=>{let o=a+1,s=o*30*Math.PI/180;return`<text class="${n}" x="${(e*Math.sin(s)).toFixed(1)}" y="${(-e*Math.cos(s)).toFixed(1)}" font-size="${t}">${o+r}</text>`}).join(``),c=(t,n)=>`<g class="stc-screw" transform="translate(${(t*e.face).toFixed(1)} ${(n*e.face).toFixed(1)}) scale(${(e.face/93).toFixed(3)})"><circle r="2.4" fill="#9a9da2"/><circle r="2" fill="#dfe1e4" stroke="#6c7075" stroke-width="0.3"/><path d="M-1.2,0H1.2M0,-1.2V1.2" stroke="#45484c" stroke-width="0.6" transform="rotate(20)"/></g>`;return`${a}${c(-.245,-.28)+c(.245,-.28)+c(-.245,.226)+c(.245,.226)}<g class="stc-ticks">${o}</g>${s(e.n12,e.f12,`stc-n12`,0)}${s(e.n24,e.f24,`stc-n24`,12)}<text class="stc-brand" y="${(e.face*.3).toFixed(1)}" font-size="${(e.face*.12).toFixed(1)}"></text>`}function Ne(e,t,n){return`${(-t).toFixed(2)},0 0,${(-e).toFixed(1)} ${t.toFixed(2)},0 ${(t*.75).toFixed(2)},${n.toFixed(1)} ${(-t*.75).toFixed(2)},${n.toFixed(1)}`}function Pe(e){let t=e.sec*.3,n=e.w*1.3;return`<g class="stc-hand stc-hour" data-stc-hand="h"><polygon points="${Ne(e.hour,e.w*3.4,e.hour*.22)}"/></g>
    <g class="stc-hand stc-min" data-stc-hand="m"><polygon points="${Ne(e.min,e.w*2.7,e.min*.16)}"/></g>
    <g class="stc-hand stc-sec" data-stc-hand="s"><polygon points="${Ne(e.sec,e.w*1.9,t)}"/><rect x="${(-n).toFixed(2)}" y="${(t*.35).toFixed(2)}" width="${(n*2).toFixed(2)}" height="${(t*.65).toFixed(2)}" rx="${(n*.6).toFixed(2)}"/></g>
    <circle class="stc-pin" r="${(e.w*2.6).toFixed(2)}"/><circle class="stc-cap" r="${(e.w*1).toFixed(2)}"/>`}var Fe=e=>`xtm.clock.${e}.motor`;function Ie(e,t){try{let n=localStorage.getItem(Fe(e));return n===`1`?1:n===`3`?3:t}catch{return t}}function Le(e){let t=e.dataset.stcMotor,n=Ie(t,Re(e));try{localStorage.setItem(Fe(t),n===3?`1`:`3`)}catch{}let r=T.get(e);r&&T.set(e,{...r,start:-1})}var Re=e=>e.dataset.stcMotorDefault===`1`?1:3,T=new WeakMap,E=2.2,ze=2,Be=8.5,Ve=15,He=10,D=43200,Ue={h:220,m:540,s:1080},We=(e,t)=>({h:e/D*360,m:e/60%60*6,s:t*6});function Ge(e){if(e>=1)return 1;if(e<.85)return .97*e/.85;let t=(e-.85)/.15;return .97+.03*(1-(1-t)*(1-t))}function Ke(e,t,n,r){let i=We(t,n),a=Ie(e.dataset.stcMotor??``,Re(e)),o=T.get(e),s=!1;if(o&&o.start===0){let e=Math.abs(t-(o.last+Math.max(0,r-o.lastMs)/1e3))%D;s=Math.min(e,D-e)>2}if(s&&o.unsettled&&(r-o.unsettled)/1e3>Ve&&(s=!1,o.lockedAt=r),!o||s||o.start===-1||o.motor!==a){let n=o?o.shown:a===3?Ue:{h:i.h-1,m:i.m-12,s:i.s-720},c=s&&o.unsettled?o.unsettled:r;o={start:r,from:n,last:t,lastMs:r,shown:n,motor:a,status:``,def:((i.s-n.s)%21600+21600)%21600||0,unsettled:c,lockedAt:0},T.set(e,o)}o.last=t,o.lastMs=r;let c=i,l=a===3?`3-MOTOR: LOCKED TO TIMECODE`:`1-MOTOR GEARED: LOCKED TO TIMECODE`,u=(r-o.start)/1e3;if(o.start>0&&!(u>=0&&(r-o.unsettled)/1e3<Ve)&&(o.start=0,o.lockedAt=r),o.start>0&&a===3){if(u<E){let e=u/E,t=t=>((t%360+360)%360||360)*(1-e);c={h:t(o.from.h),m:t(o.from.m),s:t(o.from.s)},l=`3-MOTOR: HOMING TO 12:00 TDC...`}else if(u<4.2){let e=(u-E)/ze,t=1-(1-e)*(1-e);c={h:i.h*t,m:i.m*t,s:i.s*t},l=`3-MOTOR: SLEWING TO TIMECODE...`}else o.start=0,o.lockedAt=r}else if(o.start>0&&a===1){if(u<Be){let e=o.def*(1-Ge(u/Be));c={h:i.h-e/720,m:i.m-e/60,s:i.s-e},l=`1-MOTOR GEARED: WINDING TO TIME...`}else o.start=0,o.lockedAt=r}return o.start===0&&o.unsettled&&o.lockedAt&&(r-o.lockedAt)/1e3>He&&(o.unsettled=0),o.shown=c,o.status=l,c}var qe=``,Je=`WBS`;function Ye(){return document.body.className===qe||(qe=document.body.className,Je=getComputedStyle(document.body).getPropertyValue(`--mod-brand`).trim().replace(/^['"]|['"]$/g,``)||`WBS`),Je}var Xe=e=>`xtm.clock.${e}.hands`;function Ze(e){try{return localStorage.getItem(Xe(e))===`smooth`}catch{return!1}}function Qe(e){try{localStorage.setItem(Xe(e),Ze(e)?`step`:`smooth`)}catch{}}function $e(e,t,n=Date.now()){e.querySelectorAll(`svg[data-stc-dial]`).forEach(e=>{let r=S(e.closest(`.stc-mod`)?.dataset.stc??e.dataset.stcDial,t(e.dataset.stcDial),n),i=Ze(e.dataset.stcDial)?r.s+r.ms/1e3:r.s,a=Ke(e,r.h%12*3600+r.m*60+i,i,performance.now()),o=(t,n)=>e.querySelector(`[data-stc-hand="${t}"]`)?.setAttribute(`transform`,`rotate(${n.toFixed(2)})`);o(`h`,a.h),o(`m`,a.m),o(`s`,a.s);let s=T.get(e),c=e.closest(`.stc-mod`),l=c?.querySelector(`[data-stc-status]`);l&&s&&l.textContent!==s.status&&(l.textContent=s.status);let u=c?.querySelector(`[data-stc-sync]`),d=e=>String(e).padStart(2,`0`),f=`LTC SYNC: ${d(r.h)}:${d(r.m)}:${d(r.s)}`;u&&u.textContent!==f&&(u.textContent=f),c?.querySelector(`.stc-sync-lamp`)?.classList.toggle(`lit`,r.ms<500);let p=e.querySelector(`.stc-zone`);p&&p.textContent!==r.name&&(p.textContent=r.name);let m=e.querySelector(`.stc-brand`),h=Ye();m&&m.textContent!==h&&(m.textContent=h)})}var O=`m752c-a`,k={face:93,tick:90,n12:70,f12:20,n24:49,f24:11,hour:46,min:74,sec:80,w:1.9};function et(){return`<section class="wbs-mod stc-mod stc-analog" data-rack-units="3" style="--rack-units:3" data-stc="${O}" aria-label="M752C-A analog studio clock" title="M752C-A: the analog studio clock, smooth hands, the time of day in its zone (touch the zone to change it)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="DAC-5000">M752C-A</span></div>
    <div class="stc-sync"><i class="stc-sync-lamp"></i><span data-stc-sync></span></div>
    <div class="stc-face"><svg viewBox="-105 -105 210 210" role="img" aria-label="Analog studio clock" data-stc-dial="${O}" data-stc-motor="${O}" data-stc-motor-default="3">
      <defs><radialGradient id="stcCaseA" cx="45%" cy="35%" r="65%"><stop offset="0%" stop-color="#3c4047"/><stop offset="100%" stop-color="#22252a"/></radialGradient></defs>
      <circle r="103" fill="url(#stcCaseA)" stroke="#121417" stroke-width="1.8"/><circle r="98" fill="none" stroke="#525761" stroke-width="0.6"/><circle r="${k.face}" class="stc-dial"/>
      ${Me(k)}
      <text class="stc-zone stc-zone-red" y="-25" role="button" tabindex="0" data-stc-zone="${O}"></text>
      ${Pe(k)}
    </svg></div>
    <div class="stc-status" data-stc-status role="button" tabindex="0" title="1 or 3 motors"></div>
    <div class="wbs-mod-does">Analog Studio Clock · LTC · ANC</div>
  </section>`}var A={face:30,tick:29,n12:21.5,f12:6.6,n24:14.5,f24:3.6,hour:13,min:21,sec:24,w:.7};function tt(){return`<section class="wbs-mod stc-mod stc-desk" data-rack-units="2" style="--rack-units:2" data-stc="m752c-d" aria-label="M752C-D desk clock" title="M752C-D: the desk clock, in an open module (the analog clock's time)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="ADC-5112">M752C-D</span></div>
    <div class="stc-well stc-desk-well"><div class="stc-desk-scene" title="Drag to turn the clock; double-click sets it back">
      <div class="stc-box-floor"></div>
      <div class="stc-desk-3d">
        <div class="stc-box-face stc-desk-front">${`<svg viewBox="0 0 100 86" preserveAspectRatio="none" role="img" aria-label="Desk clock" data-stc-dial="${O}" data-stc-motor="m752c-d" data-stc-motor-default="1">
      <defs>
        <linearGradient id="stcCaseFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2a2b2e"/><stop offset="100%" stop-color="#0c0c0d"/></linearGradient>
        <radialGradient id="stcGlass" cx="40%" cy="30%" r="75%"><stop offset="0%" stop-color="#ffffff"/><stop offset="70%" stop-color="#f1f1ee"/><stop offset="100%" stop-color="#d6d6d2"/></radialGradient>
      </defs>
      <rect x="0.5" y="0.5" width="99" height="85" rx="3" fill="url(#stcCaseFront)" stroke="#55585d" stroke-width="0.7"/>
      <g transform="translate(50 43)">
        <circle r="33.5" class="stc-recess"/>
        <circle r="${A.face}" fill="url(#stcGlass)"/>
        ${Me(A)}
        ${Pe(A)}
      </g>
    </svg>`}</div>
        <div class="stc-box-face stc-desk-top"></div>
        <div class="stc-box-face stc-desk-left"></div>
        <div class="stc-box-face stc-desk-right"></div>
        <div class="stc-box-face stc-desk-bottom"></div>
        <div class="stc-box-face stc-desk-back"><span class="stc-box-plate"><b>MR</b><small>ADC-5112 · 120 V 60 Hz</small></span></div>
      </div>
    </div></div>
    <div class="stc-status" data-stc-status></div>
    <div class="wbs-mod-does">Desk Clock</div>
  </section>`}var nt={rx:-14,ry:24},j={...nt},M=0,rt=0,it=!1;function at(e,t=performance.now()){let n=rt?Math.min(.1,(t-rt)/1e3):0;rt=t,!it&&!matchMedia(`(prefers-reduced-motion: reduce)`).matches&&(M+=n);let r=j.ry+32*Math.sin(M/7.3),i=j.rx+12*Math.sin(M/4.1+1),a=4*Math.sin(M/5.7+2);e.querySelectorAll(`.stc-desk-3d`).forEach(e=>{e.style.setProperty(`--rx`,`${i.toFixed(2)}deg`),e.style.setProperty(`--ry`,`${r.toFixed(2)}deg`),e.style.setProperty(`--rz`,`${a.toFixed(2)}deg`)})}function ot(e){let t=null;e.addEventListener(`pointerdown`,e=>{let n=e.target.closest(`.stc-desk-scene`);n&&e.button===0&&(it=!0,t={x:e.clientX,y:e.clientY,rx:j.rx,ry:j.ry,id:e.pointerId},n.setPointerCapture(e.pointerId),n.classList.add(`grab`),e.preventDefault())}),e.addEventListener(`pointermove`,e=>{t&&e.pointerId===t.id&&(j.ry=t.ry+(e.clientX-t.x)*.4,j.rx=t.rx-(e.clientY-t.y)*.4)});let n=n=>{t&&n.pointerId===t.id&&(t=null,it=!1,e.querySelectorAll(`.stc-desk-scene.grab`).forEach(e=>e.classList.remove(`grab`)))};e.addEventListener(`pointerup`,n),e.addEventListener(`pointercancel`,n),e.addEventListener(`dblclick`,e=>{e.target.closest(`.stc-desk-scene`)&&(Object.assign(j,nt),M=0)})}var st=[118,300,482];function ct(){let e=st.map((e,t)=>[-1,1].map((n,r)=>`<g transform="translate(${e+n*24} 115) skewX(-8) scale(2.3)">${Te(-6,t*2+r)}</g>`).join(``)).join(``),t=`<svg viewBox="0 0 600 210" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="stcBoxBezel" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e3e1da"/><stop offset="50%" stop-color="#cfcdc5"/><stop offset="100%" stop-color="#b6b4ac"/></linearGradient>
        <linearGradient id="stcBoxFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1a1c1e"/><stop offset="15%" stop-color="#0d0e10"/><stop offset="100%" stop-color="#070809"/></linearGradient>
        <linearGradient id="stcBoxWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4d0d10"/><stop offset="45%" stop-color="#3c090c"/><stop offset="100%" stop-color="#2c0608"/></linearGradient>
      </defs>
      <rect x="10" y="10" width="580" height="190" rx="10" fill="url(#stcBoxBezel)" stroke="#8c8a82" stroke-width="2"/>
      <rect x="16" y="16" width="568" height="178" rx="6" fill="none" stroke="#f0efe9" stroke-width="1" opacity="0.6"/>
      <rect x="26" y="26" width="548" height="158" rx="5" fill="url(#stcBoxFace)" stroke="#2c2f33" stroke-width="1.5"/>
      <polygon points="26,26 240,26 110,184 26,184" fill="#ffffff" opacity="0.025"/>
      <g transform="translate(50 42)"><rect width="66" height="16" rx="1" fill="none" stroke="#d8dad6" stroke-width="1.5"/><text x="33" y="12.2" class="stc-box-brand">LEITCH</text></g>
      ${st.map(e=>`<rect x="${e-72}" y="72" width="144" height="86" rx="2" fill="url(#stcBoxWin)" stroke="#1f0506" stroke-width="1"/>`).join(``)}
      <g class="stc-box-digits">${e}<circle cx="209" cy="140" r="5"/><circle cx="391" cy="96" r="4.5"/></g>
      <g class="stc-box-dots-hot"><circle cx="209" cy="140" r="2.6"/><circle cx="391" cy="96" r="2.3"/></g>
    </svg>`;return`<section class="wbs-mod stc-mod stc-box" data-rack-units="6" style="--rack-units:6" data-stc="m752c-b" aria-label="M752C-B desk-top digital clock" title="M752C-B: the desk-top digital clock, in an open module (the LED clock's time and zone)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="CSD-5300N">M752C-B</span></div>
    <div class="stc-well stc-box-well"><div class="stc-box-scene" role="img" aria-label="Desk-top digital clock: drag to turn it, double-click to set it back" title="Drag to turn the clock; double-click sets it back">
      <div class="stc-box-floor"></div>
      <div class="stc-box-3d" style="--rx:${N.rx}deg;--ry:${N.ry}deg">
        <div class="stc-box-face stc-box-front">${t}</div>
        <div class="stc-box-face stc-box-top"></div>
        <div class="stc-box-face stc-box-left"></div>
        <div class="stc-box-face stc-box-right"></div>
        <div class="stc-box-face stc-box-bottom"><i></i><i></i><i></i><i></i></div>
        <div class="stc-box-face stc-box-back"><span class="stc-box-plate"><b>LEITCH</b><small>CSD-5300N · 120 V 60 Hz</small></span><i class="stc-box-jack"></i><i class="stc-box-cord"></i></div>
      </div>
    </div></div>
    <div class="wbs-mod-does">Desk-top Digital Clock</div>
  </section>`}var lt={rx:-16,ry:22},N={...lt},ut=e=>e.querySelectorAll(`.stc-box-3d`).forEach(e=>{e.style.setProperty(`--rx`,`${N.rx}deg`),e.style.setProperty(`--ry`,`${N.ry}deg`)});function dt(e){let t=null;e.addEventListener(`pointerdown`,e=>{let n=e.target.closest(`.stc-box-scene`);n&&e.button===0&&(t={x:e.clientX,y:e.clientY,rx:N.rx,ry:N.ry,id:e.pointerId},n.setPointerCapture(e.pointerId),n.classList.add(`grab`),e.preventDefault())}),e.addEventListener(`pointermove`,n=>{t&&n.pointerId===t.id&&(N.ry=t.ry+(n.clientX-t.x)*.4,N.rx=t.rx-(n.clientY-t.y)*.4,ut(e))});let n=n=>{t&&n.pointerId===t.id&&(t=null,e.querySelectorAll(`.stc-box-scene.grab`).forEach(e=>e.classList.remove(`grab`)))};e.addEventListener(`pointerup`,n),e.addEventListener(`pointercancel`,n),e.addEventListener(`dblclick`,t=>{t.target.closest(`.stc-box-scene`)&&(Object.assign(N,lt),ut(e))})}var ft=new WeakMap;function pt(e,t=Date.now()){e.querySelectorAll(`.stc-box`).forEach(e=>{let n=S(e.closest(`.stc-mod`)?.dataset.stc??`m752c-b`,g(w),t),r=[n.h,n.m,n.s].map(e=>String(e).padStart(2,`0`)).join(``);ft.get(e)!==r&&(ft.set(e,r),e.querySelectorAll(`[data-stc-dig]`).forEach(e=>{let t=we[+r[+e.dataset.stcDig]];e.querySelectorAll(`rect`).forEach(e=>e.setAttribute(`class`,t.includes(e.dataset.seg)?`stc-on`:``))}))})}var mt=[0,18,46,64,90,106].map(e=>422+e),P=(e,t,n)=>`<g transform="translate(${e} ${t}) rotate(${n})"><circle r="8" fill="url(#stcSdScrew)" stroke="#2a2d32" stroke-width="1"/><line x1="-5" x2="5" stroke="#2e3136" stroke-width="1.8" stroke-linecap="round"/></g>`;function ht(){let e=mt.map((e,t)=>`<g transform="translate(${e} 78) skewX(-6)">${Te(0,t)}</g>`).join(``);return`<section class="wbs-mod stc-mod stc-driver" data-rack-units="4" style="--rack-units:4" data-stc="m752c-s" aria-label="M752C-S clock system driver" title="M752C-S: the clock system driver; EXTERNAL REFERENCE lights while a clock is patched to timecode, CORRECTION MODE while a clock's hands catch up">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="CSD-5300">M752C-S</span></div>
    <div class="stc-well stc-driver-well"><svg viewBox="0 0 960 156" role="img" aria-label="Clock system driver front panel">
      <defs>
        <linearGradient id="stcSdChromeH" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f7f9fc"/><stop offset="18%" stop-color="#c6cdd6"/><stop offset="38%" stop-color="#5d646e"/><stop offset="56%" stop-color="#eef3f8"/><stop offset="80%" stop-color="#9aa3af"/><stop offset="100%" stop-color="#3c4148"/></linearGradient>
        <linearGradient id="stcSdChromeV" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#e8edf3"/><stop offset="28%" stop-color="#9fa8b4"/><stop offset="52%" stop-color="#f5f8fc"/><stop offset="78%" stop-color="#69717c"/><stop offset="100%" stop-color="#d4dce5"/></linearGradient>
        <linearGradient id="stcSdBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1982b8"/><stop offset="16%" stop-color="#116e9f"/><stop offset="52%" stop-color="#0d5f8d"/><stop offset="88%" stop-color="#0b527b"/><stop offset="100%" stop-color="#084061"/></linearGradient>
        <linearGradient id="stcSdSheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#fff" stop-opacity="0.10"/><stop offset="18%" stop-color="#fff" stop-opacity="0"/><stop offset="48%" stop-color="#fff" stop-opacity="0.06"/><stop offset="82%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#fff" stop-opacity="0.12"/></linearGradient>
        <radialGradient id="stcSdScrew" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#f5f7fa"/><stop offset="55%" stop-color="#9ea6b0"/><stop offset="100%" stop-color="#3c4046"/></radialGradient>
        <linearGradient id="stcSdGlass" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2a0a0e"/><stop offset="50%" stop-color="#190507"/><stop offset="100%" stop-color="#120305"/></linearGradient>
        <filter id="stcSdGlow" x="-45%" y="-45%" width="190%" height="190%"><feGaussianBlur in="SourceGraphic" stdDeviation="2.4" result="b1"/><feGaussianBlur in="SourceGraphic" stdDeviation="0.9" result="b2"/><feMerge><feMergeNode in="b1"/><feMergeNode in="b2"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <rect x="8" y="8" width="944" height="140" rx="6" fill="url(#stcSdChromeH)" stroke="#2f343a" stroke-width="2"/>
      <rect x="10" y="14" width="22" height="128" rx="3" fill="url(#stcSdChromeV)" opacity="0.9"/><rect x="928" y="14" width="22" height="128" rx="3" fill="url(#stcSdChromeV)" opacity="0.9"/>
      <line x1="16" y1="18" x2="944" y2="18" stroke="#fff" stroke-width="1" opacity="0.7"/><line x1="16" y1="138" x2="944" y2="138" stroke="#22262b" stroke-width="1.2" opacity="0.8"/>
      <rect x="28" y="21" width="904" height="114" rx="2" fill="url(#stcSdBlue)" stroke="#07314a" stroke-width="1.5"/>
      <rect x="28" y="21" width="904" height="114" rx="2" fill="url(#stcSdSheen)"/>
      ${P(20,42,31)}${P(20,114,-27)}${P(940,42,38)}${P(940,114,-22)}
      <g transform="translate(46 36)"><rect width="76" height="22" rx="2" fill="url(#stcSdChromeH)" stroke="#1a242c" stroke-width="1"/><rect x="2.5" y="2.5" width="71" height="17" rx="1" fill="#183d54"/><text x="38" y="15.5" class="stc-sd-txt" font-size="12.5" fill="#e5eef5" letter-spacing="1.2">LEITCH</text></g>
      <g transform="translate(71 79)"><rect width="26" height="21" rx="1" fill="#f2f2ee" stroke="#9aa0a6" stroke-width="0.6"/><text x="13" y="9" class="stc-sd-txt" font-size="5.5" fill="#2b2e33">LEITCH</text><text x="13" y="16" text-anchor="middle" font-family="monospace" font-size="4.8" fill="#4a4e54">915292</text></g>
      <g transform="translate(332 0)"><text y="54" class="stc-sd-txt" font-size="8.5">EXTERNAL</text><circle cy="78" r="4" class="stc-sd-led" data-stc-sd="ref"/><text y="102" class="stc-sd-txt" font-size="8.5">REFERENCE</text></g>
      <g transform="translate(414 57)"><rect width="132" height="42" rx="3" fill="#0d0f12" stroke="#08324b" stroke-width="1.5"/><rect x="2" y="2" width="128" height="38" rx="2" fill="url(#stcSdGlass)"/>
        <line x1="44" y1="3" x2="44" y2="39" stroke="#0a0203" opacity="0.6"/><line x1="88" y1="3" x2="88" y2="39" stroke="#0a0203" opacity="0.6"/></g>
      <g class="stc-sd-digits" filter="url(#stcSdGlow)">${e}</g>
      <g transform="translate(626 0)"><text y="45" class="stc-sd-txt" font-size="8.2">IMPULSE</text><text y="55" class="stc-sd-txt" font-size="8.2">CLOCK</text><circle cy="78" r="4" class="stc-sd-led" data-stc-sd="fix"/><text y="102" class="stc-sd-txt" font-size="8.2">CORRECTION</text><text y="112" class="stc-sd-txt" font-size="8.2">MODE</text></g>
      <text x="892" y="50" text-anchor="end" class="stc-sd-model">CSD-5300</text>
      <text x="866" y="102" class="stc-sd-txt" font-size="8.8">CLOCK SYSTEM</text><text x="866" y="113" class="stc-sd-txt" font-size="8.8">DRIVER</text>
    </svg></div>
    <div class="wbs-mod-does">Clock System Driver</div>
  </section>`}var gt=new WeakMap;function _t(e,t=Date.now()){e.querySelectorAll(`.stc-driver`).forEach(n=>{let r=S(n.dataset.stc??`m752c-s`,g(w),t),i=[r.h,r.m,r.s].map(e=>String(e).padStart(2,`0`)).join(``),a=!!e.querySelector(`.stc-patch.on`),o=[...e.querySelectorAll(`[data-stc-status]`)].some(e=>e.textContent?.endsWith(`...`)),s=`${i}|${a}|${o}`;gt.get(n)!==s&&(gt.set(n,s),n.querySelectorAll(`[data-stc-dig]`).forEach(e=>{let t=we[+i[+e.dataset.stcDig]];e.querySelectorAll(`rect`).forEach(e=>e.setAttribute(`class`,t.includes(e.dataset.seg)?`stc-on`:``))}),n.querySelector(`[data-stc-sd="ref"]`)?.classList.toggle(`lit`,a),n.querySelector(`[data-stc-sd="fix"]`)?.classList.toggle(`lit`,o))})}var vt=e=>`<linearGradient id="${e}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#183f61"/><stop offset="12%" stop-color="#235c8a"/><stop offset="88%" stop-color="#225b88"/><stop offset="100%" stop-color="#133756"/></linearGradient>`,F=(e,t)=>`<circle cx="${e}" cy="${t}" r="6.5" fill="#0b1620" stroke="#5393c4" stroke-width="1"/><circle cx="${e}" cy="${t}" r="3.6" fill="#273746"/>`,I=(e,t)=>`<g transform="translate(${e} ${t})" stroke="#e4eff8" stroke-width="1.35" fill="none"><circle r="3.5"/><line y1="-7" y2="-4.3"/><line y1="4.3" y2="7"/><line x1="-7" x2="-4.3"/><line x1="4.3" x2="7"/><line x1="-5" y1="-5" x2="-3" y2="-3"/><line x1="3" y1="3" x2="5" y2="5"/><line x1="-5" y1="5" x2="-3" y2="3"/><line x1="3" y1="-3" x2="5" y2="-5"/></g>`,L=(e,t,n)=>`<circle cx="${e}" cy="${t}" r="6.5" fill="#0b151e" stroke="#5393c4" stroke-width="1"/><circle cx="${e}" cy="${t}" r="4.2" class="stc-spg-led" data-spg="${n}"/><circle cx="${e-1.3}" cy="${t-1.3}" r="1.1" fill="#fff" fill-opacity="0.25"/>`,R=(e,t,n,r,i,a=14,o=10)=>`<rect x="${e}" y="${t}" width="${n}" height="24" rx="1" fill="#0a141d" stroke="#5393c4" stroke-width="1"/>`+r.map((e,n)=>`<rect x="${e}" y="${t+4}" width="${a}" height="16" fill="#dce4eb"/><rect x="${e+(a-o)/2}" y="${i[n]?t+5:t+12}" width="${o}" height="7" fill="#1b3a54"/>`).join(``),yt=`<svg viewBox="0 0 260 640" preserveAspectRatio="xMidYMid meet" role="img" aria-label="SPG-120N phase and input status">
  <defs>${vt(`stcSpgA`)}</defs>
  <rect width="260" height="640" rx="4" fill="url(#stcSpgA)" stroke="#0f2b42" stroke-width="2"/>
  <rect x="30" y="52" width="28" height="40" rx="2" fill="#0d1822" stroke="#5393c4" stroke-width="1"/><rect x="35" y="59" width="18" height="26" rx="1" fill="#1d2730"/><circle cx="44" cy="72" r="5" fill="#374654"/>
  <text x="145" y="76" class="stc-spg-s" font-size="10.5">AUX / RESET ACCESS</text>
  <polyline points="24,126 24,112 72,112" class="stc-spg-l"/><text x="130" y="116" class="stc-spg-s" font-size="12">CHROMA PHASE</text><polyline points="188,112 236,112 236,126" class="stc-spg-l"/>
  <text x="62" y="144" class="stc-spg-s" font-size="10">VAR</text>${F(62,164)}
  ${R(115,146,84,[121,141,161,181],[!1,!0,!1,!0])}
  <polyline points="128,172 128,194 112,194" class="stc-spg-l"/><text x="106" y="198" class="stc-spg-s stc-spg-end" font-size="10">90°</text>
  <polyline points="148,172 148,212 112,212" class="stc-spg-l"/><text x="106" y="216" class="stc-spg-s stc-spg-end" font-size="10">180°</text>
  <polyline points="168,172 168,230 112,230" class="stc-spg-l"/><text x="106" y="234" class="stc-spg-s stc-spg-end" font-size="10">LINE ADV</text>
  <polyline points="188,172 188,248 112,248" class="stc-spg-l"/><text x="106" y="252" class="stc-spg-s stc-spg-end" font-size="10">AUTO SC KILL</text>
  <polyline points="24,292 24,278 76,278" class="stc-spg-l"/><text x="130" y="282" class="stc-spg-s" font-size="12">HORIZ PHASE</text><polyline points="184,278 236,278 236,292" class="stc-spg-l"/>
  ${R(34,308,76,[39,57,75,93],[!0,!1,!0,!0],13,9)}
  <text x="72" y="348" class="stc-spg-s" font-size="10">1 2 4 8 µSEC</text>
  ${I(155,304)}<circle cx="205" cy="304" r="4" fill="none" stroke="#e4eff8" stroke-width="1.5"/>${F(180,330)}
  <circle cx="155" cy="356" r="4" fill="none" stroke="#e4eff8" stroke-width="1.5"/>${I(205,356)}
  <path d="M160,316 A22,22 0 0,0 156,346" class="stc-spg-l"/><path d="M200,316 A22,22 0 0,1 204,346" class="stc-spg-l"/>
  <text x="68" y="394" class="stc-spg-s" font-size="11">SC FREQ</text>${F(68,414)}<line x1="68" y1="425" x2="68" y2="462" class="stc-spg-l"/>
  <text x="155" y="446" class="stc-spg-s" font-size="10">CAL SCH ON INT REF</text>
  <text x="76" y="492" class="stc-spg-s" font-size="11">INPUT</text><text x="188" y="492" class="stc-spg-s" font-size="11">CORRECT</text>
  <polyline points="20,514 20,505 32,505" class="stc-spg-l"/><text x="66" y="509" class="stc-spg-s" font-size="10">VIDEO</text><polyline points="100,505 112,505 112,514" class="stc-spg-l"/>
  <polyline points="122,514 122,505 134,505" class="stc-spg-l"/><text x="156" y="509" class="stc-spg-s" font-size="10">SCH</text><polyline points="178,505 190,505 190,514" class="stc-spg-l"/>
  <text x="224" y="509" class="stc-spg-s" font-size="10">INT</text>
  <text x="34" y="532" class="stc-spg-s" font-size="9">PRES</text><text x="72" y="532" class="stc-spg-s" font-size="9">CLR</text>${I(108,529)}${I(154,529)}
  <text x="188" y="532" class="stc-spg-s" font-size="9">LCKD</text><text x="224" y="532" class="stc-spg-s" font-size="9">REF</text>
  ${L(34,566,`pres`)}${L(72,566,`clr`)}${L(108,566,`sch`)}${L(154,566,`fix`)}${L(188,566,`lckd`)}${L(224,566,`int`)}
</svg>`,bt=`<svg viewBox="0 0 280 640" preserveAspectRatio="xMidYMid meet" role="img" aria-label="SPG-120N levels and color black">
  <defs>${vt(`stcSpgB`)}</defs>
  <rect width="280" height="640" rx="4" fill="url(#stcSpgB)" stroke="#0f2b42" stroke-width="2"/>
  <text x="72" y="64" class="stc-spg-s" font-size="11">SC LEVEL</text>${F(72,88)}
  <text x="200" y="56" class="stc-spg-s" font-size="10.5">PULSE</text><text x="200" y="69" class="stc-spg-s" font-size="10.5">OUTPUTS LEVEL</text>${F(200,88)}
  <text x="72" y="132" class="stc-spg-s" font-size="10">GENLOCK V BL WIDTH</text><polyline points="72,140 72,156 96,156" class="stc-spg-l"/>
  <text x="132" y="148" class="stc-spg-s" font-size="9.5">1 2 3</text>
  ${R(104,152,56,[110,126,142],[!1,!1,!0],12,8)}
  <polyline points="116,180 116,190 148,190 148,180" class="stc-spg-l"/><line x1="132" y1="180" x2="132" y2="190" class="stc-spg-l"/>
  <polyline points="174,142 174,164 188,164" class="stc-spg-l"/><text x="194" y="162" class="stc-spg-s stc-spg-start" font-size="9.5">DELETE</text><text x="194" y="174" class="stc-spg-s stc-spg-start" font-size="9.5">AUTO KILL</text>${F(252,166)}
  <polyline points="18,228 18,214 78,214" class="stc-spg-l"/><text x="140" y="218" class="stc-spg-s" font-size="11.5">COLOR BLACK OUTPUT</text><polyline points="202,214 262,214 262,228" class="stc-spg-l"/>
  <polyline points="22,250 22,242 42,242" class="stc-spg-l"/><text x="72" y="246" class="stc-spg-s" font-size="10">REF BURST</text><polyline points="102,242 122,242 122,250" class="stc-spg-l"/>
  <text x="45" y="268" class="stc-spg-s" font-size="9">POSN</text><text x="100" y="268" class="stc-spg-s" font-size="9">WIDTH</text>${F(45,290)}${F(100,290)}
  <polyline points="154,250 154,242 178,242" class="stc-spg-l"/><text x="204" y="246" class="stc-spg-s" font-size="10">SYNC</text><polyline points="230,242 254,242 254,250" class="stc-spg-l"/>
  <text x="176" y="268" class="stc-spg-s" font-size="9">POSN</text><text x="232" y="268" class="stc-spg-s" font-size="9">WIDTH</text>${F(176,290)}${F(232,290)}
  <polyline points="22,334 22,326 48,326" class="stc-spg-l"/><text x="72" y="330" class="stc-spg-s" font-size="10">BLKG</text><polyline points="96,326 122,326 122,334" class="stc-spg-l"/>
  <text x="45" y="352" class="stc-spg-s" font-size="9">POSN</text><text x="100" y="352" class="stc-spg-s" font-size="9">WIDTH</text>${F(45,374)}${F(100,374)}
  <text x="176" y="342" class="stc-spg-s" font-size="9">SETUP</text><text x="176" y="352" class="stc-spg-s" font-size="9">LEVEL</text>${F(176,374)}
  <text x="218" y="342" class="stc-spg-s" font-size="9">SYNC</text><text x="218" y="352" class="stc-spg-s" font-size="9">LEVEL</text>${F(218,374)}
  <text x="256" y="342" class="stc-spg-s" font-size="9">BURST</text><text x="256" y="352" class="stc-spg-s" font-size="9">LEVEL</text>${F(256,374)}
</svg>`,xt=(e,t)=>`<g transform="translate(${e} ${t})"><circle r="7" fill="#8b96a0" stroke="#48535c" stroke-width="1.1"/><path d="M-3.8,-0.9 L-0.9,-0.9 L-0.9,-3.8 L0.9,-3.8 L0.9,-0.9 L3.8,-0.9 L3.8,0.9 L0.9,0.9 L0.9,3.8 L-0.9,3.8 L-0.9,0.9 L-3.8,0.9 Z" fill="#323b42" transform="rotate(25)"/></g>`,St=`<svg viewBox="0 0 260 640" preserveAspectRatio="xMidYMid meet" role="img" aria-label="SPG-120N sync pulse generator">
  <defs>${vt(`stcSpgC`)}</defs>
  <rect width="260" height="640" rx="4" fill="url(#stcSpgC)" stroke="#0f2b42" stroke-width="2"/>
  <g transform="translate(130 260)"><text class="stc-spg-t" font-size="26">SPG-120N</text><text y="22" class="stc-spg-s" font-size="12">SYNC PULSE GENERATOR</text></g>
  ${xt(95,540)}${xt(155,540)}
</svg>`,Ct=[[`M752G-A`,`Phase & Input Status`,yt],[`M752G-B`,`Levels & Color Black`,bt],[`M752G-C`,`Sync Pulse Generator`,St]];function wt(){return Ct.map(([e,t,n])=>`<section class="wbs-mod stc-mod stc-spg" data-stc="${e.toLowerCase()}" aria-label="${e} ${t}" title="${e}: the sync pulse generator, ${t.toLowerCase()}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="SPG-120N">${e}</span></div>
    <div class="stc-spg-face">${n}</div>
    <div class="wbs-mod-does">${t}</div>
  </section>`).join(``)}var Tt=``;function Et(e){let t=!!e.querySelector(`.stc-patch.on`),n=String(t);if(n===Tt&&e.querySelector(`.stc-spg-led.lit`))return;Tt=n;let r={pres:t,clr:t,sch:t,fix:!1,lckd:t,int:!t};e.querySelectorAll(`.stc-spg-led`).forEach(e=>e.classList.toggle(`lit`,!!r[e.dataset.spg]))}var Dt={a:`3,0 23,0 20,4 6,4`,b:`25,2 25,20 21,18 21,5`,c:`25,24 25,42 21,39 21,26`,d:`3,44 23,44 20,40 6,40`,e:`1,24 1,42 5,39 5,26`,f:`1,2 1,20 5,18 5,5`,g:`3,22 6,19 20,19 23,22 20,25 6,25`},Ot=[`abcdef`,`bc`,`abged`,`abgcd`,`fgbc`,`afgcd`,`afgedc`,`abc`,`abcdefg`,`abcdfg`],kt=[291,329,380,415,466,495],At=[366,452],jt=(e,t)=>`<g transform="translate(${e} 308)" data-udc-dig="${t}">${Object.entries(Dt).map(([e,t])=>`<polygon data-seg="${e}" points="${t}"/>`).join(``)}</g>`,Mt={white:[`M752C-U`,`UDC-5212`,`white front`],black:[`M752C-UB`,`UDC-5212B`,`black front`]};function z(e=`white`){let[t,n,r]=Mt[e],i=e,a=Array.from({length:60},(e,t)=>{let n=t%5==0?`<rect class="led" x="-6.5" y="-224" width="13" height="24" rx="6.5"/><rect class="core" x="-2.8" y="-220" width="5.6" height="16" rx="2.8"/>`:`<circle class="led" cy="-214" r="7.5"/><circle class="core" cy="-214" r="3.6"/>`;return`<g transform="rotate(${t*6})" data-udc-led="${t}">${n}</g>`}).join(``);return`<section class="wbs-mod stc-mod stc-udc stc-udc-${e}" data-rack-units="3" style="--rack-units:3" data-stc="${t.toLowerCase()}" aria-label="${t} 12-inch digital clock, ${r}" title="${t}: the 12-inch digital clock, ${r}, a ring of LEDs to the second (the LED clock's zone)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="${n}">${t}</span></div>
    <div class="stc-face"><svg viewBox="130 65 540 530" role="img" aria-label="12-inch digital clock, ${r}">
      <defs>
        <linearGradient id="stcUdcCase${i}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" class="stc-udc-c0"/><stop offset="35%" class="stc-udc-c1"/><stop offset="100%" class="stc-udc-c2"/></linearGradient>
        <radialGradient id="stcUdcDial${i}" cx="50%" cy="46%" r="52%"><stop offset="0%" class="stc-udc-d0"/><stop offset="78%" class="stc-udc-d1"/><stop offset="94%" class="stc-udc-d2"/><stop offset="100%" class="stc-udc-d3"/></radialGradient>
        <radialGradient id="stcUdcShade${i}" cx="50%" cy="50%" r="50%"><stop offset="88%" stop-color="#000" stop-opacity="0"/><stop offset="97%" stop-color="#000" stop-opacity="0.16"/><stop offset="100%" stop-color="#000" stop-opacity="0.35"/></radialGradient>
        <linearGradient id="stcUdcWin${i}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#4d0000"/><stop offset="50%" stop-color="#6b0000"/><stop offset="100%" stop-color="#3b0000"/></linearGradient>
      </defs>
      <rect x="130" y="65" width="540" height="530" rx="6" fill="url(#stcUdcCase${i})" stroke="#0d0a0b" stroke-width="3"/>
      <line x1="134" y1="68" x2="666" y2="68" stroke="#5c5255" stroke-width="1.5" opacity="0.6"/>
      <circle cx="400" cy="330" r="244" fill="url(#stcUdcDial${i})"/><circle cx="400" cy="330" r="244" fill="url(#stcUdcShade${i})"/>
      <g class="stc-udc-ring" transform="translate(400 330)">${a}</g>
      ${[[`0`,400,148],[`5`,491,172],[`10`,556,238],[`15`,582,330],[`20`,556,422],[`25`,491,488],[`30`,400,512],[`35`,309,488],[`40`,244,422],[`45`,218,330],[`50`,244,238],[`55`,309,172]].map(([e,t,n])=>`<text x="${t}" y="${n}" class="stc-udc-num">${e}</text>`).join(``)}
      <text x="400" y="476" class="stc-udc-brand">LEITCH</text>
      <rect x="275" y="302" width="248" height="56" rx="2" fill="url(#stcUdcWin${i})" stroke="#1a1212" stroke-width="1"/>
      <g class="stc-udc-digits">${kt.map((e,t)=>jt(e,t)).join(``)}
        ${At.map(e=>`<circle cx="${e}" cy="319" r="3.4"/><circle cx="${e}" cy="341" r="3.4"/>`).join(``)}</g>
      <g transform="translate(534 304)" class="stc-udc-ap">
        <g data-udc-ap="am"><rect width="20" height="14" rx="7"/><text x="10" y="7.5">AM</text></g>
        <g data-udc-ap="pm" transform="translate(0 28)"><rect width="20" height="14" rx="7"/><text x="10" y="7.5">PM</text></g></g>
    </svg></div>
    <div class="wbs-mod-does">12-inch Digital Clock</div>
  </section>`}var Nt=new WeakMap;function Pt(e,t=Date.now()){e.querySelectorAll(`.stc-udc`).forEach(e=>{let n=S(e.dataset.stc??`m752c-u`,g(w),t),r=n.h%12||12,i=`${r<10?` `:String(r)[0]}${r%10}${String(n.m).padStart(2,`0`)}${String(n.s).padStart(2,`0`)}`,a=`${i}|${n.h>=12}`;Nt.get(e)!==a&&(Nt.set(e,a),e.querySelectorAll(`[data-udc-led]`).forEach(e=>e.classList.toggle(`lit`,+e.dataset.udcLed<=n.s)),e.querySelectorAll(`[data-udc-dig]`).forEach(e=>{let t=i[+e.dataset.udcDig],n=t===` `?``:Ot[+t];e.querySelectorAll(`polygon`).forEach(e=>e.classList.toggle(`on`,n.includes(e.dataset.seg)))}),e.querySelector(`[data-udc-ap="am"]`)?.classList.toggle(`on`,n.h<12),e.querySelector(`[data-udc-ap="pm"]`)?.classList.toggle(`on`,n.h>=12))})}var Ft=[[`m752c-v.1`,`America/Toronto`],[`m752c-v.2`,`Asia/Hong_Kong`],[`m752c-v.3`,`America/Sao_Paulo`],[`m752c-v.4`,`Africa/Johannesburg`],[`m752c-v.5`,`Asia/Singapore`]],It=n(`xtm.clocks.dtd`),Lt={a:`10,4 54,4 48,11 16,11`,b:`56,6 54,42 47,38 49,13`,c:`54,46 52,82 45,75 47,50`,d:`6,84 50,84 44,77 12,77`,e:`4,46 6,82 13,75 11,50`,f:`6,6 8,42 15,38 13,13`,g:`10,44 16,39 48,39 54,44 48,49 16,49`},Rt=[`abcdef`,`bc`,`abged`,`abgcd`,`fgbc`,`afgcd`,`afgedc`,`abc`,`abcdefg`,`abcdfg`],zt=[630,713,847,930,1064,1147],B=(e,t)=>`<g transform="translate(${e} ${t})"><circle r="10.5" fill="#121417" opacity="0.5"/><circle r="9.5" fill="url(#stcDtdScrew)" stroke="#4a4f54" stroke-width="0.8"/><path d="M-5.5,-1.6 L-1.6,-1.6 L-1.6,-5.5 L1.6,-5.5 L1.6,-1.6 L5.5,-1.6 L5.5,1.6 L1.6,1.6 L1.6,5.5 L-1.6,5.5 L-1.6,1.6 L-5.5,1.6 Z" fill="#2c2f33"/></g>`;function Bt(t,n,r){let i=zt.map((e,t)=>`<g transform="translate(${e} 43) skewX(-6)" data-dtd-dig="${t}">${Object.entries(Lt).map(([e,t])=>`<polygon data-seg="${e}" points="${t}"/>`).join(``)}</g>`).join(``),a=(e,t)=>`<rect x="${e}" y="${t}" width="38" height="26" rx="13" fill="#fff" stroke="#8a9299" stroke-width="2"/>`,o=m(g(t,n)),s=r?``:`<defs>
        <linearGradient id="stcDtdAlu" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#e2e5e8"/><stop offset="50%" stop-color="#c4c8cc"/><stop offset="100%" stop-color="#9aa0a6"/></linearGradient>
        <linearGradient id="stcDtdBlue" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1b74a8"/><stop offset="35%" stop-color="#2994cc"/><stop offset="70%" stop-color="#1f85bc"/><stop offset="100%" stop-color="#146999"/></linearGradient>
        <linearGradient id="stcDtdSheen" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#fff" stop-opacity="0.18"/><stop offset="18%" stop-color="#fff" stop-opacity="0.02"/><stop offset="82%" stop-color="#000" stop-opacity="0.02"/><stop offset="100%" stop-color="#000" stop-opacity="0.22"/></linearGradient>
        <linearGradient id="stcDtdWin" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#240202"/><stop offset="50%" stop-color="#360303"/><stop offset="100%" stop-color="#1a0101"/></linearGradient>
        <linearGradient id="stcDtdBay" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#4d0808"/><stop offset="50%" stop-color="#660d0d"/><stop offset="100%" stop-color="#470707"/></linearGradient>
        <radialGradient id="stcDtdScrew" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#fff"/><stop offset="45%" stop-color="#d4d8dc"/><stop offset="80%" stop-color="#7c8288"/><stop offset="100%" stop-color="#3b3f42"/></radialGradient>
      </defs>`;return`<div class="stc-dtd-row" data-dtd="${t}"><svg viewBox="0 0 1900 175" role="img" aria-label="Digital time display ${r+1}, ${Vt(o)}">${s}
      <rect width="1900" height="175" rx="4" fill="url(#stcDtdAlu)" stroke="#6c7278" stroke-width="1.5"/>
      <rect x="4" y="6" width="1892" height="163" rx="2" fill="url(#stcDtdBlue)"/><rect x="4" y="6" width="1892" height="163" rx="2" fill="url(#stcDtdSheen)"/>
      ${a(14,14)}${a(14,135)}${a(1848,14)}${a(1848,135)}
      <g transform="translate(52 71)"><rect width="132" height="33" rx="2" fill="#e6edf2" stroke="#0c3c5c" stroke-width="1"/><rect x="3" y="3" width="126" height="27" rx="1" fill="#186da3"/><text x="66" y="24.5" class="stc-dtd-badge">LEITCH</text></g>
      <g data-stc-zone="${t}" data-stc-zone-default="${n}" role="button" tabindex="0" class="stc-dtd-win"><title>${Vt(o)}: touch for the next zone</title><rect x="595" y="29" width="710" height="117" rx="3" fill="url(#stcDtdWin)" stroke="#122d3d" stroke-width="2.5"/>
      <rect x="615" y="33" width="174" height="109" fill="url(#stcDtdBay)"/><rect x="832" y="33" width="174" height="109" fill="url(#stcDtdBay)"/><rect x="1049" y="33" width="174" height="109" fill="url(#stcDtdBay)"/>
      <g class="stc-dtd-digits">${i}<circle cx="810" cy="68" r="5"/><circle cx="810" cy="108" r="5"/><circle cx="1027" cy="68" r="5"/><circle cx="1027" cy="108" r="5"/></g>
      </g><g class="stc-dtd-ap"><text x="1268" y="57" data-dtd-ap="am">AM</text><text x="1268" y="123" data-dtd-ap="pm">PM</text></g>
      ${B(560,43)}${B(560,132)}${B(1340,43)}${B(1340,132)}
      <g class="stc-dtd-silk"><text x="1765" y="64" font-size="25" font-weight="700" letter-spacing="1.2">DTD-5200</text><text x="1765" y="98" font-size="13.5">DIGITAL</text><text x="1765" y="114" font-size="13.5">TIME DISPLAY</text></g>
    </svg>${e(It,t,o,{cls:`stc-dtd-tape`})}</div>`}var Vt=e=>e.replace(/[&<>"]/g,e=>`&#${e.charCodeAt(0)};`);function Ht(){return`<section class="wbs-mod stc-mod stc-dtd" data-rack-units="6" style="--rack-units:6" data-stc="m752c-v" aria-label="M752C-V digital time displays" title="M752C-V: five digital time displays, 12-hour, each its own zone (touch the digits), each its masking tape">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="DTD-5200">M752C-V</span></div>
    <div class="stc-well stc-dtd-well">${Ft.map(([e,t],n)=>Bt(e,t,n)).join(``)}</div>
    <div class="wbs-mod-does">Digital Time Display</div>
  </section>`}var Ut=new WeakMap;function Wt(e,t=Date.now()){e.querySelectorAll(`.stc-dtd-row`).forEach(e=>{let n=e.dataset.dtd,r=S(`m752c-v`,g(n,Ft.find(e=>e[0]===n)?.[1]),t),i=r.h%12||12,a=`${i<10?` `:String(i)[0]}${i%10}${String(r.m).padStart(2,`0`)}${String(r.s).padStart(2,`0`)}`,o=`${a}|${r.h>=12}`;Ut.get(e)!==o&&(Ut.set(e,o),e.querySelectorAll(`[data-dtd-dig]`).forEach(e=>{let t=a[+e.dataset.dtdDig],n=t===` `?``:Rt[+t];e.querySelectorAll(`polygon`).forEach(e=>e.classList.toggle(`on`,n.includes(e.dataset.seg)))}),e.querySelector(`[data-dtd-ap="am"]`)?.classList.toggle(`on`,r.h<12),e.querySelector(`[data-dtd-ap="pm"]`)?.classList.toggle(`on`,r.h>=12))})}var V=300,Gt=(e,t)=>[V+t*Math.sin(e*Math.PI/180),V-t*Math.cos(e*Math.PI/180)],Kt=e=>e===1?`m752c-w`:`m752c-w${e}`,qt=[`America/New_York`,`America/Los_Angeles`,`Europe/London`,`Europe/Paris`,`Asia/Dubai`,`Asia/Tokyo`,`Australia/Sydney`],H=e=>g(e,qt[(/w(\d+)$/.exec(e)?.[1]??1)-1]??`local`);function Jt(e=1){let t=Kt(e),n=t.replace(/\W/g,``),r=Array.from({length:60},(e,t)=>{if(t===30)return``;let n=t%5==0;return`<rect x="${n?-7:-3}" y="${n?-232:-230}" width="${n?14:6}" height="${n?14:12}" transform="translate(${V} ${V}) rotate(${t*6})" fill="#111"/>`}).join(``),i=Array.from({length:12},(e,t)=>{let n=t+1,[r,i]=Gt(n*30,188),[a,o]=Gt(n*30-9,140);return`<text x="${r}" y="${i}" class="stc-w14-n">${n}</text><text x="${a}" y="${o}" class="stc-w14-r">${n+12}</text>`}).join(``),a=[[-62,-71],[62,-71],[-62,57],[62,57]].map(([e,t])=>`<use href="#stcW14Screw${n}" transform="translate(${V+e} ${V+t})"/>`).join(``),o=e===1?`M752C-W`:`M752C-W${e}`;return`<section class="wbs-mod stc-mod stc-w14${be(t)?` stc-turned`:``}" data-rack-units="3" style="--rack-units:3" data-stc="${t}" aria-label="${o} 14-inch wall clock" title="${o}: the 14-inch wall clock, 24-hour red figures, chunky hands stepping each second; touch the case for its back (the LTC terminals)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="ADC-5110">${o}</span></div>
    <div class="stc-face"><svg class="stc-front" viewBox="0 0 600 600" role="img" aria-label="14-inch wall clock">
      <defs><radialGradient id="stcW14Case${n}" cx="30%" cy="20%" r="90%"><stop offset="0%" stop-color="#2a2b2d"/><stop offset="100%" stop-color="#0b0b0c"/></radialGradient>
        <radialGradient id="stcW14Dial${n}" cx="50%" cy="46%" r="54%"><stop offset="0%" stop-color="#e5e8eb"/><stop offset="72%" stop-color="#d7dce0"/><stop offset="95%" stop-color="#b9c0c6"/><stop offset="100%" stop-color="#9aa2a9"/></radialGradient>
        <radialGradient id="stcW14Lit${n}" cx="50%" cy="50%" r="54%"><stop offset="0%" stop-color="#fff"/><stop offset="52%" stop-color="#f7fbff"/><stop offset="82%" stop-color="#dff0ff"/><stop offset="100%" stop-color="#b8dcfa"/></radialGradient>
        <radialGradient id="stcW14Core${n}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#fff" stop-opacity="0.85"/><stop offset="55%" stop-color="#cce8ff" stop-opacity="0.45"/><stop offset="100%" class="stc-glow-stop" stop-opacity="0"/></radialGradient>
        <radialGradient id="stcW14Glow${n}" cx="50%" cy="46%" r="52%"><stop offset="76%" class="stc-glow-stop" stop-opacity="0"/><stop offset="90%" class="stc-glow-stop" stop-opacity="0.32"/><stop offset="97%" class="stc-glow-stop" stop-opacity="0.72"/><stop offset="100%" class="stc-glow-stop" stop-opacity="0.95"/></radialGradient>
        <linearGradient id="stcW14Top${n}" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" class="stc-glow-stop" stop-opacity="0.65"/><stop offset="35%" class="stc-glow-stop" stop-opacity="0.18"/><stop offset="100%" class="stc-glow-stop" stop-opacity="0"/></linearGradient>
        <radialGradient id="stcW14Led${n}"><stop offset="0%" stop-color="#ff4d5a" stop-opacity="0.95"/><stop offset="35%" stop-color="#ff1a2c" stop-opacity="0.55"/><stop offset="100%" stop-color="#ff0018" stop-opacity="0"/></radialGradient>
        <radialGradient id="stcW14Warm${n}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff0a6"/><stop offset="58%" stop-color="#ffe07a"/><stop offset="84%" stop-color="#ffc233"/><stop offset="96%" stop-color="#ff9d00"/><stop offset="100%" stop-color="#d97706"/></radialGradient>
        <radialGradient id="stcW14Vig${n}" cx="50%" cy="46%" r="50%"><stop offset="70%" stop-color="#fff" stop-opacity="0"/><stop offset="94%" stop-color="#8a4b00" stop-opacity="0.18"/><stop offset="100%" stop-color="#422000" stop-opacity="0.35"/></radialGradient>
        <radialGradient id="stcW14Ring${n}" cx="50%" cy="50%" r="50%"><stop offset="82%" stop-color="#f2e6c9"/><stop offset="90%" stop-color="#dcd2bd"/><stop offset="97%" stop-color="#9c9586"/><stop offset="100%" stop-color="#4a463e"/></radialGradient>
        <radialGradient id="stcW14Bleed${n}" cx="50%" cy="48%" r="48%"><stop offset="55%" stop-color="#ffbb33" stop-opacity="0.18"/><stop offset="78%" stop-color="#d48817" stop-opacity="0.06"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
        <linearGradient id="stcW14Glare${n}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#fff" stop-opacity="0.35"/><stop offset="40%" stop-color="#fff" stop-opacity="0.05"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <clipPath id="stcW14Clip${n}"><circle cx="${V}" cy="${V}" r="254"/></clipPath>
        <filter id="stcW14Sh${n}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="6" dy="9" stdDeviation="4" flood-opacity="0.35"/></filter>
        <filter id="stcW14Halo${n}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
        <radialGradient id="stcW14Head${n}" cx="40%" cy="40%" r="60%"><stop offset="0%" stop-color="#fff"/><stop offset="55%" stop-color="#b5b7ba"/><stop offset="100%" stop-color="#4a4c4f"/></radialGradient>
        <g id="stcW14Screw${n}"><circle r="6.4" fill="#8f9297" opacity="0.5"/><circle r="5.4" fill="url(#stcW14Head${n})" stroke="#555" stroke-width="0.6"/>
          <g transform="rotate(20)"><rect x="-3.1" y="-0.8" width="6.2" height="1.6" fill="#3a3c3f"/><rect x="-0.8" y="-3.1" width="1.6" height="6.2" fill="#3a3c3f"/></g></g></defs>
      <rect width="600" height="600" rx="6" fill="url(#stcW14Case${n})" data-stc-flip="${t}" class="stc-flip"><title>Touch the case: the back, with the LTC terminals</title></rect>
      <circle cx="${V}" cy="${V}" r="300" fill="url(#stcW14Bleed${n})" class="stc-w14-warm"/>
      <circle cx="${V}" cy="${V}" r="272" class="stc-w14-halo" filter="url(#stcW14Halo${n})"/>
      <circle cx="${V}" cy="${V}" r="262" fill="#050505"/><circle cx="${V}" cy="${V}" r="254" fill="url(#stcW14Dial${n})"/>
      <g class="stc-w14-lit"><circle cx="${V}" cy="${V}" r="254" fill="url(#stcW14Lit${n})"/><circle cx="${V}" cy="${V}" r="254" fill="url(#stcW14Core${n})"/></g>
      <g class="stc-w14-warm"><circle cx="${V}" cy="${V}" r="266" fill="#ffb833" opacity="0.22" filter="url(#stcW14Halo${n})"/><circle cx="${V}" cy="${V}" r="262" fill="url(#stcW14Ring${n})" stroke="#2a2722" stroke-width="3"/><circle cx="${V}" cy="${V}" r="256" fill="#e6be5c"/><circle cx="${V}" cy="${V}" r="252" fill="url(#stcW14Warm${n})"/><circle cx="${V}" cy="${V}" r="252" fill="url(#stcW14Vig${n})"/></g>
      <g clip-path="url(#stcW14Clip${n})" class="stc-w14-glow"><circle cx="${V}" cy="${V}" r="254" fill="url(#stcW14Glow${n})"/>
        <circle cx="${V}" cy="${V}" r="254" fill="none" stroke="url(#stcW14Top${n})" stroke-width="29"/>
        <circle cx="${V}" cy="${V}" r="252.5" fill="none" class="stc-glow-line" stroke-width="3"/></g>
      ${r}${i}${a}
      <text x="${V}" y="395" class="stc-w14-brand">LEITCH</text>
      <g class="stc-w14-led"><title>FREE RUN: lit while the clock runs on its own</title><circle cx="${V}" cy="541" r="16" fill="url(#stcW14Led${n})"/><circle cx="${V}" cy="541" r="4.6" fill="#ff2a3c"/><circle cx="${V}" cy="541" r="2" fill="#ffe5e8"/></g>
      <g filter="url(#stcW14Sh${n})">
        <polygon data-w14="h" points="-18,40 18,40 15,-132 -15,-132" fill="#111"/>
        <polygon data-w14="m" points="-15,46 15,46 6,-224 -6,-224" fill="#111"/>
        <polygon data-w14="s" points="-20,76 20,76 5,-228 -5,-228" fill="#ff2418"/>
        <circle cx="${V}" cy="${V}" r="7" fill="#c8160e"/><circle cx="${V}" cy="${V}" r="3" fill="#7a0c07"/>
      </g>
      <ellipse cx="${V}" cy="135" rx="200" ry="92" fill="url(#stcW14Glare${n})" clip-path="url(#stcW14Clip${n})" class="stc-w14-warm" pointer-events="none"/>
      ${fe(V,22,300,de(t,H(t)),-1.5,15)}
    </svg>${Ce(t,H(t))}</div>
    <div class="wbs-mod-does">14-inch Wall Clock · LTC IN</div>
  </section>`}var Yt=new WeakMap;function Xt(e,t=Date.now()){e.querySelectorAll(`.stc-w14`).forEach(e=>{let n=e.dataset.stc,r=me(n,t),i=r===null?re(H(n),t+_e(n)):{h:Math.floor(r/36e5),m:Math.floor(r/6e4)%60,s:Math.floor(r/1e3)%60,ms:r%1e3},a=ve(n),o=le(n),s=ye(n),c=`${o.colour}/${o.level}/${r!==null}/${s}`;e.dataset.look!==c&&(e.dataset.look=c,e.style.setProperty(`--stc-glow`,o.colour),e.style.setProperty(`--stc-glow-level`,String(o.level)),e.classList.toggle(`stc-on-ltc`,r!==null),e.classList.toggle(`stc-warm`,s));let l=a?`${t}`:`${i.h}:${i.m}:${i.s}`;if(Yt.get(e)===l)return;Yt.set(e,l);let u={h:(i.h%12+i.m/60)*30,m:(i.m+i.s/60)*6,s:(i.s+(a?i.ms/1e3:0))*6};e.querySelectorAll(`[data-w14]`).forEach(e=>e.setAttribute(`transform`,`translate(${V} ${V}) rotate(${u[e.dataset.w14]})`))})}var U=3600,Zt=`wbs-m752c-t`,W=300,Qt=(e,t)=>[W+t*Math.sin(e*Math.PI/180),W-t*Math.cos(e*Math.PI/180)],G=(()=>{let e={dir:`down`,set:U,from:0,acc:0,base:0,run:!1,light:!0};try{return{...e,...JSON.parse(localStorage.getItem(Zt)||`{}`)}}catch{return e}})(),$t=()=>{try{localStorage.setItem(Zt,JSON.stringify(G))}catch{}},K=()=>G.dir===`up`?U-G.from:G.set,q=e=>Math.min(K(),G.acc+(G.run?(e-G.base)/1e3:0)),en=e=>G.dir===`up`?G.from+q(e):G.set-q(e);function tn(){let e=Array.from({length:60},(e,t)=>{if(t===30)return``;let n=t%5==0;return`<rect x="${n?296:298}" y="${n?88:90}" width="${n?8:4}" height="${n?10:8}" transform="rotate(${t*6} ${W} ${W})"/>`}).join(``),t=Array.from({length:12},(e,t)=>{let[n,r]=Qt(t*30,170);return t===6?``:`<text x="${n.toFixed(1)}" y="${r.toFixed(1)}">${t*5}</text>`}).join(``),n=Array.from({length:12},(e,t)=>{let[n,r]=Qt(t*30,122);return`<text x="${n.toFixed(1)}" y="${r.toFixed(1)}">${t?60-t*5:60}</text>`}).join(``),r=e=>`<use href="#stcTMin" fill="${e[0]}" data-apk-hand="min"/><use href="#stcTSec" fill="${e[1]}" data-apk-hand="sec"/>`,i=(e,t,n)=>`<button type="button" class="wbs-key" data-apk-key="${e}" title="${n}">${t}</button>`;return`<section class="wbs-mod stc-mod stc-apk" data-rack-units="3" style="--rack-units:3" data-stc="m752c-t" aria-label="M752C-T one-hour up/down timer" title="M752C-T: the one-hour up/down timer. Stopped, touch the dial to set the minutes">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="APK-4483">M752C-T</span></div>
    <div class="stc-face"><svg viewBox="44 44 512 512" role="img" aria-label="One-hour timer dial" data-apk-dial>
      <defs>
        <linearGradient id="stcTCase" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#222428"/><stop offset="50%" stop-color="#17191c"/><stop offset="100%" stop-color="#0e1012"/></linearGradient>
        <radialGradient id="stcTRoom" cx="50%" cy="46%" r="54%"><stop offset="0%" stop-color="#e8ebee"/><stop offset="72%" stop-color="#dce1e5"/><stop offset="95%" stop-color="#bfc6cc"/><stop offset="100%" stop-color="#a2aab1"/></radialGradient>
        <radialGradient id="stcTLit" cx="50%" cy="50%" r="54%"><stop offset="0%" stop-color="#fff"/><stop offset="55%" stop-color="#f7fbff"/><stop offset="84%" stop-color="#e0f1ff"/><stop offset="100%" stop-color="#bce0fc"/></radialGradient>
        <radialGradient id="stcTCore" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#fff" stop-opacity="0.88"/><stop offset="55%" stop-color="#cce8ff" stop-opacity="0.45"/><stop offset="100%" stop-color="#7ec4ff" stop-opacity="0"/></radialGradient>
        <radialGradient id="stcTLed"><stop offset="0%" stop-color="#ff4d5a" stop-opacity="0.95"/><stop offset="35%" stop-color="#ff1a2c" stop-opacity="0.55"/><stop offset="100%" stop-color="#ff0018" stop-opacity="0"/></radialGradient>
        <filter id="stcTSoft" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur stdDeviation="5.5"/></filter>
        <filter id="stcTCrisp" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur stdDeviation="2.5"/></filter>
        <clipPath id="stcTClip"><circle cx="${W}" cy="${W}" r="228"/></clipPath>
        <polygon id="stcTMin" points="290,352 310,352 304,104 296,104"/>
        <polygon id="stcTSec" points="293.5,376 306.5,376 303,102 297,102"/>
      </defs>
      <rect x="44" y="44" width="512" height="512" rx="4" fill="url(#stcTCase)" stroke="#2c2f34" stroke-width="2"/>
      <circle cx="${W}" cy="${W}" r="233" fill="#0a0b0d"/>
      <circle cx="${W}" cy="${W}" r="228" class="stc-apk-dial"/>
      <circle cx="${W}" cy="${W}" r="228" fill="url(#stcTCore)" class="stc-apk-core"/>
      <g class="stc-apk-ticks">${e}</g>
      <g class="stc-apk-up">${t}</g>
      <g class="stc-apk-down">${n}</g>
      <text x="${W}" y="238" class="stc-apk-brand">LEITCH</text>
      <text x="${W}" y="258" class="stc-apk-model">APK-4483</text><text x="${W}" y="356" class="stc-apk-model">UP / DOWN · 1 HOUR</text>
      <text x="${W}" y="519" class="stc-apk-made">MADE IN USA</text>
      <circle cx="249" cy="306" r="2.8" fill="#52565a"/><circle cx="352" cy="296" r="2.8" fill="#52565a"/>
      <g class="stc-apk-led"><circle cx="${W}" cy="507" r="18" fill="url(#stcTLed)"/><circle cx="${W}" cy="507" r="4.2" fill="#ff2a3c"/><circle cx="${W}" cy="507" r="2" fill="#ffe5e8"/></g>
      <g clip-path="url(#stcTClip)" class="stc-apk-shadow">
        <g transform="translate(8 10)" filter="url(#stcTSoft)" opacity="0.30">${r([`#000`,`#000`])}</g>
        <g transform="translate(4 5)" filter="url(#stcTCrisp)" opacity="0.36">${r([`#000`,`#000`])}</g>
      </g>
      ${r([`#1c1e20`,`#c8232c`])}
      <circle cx="${W}" cy="${W}" r="10" fill="#1e2022"/><circle cx="${W}" cy="${W}" r="3.5" fill="#9ca3af"/>
    </svg></div>
    <div class="wbs-keys stc-apk-keys">${i(`up`,`UP`,`Count up from where the dial is set, to the hour`)}${i(`down`,`DOWN`,`Count down from the set time to 0`)}${i(`run`,`START`,`Start / stop`)}${i(`reset`,`RESET`,`UP: back to 0. DOWN: back to the set time`)}${i(`light`,`LIGHT`,`The backlight`)}</div>
    <div class="wbs-mod-does">One-Hour Up/Down Timer</div>
  </section>`}function nn(e,t){let n=e.closest(`[data-apk-key]`),r=Date.now();if(n){let e=en(r);switch(n.dataset.apkKey){case`up`:case`down`:{let t=n.dataset.apkKey;if(t===G.dir)break;G.dir=t,G.acc=0,G.base=r,t===`up`?G.from=Math.max(0,Math.min(U,e)===U?0:e):G.set=Math.max(60,Math.round(e)||U);break}case`run`:G.run?(G.acc=q(r),G.run=!1):(q(r)>=K()&&(G.acc=0),G.base=r,G.run=!0);break;case`reset`:G.acc=0,G.base=r,G.dir===`up`&&(G.from=0);break;case`light`:G.light=!G.light}return $t(),!0}let i=e.closest(`svg[data-apk-dial]`);if(!i)return!1;if(G.run||!(t instanceof MouseEvent))return!0;let a=i.getBoundingClientRect(),o=t.clientX-(a.left+a.width/2),s=t.clientY-(a.top+a.height/2),c=Math.round((Math.atan2(o,-s)*180/Math.PI+360)%360/6)%60;return G.dir===`down`?G.set=(c||60)*60:G.from=c*60,G.acc=0,G.base=r,$t(),!0}var rn=new WeakMap;function an(e,t=Date.now()){e.querySelectorAll(`.stc-apk`).forEach(e=>{let n=Math.floor(en(t)+(G.dir===`down`?.999:0)),r=q(t)>=K();r&&G.run&&(G.acc=K(),G.run=!1,$t());let i=r&&Math.floor(t/400)%2==0,a=`${n}|${G.dir}|${G.run}|${G.light}|${r}|${i}`;if(rn.get(e)===a)return;rn.set(e,a);let o=n/U*360,s=n%60*6;e.querySelectorAll(`[data-apk-hand="min"]`).forEach(e=>e.setAttribute(`transform`,`rotate(${o.toFixed(2)} ${W} ${W})`)),e.querySelectorAll(`[data-apk-hand="sec"]`).forEach(e=>e.setAttribute(`transform`,`rotate(${s} ${W} ${W})`)),e.classList.toggle(`stc-apk-lit`,G.light),e.classList.toggle(`stc-apk-on`,G.run||i),e.dataset.apkDir=G.dir,e.querySelectorAll(`[data-apk-key]`).forEach(e=>{let t=e.dataset.apkKey===G.dir||e.dataset.apkKey===`run`&&G.run||e.dataset.apkKey===`light`&&G.light;e.classList.toggle(`active`,t),e.setAttribute(`aria-pressed`,String(t))}),e.querySelector(`[data-apk-key="run"]`).textContent=G.run?`STOP`:`START`,e.querySelector(`[data-apk-dial]`).setAttribute(`aria-label`,`One-hour timer, ${G.dir===`up`?`counting up`:`counting down`}: ${Math.floor(n/60)} minutes ${n%60} seconds${G.run?``:`, stopped`}`)})}var J=300,on=`wbs-m752c-p`,sn=[36e3,18e3,3600],cn=[1,10,60,600],ln=3600,Y=(()=>{let e={dur:36e3,left:36e3,at:Date.now(),run:!0,speed:1,light:!0};try{return{...e,...JSON.parse(localStorage.getItem(on)||`{}`)}}catch{return e}})(),un=()=>{try{localStorage.setItem(on,JSON.stringify(Y))}catch{}},dn=e=>Math.max(0,Y.left-(Y.run?(e-Y.at)/1e3*Y.speed:0)),fn=e=>{Y.left=dn(e),Y.at=e},pn=86400,mn=e=>{let t=new Date(e);return(e-new Date(t.getFullYear(),t.getMonth(),t.getDate()).getTime())/1e3};function hn(e){fn(e),Object.assign(Y,{run:!0,sync:!0})}var gn=[`blue`,`orange`,`green`,`red`];function _n(){let e=document.body?.classList;return e?e.contains(`theme-leitch`)?`LEITCH`:[...e].some(e=>e.startsWith(`theme-mccurdy`))?`McCURDY`:e.contains(`theme-mxl`)?`MXL`:e.contains(`theme-wbs-uk`)?`BRITISH WARD-BECK`:e.contains(`theme-apk`)||document.documentElement.classList.contains(`xtm-apk-layout`)?`APK`:`WARD-BECK`:`WARD-BECK`}function vn(){let e=Array.from({length:100},(e,t)=>{let n=t%10==0,r=t%5==0&&!n;return`<rect x="${n?295.5:r?297:298.5}" y="${n?88:90}" width="${n?9:r?6:3}" height="${n?11:7}" transform="rotate(${(t*3.6).toFixed(1)} ${J} ${J})"/>`}).join(``),t=(e,t)=>{let n=(-(e*36)-90)*(Math.PI/180);return`x="${(J+Math.cos(n)*t).toFixed(1)}" y="${(J+Math.sin(n)*t).toFixed(1)}"`},n=Array.from({length:10},(e,n)=>`<text ${t(n,162)}>${n}</text>`).join(``),r=Array.from({length:10},(e,n)=>`<text ${t(n,124)}>${String(n*10).padStart(2,`0`)}</text>`).join(``),i=e=>gn.map(t=>`<use href="#stcPShape-${t}" data-parl-hand="${t}"${e?` fill="${e}"`:` class="stc-parl-${t}"`}/>`).join(``),a=(e,t,n)=>`<button type="button" class="wbs-key" data-parl-key="${e}" title="${n}">${t}</button>`;return`<section class="wbs-mod stc-mod stc-parl" data-rack-units="3" style="--rack-units:3" data-stc="m752c-p" aria-label="M752C-P Ward-Beck parliamentary prototype, metric day-hour countdown" title="M752C-P: the Ward-Beck parliamentary prototype, a metric day-hour countdown, four counter-clockwise hands">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752C-P</span></div>
    <div class="stc-face"><svg viewBox="44 44 512 512" role="img" aria-label="Metric day-hour countdown" data-parl-dial>
      <defs>
        <linearGradient id="stcPCase" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#272b32"/><stop offset="50%" stop-color="#17191e"/><stop offset="100%" stop-color="#0c0e11"/></linearGradient>
        <radialGradient id="stcPLit" cx="50%" cy="50%" r="54%"><stop offset="0%" stop-color="#fff"/><stop offset="55%" stop-color="#f2f7fc"/><stop offset="85%" stop-color="#d7ebfc"/><stop offset="100%" stop-color="#9ad0fa"/></radialGradient>
        <radialGradient id="stcPRoom" cx="50%" cy="46%" r="54%"><stop offset="0%" stop-color="#e8ebee"/><stop offset="72%" stop-color="#dce1e5"/><stop offset="95%" stop-color="#bfc6cc"/><stop offset="100%" stop-color="#a2aab1"/></radialGradient>
        <radialGradient id="stcPRim" cx="50%" cy="46%" r="52%"><stop offset="76%" stop-color="#7cc4ff" stop-opacity="0"/><stop offset="90%" stop-color="#6bbdff" stop-opacity="0.32"/><stop offset="97%" stop-color="#7fd0ff" stop-opacity="0.72"/><stop offset="100%" stop-color="#a8e1ff" stop-opacity="0.95"/></radialGradient>
        <linearGradient id="stcPTop" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#9ad8ff" stop-opacity="0.65"/><stop offset="35%" stop-color="#7cc4ff" stop-opacity="0.18"/><stop offset="100%" stop-color="#7cc4ff" stop-opacity="0"/></linearGradient>
        <radialGradient id="stcPLed"><stop offset="0%" stop-color="#ff4d5a" stop-opacity="0.95"/><stop offset="35%" stop-color="#ff1a2c" stop-opacity="0.55"/><stop offset="100%" stop-color="#ff0018" stop-opacity="0"/></radialGradient>
        <filter id="stcPSoft" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur stdDeviation="5.5"/></filter>
        <filter id="stcPCrisp" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur stdDeviation="2.5"/></filter>
        <filter id="stcPGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <polygon id="stcPShape-red" points="292.5,378 307.5,378 303.5,100 296.5,100"/>
        <polygon id="stcPShape-orange" points="292,338 308,338 305,158 295,158"/>
        <polygon id="stcPShape-blue" points="291,325 309,325 306,206 294,206"/>
        <polygon id="stcPShape-green" points="295,332 305,332 302.5,198 297.5,198"/>
        <clipPath id="stcPClip"><circle cx="${J}" cy="${J}" r="228"/></clipPath>
      </defs>
      <rect x="44" y="44" width="512" height="512" rx="10" fill="url(#stcPCase)" stroke="#343a46" stroke-width="2"/>
      <circle cx="${J}" cy="${J}" r="233" fill="#090a0c"/>
      <circle cx="${J}" cy="${J}" r="228" class="stc-parl-dial"/>
      <g clip-path="url(#stcPClip)" class="stc-parl-neon">
        <circle cx="${J}" cy="${J}" r="228" fill="url(#stcPRim)"/>
        <circle cx="${J}" cy="${J}" r="228" fill="none" stroke="url(#stcPTop)" stroke-width="26"/>
        <circle cx="${J}" cy="${J}" r="226.5" fill="none" stroke="#b9e6ff" stroke-width="3" opacity="0.85"/>
      </g>
      <g class="stc-parl-ticks">${e}</g>
      <g class="stc-parl-hours">${n}</g>
      <g class="stc-parl-metric">${r}</g>
      <path transform="translate(300 234) scale(0.95)" fill="#d80621" d="M0,-28 L4,-17 L10,-19 L8,-7 L18,-13 L16,-8 L26,-6 L20,1 L23,5 L11,9 L12,15 L2,13 L2,24 L-2,24 L-2,13 L-12,15 L-11,9 L-23,5 L-20,1 L-26,-6 L-16,-8 L-18,-13 L-8,-7 L-10,-19 L-4,-17 Z"/>
      <text x="${J}" y="360" class="stc-parl-w" fill="#b91c1c" font-size="9.5" letter-spacing="1.8">PARLIAMENTARY PROTOTYPE</text>
      <text x="${J}" y="378" class="stc-parl-w" data-parl-brand fill="#1e2228" font-size="18" letter-spacing="2.4">${_n()}</text>
      <text x="${J}" y="396" class="stc-parl-w" fill="#4b5563" font-size="8.5" letter-spacing="1.3">METRIC DAY HOUR • 0–9</text>
      <text x="${J}" y="519" class="stc-parl-w" fill="#5e6266" font-size="6.5" letter-spacing="0.9">MADE IN CANADA</text>
      <circle cx="249" cy="306" r="2.8" fill="#52565a"/><circle cx="352" cy="296" r="2.8" fill="#52565a"/>
      <circle cx="${J}" cy="507" r="18" fill="url(#stcPLed)"/><circle cx="${J}" cy="507" r="4.2" fill="#ff2a3c" filter="url(#stcPGlow)" data-parl-led/><circle cx="${J}" cy="507" r="2" fill="#ffe5e8"/>
      <g clip-path="url(#stcPClip)" class="stc-parl-shadow">
        <g transform="translate(8 10)" filter="url(#stcPSoft)" opacity="0.28">${i(`#000`)}</g>
        <g transform="translate(4 5)" filter="url(#stcPCrisp)" opacity="0.34">${i(`#000`)}</g>
      </g>
      ${i()}
      <circle cx="${J}" cy="${J}" r="8.5" fill="#1e2022"/><circle cx="${J}" cy="${J}" r="3" fill="#9ca3af"/>
    </svg></div>
    <div class="stc-status stc-parl-read" data-parl-read></div>
    <div class="wbs-keys stc-parl-keys">${a(`run`,`PAUSE`,`Start / pause`)}${a(`reset`,`RESET`,`Back to the full length`)}${a(`len`,`10 MH`,`The length: 10, 5 or 1 metric hours (a touch steps it, and resets)`)}${a(`speed`,`1×`,`The speed: 1×, 10×, 60× or 600× (a touch steps it)`)}${a(`sync`,`SYNC`,`Sync to this computer: the metric hours left in today (a day is 10 MH); touch again to leave it`)}${a(`light`,`LIGHT`,`The backlight`)}</div>
    <div class="wbs-mod-does">Metric Day-Hour Countdown</div>
  </section>`}function yn(e){let t=e.closest(`[data-parl-key]`);if(!t)return!1;let n=Date.now();switch(fn(n),t.dataset.parlKey!==`light`&&t.dataset.parlKey!==`sync`&&Y.sync&&(Y.sync=!1),t.dataset.parlKey){case`sync`:Y.sync?Y.sync=!1:hn(n);break;case`run`:Y.left<=0&&(Y.left=Y.dur),Y.run=!Y.run;break;case`reset`:Y.left=Y.dur;break;case`len`:Y.dur=sn[(sn.indexOf(Y.dur)+1)%sn.length],Y.left=Y.dur;break;case`speed`:Y.speed=cn[(cn.indexOf(Y.speed)+1)%cn.length];break;case`light`:Y.light=!Y.light}return un(),!0}function bn(e,t=Date.now()){let n=e.querySelectorAll(`.stc-parl`);if(!n.length)return;let r=_n();n.forEach(e=>{let t=e.querySelector(`[data-parl-brand]`);t&&t.textContent!==r&&(t.textContent=r)});let i=dn(t);Y.run&&i<=0&&!Y.sync&&(fn(t),Y.run=!1,un());let a=Y.sync?mn(t)/pn*10:Math.min(10,i/ln),o=a*1e4%100,s=Y.sync?{blue:-(a%10*36),orange:-(a*100%100)*3.6,green:-(o%20/20)*360,red:-o*3.6}:{blue:-(a%10*36),orange:-(a*100%100/100*360),green:-(i%20/20*360),red:-(i%60/60*360)};Tn(e,t);let c=(.55+.45*Math.cos(i%1*Math.PI*2)**2).toFixed(2);n.forEach(e=>{e.querySelectorAll(`[data-parl-hand]`).forEach(e=>e.setAttribute(`transform`,`rotate(${s[e.dataset.parlHand].toFixed(2)} ${J} ${J})`)),e.querySelector(`[data-parl-led]`)?.setAttribute(`opacity`,c);let t=e.querySelector(`[data-parl-read]`),n=Y.sync?`${xn(a)} METRIC · ${a.toFixed(4)} MH`:`${a.toFixed(4)} MH`;t.textContent!==n&&(t.textContent=n),e.classList.toggle(`stc-parl-lit`,Y.light);let r={run:Y.run?`PAUSE`:`START`,reset:`RESET`,len:`${Y.dur/ln} MH`,speed:`${Y.speed}×`,light:`LIGHT`,sync:`SYNC`};e.querySelectorAll(`[data-parl-key]`).forEach(e=>{let t=e.dataset.parlKey,n=t===`run`&&Y.run||t===`light`&&Y.light||t===`sync`&&!!Y.sync;e.textContent!==r[t]&&(e.textContent=r[t]),e.classList.contains(`active`)!==n&&(e.classList.toggle(`active`,n),e.setAttribute(`aria-pressed`,String(n)))})})}var xn=e=>{let t=Math.floor(e*1e4);return`${Math.floor(t/1e4)}:${String(Math.floor(t/100)%100).padStart(2,`0`)}:${String(t%100).padStart(2,`0`)}`},Sn=e=>String(Math.floor(e)).padStart(2,`0`),Cn=e=>Math.floor(e).toLocaleString(`en-CA`).replace(/,/g,` `);function wn(){let e=(e,t,n=``)=>`<div class="stc-math-row"><span>${e}</span><b${n?` data-math="${n}"`:``}>${t}</b></div>`;return`<section class="wbs-mod stc-mod stc-math" data-rack-units="2" style="--rack-units:2" data-stc="m752c-m" aria-label="M752C-M metric day math" title="M752C-M: the maths of the metric day, live, and the conversion factors">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752C-M</span></div>
    <div class="stc-well stc-math-well">
      <div class="stc-math-glass">
        ${e(`COMPUTER`,`--:--:--`,`clock`)}
        ${e(`SECONDS OF THE DAY`,`0`,`sec`)}
        ${e(`÷ 8 640 S / MH`,`0.0000 MH`,`mh`)}
        ${e(`METRIC TIME`,`0:00:00`,`metric`)}
        ${e(`OF THE DAY`,`0.00 %`,`pct`)}
      </div>
      <div class="stc-math-glass stc-math-factors">
        ${e(`1 DAY`,`10 MH = 24 H`)}
        ${e(`1 MH`,`100 MM = 2.4 H = 8 640 S`)}
        ${e(`1 MM`,`100 MS = 1.44 MIN = 86.4 S`)}
        ${e(`1 MS`,`0.864 S`)}
        ${e(`1 S`,`1.1574 MS`)}
        ${e(`1 H`,`0.41667 MH`)}
      </div>
    </div>
    <div class="wbs-mod-does">Metric Day Math</div>
  </section>`}function Tn(e,t){let n=e.querySelectorAll(`.stc-math`);if(!n.length)return;let r=new Date(t),i=mn(t),a=i/pn*10,o={clock:`${Sn(r.getHours())}:${Sn(r.getMinutes())}:${Sn(r.getSeconds())}`,sec:Cn(i),mh:`${a.toFixed(4)} MH`,metric:xn(a),pct:`${(i/pn*100).toFixed(2)} %`};n.forEach(e=>e.querySelectorAll(`[data-math]`).forEach(e=>{let t=o[e.dataset.math];e.textContent!==t&&(e.textContent=t)}))}var En=`m752c-h`,Dn={a:`10,4 54,4 48,11 16,11`,b:`56,6 54,42 47,38 49,13`,c:`54,46 52,82 45,75 47,50`,d:`6,84 50,84 44,77 12,77`,e:`4,46 6,82 13,75 11,50`,f:`6,6 8,42 15,38 13,13`,g:`10,44 16,39 48,39 54,44 48,49 16,49`},On={" ":``,"-":`g`,0:`abcdef`,1:`bc`,2:`abged`,3:`abgcd`,4:`fgbc`,5:`afgcd`,6:`afgedc`,7:`abc`,8:`abcdefg`,9:`abcdfg`},X=[`1 HR`,`2 HR`,`4 HR`,`8 HR`,`16 HR`,`30 MIN`,`UP=MINUS`,`12/24`,`INTENSITY`,`TIME(DATE)`],[,,,,,kn,An,Z,jn,Mn]=X.map((e,t)=>t),Nn=`wbs-m752c-h`,Q=(()=>{try{let e=JSON.parse(localStorage.getItem(Nn)??`null`);if(e&&Array.isArray(e.dips))return{dips:X.map((t,n)=>!!e.dips[n]),back:!!e.back}}catch{}return{dips:X.map(()=>!1),back:!1}})(),Pn=()=>{try{localStorage.setItem(Nn,JSON.stringify(Q))}catch{}},Fn=[78,178,278],In=[22,62],Ln=.55,$=(e,t)=>`<g transform="translate(${e} ${t})"><circle r="4.2" fill="url(#stcDtdvScrew)" stroke="#2a2d31" stroke-width="0.5"/><path d="M-2.6,0 H2.6 M0,-2.6 V2.6" stroke="#1a1c1f" stroke-width="0.9"/></g>`;function Rn(){let e=Fn.flatMap((e,t)=>In.map((n,r)=>`<g transform="translate(${n} ${e}) scale(${Ln}) skewX(-6)" data-dtdv-dig="${t*2+r}">${Object.entries(Dn).map(([e,t])=>`<polygon data-seg="${e}" points="${t}"/>`).join(``)}</g>`)).join(``);return`<g class="stc-dtdv-front">
    <rect width="120" height="440" rx="3" fill="url(#stcDtdvPlate)" stroke="#000" stroke-width="1"/>
    <text class="stc-dtdv-brand" x="60" y="28">LEITCH</text>
    <rect x="10" y="50" width="100" height="300" rx="2" fill="url(#stcDtdvGlass)" stroke="#000" stroke-width="1.5"/>
    <rect x="12" y="52" width="96" height="40" fill="url(#stcDtdvGlare)" opacity="0.5"/>
    ${$(16,56)}${$(104,56)}${$(16,344)}${$(104,344)}
    <g class="stc-dtdv-digits">${e}<circle cx="60" cy="152" r="3.2"/><circle cx="60" cy="252" r="3.2"/></g>
    <g class="stc-dtdv-silk"><text x="60" y="384" font-size="15" font-weight="700" letter-spacing="0.8">DTD-5200V</text><text x="60" y="402" font-size="8.2">DIGITAL</text><text x="60" y="413" font-size="8.2">TIME DISPLAY</text></g>
  </g>`}function zn(){let e=ge(En),t=X.map((e,t)=>{let n=132+t*19,r=Q.dips[t];return`<g data-dtdv-dip="${t}" class="stc-dtdv-dip" role="button" tabindex="0" aria-pressed="${r}"><title>${e}: touch to switch</title>
      <rect x="8" y="${n-2}" width="104" height="18" fill="transparent"/>
      <text class="stc-dtdv-leg" x="64" y="${n+10.5}">${e}</text>
      <rect x="70" y="${n}" width="34" height="14" rx="1" fill="#c3262a" stroke="#6b0e10" stroke-width="0.8"/>
      <text class="stc-dtdv-n" x="71.5" y="${n+9.5}">${t+1}</text>
      <rect x="${r?92:82}" y="${n+2.5}" width="10" height="9" rx="0.8" fill="#f2f2ee"/></g>`}).join(``);return`<g class="stc-dtdv-back">
    <rect width="120" height="440" rx="3" fill="url(#stcDtdvPlate)" stroke="#000" stroke-width="1"/>
    <text class="stc-dtdv-small" x="60" y="20">MADE IN CANADA</text>
    <g transform="translate(36 34)"><rect width="48" height="28" rx="2" fill="#2fa65a" stroke="#14532b"/>
      <circle cx="13" cy="10" r="6" fill="#c9a94a" stroke="#6b5520"/><path d="M8,10 H18" stroke="#6b5520" stroke-width="1.4"/>
      <circle cx="35" cy="10" r="6" fill="#c9a94a" stroke="#6b5520"/><path d="M30,10 H40" stroke="#6b5520" stroke-width="1.4"/>
      <rect x="6" y="19" width="36" height="6" fill="#1d6e3a"/></g>
    <text class="stc-dtdv-small" x="60" y="76">TIMECODE IN</text>
    <text class="stc-dtdv-src" x="60" y="92">${Bn(e.slice(0,18))}</text>
    <text class="stc-dtdv-small" x="60" y="118">SET: TOUCH A SWITCH</text>
    ${t}
    <text class="stc-dtdv-small" x="60" y="342">PARALLEL BCD OUTPUT</text>
    <rect x="16" y="348" width="88" height="22" rx="2" fill="#050506" stroke="#3a3d42"/>
    <text class="stc-dtdv-bcd" x="60" y="363" data-dtdv-bcd="1"></text>
    <text class="stc-dtdv-brand" x="60" y="404">LEITCH</text>
    <text class="stc-dtdv-small" x="60" y="418">DTD-5200V SERIES</text>
  </g>`}var Bn=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]);function Vn(){return`<section class="wbs-mod stc-mod stc-dtdv${Q.dips[jn]?` stc-dtdv-dim`:``}" data-stc="m752c-h" aria-label="M752C-H vertical digital time display" title="M752C-H: the digital time display stood on end. TIMECODE IN: its LTC IN key. Touch it to turn it round (the switches on its back)">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="DTD-5200V">M752C-H</span></div>
    <div class="stc-well"><svg viewBox="0 0 120 440" role="img" aria-label="${Q.back?`The back: the switches`:`Digital time display`}" data-dtdv="1">
      <defs>
        <linearGradient id="stcDtdvPlate" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#26282c"/><stop offset="0.5" stop-color="#141518"/><stop offset="1" stop-color="#0b0c0e"/></linearGradient>
        <linearGradient id="stcDtdvGlass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0405"/><stop offset="0.5" stop-color="#120607"/><stop offset="1" stop-color="#070203"/></linearGradient>
        <linearGradient id="stcDtdvGlare" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <radialGradient id="stcDtdvScrew" cx="35%" cy="35%" r="65%"><stop offset="0" stop-color="#c9cdd2"/><stop offset="0.6" stop-color="#6c7278"/><stop offset="1" stop-color="#2b2e32"/></radialGradient>
      </defs>
      ${Q.back?zn():Rn()}
    </svg></div>
    <div class="wbs-mod-does">Time Display</div>
  </section>`}function Hn(e){if(!e.closest(`svg[data-dtdv]`))return!1;let t=e.closest(`[data-dtdv-dip]`);return t&&Q.back?Q.dips[+t.dataset.dtdvDip]=!Q.dips[+t.dataset.dtdvDip]:Q.back=!Q.back,Pn(),Un(e.closest(`.stc-dtdv`)),!0}function Un(e){if(!e)return;let t=document.createElement(`div`);t.innerHTML=Vn();let n=t.firstElementChild;e.className=n.className,e.querySelector(`.stc-well`).replaceWith(n.querySelector(`.stc-well`)),Gn.delete(e)}function Wn(e){let t=S(En,`local`,e),n=t.h*3600+t.m*60+t.s,r=Q.dips;if(r[Mn]){let t=new Date(e),n=e=>String(e).padStart(2,`0`),[i,a,o]=[n(t.getMonth()+1),n(t.getDate()),n(t.getFullYear()%100)];return r[Z]?`${a}${i}${o}`:`${i}${a}${o}`}let i=([1,2,4,8,16].reduce((e,t,n)=>e+(r[n]?t:0),0)+(r[kn]?.5:0))*3600*(r[An]?-1:1),a=Math.floor(((n+i)%86400+86400)%86400),o=Math.floor(a/3600),s=Math.floor(a/60)%60,c=a%60;return r[Z]&&(o=o%12||12),`${r[Z]&&o<10?` ${o}`:String(o).padStart(2,`0`)}${String(s).padStart(2,`0`)}${String(c).padStart(2,`0`)}`}var Gn=new WeakMap;function Kn(e,t=Date.now()){let n=e.querySelectorAll(`.stc-dtdv`);if(!n.length)return;let r=Wn(t);n.forEach(e=>{if(Gn.get(e)===r)return;Gn.set(e,r),e.querySelectorAll(`[data-dtdv-dig]`).forEach(e=>{let t=On[r[+e.dataset.dtdvDig]]??``;e.querySelectorAll(`polygon`).forEach(e=>e.classList.toggle(`on`,t.includes(e.dataset.seg)))}),e.querySelector(`.stc-dtdv-digits`)?.classList.toggle(`stc-dtdv-live`,r!==`------`);let t=e.querySelector(`[data-dtdv-bcd]`);t&&(t.textContent=r===`------`?`-------- -------- --------`:[0,2,4].map(e=>[e,e+1].map(e=>(r[e]===` `?0:+r[e]).toString(2).padStart(4,`0`)).join(``)).join(` `))})}var qn=7,Jn=d(location.pathname,location.search);function Yn(e){let t=/^m752c-w(\d*)$/.exec(e.key);return t?Jt(+(t[1]||1)):{"m752c-l":Oe,"m752c-d":tt,"m752c-a":et,"m752c-b":ct,"m752c-s":ht,"m752g-a":wt,"m752c-u":()=>z(`white`),"m752c-ub":()=>z(`black`),"m752c-v":Ht,"m752c-h":Vn,"m752c-t":tn,"m752c-p":()=>vn()+wn()}[e.key]?.()??``}function Xn(e,t){let n=e.querySelector(t),r=0,i=0;for(let t of e.querySelectorAll(`.stc-bay > .wbs-mod`)){let e=+(t.dataset.rackUnits??1)||1;if(i+e>10&&(r++,i=0),i+=e,t===n)return r}return 0}var Zn=class{el;solo;udt=new u;constructor(e,t=Jn){this.el=e,this.solo=t}show(e){this.solo=e,this.render()}build(){c.onChange(()=>this.render()),l.onChange(()=>this.render()),l.watch(this.el),c.watch(this.el),r.onChange(s(this.el,()=>this.render())),r.watch(this.el),this.render(),this.el.addEventListener(`change`,e=>{let t=e.target.closest(`select[data-ltc-rx]`);t&&c.setReader(t.value,+(t.dataset.ltcRx||0))});let e=e=>{let t=e.target;if(this.udt.touch(t,()=>this.render()))return;if(xe(t)){this.render();return}if(Qn(t,e))return;let n=t.closest(`.mtape[data-mtape]`);if(n){i(n,It,()=>this.render(),12);return}let r=t.closest(`[data-stc-patch]`);if(r){he(r.dataset.stcPatch),tr(this.el);return}let a=t.closest(`[data-stc-zone]`);if(a){ee(a.dataset.stcZone,a.dataset.stcZoneDefault),a.closest(`.stc-dtd`)&&this.render();return}let o=t.closest(`[data-stc-status]`),s=o?o.closest(`.stc-mod`)?.querySelector(`svg[data-stc-dial]`):t.closest(`svg[data-stc-dial]`);s&&(o?Le(s):t.closest(`.stc-analog`)&&Qe(s.dataset.stcDial))};this.el.addEventListener(`click`,e),dt(this.el),ot(this.el);let t=e=>{let t=(d(`/${e}`)??d(`/${e.toUpperCase()}`))?.sel??`[data-stc="${e}"]`,n=0,r=()=>{let e=this.el.querySelector(t);if(!e||!this.el.getBoundingClientRect().width||!location.hash.startsWith(`#clocks`)){++n<60&&setTimeout(r,50);return}let i=Xn(this.el,t),a=location.hash.replace(/^#clocks(?:-\d+)?/,`#clocks${i?`-${i+1}`:``}`);a.startsWith(`#clocks`)&&location.hash!==a&&(location.hash=a),e.classList.add(`stc-picked`),setTimeout(()=>e.classList.remove(`stc-picked`),2500)};setTimeout(r,60)};if(!this.el.closest(`.clock-modal-overlay`)){window.addEventListener(`xtm-pick`,e=>{let n=e.detail;n?.view===`clocks`&&(f(),t(n.field))});let e=f();e&&t(e)}return this.el.addEventListener(`keydown`,t=>{(t.key===`Enter`||t.key===` `)&&t.target.closest(`[data-stc-zone], [data-stc-status], [data-stc-post], [data-stc-btn], [data-stc-dip], [data-dtdv-dip]`)&&(t.preventDefault(),e(t))}),o(this.el,()=>this.paint()),this}render(){t(this.el)||(this.stamp=-1,this.solo?(a(this.el,`<div class="wbs-bay stc-bay">${Yn(this.solo)}</div>`),er(this.el),this.paint()):(a(this.el,`<div class="wbs-bay stc-bay">${Oe()}${tt()}${et()}${this.udt.html()}${ct()}${ht()}${wt()}${z(`white`)}${z(`black`)}${Ht()}${Vn()}${Array.from({length:qn},(e,t)=>Jt(t+1)).join(``)}${tn()}${vn()}${wn()}</div>`),er(this.el),this.paint()))}stamp=-1;told=!1;paint(){let e=Date.now(),t=this.el,n=e=>{try{e()}catch(e){this.told||(this.told=!0,console.error(`LEITCH CLOCKS: a face did not draw`,e))}};n(()=>$e(t,g,e)),n(()=>Ae(t,e)),n(()=>pt(t,e)),n(()=>at(t)),n(()=>_t(t,e)),n(()=>Et(t)),n(()=>Pt(t,e)),n(()=>Wt(t,e)),n(()=>Kn(t,e)),n(()=>Xt(t,e)),n(()=>this.udt.paint(t)),n(()=>an(t,e)),n(()=>bn(t,e)),c.stamp!==this.stamp&&(this.stamp=c.stamp,n(()=>tr(t)))}},Qn=(e,t)=>nn(e,t)||yn(e)||Hn(e),$n=/^m752c-(l|d|a|b|s|u|ub|v|h|w\d*)$/;function er(e){e.querySelectorAll(`.stc-mod[data-stc]`).forEach(e=>{let t=e.dataset.stc;if(!$n.test(t)||e.querySelector(`[data-stc-patch]`))return;let n=document.createElement(`button`);n.type=`button`,n.className=`wbs-key stc-patch`,n.dataset.stcPatch=t,n.title=`LTC IN: this computer's clock, or a running timecode patched to it (touch: the next)`,(e.querySelector(`.wbs-mod-does`)??e).before(n)}),tr(e)}function tr(e){e.querySelectorAll(`[data-stc-patch]`).forEach(e=>{let t=ge(e.dataset.stcPatch),n=`LTC IN · ${t}`,r=t!==`COMPUTER`;e.textContent!==n&&(e.textContent=n),e.classList.contains(`on`)!==r&&(e.classList.toggle(`on`,r),e.classList.toggle(`active`,r),e.setAttribute(`aria-pressed`,String(r)))})}export{Zn as ClocksView};