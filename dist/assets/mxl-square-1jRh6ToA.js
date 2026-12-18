/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
var e=3200,t=[373,1002,2198,2827],n={x:1380,y:80,w:440,h:98},r={MODE:1385,SOURCE:1499,DOWN:1613,UP:1727},i={x0:1438,pitch:46,cy:42,count:8},a=8.2,o=[-20,-16,-12,-8,-4,0,4],s=[-18,-14,-10,-6,-2,2];function c(e){return(e- -20)/24}function l(e,t=!1){return p(c(e),t)}function u(e){return 10**((e-3)/20)}function d(e,t=!1){return t?-50+100*Math.max(-.03,Math.min(1.08,e)):-45+90*Math.max(-.03,Math.min(1.08,e))}function f(e){return e===null||!Number.isFinite(e)?-.12:e>=-12?(e+12)/24:-.12*(1-10**((e+12)/20))}function p(e,t=!1){return t?-50+100*Math.max(-.13,Math.min(1.08,e)):-45+90*Math.max(-.13,Math.min(1.08,e))}function m(e){return e?-50:-45}function h(e,t,n){let r=Math.max(0,Math.min(1,(n-e)/(t-e)));return r*r*(3-2*r)}function g(e,t,n=0){return(r,i)=>{let a=(r+n)*Math.PI/180;return[e+i*Math.sin(a),t-i*Math.cos(a)]}}function _(e){return(t,n,r,i,a)=>{let[o,s]=e(t,r),[c,l]=e(n,r);return`<path d="M${o.toFixed(1)} ${s.toFixed(1)} A${r} ${r} 0 0 1 ${c.toFixed(1)} ${l.toFixed(1)}" fill="none" stroke="${a}" stroke-width="${i}"/>`}}function v(e,t,n,r,i,a){let[o,s]=e(t,n),[c,l]=e(t,r);return`<line x1="${o.toFixed(1)}" y1="${s.toFixed(1)}" x2="${c.toFixed(1)}" y2="${l.toFixed(1)}" stroke="${i}" stroke-width="${a}"/>`}var y=`#ef4444`;function b(e,t,n,r,i){let a=e=>p((e+12)/24,i),o=y,s=t=>t-e.offset,c=n(a(s(e.redFrom)),a(12),273,16,o);for(let n of e.minors){let i=s(n);i<-12||i>12||(c+=v(t,a(i),265,279,n>=e.redFrom?o:r,4))}for(let n of e.majors){let i=s(n);if(i<-12||i>12)continue;let l=n>=e.redFrom?o:r;c+=v(t,a(i),265,289,l,4);let[u,d]=t(a(i),313);c+=`<text x="${u.toFixed(1)}" y="${(d+8).toFixed(1)}" font-size="${e.fmt(n).length>3?22:26}" font-weight="700" text-anchor="middle" fill="${l}">${e.fmt(n)}</text>`}let[l,u]=t(0,195);return c+=`<text x="${l.toFixed(1)}" y="${u.toFixed(1)}" font-size="18" font-weight="800" letter-spacing="2" text-anchor="middle" fill="${r}" opacity="0.8">${e.caption}</text>`,c}var x={offset:-9,majors:[-20,-15,-10,-5,0,3],minors:[-17.5,-12.5,-7.5,-2.5,1,2],redFrom:0,caption:`DIN`,fmt:e=>e>0?`+`+e:String(e)},S={offset:0,majors:[-12,-6,0,6,9,12],minors:[-9,-3,3],redFrom:9,caption:`NORDIC`,fmt:e=>e===0?`TEST`:e>0?`+`+e:String(e)},C={offset:-18,majors:[-30,-24,-18,-12,-6],minors:[-27,-21,-15,-9],redFrom:-9,caption:`dBFS`,fmt:e=>String(e)},w=`#facc15`;function T(e,t){let{P:n,arc:r,ink:i}=e,a=e.isFisam??e.isSifam??!1,c=``;c+=r(p(1,a),l(6,a),265,4,i);let u=l(0,a),d=l(6,a);c+=r(u,d,273,16,w),s.forEach(e=>{let r=l(e,a);c+=e===2?v(n,r,265,279,t?`#141517`:i,2.8):v(n,r,265,279,i,2.8)}),o.forEach(e=>{let r=l(e,a);e===-8?c+=v(n,r,251,289,i,4):e===0||e===4?(c+=v(n,r,265,281,t?`#141517`:i,4),c+=v(n,r,281,289,t?w:i,4)):c+=v(n,r,265,289,i,4)}),c+=v(n,d,265,281,t?`#141517`:i,4),c+=v(n,d,281,285,t?w:i,4),o.forEach(e=>{let r=l(e,a),[o,s]=n(r,313),u=e>=0&&t?w:i,d=e>0?`+`+e:String(e);c+=`<text x="${o.toFixed(1)}" y="${(s+8).toFixed(1)}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="26" font-weight="700" text-anchor="middle" fill="${u}">${d}</text>`});let[f,m]=n(0,231);c+=`<text x="${f.toFixed(1)}" y="${(m+8).toFixed(1)}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="22" font-weight="700" text-anchor="middle" fill="${i}">R</text>`;let[h,g]=n(0,205);return c+=`<text x="${h.toFixed(1)}" y="${(g+8).toFixed(1)}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="20" font-weight="700" text-anchor="middle" fill="${i}">dB</text>`,c}function E(e){let{P:t,ink:n}=e,r=e.isFisam??e.isSifam??!1,i=``;s.forEach(e=>{let a=l(e,r);i+=v(t,a,265,279,n,2.8)}),o.forEach(e=>{let a=l(e,r);i+=e===-8?v(t,a,245,289,n,4):v(t,a,265,289,n,4)}),o.forEach(e=>{let a=l(e,r),[o,s]=t(a,313),c=e>0?`+`+e:String(e);i+=`<text x="${o.toFixed(1)}" y="${(s+8).toFixed(1)}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="26" font-weight="700" text-anchor="middle" fill="${n}">${c}</text>`});let[a,c]=t(0,221);return i+=`<text x="${a.toFixed(1)}" y="${(c+8).toFixed(1)}" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="20" font-weight="700" text-anchor="middle" fill="${n}">dB</text>`,i}function D(e){let{P:t,arc:n,ink:r}=e,i=e.isFisam??e.isSifam??!1,a=e=>p((e+12)/24,i),o=`<g class="mc-only">`;o+=n(a(8),a(12),274,18,`#e3c22a`),o+=n(a(8),a(12),268,1.6,`#1a1a1a`)+n(a(8),a(12),280,1.6,`#1a1a1a`);for(let e=-12;e<=12;e+=2){let n=e%4==0;o+=v(t,a(e),n?249:265,n?285:277,r,n?4:3)}let s=(e,t,n,i=24)=>`<text x="${e.toFixed(1)}" y="${t.toFixed(1)}" font-size="${i}" font-weight="500" text-anchor="middle" dominant-baseline="central" fill="${r}" font-family="Helvetica, Arial, sans-serif">${n}</text>`;[-12,-8,-4,4,8,12].forEach(e=>{let[n,r]=t(a(e),309);o+=s(n,r,String(Math.abs(e)))});let[c,l]=t(a(0),295);o+=s(c,l-34,`TONE`)+s(c,l-4,`&#8722; | +`,22),[-12,-8,-4,0,4,8,12].forEach(e=>{let n=e+8,[r,i]=t(a(e),223);o+=s(r,i,n>0?`+`+n:String(n))});let[u,d]=t(p(.9,i),357);return o+=s(u,d,`PGM`),o+=`</g>`,o}var O={type1:x,nordic:S,fast_peak:C};function k(e){return O[e]??S}function ee(e,t,n){let{P:r,arc:i,ink:a}=e,o=e.isFisam??e.isSifam??!1,s=i(p(0,o),p(1,o),265,4,a);return s+=`<g class="wbs-only">`,s+=t===`scale3`?E(e):t===`type2`||t===`scale2`?T(e,n):b(k(t),r,i,a,o),s+=`</g>`,s+=D(e),s}function A(e,t,n){return`
        <line x1="${e+2}" y1="${t+2}" x2="${e+2}" y2="${n+6}" stroke="rgba(0,0,0,0.30)" stroke-width="3.5" stroke-linecap="round"/>
      `}function j(e,t,n,r,i){return`
      <g id="xtm_needle_${e}" transform="rotate(${t} ${n} ${r})">
        ${i.shadow}
        ${i.body}
      </g>`}var M=`#dc2626`,N=[-15,-8.5,-6,-4,-2.5,-1.5,-.5,.5,1.5,2.5],te=[-20,-10,-7,-5,-3,-2,-1,0,1,2,3],ne=[{pc:0,d:-20},{pc:20,d:-14},{pc:40,d:-8},{pc:60,d:-4.4},{pc:80,d:-1.9},{pc:100,d:0}];function re(e){let{P:t,arc:n,ink:r}=e,i=e.isFisam??e.isSifam??!1,a=M,o=``;return o+=n(d(u(-20),i),d(u(0),i),265,3.8,r),o+=n(d(u(0),i),d(u(3),i),268,10,a),N.forEach(e=>{let n=d(u(e),i),s=Math.abs(e)<=3?12:14,c=e>0?a:r;o+=v(t,n,265,265+s,c,Math.abs(e)<=3?`2.5`:`3`)}),te.forEach(e=>{let n=d(u(e),i),[s,c]=t(n,311),l=e>0?a:r;o+=v(t,n,265,289,l,`4.2`)+`
              <text x="${s.toFixed(1)}" y="${(c+8).toFixed(1)}" font-size="26" font-weight="700" text-anchor="middle" fill="${l}">${e>0?`+`+e:e}</text>`}),ne.forEach(({pc:e,d:n})=>{let a=d(u(n),i),[s,c]=t(a,257),[l,f]=t(a,233);o+=`<circle cx="${s.toFixed(1)}" cy="${c.toFixed(1)}" r="4.2" fill="${r}"/>
              <text x="${l.toFixed(1)}" y="${(f+6).toFixed(1)}" font-size="16" font-weight="700" text-anchor="middle" fill="${r}">${e}</text>`}),o}function ie(e){let{P:t,ink:n}=e,r=d(u(-7),!0),i=d(u(1),!0),[a,o]=t(r,337),[s,c]=t(i,337);return`<text x="${a.toFixed(1)}" y="${o.toFixed(1)}" font-size="28" font-weight="800" text-anchor="middle" fill="${n}" font-family="'Arial Narrow', Arial, sans-serif">VU</text>
              <text x="${s.toFixed(1)}" y="${c.toFixed(1)}" font-size="28" font-weight="800" text-anchor="middle" fill="${M}" font-family="'Arial Narrow', Arial, sans-serif">VU</text>`}function ae(e,t,n){let r=t-(n+34);return{shadow:`
          <line x1="${e+2}" y1="${t+2}" x2="${e+2}" y2="${r+4}" stroke="rgba(0,0,0,0.30)" stroke-width="3.2" stroke-linecap="round"/>
        `,body:`
          <polygon points="${e-2.8},${t} ${e+2.8},${t} ${e+.8},${r} ${e-.8},${r}" fill="#0b0c0e"/>
          <line x1="${e-.5}" y1="${t}" x2="${e-.5}" y2="${r+4}" stroke="rgba(255,255,255,0.35)" stroke-width="1.1"/>
          <circle cx="${e}" cy="${t}" r="8" fill="#0b0c0e"/>
          <circle cx="${e}" cy="${t}" r="3.5" fill="#334155"/>
        `}}function oe(e,t,n){let r=t-(n+34);return{shadow:A(e,t,r),body:`
          <polygon points="${e-3.8},${t} ${e+3.8},${t} ${e+1.2},${r} ${e-1.2},${r}" fill="#ffd600"/>
          <line x1="${e}" y1="${t}" x2="${e}" y2="${r+2}" stroke="#fffbe6" stroke-width="1.3" stroke-linecap="round"/>
          <circle cx="${e}" cy="${t}" r="7" fill="#14181f"/>
          <circle cx="${e}" cy="${t}" r="3" fill="#ffd600"/>
        `}}var P={isFisam:!0,isSifam:!0,legend:ie,vuNeedle:ae,ppmNeedle:oe},se=P;function ce(e){let{ink:t,x0:n,y0:r}=e,i=n+290;return`<text x="${(i-165).toFixed(0)}" y="${r+58}" font-size="26" font-weight="800" fill="${t}">VU</text>
              <text x="${(i+165).toFixed(0)}" y="${r+58}" font-size="26" font-weight="800" fill="${M}" text-anchor="end">VU</text>`}function le(e,t,n){let r=t-(n+24);return{shadow:`
          <path d="
            M ${e+2} ${r+2}
            L ${e+2.6} ${r+8}
            C ${e+3.2} ${r+12}, ${e+6.4} ${r+16}, ${e+6.4} ${r+20}
            C ${e+6.4} ${r+24}, ${e+4.4} ${r+28}, ${e+3.2} ${r+30}
            L ${e+3.1} ${t+2}
            L ${e+.9} ${t+2}
            L ${e+.8} ${r+30}
            C ${e-.4} ${r+28}, ${e-2.4} ${r+24}, ${e-2.4} ${r+20}
            C ${e-2.4} ${r+16}, ${e+.8} ${r+12}, ${e+1.4} ${r+8}
            Z" fill="rgba(0,0,0,0.30)"/>
        `,body:`
          <path d="
            M ${e} ${r}
            L ${e+.6} ${r+6}
            C ${e+1.2} ${r+10}, ${e+4.4} ${r+14}, ${e+4.4} ${r+18}
            C ${e+4.4} ${r+22}, ${e+2.4} ${r+26}, ${e+1.2} ${r+28}
            L ${e+1.1} ${t}
            L ${e-1.1} ${t}
            L ${e-1.2} ${r+28}
            C ${e-2.4} ${r+26}, ${e-4.4} ${r+22}, ${e-4.4} ${r+18}
            C ${e-4.4} ${r+14}, ${e-1.2} ${r+10}, ${e-.6} ${r+6}
            Z" fill="#141008"/>
          <line x1="${e}" y1="${t-5}" x2="${e}" y2="${r+4}" stroke="rgba(255,255,255,0.20)" stroke-width="0.8"/>
          <circle cx="${e}" cy="${t}" r="7" fill="#141008"/>
          <circle cx="${e}" cy="${t}" r="3" fill="#2d3748"/>
        `}}function ue(e,t,n){let r=t-(n+34);return{shadow:A(e,t,r),body:`
          <line x1="${e}" y1="${t}" x2="${e}" y2="${r}" stroke="rgba(255,214,0,0.22)" stroke-width="7.5" stroke-linecap="round"/>
          <line x1="${e}" y1="${t}" x2="${e}" y2="${r}" stroke="#ffd600" stroke-width="4.6" stroke-linecap="round"/>
          <line x1="${e}" y1="${t}" x2="${e}" y2="${r+2}" stroke="#fffbe6" stroke-width="1.4" stroke-linecap="round"/>
          <circle cx="${e}" cy="${t}" r="7" fill="#14181f"/>
          <circle cx="${e}" cy="${t}" r="3" fill="#ffd600"/>
        `}}var F={isFisam:!1,isSifam:!1,legend:ce,vuNeedle:le,ppmNeedle:ue},de=F,fe=F,pe={isFisam:!1,isSifam:!1,legend:F.legend,vuNeedle:F.vuNeedle,ppmNeedle:F.ppmNeedle},I=`#2d2924`,L=`#c83728`,me=[-15,-8.5,-6,-4,-2.5,-1.5,-.5,.5,1.5,2.5],he=[-20,-10,-7,-5,-3,-2,-1,0,1,2,3],ge=[{pc:0,d:-20},{pc:20,d:-14},{pc:40,d:-8},{pc:60,d:-4.4},{pc:80,d:-1.9},{pc:100,d:0}];function _e(e){let{x0:t,y0:n}=e;return`<text x="${(t+58).toFixed(0)}" y="${n+64}" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="bold" fill="#524a3e" letter-spacing="0.5">VU</text>
          <text x="${(t+580-58).toFixed(0)}" y="${n+64}" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="bold" fill="#b83b2a" letter-spacing="0.5" text-anchor="end">VU</text>`}function ve(e){let{P:t,arc:n}=e,r=e.isFisam??e.isSifam??!1,i=``;return i+=n(d(u(-20),r),d(u(0),r),265,2,I),i+=n(d(u(0),r),d(u(3),r),266,3.2,L),me.forEach(e=>{let n=d(u(e),r),a=Math.abs(e)<=3?12:14,o=e>0?L:I;i+=v(t,n,265,265+a,o,Math.abs(e)<=3?`2.2`:`2.6`)}),he.forEach(e=>{let n=d(u(e),r),[a,o]=t(n,309),s=e>=0?L:I;i+=v(t,n,265,287,s,`3.2`)+`
      <text x="${a.toFixed(1)}" y="${(o+8).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" text-anchor="middle" fill="${s}">${e>0?`+`+e:e}</text>`}),i+=n(d(u(-20),r),d(u(0),r),255,1.8,I),ge.forEach(({pc:e,d:n})=>{let a=d(u(n),r),[o,s]=t(a,255),[c,l]=t(a,233),f=e===100?L:I;i+=`<circle cx="${o.toFixed(1)}" cy="${s.toFixed(1)}" r="3.2" fill="${f}"/>
      <text x="${c.toFixed(1)}" y="${(l+6).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="bold" text-anchor="middle" fill="${f}">${e}</text>`}),i}function ye(e,t,n){let r=t-(n+17);return{shadow:`
      <!-- McCurdy Authentic Vintage Needle Drop Shadow -->
      <path d="
        M ${e+2} ${r+2}
        C ${e+1.2+2} ${r+4+2}, ${e+3.8+2} ${r+8+2}, ${e+5.2+2} ${r+13+2}
        C ${e+5.8+2} ${r+16+2}, ${e+5.2+2} ${r+19+2}, ${e+3.2+2} ${r+22+2}
        C ${e+2+2} ${r+24+2}, ${e+1.2+2} ${r+26+2}, ${e+1+2} ${r+29+2}
        L ${e+1.3+2} ${t+2}
        L ${e-1.3+2} ${t+2}
        L ${e-1+2} ${r+29+2}
        C ${e-1.2+2} ${r+26+2}, ${e-2+2} ${r+24+2}, ${e-3.2+2} ${r+22+2}
        C ${e-5.2+2} ${r+19+2}, ${e-5.8+2} ${r+16+2}, ${e-3.8+2} ${r+8+2}
        C ${e-1.2+2} ${r+4+2}, ${e+2} ${r+2}, ${e+2} ${r+2}
        Z" fill="rgba(0,0,0,0.30)"/>
      <circle cx="${e+2}" cy="${t+2}" r="11" fill="rgba(0,0,0,0.25)"/>
    `,body:`
      <!-- McCurdy Authentic Vintage Needle with Classic Teardrop Pointer -->
      <path d="
        M ${e} ${r}
        C ${e+1.2} ${r+4}, ${e+3.8} ${r+8}, ${e+5.2} ${r+13}
        C ${e+5.8} ${r+16}, ${e+5.2} ${r+19}, ${e+3.2} ${r+22}
        C ${e+2} ${r+24}, ${e+1.2} ${r+26}, ${e+1} ${r+29}
        L ${e+1.3} ${t}
        L ${e-1.3} ${t}
        L ${e-1} ${r+29}
        C ${e-1.2} ${r+26}, ${e-2} ${r+24}, ${e-3.2} ${r+22}
        C ${e-5.2} ${r+19}, ${e-5.8} ${r+16}, ${e-3.8} ${r+8}
        C ${e-1.2} ${r+4}, ${e} ${r}, ${e} ${r}
        Z" fill="#1e1b18"/>
      
      <!-- Subtle needle spine ridge highlight -->
      <line x1="${e-.4}" y1="${t-8}" x2="${e-.4}" y2="${r+10}" stroke="rgba(255,255,255,0.22)" stroke-width="0.8"/>

      <!-- Center Pivot Hub & Concentric Screws -->
      <circle cx="${e}" cy="${t}" r="11" fill="#141517" stroke="#2a2d33" stroke-width="1.2"/>
      <circle cx="${e}" cy="${t}" r="5.5" fill="#090a0c"/>
      <circle cx="${e}" cy="${t}" r="2" fill="#4b5059"/>
    `}}var be={isFisam:!1,isSifam:!1,legend:_e,vuNeedle:ye,ppmNeedle:F.ppmNeedle,renderScale:ve},R=`rgb(244, 144, 44)`,xe=[-15,-8.5,-6,-4,-2.5,-1.5,-.5,.5,1.5,2.5],Se=[-20,-10,-7,-5,-3,-2,-1,0,1,2,3],Ce=[{pc:20,d:-14},{pc:40,d:-8},{pc:60,d:-4.4},{pc:80,d:-1.9},{pc:100,d:0}];function we(e){let{ink:t,x0:n,y0:r}=e,i=n+50,a=n+580-50,o=r+52;return`
    <text x="${i.toFixed(0)}" y="${o.toFixed(0)}" font-size="24" font-weight="700" fill="${t}" transform="rotate(-26, ${i.toFixed(0)}, ${o.toFixed(0)})" letter-spacing="0.5">VU</text>
    <text x="${a.toFixed(0)}" y="${o.toFixed(0)}" font-size="24" font-weight="700" fill="${M}" transform="rotate(26, ${a.toFixed(0)}, ${o.toFixed(0)})" letter-spacing="0.5" text-anchor="end">VU</text>`}function Te(e){let{P:t,arc:n,ink:r}=e,i=e.isFisam??e.isSifam??!1,a=M,o=``;return o+=n(d(u(-20),i),d(u(0),i),265,3.8,r),o+=n(d(u(0),i),d(u(3),i),268,10,a),xe.forEach(e=>{let n=d(u(e),i),s=Math.abs(e)<=3?12:14,c=e>0?a:r;o+=v(t,n,265,265+s,c,Math.abs(e)<=3?`2.5`:`3`)}),Se.forEach(e=>{let n=d(u(e),i),[s,c]=t(n,311),l=e>0?a:r;o+=v(t,n,265,289,l,`4.2`)+`
      <text x="${s.toFixed(1)}" y="${(c+8).toFixed(1)}" font-size="26" font-weight="700" text-anchor="middle" fill="${l}">${e>0?`+`+e:e}</text>`}),Ce.forEach(({pc:e,d:n})=>{let a=d(u(n),i),[s,c]=t(a,255),[l,f]=t(a,231);o+=`<circle cx="${s.toFixed(1)}" cy="${c.toFixed(1)}" r="3.8" fill="${r}"/>
      <text x="${l.toFixed(1)}" y="${(f+6).toFixed(1)}" font-size="16" font-weight="700" text-anchor="middle" fill="${r}">${e}</text>`}),o}function Ee(e,t,n){let r=t-(n+24);return{shadow:`
      <path d="
        M ${e+2} ${r+2}
        L ${e+2.6} ${r+8}
        C ${e+3.2} ${r+12}, ${e+6.4} ${r+16}, ${e+6.4} ${r+20}
        C ${e+6.4} ${r+24}, ${e+4.4} ${r+28}, ${e+3.2} ${r+30}
        L ${e+3.1} ${t+2}
        L ${e+.9} ${t+2}
        L ${e+.8} ${r+30}
        C ${e-.4} ${r+28}, ${e-2.4} ${r+24}, ${e-2.4} ${r+20}
        C ${e-2.4} ${r+16}, ${e+.8} ${r+12}, ${e+1.4} ${r+8}
        Z" fill="rgba(0,0,0,0.30)"/>
    `,body:`
      <path d="
        M ${e} ${r}
        L ${e+.6} ${r+6}
        C ${e+1.2} ${r+10}, ${e+4.4} ${r+14}, ${e+4.4} ${r+18}
        C ${e+4.4} ${r+22}, ${e+2.4} ${r+26}, ${e+1.2} ${r+28}
        L ${e+1.1} ${t}
        L ${e-1.1} ${t}
        L ${e-1.2} ${r+28}
        C ${e-2.4} ${r+26}, ${e-4.4} ${r+22}, ${e-4.4} ${r+18}
        C ${e-4.4} ${r+14}, ${e-1.2} ${r+10}, ${e-.6} ${r+6}
        Z" fill="${R}"/>
      <line x1="${e}" y1="${t-5}" x2="${e}" y2="${r+4}" stroke="rgba(255,255,255,0.40)" stroke-width="0.8"/>
      <circle cx="${e}" cy="${t}" r="7" fill="${R}"/>
      <circle cx="${e}" cy="${t}" r="3" fill="#2d3748"/>
    `}}function De(e,t,n){let r=t-(n+34);return{shadow:A(e,t,r),body:`
      <line x1="${e}" y1="${t}" x2="${e}" y2="${r}" stroke="rgba(244, 144, 44, 0.28)" stroke-width="7.5" stroke-linecap="round"/>
      <line x1="${e}" y1="${t}" x2="${e}" y2="${r}" stroke="${R}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="${e}" cy="${t}" r="7" fill="#141008"/>
      <circle cx="${e}" cy="${t}" r="3" fill="${R}"/>
    `}}var Oe={fisam:P,sifam:se,pimson:F,pimsom:fe,simpson:de,standard_vu:pe,mccurdy_vu:be,wbs_m405:{isFisam:!1,isSifam:!1,legend:we,vuNeedle:Ee,ppmNeedle:De,renderScale:Te}};function ke(e){return Oe[e]??F}var z=[{name:`L120`,housing:`round`,size:1,sweep:240},{name:`L96`,housing:`round`,size:.9,sweep:240},{name:`L80`,housing:`round`,size:.8,sweep:240},{name:`L96-L`,housing:`bend`,size:1,sweep:90},{name:`L96-R`,housing:`bend`,size:1,sweep:90,right:!0},{name:`L80-L`,housing:`bend`,size:.85,sweep:90},{name:`L80-R`,housing:`bend`,size:.85,sweep:90,right:!0},{name:`F96`,housing:`din`,size:1,sweep:232},{name:`F72`,housing:`din`,size:.85,sweep:232},{name:`F48`,housing:`din`,size:.7,sweep:232},{name:`F96A`,housing:`quad`,size:1,sweep:90},{name:`F96A-R`,housing:`quad`,size:1,sweep:90,right:!0},{name:`F72A`,housing:`quad`,size:.85,sweep:90},{name:`F72A-R`,housing:`quad`,size:.85,sweep:90,right:!0},{name:`F72B`,housing:`quad`,size:1,sweep:90,cover:!0},{name:`F72B-R`,housing:`quad`,size:1,sweep:90,cover:!0,right:!0}],B=`xtm.mxl.meter.v2`,V=z.findIndex(e=>e.name===`F72B`);function H(){try{let e=Number(localStorage.getItem(B));return localStorage.getItem(B)!==null&&Number.isInteger(e)&&e>=0&&e<z.length?e:V}catch{return V}}function Ae(){return z[H()]}function je(){let e=(H()+1)%z.length;try{localStorage.setItem(B,String(e))}catch{}return z[e]}function Me(e){let t=Ie();return(e.housing===`round`||e.housing===`din`)&&t?t/90:e.sweep/90}var Ne=e=>{try{return localStorage.getItem(e)}catch{return null}},Pe=(e,t)=>{try{localStorage.setItem(e,t)}catch{}},U=[0,90,120,270],Fe=`xtm.mxl.sweep.v1`;function Ie(){let e=Number(Ne(Fe));return U.includes(e)?e:0}function Le(){let e=U[(U.indexOf(Ie())+1)%U.length];return Pe(Fe,String(e)),e}var Re=`xtm.mxl.cos.v1`;function ze(){return Ne(Re)===`pf`?`pf`:`full`}function Be(){let e=ze()===`pf`?`full`:`pf`;return Pe(Re,e),e}var Ve={black:`#141414`,white:`#f4f4ef`,orange:`#f97316`,red:`#dc2626`};function W(e,t,n,r,i){let a=n*.13,o=n*.03,s=t-(n-a-o),c=t-(n-a),l=t-n,u=n=>`${e-4.6+n},${t} ${e+4.6+n},${t} ${e+3.8+n},${s} ${e+1.5+n},${c} ${e+1.1+n},${l} ${e-1.1+n},${l} ${e-1.5+n},${c} ${e-3.8+n},${s}`;return{shadow:`<polygon points="${u(3)}" transform="translate(0 4)" fill="rgba(0,0,0,0.38)"/>`,body:`<polygon points="${u(0)}" fill="${r}"/>
          <line x1="${e}" y1="${t}" x2="${e}" y2="${c}" stroke="${i}" stroke-width="1.2"/>`}}var He=e=>typeof document<`u`&&document.body?.dataset[e]||`auto`;function Ue(e,t,n,r,i){let a=e?`ppm`:`vu`,o=He(`${a}NeedleType`),s=Ve[He(`${a}NeedleColor`)],c=o===`lance`?F.vuNeedle(t,n,r):o===`knife`?P.vuNeedle(t,n,r):o===`blade`?W(t,n,r+22,e?`#ffd600`:`#f4f7ff`,e?`#fffbe6`:`#9fb6e6`):i;return s?{shadow:c.shadow,body:`<g class="xt-needle-tint" style="--needle: ${s}">${c.body}</g>`}:c}var G=920,K=.43,We=G*K,Ge=.7,q={x:118,y:115,w:724,h:730},J={x:715,y:735},Y=`#ffffff`,Ke=.3,qe=724,X=.24;function Z(e){let[t,n,r,i]=e.face;return[t+r/2,n+i/2]}function Je(e){return e===`PPM`?`MXL_PPM`:e===`VU`?`MXL_SWEEP`:e===`PHASE`?`MXL_COS`:null}var Ye={MXL_SWEEP:`Click: the next sweep of the round and DIN meters (their own, 90, 120, 270 deg)`,MXL_PPM:`Click: the next PPM standard and its scale`,MXL_COS:`Click: COS φ over −1 … 1 … −1, or .5 LEAD … 1 … .5 LAG`};function Q(e,t,n,r,i,a=``,o=Y){let s=Je(r);return s?`<text class="xtm-btn mxl-caption" data-btn="${s}" style="cursor: pointer;" x="${e.toFixed(1)}" y="${t.toFixed(1)}" font-size="${n.toFixed(1)}" font-weight="800" text-anchor="${i}" fill="${o}" font-family="'DIN Condensed', 'Bahnschrift', 'Arial Narrow', sans-serif"${a}><title>${Ye[s]}</title>${r}</text>`:`<text x="${e.toFixed(1)}" y="${t.toFixed(1)}" font-size="${n.toFixed(1)}" font-weight="800" text-anchor="${i}" fill="${o}" font-family="'DIN Condensed', 'Bahnschrift', 'Arial Narrow', sans-serif"${a}>${r}</text>`}function Xe(e,t,n=Ae(),r=G*K){let i=r*n.size,a=e-i/2,o=t-i/2,s=Me(n),c=n.right?45:-45;if(n.housing===`quad`){let e=i/G,t=(t,n)=>[a+(t-20)*e,o+(n-20)*e],[r,l]=t(q.x,q.y);return{ox:a,oy:o,side:i,pivot:t(n.right?960-J.x:J.x,J.y),face:[r,l,q.w*e,q.h*e,6*e],k:Ge*i/(G*K),turn:c,gain:s,variant:n}}if(n.housing===`bend`){let r=i*.79,l=[e-r/2,t-r/2,r,r,r/2];return{ox:a,oy:o,side:i,pivot:[e+(n.right?-1:1)*X*i,t+X*i],face:l,k:.4*i/265,turn:c,gain:s,variant:n}}let l=i*(n.housing===`round`?.79:qe/G),u=[e-l/2,t-l/2,l,l,n.housing===`round`?l/2:2];return{ox:a,oy:o,side:i,pivot:[e,t],face:u,k:Ke*i/265,turn:0,gain:s,variant:n}}var Ze={dark:{"#091538":`#0b0c0e`,"#11265f":`#1d1f23`,"#0a173c":`#0d0e10`,"#12285f":`#1f2125`,"#18347a":`#24272c`,"#22428f":`#2e3137`,"#1a377e":`#25282d`,"#244594":`#30333a`,"#13306f":`#16181b`,"#24479a":`#34373d`,"#1a3a84":`#26292e`,"#122c68":`#1a1c20`,"#0c1f4d":`#08090a`,"#16316f":`#1a1c1f`,"#0a1a44":`#060708`},light:{"#091538":`#b9bab5`,"#11265f":`#d6d7d2`,"#0a173c":`#bdbeb9`,"#12285f":`#d9dad5`,"#18347a":`#e6e7e2`,"#22428f":`#f3f3ef`,"#1a377e":`#e8e9e4`,"#244594":`#f6f6f2`,"#13306f":`#dcdcd7`,"#24479a":`#fafaf7`,"#1a3a84":`#ecece7`,"#122c68":`#d8d8d3`,"#0c1f4d":`#8f908b`,"#16316f":`#e2e2dd`,"#0a1a44":`#7d7e79`,"#181a1d":`#d4d5d0`,"#383c42":`#f4f4f0`,"#17191c":`#c6c7c2`,"#141619":`#bfc0bb`,"#2a2d32":`#e0e1dc`,"#2c3035":`#eaeae6`,"#16181b":`#c9cac5`,"#2f3338":`#e4e5e0`,"#454a52":`#a9aaa5`,"#1c1d1f":`#d4d5d0`,"#0e0e10":`#9d9e99`,"#2c2d30":`#c3c4bf`}};function Qe(){let e=typeof document<`u`?document.body?.classList:void 0;return!e||e.contains(`theme-mxl`)?null:Ze[e.contains(`theme-wbs-ca`)||e.contains(`theme-wbs-uk`)||e.contains(`theme-mccurdy`)&&!e.contains(`theme-mccurdy-dark`)?`light`:`dark`]}function $e(e){let t=Qe();return t?e.replace(/#[0-9a-f]{6}\b/gi,e=>t[e.toLowerCase()]??e):e}function et(e,t){return t===`PPM`?e?[`#0f265a`,`#0a1b44`,`#061230`]:[`#0b1d46`,`#081638`,`#050e26`]:e?[`#2654b4`,`#1b3f95`,`#142f72`]:[`#1d418f`,`#163479`,`#10275a`]}function tt(e,t,n){return`<defs>
        <linearGradient id="mxsq_bt${e}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#383c42"/><stop offset="1" stop-color="#17191c"/></linearGradient>
        <linearGradient id="mxsq_bb${e}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141619"/><stop offset="1" stop-color="#2a2d32"/></linearGradient>
        <linearGradient id="mxsq_bl${e}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c3035"/><stop offset="1" stop-color="#16181b"/></linearGradient>
        <linearGradient id="mxsq_br${e}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#16181b"/><stop offset="1" stop-color="#2f3338"/></linearGradient>
        <linearGradient id="mxsq_mt${e}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#091538"/><stop offset="1" stop-color="#11265f"/></linearGradient>
        <linearGradient id="mxsq_ml${e}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a173c"/><stop offset="1" stop-color="#12285f"/></linearGradient>
        <linearGradient id="mxsq_mr${e}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#18347a"/><stop offset="1" stop-color="#22428f"/></linearGradient>
        <linearGradient id="mxsq_mb${e}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a377e"/><stop offset="1" stop-color="#244594"/></linearGradient>
      </defs>
      <rect x="20" y="20" width="920" height="920" rx="14" fill="#181a1d"/>
      <polygon points="20,20 940,20 890,70 70,70" fill="url(#mxsq_bt${e})"/>
      <polygon points="20,940 940,940 890,890 70,890" fill="url(#mxsq_bb${e})"/>
      <polygon points="20,20 70,70 70,890 20,940" fill="url(#mxsq_bl${e})"/>
      <polygon points="940,20 890,70 890,890 940,940" fill="url(#mxsq_br${e})"/>
      <rect x="21" y="21" width="918" height="918" rx="13" fill="none" stroke="#454a52" stroke-width="2"/>
      <rect x="70" y="70" width="820" height="820" rx="4" fill="#13306f"/>
      <polygon points="70,70 890,70 842,${t} 118,${t}" fill="url(#mxsq_mt${e})"/>
      <polygon points="70,70 118,${t} 118,${n} 70,890" fill="url(#mxsq_ml${e})"/>
      <polygon points="890,70 842,${t} 842,${n} 890,890" fill="url(#mxsq_mr${e})"/>
      <polygon points="70,890 118,${n} 842,${n} 890,890" fill="url(#mxsq_mb${e})"/>`}function nt(e,t,n,r=!1,i=null){let a=et(t,n),o=i?.ink??Y;return`
      <defs>
        <radialGradient id="mxsq_face${e}" cx="50%" cy="48%" r="60%"><stop offset="0" stop-color="${a[0]}"/><stop offset="0.75" stop-color="${a[1]}"/><stop offset="1" stop-color="${a[2]}"/></radialGradient>
        <linearGradient id="mxsq_plate${e}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#24479a"/><stop offset="0.6" stop-color="#1a3a84"/><stop offset="1" stop-color="#122c68"/></linearGradient>
        <linearGradient id="mxsq_glass${e}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.2"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.05"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.85" stop-color="#fff" stop-opacity="0.03"/><stop offset="1" stop-color="#fff" stop-opacity="0.12"/></linearGradient>
      </defs>
      ${tt(e,115,845)}
      <rect class="mxl-sq-face" x="118" y="115" width="724" height="730" rx="6" fill="${i?.fill??`url(#mxsq_face${e})`}"/>
      <path d="M118,115 H842 V136 H138 V845 H118 Z" fill="#000" opacity="0.16"/>
      <path d="M118,115 H842 V124 H126 V845 H118 Z" fill="#000" opacity="0.22"/>
      ${Q(r?784:176,290,68,n,r?`end`:`start`,` letter-spacing="1"`,o)}
      <g class="xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;" transform="translate(${r?381:497} 791)">
        <title>Click to cycle meter styles | Ctrl+Alt+Click for Dual Meter mode</title>
        <rect x="0" y="0" width="82" height="31" rx="3" fill="${Y}"/>
        <text x="41" y="23.5" text-anchor="middle" fill="#1b3f95" font-family="Arial, Helvetica, sans-serif" font-style="italic" font-weight="900" font-size="22" letter-spacing="1">MXL</text>
      </g>`}function rt(e,t,n=!1){let r=t?`<g${n?` transform="translate(960 0) scale(-1 1)"`:``}>
      <path d="M605,845 V730 Q605,672 663,672 H732 V642 H842 V845 Z" fill="url(#mxsq_plate${e})" stroke="#0c1f4d" stroke-width="1.5"/>
      <path d="M607,843 V730 Q607,674 663,674 H734 V644 H840" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.35"/></g>`:``,i=e=>n?960-e:e,a=t?{x:i(756),y:756,r:35}:{x:i(J.x),y:J.y,r:30};return`${r}
      <g transform="translate(${a.x} ${a.y}) scale(${a.r/35})">
        <circle r="35" fill="#16316f" stroke="#0c1f4d" stroke-width="1.5"/>
        <circle r="31" fill="#23262b" stroke="#111315" stroke-width="2"/>
        <circle r="27" fill="none" stroke="#3c4047" stroke-width="2"/>
        <g transform="rotate(42)"><rect x="-28" y="-4.5" width="56" height="9" rx="1.5" fill="#0f1012"/><line x1="-26" y1="4.5" x2="26" y2="4.5" stroke="#484d55" stroke-width="1.2"/></g>
      </g>
      <rect x="118" y="115" width="724" height="730" rx="6" fill="url(#mxsq_glass${e})" pointer-events="none"/>
      <rect x="118" y="115" width="724" height="730" rx="6" fill="none" stroke="#0a1a44" stroke-width="2" pointer-events="none"/>`}function it(e,t,n,r,i,a=null){let o=a?.ink??Y,s=a?.fill??`url(#mxsq_face${e})`,{ox:c,oy:l,side:u}=t,[d,f,p]=t.face,[m,h]=t.pivot,[g,_]=Z(t),v=t.variant.housing===`bend`,y=t.variant.housing===`round`||v,b=et(n,r),x=u/210,S=`
      <defs>
        <radialGradient id="mxsq_face${e}" cx="50%" cy="48%" r="60%"><stop offset="0" stop-color="${b[0]}"/><stop offset="0.75" stop-color="${b[1]}"/><stop offset="1" stop-color="${b[2]}"/></radialGradient>
        <linearGradient id="mxsq_glass${e}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.2"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.05"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.85" stop-color="#fff" stop-opacity="0.03"/><stop offset="1" stop-color="#fff" stop-opacity="0.12"/></linearGradient>
      </defs>
      ${y?`<rect x="${c}" y="${l}" width="${u}" height="${u}" rx="${16*x}" fill="#1c1d1f" stroke="#0e0e10" stroke-width="${1.5*x}"/>
      <rect x="${c+4*x}" y="${l+4*x}" width="${u-8*x}" height="${u-8*x}" rx="${13*x}" fill="none" stroke="#454a52" stroke-width="${x}"/>`:`<g transform="translate(${c} ${l}) scale(${u/G}) translate(-20 -20)">${tt(e,118,842)}</g>`}`;if(y){for(let[e,t]of[[-1,-1],[1,-1],[-1,1],[1,1]]){let n=g+e*87*x,r=_+t*87*x;S+=`<circle cx="${n}" cy="${r}" r="${6*x}" fill="#333" stroke="#111" stroke-width="${.8*x}"/>
        <line x1="${n-3*x}" y1="${r}" x2="${n+3*x}" y2="${r}" stroke="#666" stroke-width="${x}"/>`}S+=`<circle cx="${g}" cy="${_}" r="${p/2+5*x}" fill="#2c2d30"/>
      <circle class="mxl-sq-face" cx="${g}" cy="${_}" r="${p/2}" fill="${s}" stroke="#0a1a44" stroke-width="${1.2*x}"/>`}else S+=`<rect class="mxl-sq-face" x="${d}" y="${f}" width="${p}" height="${p}" fill="${s}" stroke="#0a1a44" stroke-width="${1.2*x}"/>`;let C=t.variant.right?1:-1,w=34*x,T=13*x,E=h+(y?52:58)*x;if(S+=v?Q(g+C*.16*u,_-.1*u,15*x,r,`middle`,``,o):i?Q(m,h+44*x,15*x,r,`middle`,``,o):Q(m,E+T/2,15*x,r,`middle`,` dominant-baseline="central"`,o),i){let[e,t]=v?[g-C*.02*u-w/2,h+.035*u]:[m-w/2,E];S+=`<g class="xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;" transform="translate(${e} ${t})">
        <title>Click: the next MXL meter housing | Ctrl+Alt+Click for Dual Meter mode</title>
        <rect x="0" y="0" width="${w}" height="${T}" rx="${1.2*x}" fill="${Y}"/>
        <text x="${w/2}" y="${T*.76}" text-anchor="middle" fill="#1b3f95" font-family="Arial, Helvetica, sans-serif" font-style="italic" font-weight="900" font-size="${9.2*x}" letter-spacing="${.4*x}">MXL</text>
      </g>`}return S}function at(e,t,n=!0){let[r,i]=t.pivot,[a,o]=Z(t),[s,c,l]=t.face,u=t.side/210,d=t.variant.housing===`round`||t.variant.housing===`bend`,f=d?`<circle cx="${r}" cy="${i}" r="${22*u}" fill="#e2e2df" opacity="0.18" stroke="#9fb6e6" stroke-width="${u}"/>`:``,p=d?`<circle cx="${a}" cy="${o}" r="${l/2}" fill="url(#mxsq_glass${e})" pointer-events="none"/>`:`<rect x="${s}" y="${c}" width="${l}" height="${l}" fill="url(#mxsq_glass${e})" pointer-events="none"/>`;return n?`${f}
      <circle cx="${r}" cy="${i}" r="${(d?11:14)*u}" fill="#252525" stroke="#555" stroke-width="${1.2*u}"/>
      <line x1="${r-7*u}" y1="${i}" x2="${r+7*u}" y2="${i}" stroke="#777" stroke-width="${1.2*u}"/>
      ${p}`:p}function ot(e){return`translate(${e.ox.toFixed(1)} ${e.oy.toFixed(1)}) scale(${(e.side/G).toFixed(4)}) translate(-20 -20)`}function $(e,t,n,r){let i=g(e,t,n),a=(e,t)=>i(e*r,t);return{P:a,arc:(e,t,n,i,o)=>{let[s,c]=a(e,n),[l,u]=a(t,n),d=(t-e)*r;return`<path d="M${s.toFixed(1)} ${c.toFixed(1)} A${n} ${n} 0 ${+(Math.abs(d)>180)} ${+(d>=0)} ${l.toFixed(1)} ${u.toFixed(1)}" fill="none" stroke="${o}" stroke-width="${i}"/>`}}}function st(e,t,n,r,i,a,o,s=null){let c=s?.ink??Y,l=Xe(t,n),u=l.variant,[d,f]=l.pivot,[p,h,g,_,v]=l.face,y=r===`ppm`||a,{P:b,arc:x}=$(d,f,l.turn,l.gain),S={P:b,arc:x,ink:c,isFisam:!1,isSifam:!1,x0:p,y0:h},C=u.housing===`quad`,w=ot(l),T=`translate(${d.toFixed(1)} ${f.toFixed(1)}) scale(${l.k.toFixed(4)}) translate(${(-d).toFixed(1)} ${(-f).toFixed(1)})`,E=`translate(${d.toFixed(1)} ${f.toFixed(1)}) scale(${l.k.toFixed(4)}) rotate(${l.turn}) translate(${-t} -410)`,D=m(!1)*l.gain,[O,k]=Z(l),A=u.housing===`round`||u.housing===`bend`?`<circle cx="${O}" cy="${k}" r="${(g/2).toFixed(1)}"/>`:`<rect x="${p.toFixed(1)}" y="${h.toFixed(1)}" width="${g.toFixed(1)}" height="${_.toFixed(1)}" rx="${v}"/>`,j=y?`PPM`:`VU`,M=`<g id="xtm_meter_group_${e}" class="xtm-meter-group xtm-meter-${e} meter-style-mxl_square mxl-${u.name}" data-turn="${l.turn}" data-gain="${l.gain}">
    <clipPath id="xmc${e}">${A}</clipPath>
    ${C?`<g transform="${w}">${nt(e,i,j,!!u.right,s)}</g>`:it(e,l,i,j,!0,s)}`;s?.bloom&&(M+=`<g clip-path="url(#xmc${e})" pointer-events="none"><ellipse class="xt-bloom" cx="${O.toFixed(1)}" cy="${(h+_*.35).toFixed(1)}" rx="${(g*.46).toFixed(1)}" ry="${(_*.32).toFixed(1)}" fill="url(#xincand_bloom)"/></g>`),M+=`<g class="xt-scale" data-ink="${c}" transform="${T}">`,M+=y?ee(S,o,a):re(S),M+=`</g>`;let N=Ue(y,t,410,265,y?W(t,410,287,`#ffd600`,`#fffbe6`):W(t,410,287,`#f4f7ff`,`#9fb6e6`));return M+=`<g clip-path="url(#xmc${e})" pointer-events="none"><g transform="${E}">
      <g id="xtm_needle_${e}" transform="rotate(${D} ${t} 410)">${N.shadow}${N.body}</g>`,r===`vu`&&!a&&(M+=`<g id="xtm_phase_needle_${e}" class="xtm-phase-needle" transform="rotate(${D} ${t} 410)">
        <title>This channel as a percentage of the stronger one (the stronger reads 100)</title>
        <line x1="${t}" y1="410" x2="${t}" y2="191" stroke="#4ade80" stroke-width="2.6" stroke-linecap="round"/>
      </g>`),M+=`</g></g>`,M+=C?`<g transform="${w}" pointer-events="none">${rt(e,!!u.cover,!!u.right)}</g>`:`<g pointer-events="none">${at(e,l)}</g>`,M+=`</g>`,$e(M)}export{u as A,g as C,m as D,f as E,a as F,e as I,n as M,t as N,h as O,i as P,_ as S,p as T,re as _,Xe as a,ee as b,Ue as c,Ae as d,Be as f,M as g,ke as h,Z as i,r as j,d as k,z as l,je as m,it as n,st as o,Le as p,at as r,$ as s,We as t,ze as u,j as v,v as w,b as x,k as y};