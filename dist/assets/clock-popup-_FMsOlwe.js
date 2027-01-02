const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./web-5SpIMTIs.js","./board-parts-Can5vVtN.js","./editable-screens-57W79TNI.js","./rolldown-runtime-Ck6hxIk0.js","./ask-BQbHCo7I.js","./knob-drag-B67QrlXb.js","./shows-BojZQuwT.js","./statebase-Cnw6Garh.js","./frame-batch-tUqRFmri.js","./inserts-DTkyEK-O.js","./web-W5XAAv1s.js","./lamp-mode-BTkEacfl.js","./dot-step-sazjWenM.js","./dot-select-CWCgL4dW.js","./flow-list-CwNCqQEP.js","./lazy-options-CNAmCuSF.js","./dot-keyboard-NpG5KbJH.js","./sacn-api-DmFmd2Kc.js","./web-sPXMgYAx.css","./insert-panel-BWEjT0cZ.js","./square-vu-6a7sZO9E.js","./wbs-logo-C0_-H-X8.js","./partly-lit-Cxt1pCbh.js","./consent-Dt0xbcn0.js","./consoles-BiB8x-9h.js","./tap-confirm-BensXu87.js","./rewindle-SVcddB_P.js","./foot-line-L1TdGEsD.js","./announce-C8BPsY60.js","./foot-line-C7Y6KrBp.css","./clock-list-D9HGMA8D.js","./foot-title-BOYdiOCa.js","./wbs-module-C4gEYejs.js","./faders-MQsX85L0.js","./listen-clear-DyiBITow.js","./console-size-B_lzjRxI.js","./racks-CS_WU1a2.js","./flow-names-CVhwmXC-.js","./pick-presence-CxKIbmuM.js","./editable-screens-BDgz5Pth.css","./ltc-CU5cqMwV.js","./timer-DDWk_47W.js","./timer-GKOjR9mU.css","./web-DJEqG1-q.js","./scoreboard-BW1SK9o5.js","./scoreboard-CsBEZ7SR.css","./main-XZKdB1wk.js","./audio-engine-B8rSv3UX.js","./sine-Ch3Pmgen.js","./bitbuddy-generator-CWv9LQc9.js","./bpm-feed-D4gIVtfY.js","./download-csv-DJAdK6z7.js","./intercom-show-CEt-AoyS.js","./main-NN-5fW9g.css","./web-Chip6Xc9.css"])))=>i.map(i=>d[i]);
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{t as e}from"./clock-list-D9HGMA8D.js";import{t}from"./wbs-logo-C0_-H-X8.js";import{Jr as n,qr as r}from"./editable-screens-57W79TNI.js";import{x as i}from"./ask-BQbHCo7I.js";var a=`M-0.03 3.81 C-0.03 7.93 -0.03 13.59 -0.03 17.71 C-0.03 21.6 31.29 21.6 33.55 21.6 C35.9 21.6 38.28 21.6 40.67 21.6 C42.87 21.6 74.06 21.6 74.06 17.71 L74.06 3.81 C74.06 -0 42.87 -0 40.67 -0 C36.81 -0 37.4 -0 33.55 -0 C31.29 -0 -0.03 -0 -0.03 3.81 Z`,o=e=>`<image href="${e.cast}" x="-57.5" y="-82" width="115" height="46"><title>${e.name}</title></image>`;function s(e,t,n,r){let i=e=>(e-90)*(Math.PI/180),a=i(n),o=i(r),s=Math.cos(a)*e,c=Math.sin(a)*e,l=Math.cos(o)*e,u=Math.sin(o)*e,d=Math.cos(a)*t,f=Math.sin(a)*t,p=Math.cos(o)*t,m=Math.sin(o)*t;return`M ${s.toFixed(2)} ${c.toFixed(2)} A ${e} ${e} 0 0 1 ${l.toFixed(2)} ${u.toFixed(2)} L ${p.toFixed(2)} ${m.toFixed(2)} A ${t} ${t} 0 0 0 ${d.toFixed(2)} ${f.toFixed(2)} Z`}function c(){return`<defs>
    <!-- Outer Molded Meter Bezel Gradient -->
    <linearGradient id="clockBezelRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#5a6068" />
      <stop offset="18%" stop-color="#212327" />
      <stop offset="50%" stop-color="#121316" />
      <stop offset="82%" stop-color="#212327" />
      <stop offset="100%" stop-color="#464a52" />
    </linearGradient>

    <!-- Inner Metallic Window Bevel Frame -->
    <linearGradient id="clockWindowBevel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2e3238" />
      <stop offset="25%" stop-color="#8a9099" />
      <stop offset="75%" stop-color="#4c525a" />
      <stop offset="100%" stop-color="#a8b0ba" />
    </linearGradient>

    <!-- Dark Broadcast Meter Dial Face Background -->
    <radialGradient id="meterDialDark" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#191c23" />
      <stop offset="60%" stop-color="#111318" />
      <stop offset="90%" stop-color="#0a0c0f" />
      <stop offset="100%" stop-color="#050608" />
    </radialGradient>

    <!-- Vintage Ward-Beck Cream Parchment Face -->
    <radialGradient id="clockDialCream" cx="50%" cy="50%" r="68%">
      <stop offset="0%" stop-color="#faf5e6" />
      <stop offset="65%" stop-color="#f0e4c8" />
      <stop offset="90%" stop-color="#e3d2ab" />
      <stop offset="100%" stop-color="#cca852" />
    </radialGradient>

    <!-- McCurdy Studio Neutral Dark Face -->
    <radialGradient id="clockDialMcCurdyDark" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#20242c" />
      <stop offset="65%" stop-color="#15171d" />
      <stop offset="92%" stop-color="#0e1014" />
      <stop offset="100%" stop-color="#060709" />
    </radialGradient>

    <!-- McCurdy ATS-100 Console Light Cream Face -->
    <radialGradient id="clockDialMcCurdyBlue" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#2a5280" />
      <stop offset="60%" stop-color="#1e3a5f" />
      <stop offset="90%" stop-color="#142842" />
      <stop offset="100%" stop-color="#0b1b2b" />
    </radialGradient>

    <radialGradient id="clockDialMcCurdyLight" cx="50%" cy="50%" r="68%">
      <stop offset="0%" stop-color="#fdfbf5" />
      <stop offset="65%" stop-color="#eee9db" />
      <stop offset="90%" stop-color="#ded8c7" />
      <stop offset="100%" stop-color="#c8bfab" />
    </radialGradient>

    <!-- Warm Filament Halo Glow -->
    <radialGradient id="clockFilamentGlow" cx="50%" cy="25%" r="72%">
      <stop offset="0%" stop-color="#ffb74d" stop-opacity="0.18" />
      <stop offset="50%" stop-color="#ff9800" stop-opacity="0.06" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>

    <!-- Recess Chamber Drop Shadow -->
    <radialGradient id="clockChamberShadow" cx="50%" cy="50%" r="50%">
      <stop offset="80%" stop-color="#000000" stop-opacity="0" />
      <stop offset="94%" stop-color="#000000" stop-opacity="0.45" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.85" />
    </radialGradient>

    <!-- Curved Specular Glass Sheen -->
    <linearGradient id="clockGlassSheen" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.14" />
      <stop offset="30%" stop-color="#ffffff" stop-opacity="0.03" />
      <stop offset="65%" stop-color="#ffffff" stop-opacity="0" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.07" />
    </linearGradient>

    <!-- Center Boss Metallic Collar -->
    <linearGradient id="clockBossGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#444a52" />
      <stop offset="30%" stop-color="#181a1e" />
      <stop offset="70%" stop-color="#0c0d10" />
      <stop offset="100%" stop-color="#2e3238" />
    </linearGradient>
  </defs>`}function l(e=`wbs-dark`){let i=s(168,188,-60,0),c=``;for(let e=0;e<60;e++){let t=(e*6-90)*(Math.PI/180),n=e%5==0,r=e%15==0;if(e>=50&&e<=59||e===0){let e=n?186:180,r=Math.cos(t)*168,i=Math.sin(t)*168,a=Math.cos(t)*e,o=Math.sin(t)*e,s=n?3.8:2.2;c+=`<line class="clock-tick clock-tick-warn" x1="${r.toFixed(1)}" y1="${i.toFixed(1)}" x2="${a.toFixed(1)}" y2="${o.toFixed(1)}" stroke="#111317" stroke-width="${s}" stroke-linecap="butt"/>`}else{let e=r?192:n?188:180,i=Math.cos(t)*170,a=Math.sin(t)*170,o=Math.cos(t)*e,s=Math.sin(t)*e,l=r?3.5:n?2.8:1.3;c+=`<line class="clock-tick clock-tick-std" x1="${i.toFixed(1)}" y1="${a.toFixed(1)}" x2="${o.toFixed(1)}" y2="${s.toFixed(1)}" stroke-width="${l}" stroke-linecap="round"/>`}}let l=[`12`,`1`,`2`,`3`,`4`,`5`,`6`,`7`,`8`,`9`,`10`,`11`],u=``;for(let e=0;e<12;e++){let t=(e*30-90)*(Math.PI/180),n=Math.cos(t)*140,r=Math.sin(t)*140+7;u+=`<text class="${e===10||e===11||e===0?`clock-num clock-num-warn`:`clock-num clock-num-std`}" x="${n.toFixed(1)}" y="${r.toFixed(1)}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="24" font-weight="800" text-anchor="middle">${l[e]}</text>`}let d=e=>(e-90)*(Math.PI/180),f=d(-60),p=d(0),[m,h]=[Math.cos(f)*198,Math.sin(f)*198+4],[g,_]=[Math.cos(p)*198,Math.sin(p)*198+4],v=`
    <text class="clock-num-warn" x="${m.toFixed(1)}" y="${h.toFixed(1)}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="14" font-weight="900" text-anchor="middle">0</text>
    <text class="clock-num-warn" x="${g.toFixed(1)}" y="${_.toFixed(1)}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="14" font-weight="900" text-anchor="middle">+4</text>
  `,y=[`24`,`13`,`14`,`15`,`16`,`17`,`18`,`19`,`20`,`21`,`22`,`23`],b=``;for(let e=0;e<12;e++){let t=(e*30-90)*(Math.PI/180),n=Math.cos(t)*112,r=Math.sin(t)*112+4;b+=`<text class="clock-num-24" x="${n.toFixed(1)}" y="${r.toFixed(1)}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle">${y[e]}</text>`}return`
    <!-- Molded Bezel Rim (Meter Style) -->
    <circle cx="0" cy="0" r="236" fill="url(#clockBezelRim)" />
    <circle cx="0" cy="0" r="226" fill="#14161a" stroke="url(#clockWindowBevel)" stroke-width="3" />
    <circle cx="0" cy="0" r="214" fill="#090b0e" />

    <!-- Meter Dial Face Plate (styled via stylesheet) -->
    <circle class="clock-dial-plate xt-face" cx="0" cy="0" r="206" />

    <!-- Warm Filament Halo Glow -->
    <circle cx="0" cy="0" r="206" fill="url(#clockFilamentGlow)" pointer-events="none" />

    <!-- SOLID YELLOW FILL Overload/Cue Warning Band (no black in here, solid yellow fill) -->
    <path class="clock-yellow-band" d="${i}" stroke="none" />

    <!-- Continuous Baseline Arc (at r = 168) -->
    <circle class="clock-baseline-arc" cx="0" cy="0" r="168" fill="none" stroke-width="3.5" />

    <!-- Chapter Ring Inner Track -->
    <circle class="clock-inner-track" cx="0" cy="0" r="126" fill="none" stroke-width="0.8" stroke-dasharray="2,3" />

    <!-- Ticks & Numerals -->
    <g class="clock-ticks-group">${c}</g>
    <g class="clock-numbers-group">${u}</g>
    <g class="clock-numbers-24">${b}</g>
    <g class="meter-scale-markers">${v}</g>

    <!-- Brand Badges (Theme Connected at Stylesheet) -->
    <g class="clock-brand clock-brand-wbs-modern wbs-modern-only" style="cursor:pointer;" title="Ward-Beck Systems VU Master Clock">
      <!-- The WBS logo itself, no words: green on black -->
      <g transform="translate(-48.2 -72) scale(1.3)">
        <path d="${a}" fill="#0b0d10"/>
        <path d="${t}" fill="#22c55e" fill-rule="evenodd"/>
      </g>
    </g>

    <!-- Ward-Beck.ca and the two McCurdy looks wear their cast badge (views/xtm/lib/brand-badges.ts) -->
    <g class="clock-brand clock-brand-wbs-vintage wbs-ca-only" style="cursor:pointer;" title="Ward-Beck Systems Vintage Master Clock">
      ${o(n)}
    </g>

    <g class="clock-brand clock-brand-mc-vintage" style="cursor:pointer;" title="McCurdy Radio Industries Studio Clock">
      ${o(r)}
    </g>

    <g class="clock-brand clock-brand-mc-new" style="cursor:pointer;" title="McCurdy Radio Industries Studio Clock">
      ${o(r)}
    </g>

    <!-- NRC-CNRC Official Time Alignment Inscription & Canadian Broadcast Logo (Canada) -->
    <g class="clock-nrc-inscription" transform="translate(0, 52)">
      <!-- Official Canadian Maple Leaf Badge -->
      <g class="clock-nrc-leaf-badge" transform="translate(0, -1)">
        <!-- The flag's leaf to its official construction (Flag of Canada, DPW drawing 6430, 1965): drawn in flag
             units (white square 4800 × 4800, x 2400 … 7200), stem foot 2.47 units up, 3.6 units in from each side;
             scaled × 0.00527 to the badge (19.6 wide) about the leaf's centre (4800, 2415). -->
        <path class="clock-nrc-leaf-path" d="M0.474 10.619 l-0.237 -4.548 a0.501 0.501 0 0 1 0.585 -0.516 l4.527 0.796 l-0.611 -1.686 a0.343 0.343 0 0 1 0.105 -0.385 l4.959 -4.016 l-1.117 -0.522 a0.343 0.343 0 0 1 -0.179 -0.416 l0.98 -3.014 l-2.856 0.606 a0.343 0.343 0 0 1 -0.385 -0.2 l-0.553 -1.302 l-2.229 2.393 a0.343 0.343 0 0 1 -0.585 -0.3 l1.075 -5.544 l-1.723 0.996 a0.343 0.343 0 0 1 -0.48 -0.142 l-1.75 -3.436 l-1.75 3.436 a0.343 0.343 0 0 1 -0.48 0.142 l-1.723 -0.996 l1.075 5.544 a0.343 0.343 0 0 1 -0.585 0.3 l-2.229 -2.393 l-0.553 1.302 a0.343 0.343 0 0 1 -0.385 0.2 l-2.856 -0.606 l0.98 3.014 a0.343 0.343 0 0 1 -0.179 0.416 l-1.117 0.522 l4.959 4.016 a0.343 0.343 0 0 1 0.105 0.385 l-0.611 1.686 l4.527 -0.796 a0.501 0.501 0 0 1 0.585 0.516 l-0.237 4.548 Z" fill="#d52b1e" />
      </g>
      <text x="0" y="17" font-family="'Helvetica Neue', Arial, sans-serif" font-size="8.5" font-weight="800" text-anchor="middle" letter-spacing="1.8" class="clock-nrc-lbl">NRC · CNRC OFFICIAL TIME</text>
      <text x="0" y="28" font-family="'Helvetica Neue', Arial, sans-serif" font-size="7" font-weight="700" text-anchor="middle" letter-spacing="1.2" class="clock-nrc-sub">CANADIAN BROADCAST STANDARD</text>
      <text x="0" y="39" font-family="'Helvetica Neue', Arial, sans-serif" font-size="7.5" font-weight="700" text-anchor="middle" letter-spacing="1.1" class="clock-nrc-srv">time.nrc.ca</text>
      <text x="0" y="49" font-family="'Helvetica Neue', Arial, sans-serif" font-size="7.5" font-weight="700" text-anchor="middle" letter-spacing="1.1" class="clock-nrc-srv">time.chu.nrc.ca</text>
    </g>

    <!-- Chamber Recess Shadows -->
    <circle cx="0" cy="0" r="206" fill="url(#clockChamberShadow)" pointer-events="none" />

    <!-- Glass Curved Specular Sheen -->
    <circle cx="0" cy="0" r="206" fill="url(#clockGlassSheen)" pointer-events="none" />
  `}var u=`#f4902c`,d=`#facc15`;function f(e,t=1,n=u){let r=-e,i=r+6*t,a=r+10*t,o=r+16*t,s=r+20*t,c=r+24*t,l=r+28*t,d=r+30*t,f=5.8*t,p=3.6*t,m=1.2,h=`
    M 0 ${r}
    L 0.6 ${i}
    C 1.2 ${a}, ${f} ${o}, ${f} ${s}
    C ${f} ${c}, ${p} ${l}, 1.2 ${d}
    L ${m} 0
    L -${m} 0
    L -1.2 ${d}
    C -${p} ${l}, -${f} ${c}, -${f} ${s}
    C -${f} ${o}, -1.2 ${a}, -0.6 ${i}
    Z`,g=22*t,_=6.8*t,v=`
    <g opacity="0.35">
      <path d="${`
    M 2 ${r+3}
    L 2.6 ${i+3}
    C 3.2 ${a+3}, ${f+2} ${o+3}, ${f+2} ${s+3}
    C ${f+2} ${c+3}, ${p+2} ${l+3}, 3.2 ${d+3}
    L 3.2 3
    L 0.8 3
    L 0.8 ${d+3}
    C ${-p+2} ${l+3}, ${-f+2} ${c+3}, ${-f+2} ${s+3}
    C ${-f+2} ${o+3}, 0.8 ${a+3}, 1.4 ${i+3}
    Z`}" fill="#000000" />
      <circle cx="2" cy="${g+3}" r="${_}" fill="#000000" />
    </g>
  `;return{body:`
    <path d="${h}" fill="${n}" />
    <!-- Center Specular Spine Highlight -->
    <line x1="0" y1="${g-2}" x2="0" y2="${r+4}" stroke="rgba(255,255,255,0.48)" stroke-width="0.9" />
    <!-- Rear Counterweight Disc -->
    <circle cx="0" cy="${g}" r="${_}" fill="${n}" />
    <circle cx="0" cy="${g}" r="${_*.4}" fill="#111317" opacity="0.6" />
  `,shadow:v}}function p(e){let t=f(110,1.15,u),n=f(168,1,u);return`
    <!-- Rotating Hour Hand Group (VU Meter Needle Profile) -->
    <g id="clockHourHand" transform="rotate(0 0 0)">
      ${t.shadow}
      ${t.body}
    </g>

    <!-- Rotating Minute Hand Group (VU Meter Needle Profile) -->
    <g id="clockMinuteHand" transform="rotate(0 0 0)">
      ${n.shadow}
      ${n.body}
    </g>

    <!-- Rotating Second Hand Group (Master PPM Sweep Wand with Balance Disc) -->
    <g id="clockSecondHand" transform="rotate(0 0 0)">
      <!-- Drop Shadow -->
      <g transform="translate(2, 3)" opacity="0.32">
        <line x1="0" y1="44" x2="0" y2="-192" stroke="#000000" stroke-width="2.6" stroke-linecap="round" />
        <circle cx="0" cy="34" r="7" fill="#000000" />
      </g>
      <!-- Second Hand Body: Luminous Yellow Sweep Wand -->
      <line x1="0" y1="42" x2="0" y2="-190" stroke="${d}" stroke-width="2.2" stroke-linecap="round" />
      <line x1="0" y1="32" x2="0" y2="-188" stroke="#ffffff" stroke-width="0.8" stroke-opacity="0.6" />
      <!-- Arrowhead Spade Pointer Tip -->
      <polygon points="-3,-172 0,-191 3,-172 0,-168" fill="${d}" />
      <!-- Sparkles of Clocking: Luminous Escapement & Atomic Pulse Glints -->
      <g id="clockSweepSparkles" transform="translate(0, -191)">
        <!-- 4-Pointed Star Sparkle (Main) -->
        <path class="clock-sparkle-star" d="M 0,-7.5 Q 0,0 7.5,0 Q 0,0 0,7.5 Q 0,0 -7.5,0 Q 0,0 0,-7.5 Z" fill="#ffffff" />
        <!-- Diagonal Star Sparkle -->
        <path class="clock-sparkle-diag" d="M -4,-4 Q 0,0 4,-4 Q 0,0 4,4 Q 0,0 -4,4 Q 0,0 -4,-4 Z" fill="${d}" opacity="0.85" />
        <!-- Concentric Glint Core -->
        <circle cx="0" cy="0" r="1.8" fill="#ffffff" />
        <!-- Starlight Glint Ray Flares -->
        <line x1="0" y1="-11" x2="0" y2="11" stroke="#ffffff" stroke-width="0.7" stroke-opacity="0.9" />
        <line x1="-11" y1="0" x2="11" y2="0" stroke="#ffffff" stroke-width="0.7" stroke-opacity="0.9" />
      </g>
      <!-- Rear Counterweight Disc -->
      <circle cx="0" cy="34" r="6.5" fill="${d}" />
      <circle cx="0" cy="34" r="2.8" fill="#111317" />
    </g>

    <!-- Multi-Tiered Simpson/Sifam Meter Concentric Center Hub -->
    <g id="clockCenterHub" pointer-events="none">
      <!-- Outer Matte Collar -->
      <circle cx="0" cy="0" r="13" fill="url(#clockBossGrad)" stroke="#1a1c22" stroke-width="1.2" />
      <!-- Metallic Stepped Washer -->
      <circle cx="0" cy="0" r="8" fill="#2d3748" stroke="#4a5568" stroke-width="0.8" />
      <!-- Center Concentric Pivot Pin -->
      <circle cx="0" cy="0" r="4.2" fill="${u}" />
      <circle cx="0" cy="0" r="1.8" fill="#ffffff" opacity="0.85" />
    </g>
  `}function m(e){return`<svg id="clockMasterSvg" viewBox="-240 -240 480 480" width="100%" height="100%" class="clock-svg-root theme-${e.theme}" xmlns="http://www.w3.org/2000/svg">
    ${c()}
    ${l(e.theme)}
    ${p(e.theme)}
  </svg>`}function h(e=new Date,t=!0){let n=e.getHours(),r=e.getMinutes(),i=e.getSeconds(),a=e.getMilliseconds(),o=t?i+a/1e3:i,s=r+o/60,c=(n%12+s/60)*30,l=s*6,u=o*6,d=String(n).padStart(2,`0`),f=String(n%12||12).padStart(2,`0`),p=String(r).padStart(2,`0`),m=String(i).padStart(2,`0`),h=n>=12?`PM`:`AM`,g=`${d}:${p}:${m}`;return{hours:n,minutes:r,seconds:i,milliseconds:a,hourAngle:c,minuteAngle:l,secondAngle:u,timeString12:`${f}:${p}:${m} ${h}`,timeString24:g,utcTimeString:`${String(e.getUTCHours()).padStart(2,`0`)}:${String(e.getUTCMinutes()).padStart(2,`0`)}:${String(e.getUTCSeconds()).padStart(2,`0`)} UTC`,dateString:e.toLocaleDateString(void 0,{weekday:`short`,year:`numeric`,month:`short`,day:`numeric`}),timeZoneString:Intl.DateTimeFormat().resolvedOptions().timeZone||`LOCAL`}}function g(e,t){let n=e.querySelector(`#clockHourHand`),r=e.querySelector(`#clockMinuteHand`),i=e.querySelector(`#clockSecondHand`);n&&n.setAttribute(`transform`,`rotate(${t.hourAngle.toFixed(2)} 0 0)`),r&&r.setAttribute(`transform`,`rotate(${t.minuteAngle.toFixed(2)} 0 0)`),i&&i.setAttribute(`transform`,`rotate(${t.secondAngle.toFixed(2)} 0 0)`)}function _(e,t,n,r=`wbs-dark`){return`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${e}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    /* DARK for all windows (XTM issue 448) */
    html.xtm-dark, html.xtm-dark body { background: black; cursor: none; }
    html.xtm-dark body > * { visibility: hidden; }
    html, body {
      background: #07090c;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      user-select: none;
    }
    .win-top-bar {
      position: absolute;
      top: 16px;
      right: 20px;
      display: flex;
      align-items: center;
      gap: 10px;
      z-index: 100;
    }
    .win-btn {
      background: rgba(22, 29, 39, 0.85);
      border: 1px solid #2e3b4e;
      color: #94a3b8;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
      backdrop-filter: blur(8px);
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s ease;
    }
    .win-btn:hover { background: #253346; color: #ffffff; border-color: #38bdf8; }
    .win-btn-nrc { background: rgba(220, 38, 38, 0.18); border-color: rgba(220, 38, 38, 0.45); color: #f87171; }
    .win-btn-nrc:hover { background: rgba(220, 38, 38, 0.3); border-color: #ef4444; color: #ffffff; }
    .win-btn-close { background: #991b1b; color: #ffffff; border-color: #ef4444; }
    .win-btn-close:hover { background: #dc2626; }
    .win-container {
      width: 100vw;
      height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      position: relative;
      padding: 16px;
      background: radial-gradient(circle at center, #141822 0%, #07090d 100%);
    }
    .clock-svg-wrap {
      width: min(88vw, 84vh);
      height: min(88vw, 84vh);
      aspect-ratio: 1;
      filter: drop-shadow(0 24px 60px rgba(0,0,0,0.95));
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .clock-svg-wrap svg {
      width: 100%;
      height: 100%;
    }
    .win-readout {
      margin-top: 14px;
      font-family: ui-monospace, "SF Mono", monospace;
      font-size: 26px;
      font-weight: 800;
      color: #c8f53c;
      letter-spacing: 2.5px;
      text-shadow: 0 0 10px rgba(200, 245, 60, 0.5);
    }
    .win-sub {
      margin-top: 4px;
      font-size: 11px;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 2px;
    }

    /* METER THEME STYLESHEET COUPLING */
    body.theme-wbs-dark .clock-dial-plate, .clock-dial-plate { fill: url(#meterDialDark); }
    body.theme-wbs-dark .clock-baseline-arc, .clock-baseline-arc { stroke: #ffffff; }
    body.theme-wbs-dark .clock-yellow-band, .clock-yellow-band { fill: #facc15; }
    body.theme-wbs-dark .clock-tick-std, .clock-tick-std { stroke: #ffffff; }
    body.theme-wbs-dark .clock-tick-warn, .clock-tick-warn { stroke: #111317; }
    body.theme-wbs-dark .clock-num-std, .clock-num-std { fill: #ffffff; }
    body.theme-wbs-dark .clock-num-warn, .clock-num-warn { fill: #facc15; }
    body.theme-wbs-dark .clock-num-24, .clock-num-24 { fill: #718096; }
    body.theme-wbs-dark .clock-nrc-lbl, .clock-nrc-lbl { fill: #94a3b8; }
    body.theme-wbs-dark .clock-nrc-sub, .clock-nrc-sub { fill: #64748b; }
    body.theme-wbs-dark .clock-nrc-srv, .clock-nrc-srv { fill: #94a3b8; }

    body.theme-wbs-ca .clock-dial-plate { fill: url(#clockDialCream) !important; }
    body.theme-wbs-ca .clock-baseline-arc { stroke: #2a2b2a !important; }
    body.theme-wbs-ca .clock-yellow-band { fill: #facc15 !important; }
    body.theme-wbs-ca .clock-tick-std { stroke: #2a2b2a !important; }
    body.theme-wbs-ca .clock-tick-warn { stroke: #111317 !important; }
    body.theme-wbs-ca .clock-num-std { fill: #1f2421 !important; }
    body.theme-wbs-ca .clock-num-warn { fill: #c2410c !important; }
    body.theme-wbs-ca .clock-num-24 { fill: #8c7853 !important; }
    body.theme-wbs-ca .clock-nrc-lbl { fill: #57534e !important; }
    body.theme-wbs-ca .clock-nrc-sub { fill: #78716c !important; }
    body.theme-wbs-ca .clock-nrc-srv { fill: #78716c !important; }

    body.theme-mccurdy-dark .clock-dial-plate { fill: url(#clockDialMcCurdyBlue) !important; }
    body.theme-mccurdy-dark .clock-baseline-arc { stroke: #f0f4f8 !important; }
    body.theme-mccurdy-dark .clock-tick-std { stroke: #f0f4f8 !important; }
    body.theme-mccurdy-dark .clock-num-std { fill: #f0f4f8 !important; }
    body.theme-mccurdy-dark .clock-num-warn { fill: #facc15 !important; }
    body.theme-mccurdy-dark .clock-num-24 { fill: #9fb3c8 !important; }
    body.theme-mccurdy-dark .clock-nrc-lbl { fill: #d9e2ec !important; }
    body.theme-mccurdy-dark .clock-nrc-sub { fill: #9fb3c8 !important; }
    body.theme-mccurdy-dark .clock-nrc-srv { fill: #d9e2ec !important; }

    body.theme-mccurdy .clock-dial-plate, body.theme-mccurdy-light .clock-dial-plate { fill: url(#clockDialMcCurdyBlue) !important; }
    body.theme-mccurdy .clock-baseline-arc, body.theme-mccurdy-light .clock-baseline-arc { stroke: #f0f4f8 !important; }
    body.theme-mccurdy .clock-tick-std, body.theme-mccurdy-light .clock-tick-std { stroke: #f0f4f8 !important; }
    body.theme-mccurdy .clock-num-std, body.theme-mccurdy-light .clock-num-std { fill: #f0f4f8 !important; }
    body.theme-mccurdy .clock-num-warn, body.theme-mccurdy-light .clock-num-warn { fill: #facc15 !important; }
    body.theme-mccurdy .clock-num-24, body.theme-mccurdy-light .clock-num-24 { fill: #9fb3c8 !important; }
    body.theme-mccurdy .clock-nrc-lbl, body.theme-mccurdy-light .clock-nrc-lbl { fill: #d9e2ec !important; }
    body.theme-mccurdy .clock-nrc-sub, body.theme-mccurdy-light .clock-nrc-sub { fill: #9fb3c8 !important; }
    body.theme-mccurdy .clock-nrc-srv, body.theme-mccurdy-light .clock-nrc-srv { fill: #d9e2ec !important; }

    .wbs-modern-only { display: none; }
    .wbs-ca-only { display: none; }
    .mc-only { display: none; }
    body.theme-wbs-dark .wbs-modern-only { display: inline; }
    body.theme-wbs-ca .wbs-ca-only { display: inline; }
    body.theme-mccurdy-dark .mc-only, body.theme-mccurdy .mc-only { display: inline; }
    .clock-brand-mc-vintage, .clock-brand-mc-new { display: none; }
    body.theme-mccurdy-dark .clock-brand-mc-vintage { display: inline; }
    body.theme-mccurdy .clock-brand-mc-new, body.theme-mccurdy-light .clock-brand-mc-new { display: inline; }
  </style>
</head>
<body class="theme-${r}">
  <div class="win-container">
    <div class="win-top-bar">
      <a href="https://nrc.canada.ca/en/web-clock/" target="_blank" rel="noopener noreferrer" class="win-btn win-btn-nrc" title="Official NRC-CNRC Web Clock & Time Servers (Canada)">
        🍁 time.nrc.ca · time.chu.nrc.ca ↗
      </a>
      <button class="win-btn" id="btnFs" title="Toggle True Fullscreen (F)">⛶ FULLSCREEN</button>
      <button class="win-btn win-btn-close" id="btnClose" title="Close Window (Esc)">✕ CLOSE</button>
    </div>
    <div class="clock-svg-wrap" id="clockWrap" title="Double-click to toggle Fullscreen">${t}</div>
    <div class="win-readout" id="winReadout">--:--:--</div>
    <div class="win-sub" id="winSub">CANADIAN BROADCAST STANDARD · NRC-CNRC ALIGNED</div>
    <div class="win-sub" style="margin-top: 2px; font-size: 10px; font-weight: 700; color: #94a3b8; letter-spacing: 1.2px; font-family: ui-monospace, monospace;">
      time.nrc.ca · time.chu.nrc.ca
    </div>
  </div>
  <script>
    // DARK for all windows (XTM issue 448): a short copy of the rule of src/core/screen-dark.ts, because this window
    // has its own script. It goes dark and is lit with the console windows (channel xtm-dark). The first touch or
    // key only lights it: these listeners come before the window's other ones, so F and Escape do nothing then.
    var screenDark = false;
    (function () {
      var guarding = false, timer = 0;
      var channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('xtm-dark') : null;
      var show = function (dark) { screenDark = dark; document.documentElement.classList.toggle('xtm-dark', dark); };
      var settle = function () { clearTimeout(timer); timer = setTimeout(function () { guarding = false; }, 400); };
      if (channel) channel.onmessage = function (message) { if (message.data) show(message.data.dark === true); };
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'keydown', 'keyup', 'wheel'].forEach(function (type) {
        window.addEventListener(type, function (event) {
          if (!screenDark && !guarding) return;
          event.stopImmediatePropagation();
          if (event.cancelable && type !== 'wheel') event.preventDefault();
          if (screenDark && (type === 'pointerdown' || type === 'mousedown' || type === 'keydown' || type === 'wheel')) {
            show(false); guarding = true;
            if (channel) channel.postMessage({ dark: false });
          }
          if (guarding) settle();
        }, type === 'wheel' ? { capture: true, passive: true } : true);
      });
    })();
    var isSmooth = ${n};
    function toggleFs() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(function(){});
      } else {
        document.exitFullscreen().catch(function(){});
      }
    }
    document.getElementById('btnFs').addEventListener('click', toggleFs);
    document.getElementById('btnClose').addEventListener('click', function() { window.close(); });
    document.getElementById('clockWrap').addEventListener('dblclick', toggleFs);
    window.addEventListener('keydown', function(e) {
      if (e.key === 'f' || e.key === 'F') toggleFs();
      if (e.key === 'Escape') {
        if (document.fullscreenElement) document.exitFullscreen().catch(function(){});
        else window.close();
      }
    });

    function loop() {
      // dark: nothing is drawn, the loop only waits
      if (screenDark) { requestAnimationFrame(loop); return; }
      var now = new Date();
      var h = now.getHours(), m = now.getMinutes(), s = now.getSeconds(), ms = now.getMilliseconds();
      var fracS = isSmooth ? (s + ms / 1000) : s;
      var fracM = m + fracS / 60;
      var fracH = (h % 12) + fracM / 60;
      var hDeg = fracH * 30, mDeg = fracM * 6, sDeg = fracS * 6;

      var hEl = document.getElementById("clockHourHand");
      var mEl = document.getElementById("clockMinuteHand");
      var sEl = document.getElementById("clockSecondHand");
      var winEl = document.getElementById("winReadout");

      if (hEl) hEl.setAttribute("transform", "rotate(" + hDeg.toFixed(2) + " 0 0)");
      if (mEl) mEl.setAttribute("transform", "rotate(" + mDeg.toFixed(2) + " 0 0)");
      if (sEl) sEl.setAttribute("transform", "rotate(" + sDeg.toFixed(2) + " 0 0)");

      var hh = (h < 10 ? "0" : "") + h;
      var mm = (m < 10 ? "0" : "") + m;
      var ss = (s < 10 ? "0" : "") + s;
      if (winEl) winEl.textContent = hh + ":" + mm + ":" + ss;

      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  <\/script>
</body>
</html>`}var v=`m752c-d`,y=[...e.filter(e=>e.key===v),...e.filter(e=>e.key!==v)],b=60,x=700,S=90,C=600,w=class{overlayElement=null;clockStageElement=null;digitalReadoutElement=null;animationFrameId=null;isOpen=!1;boundOverlayElement=null;leitch=null;leitchView=null;leitchFit=null;addressBefore=null;options={theme:`wbs-dark`,mode:`smooth`,showCueSectors:!0,showVfdDigital:!0,use24Hour:!0};constructor(){this.detectAppTheme()}detectAppTheme(){let e=document.body,t=`wbs-dark`;return e.classList.contains(`theme-mccurdy-dark`)||e.classList.contains(`theme-mccurdy-ca`)?t=`mccurdy-dark`:e.classList.contains(`theme-mccurdy`)||e.classList.contains(`theme-mccurdy-light`)?t=`mccurdy-light`:e.classList.contains(`theme-wbs-ca`)?t=`wbs-ca`:e.classList.contains(`theme-mxl`)&&(t=`mxl`),this.options.theme=t,t}initialise(){let e=document.getElementById(`clockModalOverlay`);e||(e=document.createElement(`div`),e.id=`clockModalOverlay`,e.className=`clock-modal-overlay theme-${this.options.theme}`,e.style.display=`none`,e.innerHTML=`
        <div class="clock-modal-card" id="clockModalCard" role="dialog" aria-modal="true" aria-label="Master Studio Clock">
          <div class="clock-modal-header">
            <div class="clock-modal-title">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span>TIME / MASTER VU STUDIO CLOCK</span>
              <a href="https://nrc.canada.ca/en/web-clock/" target="_blank" rel="noopener noreferrer" class="clock-nrc-badge" title="Official NRC-CNRC Web Clock & Canadian Broadcast Time Servers">
                🍁 time.nrc.ca · time.chu.nrc.ca
              </a>
            </div>
            <div class="clock-modal-controls">
              <button type="button" class="clock-ctrl-btn" id="btnClockFullscreen" title="Toggle Fullscreen Mode (F)">⛶ FULLSCREEN</button>
              <button type="button" class="clock-ctrl-btn" id="btnClockMode" title="Toggle Smooth Sweep / Quartz Step">SWEEP</button>
              <button type="button" class="clock-ctrl-btn" id="btnClockWindow" title="Open in Dedicated Standalone Window">WINDOW ↗</button>
              <button type="button" class="clock-ctrl-btn clock-btn-close" id="btnCloseClockModal" aria-label="Close Clock">✕</button>
            </div>
          </div>

          <div class="clock-stage-container" id="clockModalStage"></div>
          <button type="button" class="clock-step-btn clock-step-previous" data-clock-step="-1" aria-label="Previous clock" title="Previous clock (← or swipe right)">‹</button>
          <button type="button" class="clock-step-btn clock-step-next" data-clock-step="1" aria-label="Next clock" title="Next clock (→ or swipe left)">›</button>

          <div class="clock-modal-footer">
            <div class="clock-footer-readouts">
              <div class="clock-badge clock-badge-time" id="clockModalLocalTime">--:--:--</div>
              <div class="clock-badge clock-badge-utc" id="clockModalUtcTime">--:--:-- UTC</div>
              <div class="clock-badge clock-badge-date" id="clockModalDate">---</div>
              <div class="clock-badge clock-badge-nrc">
                <a href="https://nrc.canada.ca/en/web-clock/" target="_blank" rel="noopener noreferrer" class="clock-nrc-anchor" title="Official NRC-CNRC Time Servers">
                  🍁 time.nrc.ca · time.chu.nrc.ca
                </a>
              </div>
            </div>
            <div class="clock-leitch-pills" role="group" aria-label="Leitch clocks">
              <span class="clock-leitch-label">LEITCH CLOCKS AND TECHNOLOGIES</span>
              ${y.map(e=>`<button type="button" class="clock-pill-btn clock-leitch-pill" data-leitch="${e.key}" title="${e.homage} (${e.model}): ${e.what}">${e.name}</button>`).join(``)}
            </div>
            <div class="clock-theme-pills">
              <button type="button" class="clock-pill-btn" data-theme="wbs-ca">WBS Vintage</button>
              <button type="button" class="clock-pill-btn" data-theme="wbs-dark">WBS Modern</button>
              <button type="button" class="clock-pill-btn" data-theme="mxl">MXL</button>
              <button type="button" class="clock-pill-btn" data-theme="mccurdy-dark">McCurdy Dark</button>
              <button type="button" class="clock-pill-btn" data-theme="mccurdy-light">McCurdy ATS</button>
            </div>
          </div>
        </div>
      `,document.body.appendChild(e)),this.overlayElement=e,this.clockStageElement=e.querySelector(`#clockModalStage`),this.digitalReadoutElement=e.querySelector(`#clockModalLocalTime`),this.bindEvents()}bindEvents(){if(!this.overlayElement||this.boundOverlayElement===this.overlayElement)return;this.boundOverlayElement=this.overlayElement,this.overlayElement.addEventListener(`click`,e=>{e.target===this.overlayElement&&this.close()});let t=this.overlayElement.querySelector(`#btnCloseClockModal`);t&&t.addEventListener(`click`,e=>{e.stopPropagation(),this.close()});let n=this.overlayElement.querySelector(`#btnClockFullscreen`);n&&n.addEventListener(`click`,e=>{e.stopPropagation(),this.toggleFullscreen()});let r=this.overlayElement.querySelector(`#btnClockMode`);r&&r.addEventListener(`click`,e=>{e.stopPropagation(),this.options.mode=this.options.mode===`smooth`?`tick`:`smooth`,r.textContent=this.options.mode===`smooth`?`SWEEP`:`QUARTZ`});let i=this.overlayElement.querySelector(`#btnClockWindow`);i&&i.addEventListener(`click`,e=>{e.stopPropagation(),this.openDedicatedWindow()}),this.overlayElement.querySelectorAll(`.clock-pill-btn[data-theme]`).forEach(e=>{e.addEventListener(`click`,t=>{t.stopPropagation(),t.preventDefault();let n=e.getAttribute(`data-theme`);n&&(this.leitch=null,this.showAddress(null),this.setTheme(n))})}),this.overlayElement.querySelectorAll(`.clock-leitch-pill`).forEach(t=>{t.addEventListener(`click`,n=>{n.stopPropagation(),n.preventDefault();let r=e.find(e=>e.key===t.dataset.leitch);r&&this.showLeitch(r)})}),this.overlayElement.querySelectorAll(`[data-clock-step]`).forEach(e=>{e.addEventListener(`click`,t=>{t.stopPropagation(),this.step(Number(e.dataset.clockStep)||1)})}),window.addEventListener(`keydown`,e=>{!this.isOpen||e.ctrlKey||e.metaKey||e.altKey||[`INPUT`,`SELECT`,`TEXTAREA`].includes(e.target?.tagName)||(e.key===`ArrowLeft`?(e.preventDefault(),this.step(-1)):e.key===`ArrowRight`&&(e.preventDefault(),this.step(1)))}),this.clockStageElement&&this.bindSwipe(this.clockStageElement)}bindSwipe(e){let t=new Set,n=null;e.addEventListener(`pointerdown`,e=>{e.pointerType!==`mouse`&&(e.isPrimary&&t.clear(),t.add(e.pointerId),n=t.size===1?{across:e.clientX,down:e.clientY,time:performance.now()}:null)});let r=e=>{if(!t.delete(e.pointerId))return;let r=n;if(n=null,!r||e.type!==`pointerup`)return;let i=e.clientX-r.across,a=e.clientY-r.down;performance.now()-r.time<=x&&Math.abs(i)>=b&&Math.abs(i)>1.5*Math.abs(a)&&this.step(i<0?1:-1)};e.addEventListener(`pointerup`,r),e.addEventListener(`pointercancel`,r);let i=0,a=0;e.addEventListener(`wheel`,e=>{if(Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;e.preventDefault();let t=performance.now();t<a||(i+=e.deltaX,Math.abs(i)<S||(this.step(i>0?1:-1),i=0,a=t+C))},{passive:!1})}step(e){if(!this.overlayElement)return;let t=[...this.overlayElement.querySelectorAll(`.clock-pill-btn`)];if(!t.length)return;let n=t.findIndex(e=>e.classList.contains(`active`)),r=t[((n<0?0:n)+e+t.length)%t.length];r.click(),r.scrollIntoView?.({block:`nearest`,inline:`nearest`})}showLeitch(e,t=!0){if(this.leitch=e,t&&!document.body.classList.contains(`theme-leitch`)&&typeof window.setMode==`function`)try{window.setMode(`leitch`)}catch(e){console.warn(`setMode failed:`,e)}this.rebuildClockView(),this.updateThemePillActive(),this.showAddress(e)}showAddress(e){location.protocol.startsWith(`http`)&&(e?(this.addressBefore??=location.pathname+location.search+location.hash,history.replaceState(null,``,`${location.pathname.replace(/[^/]*$/,``)}${e.homage}`)):this.addressBefore!==null&&(history.replaceState(null,``,this.addressBefore),this.addressBefore=null))}drawLeitch(e){let t=this.clockStageElement,n=t.querySelector(`.clock-leitch-host`);n||(t.innerHTML=`<div class="routing-unit rack-fitted clock-leitch-host"></div>`,n=t.querySelector(`.clock-leitch-host`),this.leitchView=null);let r=e.key===v;n.classList.toggle(`clock-desk-full`,r);let a=()=>{if(r){n.style.setProperty(`--rack-z`,`1`);return}let e=[...n.querySelectorAll(`.wbs-mod`)].reduce((e,t)=>e+(+(t.dataset.rackUnits??1)||1),0)||1,i=t.getBoundingClientRect(),a=Math.max(.2,Math.min((i.height-24)/574.2,(i.width-24)/(175*e)));n.style.setProperty(`--rack-z`,a.toFixed(4))};if(this.leitchFit?.disconnect(),this.leitchFit=new ResizeObserver(a),this.leitchFit.observe(t),this.leitchView){this.leitchView.show(e),requestAnimationFrame(a);return}let o=e;i(()=>import(`./web-5SpIMTIs.js`).then(e=>{this.leitch===o&&n.isConnected&&(this.leitchView=new e.ClocksView(n,o).build(),requestAnimationFrame(a))}),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54]),import.meta.url)}open(){if(!this.isOpen&&(this.detectAppTheme(),this.initialise(),this.overlayElement)){this.overlayElement.className=`clock-modal-overlay theme-${this.options.theme}`,this.overlayElement.style.display=`flex`;let t=e.find(e=>e.key===v);t&&(this.leitch=t),this.rebuildClockView(),this.updateThemePillActive(),this.showAddress(this.leitch),this.isOpen=!0,this.startLoop()}}close(){this.isOpen&&=(this.stopLoop(),this.showAddress(null),this.overlayElement&&(this.overlayElement.style.display=`none`),!1)}toggle(){this.isOpen?this.close():this.open()}setTheme(e){if(this.options.theme=e,typeof window.setMode==`function`)try{window.setMode(e)}catch(e){console.warn(`setMode failed:`,e)}else{let t=e===`mccurdy-light`,n=e===`mccurdy-dark`,r=e===`wbs-ca`,i=e===`mxl`,a=!i&&(e===`wbs-dark`||!t&&!n&&!r);document.body.classList.toggle(`theme-mccurdy`,t),document.body.classList.toggle(`theme-mccurdy-light`,t),document.body.classList.toggle(`theme-mccurdy-dark`,n),document.body.classList.toggle(`theme-wbs-ca`,r),document.body.classList.toggle(`theme-wbs-dark`,a),document.body.classList.toggle(`theme-mxl`,i),window.xtmThemeCss?.(t?`mccurdy-light`:n?`mccurdy-dark`:r?`wbs-ca`:i?`mxl`:`wbs-dark`)}this.overlayElement&&(this.overlayElement.className=`clock-modal-overlay theme-${e}`),this.rebuildClockView(),this.updateThemePillActive()}cycleTheme(){let e=[`wbs-ca`,`wbs-dark`,`mxl`,`mccurdy-dark`,`mccurdy-light`],t=(e.indexOf(this.options.theme)+1)%e.length;this.setTheme(e[t])}updateThemePillActive(){this.overlayElement&&this.overlayElement.querySelectorAll(`.clock-pill-btn`).forEach(e=>{let t=e,n=t.dataset.leitch?t.dataset.leitch===this.leitch?.key:!this.leitch&&t.getAttribute(`data-theme`)===this.options.theme;e.classList.toggle(`active`,n)})}rebuildClockView(){this.clockStageElement&&(this.leitch?this.drawLeitch(this.leitch):(this.leitchFit?.disconnect(),this.leitchView=null,this.clockStageElement.innerHTML=m(this.options),this.clockStageElement.querySelectorAll(`.clock-brand`).forEach(e=>{e.addEventListener(`click`,e=>{e.stopPropagation(),this.cycleTheme()})})))}startLoop(){let e=()=>{if(!this.isOpen)return;let t=h(new Date,this.options.mode===`smooth`);if(this.clockStageElement&&g(this.clockStageElement,t),this.overlayElement){let e=this.overlayElement.querySelector(`#clockModalLocalTime`),n=this.overlayElement.querySelector(`#clockModalUtcTime`),r=this.overlayElement.querySelector(`#clockModalDate`);e&&(e.textContent=`${t.timeString24} · ${t.timeZoneString}`),n&&(n.textContent=t.utcTimeString),r&&(r.textContent=t.dateString)}this.animationFrameId=requestAnimationFrame(e)};this.stopLoop(),this.animationFrameId=requestAnimationFrame(e)}stopLoop(){this.animationFrameId!==null&&(cancelAnimationFrame(this.animationFrameId),this.animationFrameId=null)}toggleFullscreen(){document.fullscreenElement?document.exitFullscreen?.().catch(()=>{}):this.overlayElement?.requestFullscreen?this.overlayElement.requestFullscreen().catch(()=>{}):document.documentElement.requestFullscreen?.().catch(()=>{})}openDedicatedWindow(){let e=Math.min(1920,window.screen.availWidth||1400),t=Math.min(1080,window.screen.availHeight||900),n=Math.max(0,(window.screen.width-e)/2),r=Math.max(0,(window.screen.height-t)/2),i=window.open(``,`XtmMasterStudioClock`,`width=${e},height=${t},left=${n},top=${r},menubar=no,toolbar=no,location=no,status=no`);if(!i)return;let a=m(this.options);i.document.write(_(`Master Studio Clock - Ward-Beck Systems`,a,this.options.mode===`smooth`,this.options.theme)),i.document.close()}},T=new w;export{w as ClockModalController,T as clockModalController};