/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{t as e}from"./vu-badge-y4jFhe41.js";import{Qn as t,Xn as n,Zn as r}from"./pg-fader-V8DHGVy-.js";var i=312.5,a=6,o=338,s=9,c={halfWidth:274,top:65,height:212},l={top:342,bottom:422},u={halfWidth:303,top:352,bottom:404},d=303,f=`#f1f5f9`,p=[`L VU`,`L PPM`,`R VU`,`R PPM`];function m(e,t,n,r){return`M ${e} ${t} h ${n} v ${r} h ${-n} Z`}function h(t){let n=e(t,0,f,!1),r=n.indexOf(`<g class="mc-only mc-ca-only`);return r<0?``:n.slice(r).replace(`class="mc-only mc-ca-only `,`class="`)}function g(e,g,_){let v=g-i,y=2*i,b=v+s,x=b+607,S=g-c.halfWidth,C=2*c.halfWidth,w=`mc_metal_frame_${e}`,T=`mc_metal_face_${e}`,E=`mc_metal_acrylic_${e}`,D=`mc_metal_strip_${e}`,O=`mc_metal_channel_${e}`,k=_?`PPM-1`:`VU-1`,A=p[e]??``,j=n(e);return`<g class="mc-metal-trim" data-meter="${e}">
      <defs>
        <linearGradient id="${w}" x1="0" y1="0" x2="0.12" y2="1">
          <stop offset="0" stop-color="#f4f6f8"/><stop offset="0.3" stop-color="#d3d8dd"/><stop offset="0.55" stop-color="#b9bfc5"/>
          <stop offset="0.8" stop-color="#d8dce0"/><stop offset="1" stop-color="#a9afb6"/>
        </linearGradient>
        <linearGradient id="${O}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#eef1f3"/><stop offset="0.18" stop-color="#c3c9ce"/><stop offset="0.82" stop-color="#b3b9bf"/><stop offset="1" stop-color="#7f868d"/>
        </linearGradient>
        <linearGradient id="${T}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#13264c"/><stop offset="0.55" stop-color="#0d1c3c"/><stop offset="1" stop-color="#09142c"/>
        </linearGradient>
        <linearGradient id="${E}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity="0.10"/><stop offset="0.2" stop-color="#ffffff" stop-opacity="0.02"/>
          <stop offset="0.64" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.67" stop-color="#ffffff" stop-opacity="0.17"/>
          <stop offset="0.76" stop-color="#ffffff" stop-opacity="0.08"/><stop offset="0.9" stop-color="#ffffff" stop-opacity="0.015"/>
          <stop offset="1" stop-color="#000000" stop-opacity="0.12"/>
        </linearGradient>
        <linearGradient id="${D}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#173f8f"/><stop offset="0.35" stop-color="#2556b8"/><stop offset="1" stop-color="#1b468f"/>
        </linearGradient>
      </defs>

      <!-- The navy face, the dial window cut out of it -->
      <path fill-rule="evenodd" fill="url(#${T})" d="${m(b,15,607,314)} ${m(S,c.top,C,c.height)}"/>
      <rect x="${S-1}" y="${c.top-1}" width="${C+2}" height="${c.height+2}" fill="none" stroke="#040a18" stroke-width="2.2" pointer-events="none"/>
      <line x1="${S}" y1="${c.top+c.height+2.4}" x2="${S+C}" y2="${c.top+c.height+2.4}" stroke="#3a5a92" stroke-width="1" stroke-opacity="0.55" pointer-events="none"/>

      <!-- The badge and the model in white silk-screen at the top of the face -->
      <g class="mc-metal-badge" transform="translate(${g} 18) scale(0.8) translate(${-g} -18)" pointer-events="none">${h(g)}</g>
      <text class="mc-metal-model" x="${g}" y="59" text-anchor="middle" fill="${f}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="14" font-weight="500" letter-spacing="1.2" pointer-events="none">${k}</text>

      <!-- The zero-adjust screw on the face (zero-adjust.ts) -->
      <g transform="translate(${g} ${d})"><g${j?j.replace(`class="`,`class="trim-screw-interactive `):` class="trim-screw-interactive"`}>${r(e)}
        <circle r="15" fill="#050b17" stroke="#2c4470" stroke-width="1.1"/>
        ${t(e,-38)}
          <circle r="12" fill="url(#screwMetal)" stroke="#111214" stroke-width="1"/>
          <rect x="-10.5" y="-1.7" width="21" height="3.4" rx="0.8" fill="#090a0c"/>
          <line x1="-9.8" y1="1.8" x2="9.8" y2="1.8" stroke="#4e525b" stroke-width="0.7"/>
        </g>
      </g></g>

      <!-- The smoked acrylic over the face and dial: a sheen at the top, the reflection band across the lower third,
           and its cut edges catching the light down each side -->
      <rect x="${b}" y="15" width="607" height="314" fill="url(#${E})" pointer-events="none"/>
      <line x1="${b+4}" y1="18" x2="${b+4}" y2="326" stroke="#ffffff" stroke-opacity="0.42" stroke-width="1.3" pointer-events="none"/>
      <line x1="${x-4}" y1="18" x2="${x-4}" y2="326" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1.3" pointer-events="none"/>
      <line x1="${b+4}" y1="225.38000000000002" x2="${x-4}" y2="225.38000000000002" stroke="#ffffff" stroke-opacity="0.32" stroke-width="1.2" pointer-events="none"/>

      <!-- The brushed-aluminium frame: square corners, a thin chamfer at its inner edge (light above, dark below) -->
      <path fill-rule="evenodd" fill="url(#${w})" stroke="#6f767d" stroke-width="0.8" d="${m(v,a,y,332)} ${m(b,15,607,314)}" pointer-events="none"/>
      <path d="M ${b-3} 12 H ${x+3} L ${x} 15 H ${b} Z" fill="#fbfcfd" pointer-events="none"/>
      <path d="M ${b-3} 12 L ${b} 15 V 329 L ${b-3} 332 Z" fill="#e6e9ec" pointer-events="none"/>
      <path d="M ${x+3} 12 L ${x} 15 V 329 L ${x+3} 332 Z" fill="#8f969d" pointer-events="none"/>
      <path d="M ${b-3} 332 L ${b} 329 H ${x} L ${x+3} 332 Z" fill="#7b8289" pointer-events="none"/>
      <line x1="${v+1}" y1="7" x2="${v+y-1}" y2="7" stroke="#ffffff" stroke-opacity="0.85" stroke-width="1" pointer-events="none"/>
      <g stroke="#ffffff" stroke-opacity="0.16" stroke-width="0.6" pointer-events="none">
        <line x1="${v+2}" y1="9.5" x2="${v+y-2}" y2="9.5"/>
        <line x1="${v+2}" y1="334" x2="${v+y-2}" y2="334"/>
      </g>

      <!-- The aluminium channel and the blue designation strip it holds, a dark seam above it (no needle shows through) -->
      <rect x="${v}" y="${o}" width="${y}" height="${l.top-o}" fill="#0b0f16" pointer-events="none"/>
      <rect x="${v}" y="${l.top}" width="${y}" height="${l.bottom-l.top}" fill="url(#${O})" stroke="#6f767d" stroke-width="0.8" pointer-events="none"/>
      <rect x="${g-u.halfWidth-2}" y="${u.top-2}" width="${2*u.halfWidth+4}" height="${u.bottom-u.top+4}" fill="#5d646b" pointer-events="none"/>
      <rect class="mc-metal-strip" x="${g-u.halfWidth}" y="${u.top}" width="${2*u.halfWidth}" height="${u.bottom-u.top}" fill="url(#${D})" pointer-events="none"/>
      <line x1="${g-u.halfWidth}" y1="${u.bottom+3}" x2="${g+u.halfWidth}" y2="${u.bottom+3}" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1" pointer-events="none"/>
      <text class="mc-metal-designation" x="${g}" y="${u.bottom-16.5}" text-anchor="middle" fill="${f}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="27" font-weight="500" letter-spacing="2.5" pointer-events="none">${A}</text>
    </g>`}export{g as renderMcCurdyMetalTrim};