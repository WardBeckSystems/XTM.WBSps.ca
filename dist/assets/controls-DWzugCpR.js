/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{F as e,P as t,a as n,f as r,g as i}from"./ask-3yU-DmDI.js";/* empty css                */import{a,i as o,r as s,t as c}from"./wbs-module-Cm09qH9s.js";import{t as l}from"./refused-key-Dl2Ns6st.js";import{n as u,t as d}from"./dot-step-DOMoLo9M.js";import{n as f}from"./dot-keyboard-BW34SQrH.js";import{Br as p,Ct as m,Ot as h,Wr as g,Zn as _,_ as v,a as y,c as b,d as x,ft as S,gt as C,h as w,ht as T,ki as E,o as D,s as O,t as k,ut as A,vt as j,wt as ee}from"./editable-screens-DBv0My9-.js";import{i as te,t as ne}from"./square-vu-6a7sZO9E.js";import{a as M,d as N}from"./insert-panel-B2Pzq3Xb.js";import{r as P}from"./partly-lit-Cxt1pCbh.js";function F(e,t,n=!0){let r=e+(n?-10:10),i=t-19;return`
    <g class="wbs-filter-toggle" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" fill="#3a3936" text-anchor="middle">
      <text x="${e}" y="${t-28}" font-size="11.5" font-weight="600" letter-spacing="0.5">IN</text>
      <!-- Mounting Hex Nut & Bushing -->
      <circle cx="${e}" cy="${t}" r="10.5" fill="url(#chromeToggleGrad)" stroke="#4a4e54" stroke-width="0.9" />
      <circle cx="${e}" cy="${t}" r="6.5" fill="#7c828a" stroke="#36393e" stroke-width="0.7" />
      <!-- Angled Metal Toggle Bat -->
      <line x1="${e}" y1="${t}" x2="${r}" y2="${i}" stroke="#cfd4dc" stroke-width="5.2" stroke-linecap="round" />
      <line x1="${e}" y1="${t}" x2="${r}" y2="${i}" stroke="#5a5f66" stroke-width="1.2" stroke-linecap="round" />
      <circle cx="${r}" cy="${i}" r="2.7" fill="#e6ebf2" />
      <text x="${e}" y="${t+29}" font-size="11.5" font-weight="600" letter-spacing="0.5">OUT</text>
      <text x="${e}" y="${t+46}" font-size="11.5" font-weight="600" letter-spacing="0.6">FILTER</text>
    </g>`}function I(e,t,n=!0){return`
    <g class="wbs-ac-pilot-lamp" filter="url(#lampDropShadow)">
      <!-- Outer Bezel Ring -->
      <ellipse cx="${e}" cy="${t}" rx="17.5" ry="18.5" fill="url(#chromeBezelGrad)" stroke="#383c42" stroke-width="0.9" />
      <ellipse cx="${e+3}" cy="${t+1}" rx="13.5" ry="14.5" fill="#70767e" stroke="#2c3036" stroke-width="0.8" />
      <!-- Jeweled Lens (swaps between warm incandescent ON and clear OFF) -->
      <ellipse cx="${e+9}" cy="${t+4}" rx="11.5" ry="12.2"
               fill="${n?`url(#lensOnGrad)`:`url(#lensOffGrad)`}"
               stroke="#88909a" stroke-width="0.9" />
      <ellipse cx="${e+10}" cy="${t+4}" rx="6.2" ry="6.8" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-opacity="0.85" />
      <circle cx="${e+9}" cy="${t+3}" r="2.8" fill="#ffffff" fill-opacity="0.9" />
      <!-- Label -->
      <text x="${e+4}" y="${t+39}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="12.5" font-weight="600" fill="#3a3936" text-anchor="middle" letter-spacing="0.6">AC</text>
    </g>`}function L(e,t,n=15){return`
    <g transform="translate(${e}, ${t}) rotate(${n})">
      <circle cx="0" cy="0" r="8" fill="#111214" stroke="#36393e" stroke-width="1" />
      <line x1="-5.5" y1="0" x2="5.5" y2="0" stroke="#2c2f34" stroke-width="1.8" />
    </g>`}function R(e,t,n=`#3a3936`){let r=`<g class="wbs-m405-scale" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" fill="${n}" stroke="${n}">
      <text x="${e}" y="${t-112}" font-size="13.5" font-weight="700" text-anchor="middle" stroke="none" letter-spacing="1">RANGE</text>
      <text x="${e-13}" y="${t-96}" font-size="12" font-weight="600" text-anchor="middle" stroke="none">–</text>
      <text x="${e}" y="${t-95}" font-size="12.5" font-weight="700" text-anchor="middle" stroke="none">0</text>
      <text x="${e+13}" y="${t-96}" font-size="12" font-weight="600" text-anchor="middle" stroke="none">+</text>

      <!-- Center Zero Index Line -->
      <g transform="translate(${e}, ${t})">
        <line x1="0" y1="-68" x2="0" y2="-86" stroke-width="1.8" />
      </g>`;[{deg:-36,label:`10`},{deg:-72,label:`20`},{deg:-108,label:`30`},{deg:-144,label:`40`},{deg:-180,label:`50`}].forEach(({deg:n,label:i})=>{r+=`
      <g transform="translate(${e}, ${t}) rotate(${n})">
        <line x1="0" y1="-68" x2="0" y2="-86" stroke-width="1.6" />
        <text x="0" y="-91" font-size="12" font-weight="600" text-anchor="middle" stroke="none" transform="rotate(${-n}, 0, -95)">${i}</text>
      </g>`}),[{deg:36,label:`10`},{deg:72,label:`20`},{deg:108,label:`30`}].forEach(({deg:n,label:i})=>{r+=`
      <g transform="translate(${e}, ${t}) rotate(${n})">
        <line x1="0" y1="-68" x2="0" y2="-86" stroke-width="1.6" />
        <text x="0" y="-91" font-size="12" font-weight="600" text-anchor="middle" stroke="none" transform="rotate(${-n}, 0, -95)">${i}</text>
      </g>`});for(let i=-172.8;i<=108;i+=7.2)Math.abs(i%36)>2&&(r+=`
        <g transform="translate(${e}, ${t}) rotate(${i.toFixed(1)})">
          <circle cx="0" cy="-77" r="1.4" stroke="none" fill="${n}" opacity="0.8"/>
        </g>`);return r+=`
      <text x="${e}" y="${t+104}" font-size="11.5" font-weight="600" text-anchor="middle" stroke="none" fill="${n}" letter-spacing="0.5">(dBm)</text>
    </g>`,r}function z(e,t,n=0){return`
    <g class="wbs-m405-knob-assembly" filter="url(#knobDropShadow)">
      <!-- Skirt Base Flange -->
      <circle cx="${e}" cy="${t}" r="71" fill="url(#skirtGrad)" stroke="#090a0b" stroke-width="1.2" />
      <path d="M ${e-65},${t-28} A 71,71 0 0 1 ${e+58},${t-41}" fill="none" stroke="#52565c" stroke-width="1.1" stroke-opacity="0.65" />

      <!-- Fixed Index Arrow Triangle on Housing -->
      <g transform="translate(${e}, ${t})">
        <polygon points="0,-69 -7,-52 7,-52" fill="#eceae2" stroke="#18191b" stroke-width="0.8" />
      </g>

      <!-- Rotating Fluted Knob Barrel & Cap Assembly -->
      <g class="wbs-m405-knob-rotor" transform="translate(${e}, ${t}) rotate(${n.toFixed(1)})">
        <!-- Fluted Knob Barrel -->
        <g fill="url(#knobBodyGrad)" stroke="#0b0c0d" stroke-width="0.8">
          <circle cx="0" cy="0" r="44" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(0)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(25.7)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(51.4)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(77.1)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(102.8)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(128.5)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(154.2)" />
        </g>
        <!-- Glossy Face Cap Disc -->
        <circle cx="0" cy="0" r="38" fill="url(#knobCapGrad)" stroke="#070809" stroke-width="1.2" />
        <!-- Top Reflection Arc -->
        <path d="M -30,-22 A 37,37 0 0 1 32,-18" fill="none" stroke="#686d75" stroke-width="1.2" />
        <!-- Needle Pointer Line & Scallop Tip -->
        <line x1="0" y1="3" x2="0" y2="-37" stroke="#f2f0ea" stroke-width="3" stroke-linecap="round" />
        <line x1="0" y1="-38" x2="0" y2="-48" stroke="#dcdad2" stroke-width="2.4" stroke-linecap="round" />
      </g>
    </g>`}function B(e,t,n){let r=n*16,i=``;for(let a=0;a<=r;a++){let o=a/r*Math.PI*2-Math.PI/2,s=e+t*Math.cos(n*(o+Math.PI/2)),c=(s*Math.cos(o)).toFixed(2),l=(s*Math.sin(o)).toFixed(2);i+=a===0?`M ${c},${l}`:` L ${c},${l}`}return i+` Z`}function V(e,t,n=`low`,r=`#edeae0`){let i=`<g class="mccurdy-dual-scale" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="700">`;for(let a=0;a<=30;a++){let o=(-258.75+a*11.25-90)*Math.PI/180,s=-50+a*2,c=-30+a*2,l=(s>0?`+`:``)+s,u=(c>0?`+`:``)+c,d=e+62*Math.cos(o),f=t+62*Math.sin(o),p=e+69.5*Math.cos(o),m=t+69.5*Math.sin(o);i+=`<line x1="${d.toFixed(1)}" y1="${f.toFixed(1)}" x2="${p.toFixed(1)}" y2="${m.toFixed(1)}" stroke="${r}" stroke-width="${a%5==0?`1.8`:`1.1`}" />`;let h=e+79.5*Math.cos(o),g=t+79.5*Math.sin(o),_=n===`high`?`1`:`0.45`;i+=`<text x="${h.toFixed(1)}" y="${(g+3.5).toFixed(1)}" font-size="${Math.abs(c)>=10?`9.5`:`10.5`}" fill="${r}" fill-opacity="${_}" text-anchor="middle">${u}</text>`;let v=e+96.5*Math.cos(o),y=t+96.5*Math.sin(o),b=n===`low`?`1`:`0.45`;i+=`<text x="${v.toFixed(1)}" y="${(y+3.5).toFixed(1)}" font-size="${Math.abs(s)>=10?`9.5`:`10.5`}" fill="${r}" fill-opacity="${b}" text-anchor="middle">${l}</text>`}return i+=`</g>`,i}function H(e,t,n=-90){let r=B(41.5,2,14),i=``;for(let e=0;e<14;e++){let t=(e*360/14+360/28)*Math.PI/180;i+=`<line x1="${(36*Math.cos(t)).toFixed(2)}" y1="${(36*Math.sin(t)).toFixed(2)}" x2="${(41*Math.cos(t)).toFixed(2)}" y2="${(41*Math.sin(t)).toFixed(2)}" />`}return`
    <g class="mccurdy-attenuator-assembly" filter="url(#mainKnobShadow)">
      <!-- Light-Grey Skirt Base Flange (r=60) -->
      <circle class="knob-skirt-disc" cx="${e}" cy="${t}" r="60" fill="url(#lightGreySkirt)" stroke="#85837a" stroke-width="1.1" />
      <circle cx="${e}" cy="${t}" r="43.5" fill="none" stroke="#9e9b91" stroke-width="0.9" />

      <!-- Concentric Rotor Group -->
      <g id="knob-main-rotor" transform="translate(${e}, ${t}) rotate(${n.toFixed(1)})">
        <!-- Solid Black Triangular Index Pointer Printed on Skirt -->
        <polygon points="0,-59.5 -7.5,-43.5 7.5,-43.5" fill="#141517" />

        <!-- 14-Flute Barrel Body -->
        <path id="knob-main-flutes" class="knob-flute-body" d="${r}" fill="url(#lightGreyBarrel)" stroke="#626059" stroke-width="1.1" />
        <g id="knob-main-grooves" class="knob-flute-stripe" stroke="#78766e" stroke-width="0.95" stroke-linecap="round">
          ${i}
        </g>

        <!-- Raised Cadmium Yellow Bezel Ring & Highlight (r=36) -->
        <circle class="knob-yellow-rim" cx="0" cy="0" r="36" fill="url(#yellowRimGrad)" stroke="#8a6c08" stroke-width="1" />
        <path d="M -26,-24 A 35,35 0 0 1 26,-24" fill="none" stroke="#fff3a8" stroke-width="1.2" stroke-opacity="0.8" />

        <!-- Recessed Textured Yellow Cap (r=31.8) -->
        <circle class="knob-yellow-cap" cx="0" cy="0" r="31.8" fill="url(#yellowCapGrad)" stroke="#9c7a0b" stroke-width="0.9" />

        <!-- Hollow Black Triangle Pointer (Matching Vintage Hardware Photo) -->
        <polygon points="0,-29 -8.5,14 8.5,14" fill="none" stroke="#161719" stroke-width="2.6" stroke-linejoin="round" />
        <!-- Radial Line Index Axis -->
        <line x1="0" y1="-29" x2="0" y2="-3" stroke="#161719" stroke-width="1.5" stroke-linecap="round" />
      </g>
    </g>`}function U(e={}){let{cx:t=0,cy:n=0,angleDegrees:r=-24,topLabel:i=`MTR`,midLabel:a=`CAL`,botLabel:o=`MON`,color:s=`#edeae0`}=e;return`
    <g class="mccurdy-toggle-switch-stick" transform="translate(${t}, ${n})" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="700">
      <!-- Top / Mid / Bottom Silkscreen Labels -->
      ${i?`<text x="0" y="-32" font-size="8.5" fill="${s}" text-anchor="middle" letter-spacing="0.4">${i}</text>`:``}
      ${a?`<text x="14" y="3" font-size="7.5" fill="${s}" fill-opacity="0.65" text-anchor="start" letter-spacing="0.3">${a}</text>`:``}
      ${o?`<text x="0" y="34" font-size="8.5" fill="${s}" text-anchor="middle" letter-spacing="0.4">${o}</text>`:``}

      <!-- Chrome Hex Bushing & Mounting Nut -->
      <polygon points="0,-10 8.6,-5 8.6,5 0,10 -8.6,5 -8.6,-5" fill="url(#chromeMetalGrad)" stroke="#1a252f" stroke-width="1.1" />
      <circle cx="0" cy="0" r="7.5" fill="url(#chromeMetalGrad)" stroke="#1a252f" stroke-width="0.9" />
      <circle cx="0" cy="0" r="4.5" fill="#4a525d" stroke="#1f2328" stroke-width="0.8" />

      <!-- Chrome Bat-Handle Lever Stick -->
      <g transform="rotate(${r.toFixed(1)})">
        <!-- Drop Shadow / Ambient Occlusion under Lever -->
        <line x1="1" y1="1" x2="1" y2="-21" stroke="#0f171e" stroke-width="4.8" stroke-linecap="round" opacity="0.6" />
        <!-- Main Chrome Tapered Shaft -->
        <line x1="0" y1="0" x2="0" y2="-20" stroke="#dce1e8" stroke-width="4.5" stroke-linecap="round" />
        <!-- Central Specular Highlight Core -->
        <line x1="0" y1="0" x2="0" y2="-20" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.85" />
        <!-- Dark Chamfer Edge Accent -->
        <line x1="-1.6" y1="0" x2="-1.6" y2="-19" stroke="#5a6068" stroke-width="0.8" stroke-linecap="round" />
        <!-- Chrome Ball Tip -->
        <circle cx="0" cy="-20" r="2.8" fill="#f8fafc" stroke="#6b7280" stroke-width="0.6" />
      </g>
    </g>`}function W(e,t,n=!1,r=`#edeae0`){let i=n?35:-35,a=`#facc15`;return`
    <g class="mccurdy-range-switch-assembly">
      <!-- RANGE SWITCH Header & Position Labels (Positioned Directly Below the Big Knob) -->
      <g font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="700">
        <text x="${e}" y="${t-54}" font-size="11.5" fill="${r}" text-anchor="middle" letter-spacing="0.8">RANGE SWITCH</text>
        <text x="${e-48}" y="${t-38}" font-size="10.8" fill="${n?r:a}" fill-opacity="${n?`0.5`:`1`}" text-anchor="middle" letter-spacing="0.5">-50 TO +10</text>
        <text x="${e+48}" y="${t-38}" font-size="10.8" fill="${n?a:r}" fill-opacity="${n?`1`:`0.5`}" text-anchor="middle" letter-spacing="0.5">-30 TO +30</text>

        <!-- Silkscreened Routing Lines Going UP into the Dual Scales Above -->
        <path d="M ${e-16},${t-22} L ${e-24},${t-32} L ${e-38},${t-32} A 18,18 0 0 1 ${e-50},${t-48} L ${e-50},${t-68}"
              fill="none" stroke="${n?r:a}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
              stroke-opacity="${n?`0.45`:`1`}" />
        <path d="M ${e+16},${t-22} L ${e+24},${t-32} L ${e+36},${t-32} A 18,18 0 0 0 ${e+34},${t-48} L ${e+34},${t-68}"
              fill="none" stroke="${n?a:r}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
              stroke-opacity="${n?`1`:`0.45`}" />
      </g>

      <!-- Knob Body Assembly -->
      <g filter="url(#smallKnobShadow)">
        <circle cx="${e}" cy="${t}" r="32" fill="url(#lightGreySkirt)" stroke="#8c8a81" stroke-width="1.1" />
        <circle cx="${e}" cy="${t}" r="24" fill="none" stroke="#9e9b91" stroke-width="0.9" />

        <!-- Parallax Rotor -->
        <g transform="translate(${(e-2.2).toFixed(1)}, ${(t+3.2).toFixed(1)})">
          <g transform="rotate(${i})">
            <!-- Small Barrel Body (r=22) -->
            <circle cx="0" cy="0" r="22" fill="url(#lightGreyBarrel)" stroke="#68665f" stroke-width="1.0" />
            <line x1="0" y1="-17" x2="0" y2="-23" stroke="#42413d" stroke-width="2.0" stroke-linecap="round" />

            <!-- Yellow Bezel & Cap (r=18 / 15.5) -->
            <g transform="translate(-1.2, 1.8)">
              <circle cx="0" cy="0" r="18" fill="url(#yellowRimGrad)" stroke="#8a6c08" stroke-width="1.0" />
              <circle cx="0" cy="0" r="15.5" fill="url(#yellowCapGrad)" stroke="#9c7a0b" stroke-width="1.0" />
              <!-- Hollow Black Triangle Pointer -->
              <polygon points="0,-15 -5,8 5,8" fill="none" stroke="#161719" stroke-width="2.0" stroke-linejoin="round" />
            </g>
          </g>
        </g>
      </g>
    </g>`}function G(e,t,n,r=`#edeae0`,i=`font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`){return`
    <g class="mccurdy-jack-item">
      <!-- 1/4" Jack Bushing & Bezel -->
      <circle cx="${e}" cy="${t}" r="16" fill="url(#chromeToggleGrad)" stroke="#383c42" stroke-width="1.2" />
      <circle cx="${e}" cy="${t}" r="11" fill="#1b1c1e" stroke="#2c3035" stroke-width="0.8" />
      <circle cx="${e}" cy="${t}" r="6.5" fill="#070809" />
      <text x="${e-26}" y="${t+4}" ${i} font-size="11" font-weight="700" fill="${r}" text-anchor="end">${n}</text>
    </g>`}E();var K=[[`wbs-ca`,`Ward-Beck.ca`,[`theme-wbs-ca`]],[`wbs-dark`,`Ward-Beck.com`,[`theme-wbs-dark`]],[`mxl`,`MXL`,[`theme-mxl`]],[`apk`,`APK.audio`,[`theme-apk`]],[`mccurdy-dark`,`McCurdyRadio.ca`,[`theme-mccurdy-dark`]],[`mccurdy-light`,`McCurdyRadio.com`,[`theme-mccurdy`]],[`wbs-uk`,`British Ward Beck`,[`theme-wbs-uk`]],[`leitch`,`LEITCHclocks.com`,[`theme-leitch`]],[`wireframe`,`Like.audio`,[`theme-wireframe`]],[`autocad`,`GENERIC BLAND`,[`theme-autocad`]]],q=K.flatMap(([,,e])=>e),J=(e,t=90)=>`<svg class="cl-fit" style="height:${t}px" xmlns="http://www.w3.org/2000/svg">${e}</svg>`,Y=(e,t=0)=>`<div class="wbs-mod cl-plate"${t?` style="--wbs-mod-w:${t}px;--wbs-mod-max:${t}px"`:``}>${e}</div>`,X=[[`vu`,`VU`],[`ppm`,`PPM`],[`din`,`DIN`]],Z=[[`Keys, buttons and switches`,[{name:`Latching key`,demo:Y(`<div class="wbs-keys" style="--wbs-keys:3">${o({label:`PFL`})}${o({label:`ON`,on:!0})}${o({label:`CUT`})}</div>`,150),css:`css/components/wbs-modules.css (.wbs-key)`,builder:`key() src/modules/wbs-module.ts`,states:`out (shutters at a slit) · latched (green) · pressed · disabled`},{name:`Power key (module name)`,demo:Y(`<button class="wbs-key wbs-key-power active">M406</button>`,110),css:`wbs-modules.css (.wbs-key-power)`,builder:`insert-rack.ts, Generators bit-spitter-batch-panel.ts`,states:`on (green) · off`},{name:`Key gang with legend`,demo:Y(s({title:`SOURCE`,columns:2,keys:[{label:`A`,on:!0},{label:`B`},{label:`C`},{label:`D`}]}),110),css:`wbs-modules.css (.wbs-keys, .wbs-mod-grp[data-title])`,builder:`group() src/modules/wbs-module.ts`,states:`--wbs-keys columns`},{name:`Scribble strip with keys`,demo:Y(s({strip:!0,keys:[{label:`1 kHz`,on:!0},{label:`PINK`},{label:`SWEEP`}]}),150),css:`wbs-modules.css (.wbs-sels, .wbs-sel)`,builder:`group({strip:true}) / sel() wbs-module.ts`,states:`active (green) · .live (green ring) · disabled`},{name:`Bat-handle toggle`,demo:Y(`<div class="wbs-toggles"><button class="wbs-toggle active"><span>L ONLY</span></button><button class="wbs-toggle"><span>R ONLY</span></button></div>`,220),css:`wbs-modules.css (.wbs-toggle)`,builder:`Generators web/views/generators-view.ts`,states:`up (on) · down (off)`},{name:`Brand lamps`,demo:`<div class="rc-brands cl-brands"><span class="wbs-key active">AES67</span><span class="wbs-key">ST 2110</span></div>`,css:`wbs-modules.css (.rc-brands .wbs-key)`,builder:`data-stream-view.ts`,states:`lit · dim`},{name:`Round panel push`,demo:`<div class="cl-row"><button class="ir-push ir-push-red active cl-abs" style="width:22px;height:22px"></button><button class="ir-push ir-push-white cl-abs" style="width:22px;height:22px"></button><button class="ir-push ir-push-black cl-abs" style="width:22px;height:22px"></button></div>`,css:`css/components/insert-rack.css (.ir-push)`,builder:`panelHtml() kind:'push' src/modules/insert-rack.ts`,states:`red · white · black; pressed`},{name:`Intercom talk key + LED`,demo:`<div class="coms-mod cl-row"><button class="ir-push coms-key active cl-abs" style="width:30px;height:30px"><i class="coms-led"></i></button><button class="ir-push coms-key coms-key-white cl-abs" style="width:30px;height:30px"><i class="coms-led"></i></button></div>`,css:`SUB MODULE - COMS.WBSps.ca/web/coms.css (.coms-key, .coms-led)`,builder:`SUB MODULE - COMS.WBSps.ca/web/index.ts`,states:`black · white cap; pressed = red LED`},{name:`Square lamp key`,demo:`<div class="cl-row">${[`red`,`green`,`amber`].map(e=>`<button class="ir-led ir-led-${e} ir-led-sq lit" style="width:22px;height:22px"></button><button class="ir-led ir-led-${e} ir-led-sq" style="width:22px;height:22px"></button>`).join(``)}</div>`,css:`insert-rack.css (.ir-led-sq)`,builder:`panelHtml() kind:'led' square; LTC, MXL`,states:`red · green · amber × lit; .ir-pulse`},{name:`M470 lamp key`,demo:`<div class="cl-row"><button class="mf-key ir-led ir-led-sq ir-led-green lit"><b>ON</b></button><button class="mf-key ir-led ir-led-sq ir-led-amber lit"><b>PRE</b></button><button class="mf-key ir-led ir-led-sq ir-led-amber"><b>PST</b></button></div>`,css:`SUB MODULE - Faders.WBSps.ca/web/faders.css (.mf-key)`,builder:`key() SUB MODULE - Faders.WBSps.ca/web/M470F.ts`,states:`green · amber × lit; disabled`},{name:`M470 wink key`,demo:`<div class="mf-winks"><span class="mf-silk">M1</span><button class="mf-wink mf-wink-red lit"><span class="mf-lens"></span></button><button class="mf-wink mf-wink-green lit"><span class="mf-lens"></span></button><span class="mf-silk">M2</span><span class="mf-silk">1</span><button class="mf-wink lit"><span class="mf-lens"></span></button><button class="mf-wink"><span class="mf-lens"></span></button><span class="mf-silk">2</span></div>`,css:`faders.css (.mf-wink, .mf-lens)`,builder:`wink() / winkRow() SUB MODULE - Faders.WBSps.ca/web/M470F.ts`,states:`yellow · red · green; shutters part left and right; hover peek; wink on press`},{name:`M470 page-turn key`,demo:`<div class="cl-row"><button class="mf-turn">FADER</button><button class="mf-turn mf-route">ROUTE</button></div>`,css:`faders.css (.mf-turn)`,builder:`SUB MODULE - Faders.WBSps.ca/web/M470F.ts`,states:`grey · orange on the route page`},{name:`XTM input selector (wink switches)`,demo:J(m(!0),70),css:`css/components/panel-hardware.css (.wink-switch) + css/themes/*`,builder:`renderWinkSwitchCluster() src/views/xtm/skins/wbs/vintage-center.ts`,states:`shut · open (neon green) · hover peek · pressed`},{name:`M498 square key`,demo:`<div class="dv-m498 cl-m498"><div class="dv-row dv-live"><span class="dv-strip">LIVE</span><span class="dv-sq"></span></div><div class="dv-row dv-open"><span class="dv-strip">OPEN</span><span class="dv-sq"></span></div><div class="dv-row"><span class="dv-strip">IDLE</span><span class="dv-sq"></span></div></div>`,css:`css/components/discovery.css (.dv-sq)`,builder:`discovery-view.ts, bluetooth-view.ts`,states:`idle · live (green) · open (yellow)`},{name:`Router crosspoint`,demo:`<div class="cl-row"><button class="wr-matrix-btn" aria-pressed="false"><span class="wr-matrix-led"></span></button><button class="wr-matrix-btn connected" aria-pressed="true"><span class="wr-matrix-led"></span></button><button class="wr-matrix-btn connected wr-signal" aria-pressed="true"><span class="wr-matrix-led"></span></button></div>`,css:`SUB MODULE - WebRouter/src/web-router.css (.wr-matrix-btn)`,builder:`outputCell() SUB MODULE - WebRouter/src/output-module.ts`,states:`open · connected · signal (red LED); aria-pressed = connected`},{name:`LED push button`,demo:`<div class="wr-ams-btns">${[[`A`,` wr-ams-preset`],[`B`,` wr-ams-preset active`],[`1/2`,` active`],[`3/4`,``]].map(([e,t])=>`<button class="wr-ams-btn${t}"><span>${e}</span></button>`).join(``)}</div>`,css:`web-router.css (.wr-ams-btn)`,builder:`keys() SUB MODULE - WebRouter/src/rx8.ts, receiver.ts (S482, AMS-81)`,states:`always square · grey, red LED · yellow, white LED · active · flash on store`},{name:`CH ON lamp key`,demo:`<div class="cl-row"><button class="wr-chon lit"><span>ON</span></button><button class="wr-chon"><span>ON</span></button></div>`,css:`web-router.css (.wr-chon)`,builder:`mixStrip() SUB MODULE - WebRouter/src/ams81.ts`,states:`lit · dark`},{name:`M405 filter IN / OUT toggle`,demo:J(F(0,0,!0)+`<g transform="translate(60 0)">${F(0,0,!1)}</g>`,70),css:`inline SVG`,builder:`renderWbsM405FilterToggle() src/views/xtm/controls/wbs-m405-filter.ts`,states:`in · out`},{name:`McCurdy bat toggle`,demo:J(U({angleDegrees:-24})+`<g transform="translate(90 0)">${U({angleDegrees:24})}</g>`,80),css:`inline SVG`,builder:`renderMcCurdyToggleSwitch() src/views/xtm/controls/mccurdy-toggle-switch.ts`,states:`MTR · CAL · MON`},{name:`McCurdy range switch`,demo:J(W(0,0,!1)+`<g transform="translate(170 0)">${W(0,0,!0)}</g>`,70),css:`inline SVG`,builder:`renderMcCurdyRangeSwitch() src/views/xtm/controls/mccurdy-range-switch.ts`,states:`low · high`}]],[`Knobs, faders and wheels`,[{name:`PAN, PUSH and PICK silk screens`,demo:`<div class="cl-row" style="gap:44px;padding:24px 30px">${[[D,0],[b,90],[O,90]].map(([e,t])=>`<div class="wr-pan" style="--rot:${t}deg">${e}${y}</div>`).join(``)}</div>`,css:`web-router.css (.wr-panlaw)`,builder:`PAN_LAW, PUSH_LAW, PICK_LAW, pushRot() SUB MODULE - WebRouter/src/ams81.ts`,states:`L 0 R · F 0 B (front, back) · C 0 F (ceiling, floor)`},{name:`Elma knob (pan / aux / sens)`,demo:`<div class="cl-row"><div class="wr-pan" style="--rot:-90deg">${y}<input type="range" class="wr-mix-pan" min="-1" max="1" step="0.05" value="-0.67"></div><div class="wr-pan" style="--rot:0deg">${y}<input type="range" class="wr-mix-pan" min="-1" max="1" step="0.05" value="0"></div><div class="wr-pan" style="--rot:120deg">${y}<input type="range" class="wr-mix-pan" min="-1" max="1" step="0.05" value="0.9"></div></div>`,css:`web-router.css (.wr-pan)`,builder:`ELMA_KNOB SUB MODULE - WebRouter/src/ams81.ts`,states:`--rot angle`},{name:`Dual concentric knob (M457)`,demo:e=>{M();let t={kind:`knob`,at:[17,15],minimum:-15,maximum:15};e.innerHTML=`<div class="ir-mod" style="width:130px;height:120px;container-type:size;display:flex">${N({id:`M457`},{width:34,top:32,bottom:0,items:[{...t,key:`outer`,label:`outer ring`,diameter:22,scale:[[-15,`-15`],[0,`0`],[15,`+15`]]},{...t,key:`inner`,label:`inner cap`,diameter:11,onRing:!0,scale:[]}]},{outer:0,inner:6})}</div>`},css:`css/components/insert-rack.css (.ir-pknob, .ir-on-ring)`,builder:`panelHtml() kind:'knob', the inner one onRing, src/modules/insert-panel.ts; PreMix web/M457.ts`,states:`outer ring (SENSITIVITY, −15 … +15) · inner cap (MIXER LEVEL), each turns by itself`},{name:`P&G fader`,demo:e=>{v(),e.innerHTML=`<div class="pgf cl-pgf" style="--pos:.72"><span class="pgf-scale">${[[1,`+10`],[.72,`0`],[.4,`−20`],[0,`∞`]].map(([e,t])=>`<b style="--at:${e}">${t}</b>`).join(``)}</span><i class="pgf-slot"></i>${w}<input type="range" class="pgf-range" min="0" max="1" step="0.001" value="0.72"></div>`;let t=e.querySelector(`.pgf`);t.querySelector(`input`).addEventListener(`input`,e=>t.style.setProperty(`--pos`,e.target.value))},css:`css/components/pg-fader.css (.pgf)`,builder:`PG_CAP + installPgDefinitions() src/modules/pg-fader.ts`,states:`--pos 0…1 (drag it); on Ward-Beck.com the R2K taper, FULL and the REF line (--pgf-ref) in place of the dB figures`},{name:`P&G fader cap, by tape colour`,demo:e=>{v(),e.innerHTML=`<div class="cl-row">${[``,`masking`,`white`,`yellow`,`red`,`orange`,`green`,`blue`,`violet`].map(e=>`<div class="pgf cl-cap"${e?` data-cap="${e}"`:``} title="${e||`black (no tape colour)`}" style="--pos:.5"><i class="pgf-slot"></i>${w}</div>`).join(``)}</div>`},css:`css/components/pg-fader.css (.pgf[data-cap])`,builder:`PG_CAP + pgCapAttribute() src/modules/pg-fader.ts`,states:`black · masking · white (black line) · yellow · red · orange · green · blue · violet. Cupped sides, flat ends that fall sharply, three grooves each side, middle line 3 × a groove`},{name:`AMS-81 fader strip`,demo:`<div class="cl-ams">${x(0,!1)}</div>`,css:`web-router.css (.wr-pg, .wr-mix-fader)`,builder:`mixStrip() SUB MODULE - WebRouter/src/ams81.ts`,states:`--pos; .wr-mix-none grey`},{name:`Monitor knob`,demo:`<div class="cl-row cl-knobs">${J(j(C),90)}${J(j(T),90)}</div>`,css:`css/components/monitor-knob.css (.xtm-monitor-knob)`,builder:`renderMonitorKnob() / bindMonitorKnob() src/views/xtm/controls/monitor-knob.ts`,states:`shown only with the Tap online · turning · focus`},{name:`M405 knob + scale`,demo:J(R(0,0)+z(0,0,30),100),css:`inline SVG`,builder:`renderWbsM405Knob() / renderWbsM405Scale() src/views/xtm/controls/wbs-m405-knob.ts`,states:`angle`},{name:`McCurdy fluted attenuator`,demo:J(V(0,0)+H(0,0,-40),100),css:`inline SVG`,builder:`renderMcCurdyAttenuatorKnob() / renderMcCurdyDualScale() src/views/xtm/controls/mccurdy-attenuator.ts`,states:`angle · low / high range`},{name:`Speaker level slider`,demo:`<input type="range" class="wr-level" value="60">`,css:`web-router.css (input.wr-level)`,builder:`WebRouter`,states:`value`}]],[`Lamps and LEDs`,[{name:`Panel LED`,demo:`<div class="cl-row">${[`red`,`green`,`amber`].map(e=>`<span class="ir-led ir-led-${e} lit cl-led"></span><span class="ir-led ir-led-${e} cl-led"></span>`).join(``)}<span class="ir-led ir-led-green lit ir-pulse cl-led"></span></div>`,css:`insert-rack.css (.ir-led)`,builder:`panelHtml() kind:'led' src/modules/insert-rack.ts`,states:`red · green · amber × lit; .ir-pulse (1 PPS)`},{name:`Beat lamps`,demo:`<div class="sz-mod cl-sz"><div class="sz-lamps">${[0,1,2,3].map(e=>`<i data-sz-beat="${e}"${e===0?` class="sz-on"`:``}><b>${e+1}</b></i>`).join(``)}</div></div>`,css:`SUB MODULE - Scanalyzers.WBSps.ca/web/scanalyzers.css (.sz-lamps)`,builder:`SUB MODULE - Scanalyzers.WBSps.ca/web/index.ts`,states:`off · amber · downbeat red`},{name:`BPM lamp`,demo:`<div class="cl-row"><span class="bpm-lamp lit-green"></span><span class="bpm-lamp"></span></div>`,css:`css/components/bpm.css (.bpm-lamp)`,builder:`BpmModule src/views/bpm-module.ts`,states:`off · green`},{name:`Status LED`,demo:`<div class="cl-row"><span class="dv-live"><i class="dv-led cl-dvled"></i></span><span><i class="dv-led cl-dvled"></i></span></div>`,css:`discovery.css (.dv-led)`,builder:`discovery-view.ts; .wr-hw-led hw-outputs.ts`,states:`dark · green`},{name:`AC pilot lamp`,demo:J(I(0,0,!0)+`<g transform="translate(40 0)">${I(0,0,!1)}</g>`,40),css:`panel-hardware.css (.wbs-ac-pilot-lamp)`,builder:`renderWbsM405AcPilot() wbs-m405-filter.ts`,states:`powered · off`},{name:`Phase LED row (WBS)`,demo:J(ee(),30),css:`inline SVG`,builder:`renderPhaseLedRow() SUB MODULE - Phase.WBSps.ca/web/skins/wbs/phase-leds.ts; paintPhaseLeds()`,states:`lit position (painted live)`},{name:`Phase window (McCurdy)`,demo:J(h,30),css:`inline SVG`,builder:`renderMcPhaseWindow() SUB MODULE - Phase.WBSps.ca/web/skins/mccurdy/phase-window.ts`,states:`red segment on · off`},{name:`Router badges`,demo:`<div class="cl-row"><span class="wr-badge wr-badge-active">LIVE</span><span class="wr-badge wr-badge-cyan">PTP</span><span class="wr-badge wr-badge-orange">SAP</span></div>`,css:`web-router.css (.wr-badge)`,builder:`WebRouter`,states:`green · cyan · orange · pulse`}]],[`Signs, function colours and partly on (XTM #428, #409)`,[{name:`Window: read-out, can be changed, offline, error, watch`,demo:`<div class="cl-col" data-function="input">${r(`READ OUT`,8)}<button class="dm-name-btn cl-kbd">${r(`CHANGE`,8)}</button><button class="dm-name-btn cl-kbd" data-sign="offline">${r(`MIC GONE`,8)}</button><button class="dm-name-btn cl-kbd" data-sign="error">${r(`NO SYNC`,8)}</button><span data-sign="watch">${r(`PENDING`,8)}</span></div>`,css:`css/components/function-colours.css ([data-sign]), dot-name.css (svg.dm-edit)`,builder:"setSign() src/modules/module-behaviour.ts; src/app/editable-screens.ts draws the `:`",states:"plain · `:` can be changed · offline: inverted, steady · error: inverted, double edge, blink · watch: pulse"},{name:`Function colours`,demo:`<div class="cl-functions">${_.map(e=>`<span data-function="${e}">${r(e.toUpperCase().slice(0,8),8)}</span>`).join(``)}</div>`,css:`css/base/tokens.css (--function-*), function-colours.css ([data-function])`,builder:`src/core/functions.ts (CONSOLE_FUNCTIONS, functionOfView)`,states:`input · equalizer · dynamics · effects · auxiliary · group · main · monitor · communication · system`},{name:`Typed field`,demo:`<div class="routing-unit cl-col" data-function="equalizer"><input type="text" value="1000" aria-label="A field"><input type="text" value="1000" disabled aria-label="A field that is disabled"><input type="text" value="99999" data-sign="error" aria-label="A field in error"></div>`,css:`css/components/wbs-modules.css (.routing-unit input)`,builder:`any <input> or <textarea> of a face`,states:"`:` can be changed · disabled: no sign · error: inverted"},{name:`Lamp signs`,demo:`<div class="cl-row" data-function="monitor">${[``,`offline`,`error`,`watch`].map(e=>`<span class="ir-led ir-led-green${e?``:` lit`}"${e?` data-sign="${e}"`:``} style="width:14px;height:14px;display:inline-block" title="${e||`lit`}"></span>`).join(``)}</div>`,css:`function-colours.css (.ir-led[data-sign], .wbs-lamp, .sign-lamp)`,builder:`setSign() module-behaviour.ts`,states:`lit · offline: unlit lens, lit rim · error: the rim with a second edge, blinking · watch: pulse`},{name:`Partly on`,demo:Y(`<div class="wbs-keys" style="--wbs-keys:3">${o({label:`OFF`})}${o({label:`ALL`,on:`partly`,title:P(`TALK to all`,3,5)})}${o({label:`ON`,on:!0})}</div>${s({strip:!0,keys:[{label:`SAFE`,on:`partly`},{label:`SAFE`,on:!0}]})}<div class="cl-row"><span class="ir-led ir-led-green partly" style="width:14px;height:14px;display:inline-block"></span><span class="ir-led ir-led-red ir-led-sq partly" style="width:22px;height:22px;display:inline-block"></span><button class="mf-wink mf-wink-green partly" aria-pressed="mixed"><span class="mf-lens"></span></button><button class="sm-tick" role="checkbox" aria-checked="mixed" aria-label="Some picked"></button></div>`,170),css:`wbs-modules.css ([aria-pressed="mixed"], [aria-checked="mixed"], .partly)`,builder:`litOf() / pressedOf() / litClass() src/modules/partly-lit.ts; key({ on: 'partly' })`,states:`off · partly: lit with the upper left corner cut away, PARTLY in the tooltip · on`}]],[`Dot-matrix screens and digits`,[{name:`Dot-matrix name`,demo:`<div class="cl-col">${r(`INPUT 1`,8,``,`red`)}${r(`ON AIR`,8,``,`green`)}${r(`MXL`,8,``,`blue`)}${r(`VTR 2`,8,``,`yellow`)}</div>`,css:`css/components/dot-name.css (.dm-name)`,builder:`dotName() / setDotName() src/views/xtm/lib/dot-name.ts`,states:`red (name) · green (live) · blue · yellow (label); red and yellow take the colour of the function under data-function; 1 or 2 rows`},{name:`Dot alarm`,demo:e=>{e.innerHTML=`<div class="cl-alarm"></div><div class="cl-alarm"></div>`,i(e.firstElementChild,`NOT MUTED: TAP did not answer`,8),i(e.lastElementChild,`NO TAP`,8)},css:`dot-name.css (.dm-alarm), function-colours.css ([data-sign])`,builder:`setDotAlarm() / clearDotAlarm() dot-name.ts`,states:`a fault: the sign error (inverted, double edge, blink) · NO TAP: the sign offline (inverted, steady); message as tooltip`},{name:`Refused key`,demo:e=>{e.innerHTML=`<div class="cl-row"><button type="button" class="wbs-key" data-cl-refused>TX</button><button type="button" class="wbs-key">PLAY</button></div>`,l(e,`[data-cl-refused]`,`TEST MODE off`)},css:`dot-name.css (.dm-key-alarm)`,builder:`keyRefused() / paintRefused() src/views/xtm/lib/refused-key.ts`,states:`TEST MODE over a key the Tap refused (409); goes when refused is null`},{name:`Setting ring (BACK / NEXT)`,demo:e=>{e.innerHTML=Y(u(`SCALE`,`cl`),150);let t=e.querySelector(`.dm-step`)??e.firstElementChild;d(t,X,`vu`,e=>({"data-v":e}),!0)},css:`dot-name.css (.dm-step)`,builder:`stepHtml() / paintStep() src/views/xtm/lib/dot-step.ts`,states:`red · green (lit)`},{name:`Dot keyboard`,demo:e=>{e.innerHTML=`<button class="dm-name-btn cl-kbd">${r(`NAME ME`,8,``,`yellow`)}</button>`,e.firstElementChild.addEventListener(`click`,()=>f({title:`NAME`,value:`NAME ME`,max:8,done:()=>{}}))},css:`dot-name.css (.dm-kbd)`,builder:`openDotKeyboard() src/views/xtm/lib/dot-keyboard.ts`,states:`click the screen: QWERTY of square white keys`},{name:`Raw dot matrix`,demo:J(t(`WBS`,0,0,4,`#ff3b2f`,`rgba(255,59,47,.08)`),40),css:`—`,builder:`renderDotMatrix() src/views/xtm/lib/dot-matrix.ts`,states:`any colour`},{name:`7-segment digits`,demo:J(`<rect x="0" y="0" width="60" height="40" fill="#111"/>${g(`42`,{left:4,top:4,width:52,height:32})}`,50),css:`—`,builder:`renderSevenSegment() src/views/xtm/lib/seven-seg.ts`,states:`two digits`}]],[`Meters`,[{name:`Micro POD-22 bars`,demo:e=>{e.innerHTML=`<div class="cl-pod"></div>`;let t=new A(e.firstElementChild,[`L`,`R`]),n=!1,r=e=>{if(!n)return;let i=-18+8*Math.sin(e/900),a=-20+9*Math.sin(e/700+1);t.render({power:!0},S({rms:[i,a],peak:[i+8,a+7]},0,1)),requestAnimationFrame(r)};new IntersectionObserver(([e])=>{n=!!e?.isIntersecting,n&&requestAnimationFrame(r)}).observe(e)},css:`wbs-modules.css (svg.p22m)`,builder:`Pod22Micro / Pod22Rack8 SUB MODULE - POD22.WBSps.ca/web/pod22-micro.ts`,states:`segments lit live · peak`},{name:`Square VU`,demo:`${ne}<div class="cl-sqvu">${te()}</div>`,css:`insert-rack.css (.ir-vusq)`,builder:`squareVuSvg() / moveDial() src/modules/square-vu.ts`,states:`needle angle`}]],[`Screws, plates and labels`,[{name:`Module (top · label · foot)`,demo:`<div class="cl-mod">${a({model:`M451`,label:`VTR 1`,does:`MONITOR`,width:150,groups:[{columns:2,keys:[{label:`PFL`},{label:`ON`,on:!0}]}]})}${c}</div>`,css:`wbs-modules.css (.wbs-mod, .wbs-mod-top, .wbs-mod-label, .wbs-mod-does, .wbs-spacer)`,builder:`module() / SPACER src/modules/wbs-module.ts`,states:`brand by theme (WBS · MXL · none for McCurdy)`},{name:`Robertson screw`,demo:Y(`<i class="wbs-screw cl-screw"></i>`,60),css:`wbs-modules.css (--wbs-screw)`,builder:`module() wbs-module.ts`,states:`—`},{name:`Screw as a key`,demo:Y(`<button class="wbs-screw pl-screw cl-screw"></button>`,60),css:`SUB MODULE - PL400.WBSps.ca/web/pl400.css (.pl-screw); .ir-rx-screw, .lb-screw`,builder:`pl400Html() PL400.ts; receiverScrew() insert-rack.ts`,states:`hover · open (orange / green ring) · error`},{name:`M405 slotted screw`,demo:J(L(0,0,15)+`<g transform="translate(30 0)">${L(0,0,75)}</g>`,30),css:`inline SVG`,builder:`renderWbsSlottedScrew() wbs-m405-filter.ts`,states:`slot angle`},{name:`Jack socket`,demo:J(G(0,0,`MON`),60),css:`mccurdy-panel.css (.mc-jack)`,builder:`renderJackSocket() src/views/xtm/controls/jack-socket.ts`,states:`hover white · patched red`},{name:`Masking tape`,demo:p(null,`cl-tape`,`VOX`),css:`css/components/masking-tape.css (.mtape)`,builder:`maskingTape() / editTape() src/modules/masking-tape.ts`,states:`8 tape colours · editing · pencil`},{name:`Speaker grille`,demo:`<div class="coms-stn"><div class="coms-grille" style="width:90px;height:50px"></div></div>`,css:`coms.css (.coms-grille)`,builder:`SUB MODULE - COMS.WBSps.ca/web/index.ts`,states:`—`}]]],re=[[`Big POD-22 strip`,`Pod22View SUB MODULE - POD22.WBSps.ca/web/pod22-view.ts`],[`5.1 surround pods`,`Surround51 SUB MODULE - POD22.WBSps.ca/web/surround-pods.ts`],[`XTM VU / PPM faces and needles`,`renderVuScale SUB MODULE - VU.WBSps.ca/web/faces, renderPpmFace SUB MODULE - PPM.WBSps.ca/web/faces, renderNeedleGroup src/views/xtm/lib`],[`MXL phase meter / Lissajous`,`renderMxlPhaseMeter, renderMxlLissajous SUB MODULE - Phase.WBSps.ca/web/`],[`Phase meter`,`PhaseMeter SUB MODULE - Phase.WBSps.ca/web/phase-meter.ts`],[`Edgewise / vane VU`,`panelHtml() kind:'vu' src/modules/insert-rack.ts`],[`Router mini VU pair`,`renderMeterPair SUB MODULE - WebRouter/src/vu-meter.ts`],[`Ring eye / radar CRT`,`MeterRing src/views/meter-ring.ts`],[`400-series panel knob`,`panelHtml() kind:'knob' src/modules/insert-rack.ts`],[`M475A level wheel`,`wheelArt() SUB MODULE - Monitor.WBSps.ca/web/headphones-module.ts`],[`Sprockets EQ trim`,`trimHtml() SUB MODULE - Sprockets.WBSps.ca/web/M411.ts`],[`XTM VFD`,`renderVfd() src/views/xtm/runtime/vfd.ts`],[`Timecode split screen`,`tcSplitHtml() SUB MODULE - LTC.WBSps.ca/web/ltc.ts`],[`Dot select / stream manager`,`initialiseDotSelects() dot-select.ts, buildStreamManager() stream-manager.ts`],[`MICROCOM CRT`,`mountMc3() SUB MODULE - COMS.WBSps.ca/web/mc3.ts`],[`PL400 cart`,`pl400Html() SUB MODULE - PL400.WBSps.ca/web/PL400.ts`],[`LUFS ambient glow`,`.lufs-glow-* SUB MODULE - Loudness.WBSps.ca/web/lufs-glow.css`]],ie=`
  html, body { height: auto !important; min-height: 100%; overflow: auto !important; }
  body { margin: 0; padding: 16px; background: var(--bg-deep, #111316); color: var(--ink-primary, #e6eaee); font: 13px/1.4 'Helvetica Neue', Helvetica, Arial, sans-serif; }
  .cl-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
  .cl-head h1 { color: #e6eaee; font-size: 16px; margin: 0 12px 0 0; letter-spacing: .04em; }
  .cl-theme { padding: 5px 10px; border: 1px solid #555; border-radius: 3px; background: #1a1d22; color: #cbd5e1; cursor: pointer; font-weight: 700; font-size: 11px; }
  .cl-guides { color: #94a3b8; font-size: 11px; margin-left: 8px; } .cl-guides a { color: #7dd3fc; font-weight: 700; text-decoration: none; } .cl-guides a:hover { text-decoration: underline; }
  .cl-theme[aria-pressed="true"] { background: #15803d; border-color: #86efac; color: #fff; }
  table.cl { border-collapse: collapse; width: 100%; background: var(--bg-panel, #1a1d22); }
  table.cl th, table.cl td { border: 1px solid var(--border-subtle, #333); padding: 8px 10px; vertical-align: middle; text-align: left; }
  table.cl th { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; }
  table.cl tr.cl-grp th { background: rgba(0,0,0,.25); font-size: 12px; }
  table.cl td.cl-demo { min-width: 220px; background: rgba(0,0,0,.18); }
  table.cl td.cl-lib { font: 11px/1.4 ui-monospace, monospace; }
  table.cl td.cl-lib b { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-weight: 600; opacity: .7; }
  .cl-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .cl-col { display: flex; flex-direction: column; gap: 4px; width: 160px; }
  .cl-abs { position: relative !important; transform: none !important; left: auto !important; top: auto !important; }
  .cl-led { display: inline-block; width: 12px; height: 12px; position: relative; }
  .cl-plate { --wbs-row: 22px; height: auto !important; min-height: 0 !important; padding: 8px !important; display: inline-flex !important; flex-direction: column; }
  .cl-mod { display: flex; height: 300px; }
  .cl-mod .wbs-mod { height: 100%; }
  .cl-m498 { width: 150px; position: relative; height: auto !important; min-height: 0 !important; flex: none !important; }
  .cl-brands { width: 160px; }
  .cl-dvled { display: inline-block; }
  .sz-mod.cl-sz { width: 160px; height: auto; }
  .cl-knobs .xtm-monitor-knob, .cl-knobs .xtm-hp-knob { display: inline !important; }
  .cl-pgf { height: 220px; width: 110px; }
  .cl-cap { --slot-x: 50%; height: 110px; width: 50px; }
  .cl-cap::before, .cl-cap::after { display: none !important; }
  .cl-ams { height: 260px; width: 80px; display: flex; }
  .cl-pod { width: 60px; height: 200px; }
  .cl-sqvu { width: 140px; height: 140px; }
  .cl-alarm { width: 160px; margin-bottom: 6px; }
  .cl-functions { display: grid; grid-template-columns: repeat(5, 100px); gap: 6px; }
  .cl-kbd { all: unset; cursor: pointer; display: block; width: 160px; }
  .cl-screw { display: block; width: 14px; height: 14px; background: var(--wbs-screw) center / contain no-repeat; border: 0; }
  svg.cl-fit { display: block; max-width: 420px; overflow: hidden; }
  .cl-note { color: #cbd5e1; opacity: .8; margin-top: 10px; font-size: 12px; }
`;function ae(e){e.querySelectorAll(`svg.cl-fit`).forEach(e=>{try{let t=e.getBBox();if(!t.width||!t.height)return;e.setAttribute(`viewBox`,`${t.x-2} ${t.y-2} ${t.width+4} ${t.height+4}`),e.style.width=`${parseFloat(e.style.height)*(t.width+4)/(t.height+4)}px`}catch{}})}function Q(e){document.body.classList.remove(...q);let t=K.find(([t])=>t===e)??K[0];document.body.classList.add(...t[2]),document.querySelectorAll(`.cl-theme`).forEach(e=>e.setAttribute(`aria-pressed`,String(e.dataset.mode===t[0])));try{history.replaceState(null,``,`?theme=${t[0]}`)}catch{}ae(document)}function $(){let t=document.createElement(`style`);t.textContent=ie,document.head.appendChild(t);let r=document.getElementById(`cl-root`),i=Z.map(([t,n])=>`<tr class="cl-grp"><th colspan="4">${e(t)}</th></tr>`+n.map((n,r)=>`<tr>
      <td class="cl-name"><b>${e(n.name)}</b></td>
      <td class="cl-demo" data-cl="${e(t)}|${r}">${typeof n.demo==`string`?n.demo:``}</td>
      <td class="cl-lib"><b>CSS</b> ${e(n.css)}<br><b>Builder</b> ${e(n.builder)}</td>
      <td class="cl-states">${e(n.states)}</td></tr>`).join(``)).join(``),a=re.map(([t,n])=>`<tr><td><b>${e(t)}</b></td><td class="cl-demo"><i>live in the app</i></td><td class="cl-lib"><b>Builder</b> ${e(n)}</td><td>drawn per frame</td></tr>`).join(``);r.innerHTML=`<div class="cl-head"><h1>XTM Control Library</h1>${K.map(([t,n])=>`<button class="cl-theme" data-mode="${t}">${e(n)}</button>`).join(``)}<span class="cl-guides"> Style guides: <a href="https://wbsps.ca/styleguide-realistic.html">REALISTIC</a> · <a href="https://wbsps.ca/realistic-console-3d.html">REALISTIC 3D console</a> · <a href="https://wbsps.ca/styleguide-m600.html">M600</a> · <a href="https://wbsps.ca/styleguide-m482.html">M482</a> · <a href="https://wbsps.ca/styleguide-dr-knob.html">DR knob</a> · <a href="https://wbsps.ca/styleguide-xtm4.html">XTM 4</a></span></div>
    <table class="cl"><thead><tr><th>Name</th><th>Demo</th><th>Library</th><th>States</th></tr></thead><tbody>${i}
    <tr class="cl-grp"><th colspan="4">Live only (canvas or per-frame paint)</th></tr>${a}</tbody></table>
    <p class="cl-note">Every demo is drawn by the app's own stylesheet and builders: change a control there and it changes here. A new control gets its row in src/styleguide/controls.ts.</p>`,Z.forEach(([e,t])=>t.forEach((t,n)=>{if(typeof t.demo==`function`){let i=r.querySelector(`[data-cl="${CSS.escape(`${e}|${n}`)}"]`);if(i)try{t.demo(i)}catch(e){i.textContent=`demo failed: ${e.message}`}}})),r.querySelector(`.cl-head`).addEventListener(`click`,e=>{let t=e.target.closest(`.cl-theme`);t&&Q(t.dataset.mode)}),k();let o=new URLSearchParams(location.search).get(`theme`);if(!o)try{o=localStorage.getItem(`xtm.mode`)}catch{}if(Q(n(o)??`wbs-ca`),parent!==window){let e=()=>parent.postMessage({clHeight:document.documentElement.scrollHeight},`*`);new ResizeObserver(e).observe(document.body),e()}}document.readyState===`loading`?document.addEventListener(`DOMContentLoaded`,$,{once:!0}):$();